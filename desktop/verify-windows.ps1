# Only run the silent install on the disposable Windows build runner.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows') {
    throw 'Bu sınama yalnızca GitHub tarafından sağlanan geçici Windows makinesi içindir.'
}

$bundle = Join-Path $PSScriptRoot 'src-tauri/target/release/bundle/nsis'
$packages = @(Get-ChildItem -LiteralPath $bundle -File -Filter '*_x64-setup.exe')
if ($packages.Count -ne 1) { throw 'Tam bir x64 kurulum programı bekleniyor.' }
$setup = $packages[0]
$destination = Join-Path $env:RUNNER_TEMP 'Kenet Test'
if (Test-Path -LiteralPath $destination) { throw 'Temiz bir kurulum dizini gerekiyor.' }
# NSIS requires /D to be the last argument and unquoted even with spaces.
$installer = Start-Process -FilePath $setup.FullName -ArgumentList "/S /D=$destination" -PassThru
if (-not $installer.WaitForExit(180000) -or $installer.ExitCode -ne 0) { throw 'Kurulum tamamlanamadı.' }

$exe = Join-Path $destination 'kenet.exe'
$runtime = Join-Path $destination 'runtime'
$env:KENET_TEST_RUNTIME = $runtime
node --test (Join-Path $PSScriptRoot 'checks.mjs')
if ($LASTEXITCODE -ne 0) { throw 'Kurulan Core sınamaları geçemedi.' }
Remove-Item Env:KENET_TEST_RUNTIME

# This title is set only after the webview has received and rendered a Core
# state through the real Tauri command. Neither a browser nor a test port is used.
$app = Start-Process -FilePath $exe -WorkingDirectory $env:RUNNER_TEMP -PassThru
try {
    $limit = [DateTime]::UtcNow.AddSeconds(60)
    do {
        Start-Sleep -Milliseconds 250
        $app.Refresh()
        if ($app.HasExited) { throw 'Kenet açılış sırasında kapandı.' }
        if ($app.MainWindowTitle -eq 'Kenet · Bağlantı kesildi') { throw 'Pencere açıldı ancak Core yanıt vermedi.' }
    } until ($app.MainWindowTitle -eq 'Kenet · Araç merkezi' -or [DateTime]::UtcNow -ge $limit)
    if ($app.MainWindowTitle -ne 'Kenet · Araç merkezi') { throw 'Ana pencere Core durumunu doğrulayamadı.' }
    if (-not $app.CloseMainWindow() -or -not $app.WaitForExit(15000) -or $app.ExitCode -ne 0) {
        throw 'Pencere normal biçimde kapanmadı.'
    }
} finally {
    if (-not $app.HasExited) { $app.Kill($true) }
}
$catalog = Join-Path $env:LOCALAPPDATA 'app.kenet.desktop/catalog/connections.sqlite'
if (-not (Test-Path -LiteralPath $catalog -PathType Leaf) -or (Get-Item -LiteralPath $catalog).Length -eq 0) {
    throw 'Masaüstü bağlantı kayıtlarını kullanıcı dizininde oluşturmadı.'
}
$engine = Join-Path $runtime 'node.exe'
if (Get-Process -Name node -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $engine }) {
    throw 'Kenet kapandıktan sonra çalışan yardımcı süreç var.'
}

$hash = (Get-FileHash -LiteralPath $setup.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
"$hash  $($setup.Name)" | Set-Content -LiteralPath (Join-Path $bundle 'SHA256SUMS.txt') -Encoding ascii
"Kenet Windows x64 · $($setup.Name) · SHA-256: $hash" | Add-Content -LiteralPath $env:GITHUB_STEP_SUMMARY
Write-Host "::notice::Kenet Windows x64 · Kurulum dosyasının SHA-256 değeri: $hash"
