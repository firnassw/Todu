# Merender semua batu 3D, mengubahnya jadi WebP, lalu menyalinnya ke app. Perlu Blender 5.3 dan ffmpeg.
# Pakai: batu3d.ps1 [-Kerja besar,malam,kecil,jalan,jalan-malam,mini,model,cahaya,cahaya-malam] [-Mentah <folder PNG sementara>]
param([string[]]$Kerja = @('besar', 'malam', 'kecil', 'jalan', 'jalan-malam', 'mini', 'model', 'cahaya', 'cahaya-malam'), [string]$Mentah = "$env:TEMP\todu-batu3d")
$blender = 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'; $akar = (Resolve-Path "$PSScriptRoot\..\..\..").Path
$simpan = "$akar\desain\aset-todu\batu3d"; $app = "$akar\app\src\aset\batu3d"; New-Item -ItemType Directory -Force $Mentah, $simpan, $app | Out-Null
foreach ($k in $Kerja -split ',') {
  $mulai = Get-Date
  & $blender --background --factory-startup --python "$PSScriptRoot\batu3d.py" -- $Mentah $k 2>&1 | ForEach-Object { "$_" } | Select-String 'Error|Traceback|File "' | ForEach-Object Line
  "$k selesai, $([math]::Round(((Get-Date) - $mulai).TotalSeconds)) detik"
}
# Letak batunya di dalam gambar, supaya bisa dipotong pas di tepinya.
function Read-Tepi([string]$berkas) { ((cmd /c "ffmpeg -hide_banner -loop 1 -t 1 -i `"$berkas`" -vf `"alphaextract,cropdetect=limit=24:round=2:reset=0`" -f null - 2>&1") | Select-String 'crop=' | Select-Object -Last 1).Line.Split(' ')[-1] }
# Semua ikon mini memakai potongan yang sama, supaya batu, centang, dan cekungannya tepat bertumpuk.
$tepiMini = if (Test-Path "$Mentah\mini-hijau.png") { Read-Tepi "$Mentah\mini-hijau.png" } else { 'null' }
foreach ($f in Get-ChildItem "$Mentah\*.png" | Where-Object Name -notlike 'cahaya-*') {
  $mutu = if ($f.Name -match '^(kecil|mini|tumpuk)-') { 90 } else { 84 }
  # Batu jalan dipotong pas di tepinya, karena di app ditarik mengikuti ukuran tiap batu di gambar latar.
  $saring = if ($f.Name -like '*jalan-*') { Read-Tepi $f.FullName } elseif ($f.Name -like 'mini-*') { $tepiMini } else { 'null' }
  ffmpeg -hide_banner -loglevel error -y -i $f.FullName -vf $saring -c:v libwebp -quality $mutu -compression_level 6 "$simpan\$($f.BaseName).webp"
  Copy-Item "$simpan\$($f.BaseName).webp" $app -Force
}
# Model dan peta cahayanya untuk batu yang bisa menoleh. Tiga peta dijajarkan jadi satu gambar.
foreach ($m in Get-ChildItem "$Mentah\model.*") { Copy-Item $m.FullName $simpan -Force; Copy-Item $m.FullName $app -Force }
foreach ($w in '', 'malam-') {
  if (-not (Test-Path "$Mentah\cahaya-${w}tinta.png")) { continue }
  $tiga = 'dasar', 'kilau', 'tinta' | ForEach-Object { '-i', "$Mentah\cahaya-$w$_.png" }
  ffmpeg -hide_banner -loglevel error -y @tiga -filter_complex '[0][1][2]hstack=inputs=3,premultiply=inplace=1,format=rgb24' -c:v libwebp -quality 96 -compression_level 6 "$simpan\${w}cahaya.webp"
  Copy-Item "$simpan\${w}cahaya.webp" $app -Force
}
"$((Get-ChildItem "$app\*.webp").Count) gambar, $([math]::Round((Get-ChildItem "$app\*.webp" | Measure-Object Length -Sum).Sum / 1KB)) KB"
