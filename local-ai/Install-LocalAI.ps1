# MOIT v56 isolated local pilot. Explicitly run on the chosen workstation.
[CmdletBinding()]
param([ValidateSet('CPU','CUDA126')][string]$Mode='CPU',
      [string]$RuntimeRoot=(Join-Path $env:LOCALAPPDATA 'MOIT\LocalAI-v56'),
      [switch]$Install)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$env:PYTHONUTF8='1'
$env:PIP_DISABLE_PIP_VERSION_CHECK='1'
if (-not $env:LOCALAPPDATA) { throw 'Windows user profile required' }
$root=[IO.Path]::GetFullPath($RuntimeRoot)
$venv=Join-Path $root ('venv-'+$Mode.ToLowerInvariant())
$python=Join-Path $venv 'Scripts\python.exe'
function Invoke-Checked([string]$Exe,[string[]]$Arguments) {
  & $Exe @Arguments
  if ($LASTEXITCODE -ne 0) { throw "Command failed: exit $LASTEXITCODE" }
}
if (-not $Install) {
  Write-Host 'Read-only readiness; use -Install explicitly to install official packages.'
  Write-Host "Runtime: $root; mode: $Mode"
  if (Test-Path $python) { Invoke-Checked $python @((Join-Path $PSScriptRoot 'pilot.py'),'diagnose','--mode',$Mode) }
  else { Write-Host 'Runtime not installed.' }
  return
}
$launcher=(Get-Command py.exe -ErrorAction Stop).Source
Invoke-Checked $launcher @('-3.11','-c','import sys,platform,struct; assert sys.version_info[:2]==(3,11) and struct.calcsize("P")==8 and platform.machine().lower() in ("amd64","x86_64"), "Python 3.11 x64 required"')
if ($Mode -eq 'CUDA126') {
  $smi=Get-Command nvidia-smi.exe -ErrorAction Stop
  Invoke-Checked $smi.Source @('--query-gpu=name,driver_version,memory.total','--format=csv')
  Write-Host 'CUDA compatibility must be confirmed on this workstation; no driver changes made.'
}
New-Item -ItemType Directory -Path $root -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $root 'private') -Force | Out-Null
if (-not (Test-Path $python)) { Invoke-Checked $launcher @('-3.11','-m','venv',$venv) }
$pkg=if($Mode -eq 'CPU'){'paddlepaddle==3.2.1'}else{'paddlepaddle-gpu==3.2.1'}
$index=if($Mode -eq 'CPU'){'https://www.paddlepaddle.org.cn/packages/stable/cpu/'}else{'https://www.paddlepaddle.org.cn/packages/stable/cu126/'}
# Never silently replace an incompatible package or fall back to a cloud API.
Invoke-Checked $python @('-m','pip','install',$pkg,'--index-url',$index)
Invoke-Checked $python @('-m','pip','install','-r',(Join-Path $PSScriptRoot 'requirements.txt'),'--index-url','https://pypi.org/simple')
Invoke-Checked $python @('-m','pip','check')
Invoke-Checked $python @((Join-Path $PSScriptRoot 'pilot.py'),'diagnose','--mode',$Mode)
Write-Host 'Package setup completed. This is NOT model qualification. No inference or cloud API was invoked.'
Write-Host "Python executable: $python"
Write-Host 'Use private local storage. The first actual inference downloads official model assets.'
