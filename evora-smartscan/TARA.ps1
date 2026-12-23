$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$env:PYTHONUTF8 = '1'
$python = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
if (!(Test-Path -LiteralPath $python)) { throw 'Once KUR.cmd calistirin.' }
& $python -c "import sys; sys.path.insert(0,'engine'); import smartscan; print(smartscan.locate_ocr()); print(smartscan.QR().backend)"
if ($LASTEXITCODE -ne 0) { throw 'QR/OCR motoru hazir degil.' }
$naps = Get-ChildItem "$env:ProgramFiles\NAPS2" -Filter NAPS2.Console.exe -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
if (!$naps) { throw 'NAPS2 bulunamadi.' }
$devices = @(& $naps.FullName --listdevices --driver twain | Where-Object { $_.Trim() })
if ($LASTEXITCODE -ne 0 -or !$devices.Count) { throw 'TWAIN tarayici bulunamadi.' }
for ($i=0; $i -lt $devices.Count; $i++) { Write-Host "[$($i+1)] $($devices[$i])" }
$selected = 1
if ($devices.Count -gt 1) {
  $entry = Read-Host 'Tarayici numarasi'
  if (![int]::TryParse($entry,[ref]$selected) -or $selected -lt 1 -or $selected -gt $devices.Count) { throw 'Gecersiz secim.' }
}
$confirm = Read-Host 'Evraklari yerlestirdin mi? Taramaya baslamak icin E yaz'
if ($confirm -notmatch '^[Ee]$') { Write-Host 'Iptal.'; exit 0 }
New-Item -ItemType Directory -Force scans | Out-Null
$pdf = Join-Path $PSScriptRoot ("scans\SCAN-" + (Get-Date -Format 'yyyyMMdd-HHmmssfff') + ".pdf")
& $naps.FullName -o $pdf --noprofile --driver twain --device $devices[$selected-1] --source feeder --dpi 300 --pagesize a4 --bitdepth gray --verbose
if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $pdf)) { throw 'Tarama basarisiz.' }
& $python engine\smartscan.py $pdf
exit $LASTEXITCODE
