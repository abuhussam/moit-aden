# Explicit local inference of one PDF or image; no cloud OCR or automatic report commit.
[CmdletBinding()]
param(
  [Parameter(Mandatory=$true)][string]$File,
  [Parameter(Mandatory=$true)][string]$Scope,
  [Parameter(Mandatory=$true)][ValidateSet('PUBLIC_GAS','PUBLIC_PRICES','PUBLIC_REPORT')][string]$Kind,
  [ValidateSet('CPU','CUDA126')][string]$Mode='CPU',
  [string]$RuntimeRoot=(Join-Path $env:LOCALAPPDATA 'MOIT\LocalAI-v56'),
  [string]$Out
)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$env:PYTHONUTF8='1'
$src=(Get-Item -LiteralPath $File)
if ($src.PSIsContainer -or $src.Length -lt 1 -or $src.Length -gt 28MB) { throw 'Invalid source file size' }
$root=[IO.Path]::GetFullPath($RuntimeRoot)
$python=Join-Path $root ('venv-'+$Mode.ToLowerInvariant()+'\Scripts\python.exe')
$private=Join-Path $root 'private'
if (-not (Test-Path -LiteralPath $python -PathType Leaf) -or -not (Test-Path -LiteralPath $private -PathType Container)) { throw 'Run Install-LocalAI.ps1 -Install first' }
$hash=(Get-FileHash -LiteralPath $src.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
$job='doc-'+$Kind+'-'+$hash
if (-not $Out) {
  $scopeHash=[BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($Scope))).Replace('-','').Substring(0,12)
  $Out=Join-Path $private ($scopeHash+'-'+$job+'.json')
}
$device=if($Mode -eq 'CPU'){'cpu'}else{'gpu:0'}
$db=Join-Path $private 'pilot.db'
$tool=Join-Path $PSScriptRoot 'pilot.py'
& $python $tool run-document --db $db --scope $Scope --job $job --kind $Kind --file $src.FullName --out $Out --device $device
if ($LASTEXITCODE -ne 0) { throw "Local pilot held/failed: exit $LASTEXITCODE" }
Write-Host "JSON ready: $Out"
Write-Host 'Import the exact original and JSON into the matching review screen. Qualification remains HOLD.'
