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
    Press-Button 'history' '^İşlem günlüğü$'
    $stage = 'check-decline'
    [void](Wait-Control ([ControlType]::Text) 'Tarama · 3/3 bağlantı hazır')
    $sum = [PropertyCondition]::new([AutomationElement]::NameProperty, 'get-sum')
    if ($window.FindFirst([TreeScope]::Descendants, $sum)) { throw 'Vazgeçilen işlem günlüğe çağrı olarak geçti.' }
    Press-Button 'close-history' '^Kapat$'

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
    Press-Button 'history' '^İşlem günlüğü$'
    $stage = 'check-history'
    # Wait-Control requires exactly one match. Check the same history as
    # above, including the scan, not just the receipt's fixed '1 çağrı' text.
    [void](Wait-Control ([ControlType]::Text) 'Tarama · 3/3 bağlantı hazır')
    [void](Wait-Control ([ControlType]::Text) '^Yerel MCP yanıtı alındı$')
    [void](Wait-Control ([ControlType]::Text) '^get-sum$')
    Press-Button 'close-history' '^Kapat$'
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
