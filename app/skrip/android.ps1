# Membangun APK Todu. Dengan -Pasang, hasilnya langsung dipasang ke HP yang tersambung lewat USB.
# Dengan -Rilis, yang dibangun versi untuk dibagikan: tanpa alat uji, dan isinya tidak bisa dibaca lewat kabel.
# Alatnya ada di C:\Android (JDK 21, Gradle, Android SDK).
param([switch]$Pasang, [switch]$TanpaWeb, [switch]$Rilis)
$ErrorActionPreference = 'Stop'
$alat = 'C:\Android'; $app = Split-Path $PSScriptRoot -Parent
$env:JAVA_HOME = "$alat\jdk"; $env:ANDROID_HOME = "$alat\sdk"; $env:GRADLE_USER_HOME = "$alat\gradle-simpanan"
# Java gagal membuat sambungan internal lewat folder sementara Windows bawaan.
$env:TEMP = "$alat\tmp"; $env:TMP = "$alat\tmp"

function Jalankan([string]$nama, [scriptblock]$kerja) { & $kerja; if ($LASTEXITCODE) { throw "$nama gagal ($LASTEXITCODE)" } }

Push-Location $app
try {
  if (-not $TanpaWeb) { Jalankan 'Build web' { npm run build } }
  Jalankan 'Salin ke Android' { npx cap sync android }
  Set-Location android
  Jalankan 'Build APK' { & "$alat\gradle-9.8.2\bin\gradle.bat" $(if ($Rilis) { 'assembleRelease' } else { 'assembleDebug' }) --console=plain }
  $jenis = if ($Rilis) { 'release' } else { 'debug' }
  $apk = "$app\android\app\build\outputs\apk\$jenis\app-$jenis.apk"
  "APK: $apk ($([math]::Round((Get-Item $apk).Length / 1MB, 1)) MB)"
  if ($Pasang) { Jalankan 'Pasang ke HP' { & "$alat\sdk\platform-tools\adb.exe" install -r $apk } }
} finally {
  # Gradle tetap hidup di belakang setelah selesai, jadi ditutup supaya tidak memakai memori.
  & "$alat\gradle-9.8.2\bin\gradle.bat" --stop | Out-Null
  Pop-Location
}
