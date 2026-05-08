$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$VenvPython = Join-Path $Root ".venv-finbert\Scripts\python.exe"
$Python = if ($env:PYTHON) { $env:PYTHON } elseif (Test-Path $VenvPython) { $VenvPython } else { "python" }
$Range = if ($args.Length -ge 1) { $args[0] } else { "max" }
$Backend = if ($args.Length -ge 2) { $args[1] } else { "auto" }

Set-Location $Root
& $Python ".\scripts\ml_pipeline.py" --range $Range --backend $Backend
