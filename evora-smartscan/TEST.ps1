param([string]$Pdf)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$env:PYTHONUTF8 = '1'
$python = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
if (!(Test-Path -LiteralPath $python)) { throw 'Once KUR.cmd calistirin.' }
if ([string]::IsNullOrWhiteSpace($Pdf)) {
    $latest = Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'scans') -Filter '*.pdf' -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if (!$latest) { throw 'scans klasorunde PDF bulunamadi.' }
    $Pdf = $latest.FullName
}
if (!(Test-Path -LiteralPath $Pdf -PathType Leaf)) { throw "PDF bulunamadi: $Pdf" }
& $python (Join-Path $PSScriptRoot 'engine\smartscan.py') $Pdf
exit $LASTEXITCODE
