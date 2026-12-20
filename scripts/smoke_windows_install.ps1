<#
    Kurulum sonrası duman testi (Windows).

    Derlenmiş gerçek kurulum dosyasını sessizce kurar, kurulumun gerçekten
    yaptığı işi denetler, uygulamayı bir kez başlatıp yerel portu dinlediğini
    görür, sonra sessizce kaldırır ve geride iz kalmadığını denetler.

        pwsh -File scripts/smoke_windows_install.ps1 -Dir dist/release

    Kurulum %LOCALAPPDATA%\Programs altına yapıldığı için yönetici gerekmez.
    Bu betik yalnız Windows'ta çalışır; Linux/macOS'ta hiçbir şey yapmaz.
#>
param(
  [string]$Dir = "dist/release",
  [int]$Port = 18765,
  [int]$LaunchTimeoutSeconds = 90
)

$ErrorActionPreference = 'Stop'
$script:failed = $false

function Step([string]$text) { Write-Host "`n== $text" -ForegroundColor Cyan }

function Ok([string]$text) { Write-Host "PASS $text" -ForegroundColor Green }

function Fail([string]$text) {
  Write-Host "FAIL $text" -ForegroundColor Red
  Write-Host "::error title=install smoke::$text"
  $script:failed = $true
}

function Check([bool]$condition, [string]$text) {
  if ($condition) { Ok $text } else { Fail $text }
}

if ($env:OS -ne "Windows_NT") {
  Write-Host "Bu betik yalnız Windows'ta çalışır; atlandı."
  exit 0
}

$installDir = Join-Path $env:LOCALAPPDATA 'Programs\Arena Desktop'
$exe = Join-Path $installDir 'Arena-Desktop.exe'
$uninstaller = Join-Path $installDir 'Uninstall Arena Desktop.exe'  # adı Setup belirliyor
$shortcut = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Arena Desktop.lnk'
$regKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\ArenaDesktop'
$dataDir = Join-Path $env:USERPROFILE '.arena-personal'
$setup = Join-Path (Resolve-Path $Dir) 'Arena-Desktop-Setup.exe'

Step "Hazırlık"
if (-not (Test-Path $setup)) { Fail "Kurulum dosyası yok: $setup"; exit 1 }
if (Test-Path $installDir) {
  Fail "Test öncesi kurulum klasörü zaten var: $installDir (temiz makine bekleniyordu)"
  exit 1
}
Ok "Kurulum dosyası bulundu: $setup"

Step "Sessiz kurulum (/S /NOLAUNCH)"
$install = Start-Process -FilePath $setup -ArgumentList '/S', '/NOLAUNCH' -Wait -PassThru
Check ($install.ExitCode -eq 0) "Kurulum çıkış kodu 0 (bulunan: $($install.ExitCode))"

$deadline = (Get-Date).AddSeconds(30)
while (-not (Test-Path $exe) -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 500 }

Step "Kurulumun bıraktığı dosyalar"
Check (Test-Path $exe) "Uygulama dosyası yerinde: $exe"
Check (Test-Path $uninstaller) "Kaldırma aracı yerinde: $uninstaller"
Check (Test-Path (Join-Path $installDir 'version.txt')) "Sürüm dosyası yerinde"
if (Test-Path (Join-Path $installDir 'version.txt')) {
  $stamped = (Get-Content (Join-Path $installDir 'version.txt') -Raw).Trim()
  Check ($stamped -match '^\d+\.\d+\.\d+$') "Sürüm damgası okunabilir: $stamped"
}

Step "Kısayol ve kayıt"
Check (Test-Path $shortcut) "Başlat menüsü kısayolu oluştu"
Check (Test-Path $regKey) "Kaldırma kaydı yazıldı (HKCU uninstall anahtarı)"
if (Test-Path $regKey) {
  $props = Get-ItemProperty $regKey
  Check ($props.DisplayName -eq 'Arena Desktop') "Kayıttaki ad doğru: $($props.DisplayName)"
  Check ($props.QuietUninstallString -like '*Uninstall Arena Desktop.exe* /S') "Sessiz kaldırma komutu kayıtlı"
}

Step "Uygulama açılıyor mu (yerel port dinleniyor mu)"
$env:ARENA_PORT = "$Port"
$app = Start-Process -FilePath $exe -ArgumentList '--background' -PassThru
$listening = $false
$deadline = (Get-Date).AddSeconds($LaunchTimeoutSeconds)
while ((Get-Date) -lt $deadline) {
  if ($app.HasExited) { break }
  try {
    $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction Stop
    if ($conns) { $listening = $true; break }
  } catch { }
  Start-Sleep -Milliseconds 700
}
if (-not $app.HasExited) { & taskkill /PID $app.Id /T /F | Out-Null }
Remove-Item Env:\ARENA_PORT -ErrorAction SilentlyContinue
Check $listening "Uygulama 127.0.0.1:$Port üzerinde dinlemeye başladı"
Check (Test-Path (Join-Path $dataDir 'desktop.log')) "Uygulama kendi veri klasörünü oluşturdu"

Step "Sessiz kaldırma (/uninstall /S)"
$remove = Start-Process -FilePath $setup -ArgumentList '/uninstall', '/S' -Wait -PassThru
Check ($remove.ExitCode -eq 0) "Kaldırma çıkış kodu 0 (bulunan: $($remove.ExitCode))"

# Kaldırma, klasörü ayrı bir yardımcı süreçle siler; birkaç saniye beklenir.
$deadline = (Get-Date).AddSeconds(45)
while ((Test-Path $installDir) -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 500 }

Step "Kaldırma sonrası temizlik"
Check (-not (Test-Path $installDir)) "Kurulum klasörü silindi: $installDir"
Check (-not (Test-Path $shortcut)) "Başlat menüsü kısayolu silindi"
Check (-not (Test-Path $regKey)) "Kaldırma kaydı silindi"
Check (Test-Path $dataDir) "Hesap verisi korundu (kaldırma veriyi silmez): $dataDir"

Step "Sonuç"
if ($script:failed) {
  Write-Host "Duman testi BAŞARISIZ." -ForegroundColor Red
  exit 1
}
Write-Host "Duman testi geçti." -ForegroundColor Green
exit 0
