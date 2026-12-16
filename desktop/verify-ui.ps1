using namespace System.Windows.Automation

# Windows PowerShell 5.1 supplies the .NET Framework UI Automation assemblies.
# CI only. Never attach to an existing session or walk the desktop. Only
# interact with controls under the installed window we just launched.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows') {
    throw 'Bu sınama yalnızca GitHub tarafından sağlanan geçici Windows makinesi içindir.'
}

$install = Join-Path $env:RUNNER_TEMP 'Kenet Test'
$exe = Join-Path $install 'kenet.exe'
$engine = Join-Path $install 'runtime\node.exe'
$stage = 'startup'
$app = $null

function Wait-Helpers([int] $Count) {
    $script:stage = "process-count-$Count"
    $timer = [Diagnostics.Stopwatch]::StartNew()
    do {
        $helpers = @(Get-Process -Name node -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $engine })
        if ($helpers.Count -eq $Count) { return }
        Start-Sleep -Milliseconds 150
    } while ($timer.Elapsed.TotalSeconds -lt 10)
    throw 'Beklenen yardımcı süreç sayısı doğrulanamadı.'
}

function Wait-Control($Kind, [string] $Pattern, [int] $Expected = 1) {
    $condition = [PropertyCondition]::new([AutomationElement]::ControlTypeProperty, $Kind)
    $timer = [Diagnostics.Stopwatch]::StartNew()
    do {
        if ($app.HasExited) { throw 'Kenet sınama sırasında kapandı.' }
        try {
            $elements = $window.FindAll([TreeScope]::Descendants, $condition)
            $found = @($elements | Where-Object { $_.Current.IsEnabled -and ([string]$_.Current.Name).Trim() -cmatch $Pattern })
        } catch [ElementNotAvailableException] { $found = @() }
        if ($found.Count -gt $Expected) { throw 'Denetim adı belirsiz.' }
        if ($found.Count -eq $Expected) { return $found[0] }
        Start-Sleep -Milliseconds 150
    } while ($timer.Elapsed.TotalSeconds -lt 15)
    throw 'Pencerede beklenen denetim bulunamadı.'
}

function Press-Button([string] $Step, [string] $Pattern, [int] $Expected = 1) {
    $script:stage = $Step
    $button = Wait-Control ([ControlType]::Button) $Pattern $Expected
    # Lookups may wait for the view to update. An invocation never retries.
    $button.GetCurrentPattern([InvokePattern]::Pattern).Invoke()
}

function Set-Operand([string] $Key, [string] $Value) {
    $script:stage = "operand-$Key"
    $field = Wait-Control ([ControlType]::Edit) "sayı \($Key\)$"
    $field.GetCurrentPattern([ValuePattern]::Pattern).SetValue($Value)
}

function Review-Sum([string] $First, [string] $Second) {
    Press-Button 'example' '^Örnekle dene$'
    Press-Button 'start-example' '^Örneği başlat$'
    Press-Button 'get-sum' '^İki sayıyı topla\s*get-sum$'
    Set-Operand 'a' $First
    Set-Operand 'b' $Second
    Press-Button 'review' '^İsteği incele$'
    $script:stage = 'review-arguments'
    $json = '{"a":' + $First + ',"b":' + $Second + '}'
    [void](Wait-Control ([ControlType]::Text) ('^' + [regex]::Escape($json) + '$'))
    $script:stage = 'review-confirmation'
    [void](Wait-Control ([ControlType]::Button) '^Bir kez çalıştır$')
    Wait-Helpers 2 # Installed Core and the temporary example server.
}

# WebView2 may group adjacent text in one accessible name or expose it
# under a code element. Count event rows, not individual text controls.
function Row-Text($Row) {
    $nodes = $Row.FindAll([TreeScope]::Descendants, [Condition]::TrueCondition)
    $names = @($Row.Current.Name) + @($nodes | ForEach-Object { $_.Current.Name })
    return ($names -join ' ') -replace '\s+', ' '
}

function Check-History([int] $Reads) {
    $script:stage = "history-$Reads-ready"
    [void](Wait-Control ([ControlType]::Button) '^Örnekle dene$')
    Press-Button 'history' '^İşlem günlüğü$'
    $script:stage = "history-$Reads-open"
    [void](Wait-Control ([ControlType]::Text) 'Tarama · 3/3 bağlantı hazır')
    $condition = [PropertyCondition]::new([AutomationElement]::ControlTypeProperty, [ControlType]::ListItem)
    $rows = $window.FindAll([TreeScope]::Descendants, $condition)
    $script:stage = "history-$Reads-rows-$($rows.Count)"
    if ($rows.Count -ne (1 + $Reads)) { throw 'Beklenmeyen işlem sayısı.' }
    $script:stage = "history-$Reads-scan"
    $scan = Row-Text ($rows[$Reads])
    if ($scan -cnotmatch 'Tarama · 3/3 bağlantı hazır' -or $scan -cmatch 'get-sum') {
        throw 'Başlangıç taraması bekleniyordu.'
    }
    if ($Reads -eq 1) {
        $script:stage = 'history-result'
        $latest = Row-Text ($rows[0])
        if ($latest -cnotmatch 'Yerel MCP yanıtı alındı') { throw 'Sonuç kaydı bulunamadı.' }
        $script:stage = 'history-method'
        if ($latest -cnotmatch 'get-sum') { throw 'Yanlış araç.' }
        $script:stage = 'history-source'
        if ($latest -cnotmatch 'Kenet örneği') { throw 'Yanlış bağlantı.' }
    }
    Press-Button 'close-history' '^Kapat$'
}

try {
    Add-Type -AssemblyName UIAutomationTypes
    Add-Type -AssemblyName UIAutomationClient
    Wait-Helpers 0
    $stage = 'second-launch'
    # Enable the accessibility tree for this test process only. No debugging
    # port, injected script, browser profile or change to the shipped app.
    $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--force-renderer-accessibility'
    $app = Start-Process -FilePath $exe -WorkingDirectory $env:RUNNER_TEMP -PassThru
    $timer = [Diagnostics.Stopwatch]::StartNew()
    do {
        Start-Sleep -Milliseconds 200
        $app.Refresh()
        if ($app.HasExited) { throw 'Kenet ikinci açılışta kapandı.' }
    } until ($app.MainWindowTitle -eq 'Kenet · Araç merkezi' -or $timer.Elapsed.TotalSeconds -ge 60)
    if ($app.MainWindowTitle -ne 'Kenet · Araç merkezi' -or $app.Path -ne $exe) { throw 'Kurulu Kenet doğrulanamadı.' }
    $window = [AutomationElement]::FromHandle($app.MainWindowHandle)
    if ($window.Current.ProcessId -ne $app.Id) { throw 'Pencere uygulamaya ait değil.' }
    Wait-Helpers 1

    Press-Button 'connections' '^Bağlantılar\s*3$'
    Review-Sum '7' '15'
    Press-Button 'decline' '^Vazgeç$'
    Wait-Helpers 1
    Check-History 0

    Review-Sum '17' '25'
    Press-Button 'confirm-once' '^Bir kez çalıştır$'
    $stage = 'check-result'
    $answer = (Wait-Control ([ControlType]::Text) '^42$').Current.Name.Trim()
    $stage = 'check-equation'
    [void](Wait-Control ([ControlType]::Text) '^17 \+ 25$')
    $stage = 'check-receipt'
    [void](Wait-Control ([ControlType]::Text) '1 çağrı · Örnek kapatıldı$')
    Wait-Helpers 1
    # The receipt has both a title-bar and a footer button that dismiss it.
    Press-Button 'close-result' '^Kapat$' 2
    Check-History 1
    $stage = 'close'
    if (-not $app.CloseMainWindow() -or -not $app.WaitForExit(15000) -or $app.ExitCode -ne 0) {
        throw 'Sınama penceresi normal kapanmadı.'
    }
    Wait-Helpers 0
} catch {
    $line = $_.InvocationInfo.ScriptLineNumber
    Write-Host "::error file=desktop/verify-ui.ps1,line=$($line)::Kenet UI: $stage ($($_.Exception.GetType().Name))"
    throw
} finally {
    if ($app -and -not $app.HasExited) { $app.Kill() }
}

# This step runs in Windows PowerShell. Write UTF-8, not its default UTF-16.
"window_sum=$answer" | Out-File -FilePath $env:GITHUB_OUTPUT -Encoding utf8 -Append
