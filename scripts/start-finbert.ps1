$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$venv = Join-Path $root ".venv-finbert"
$python = Join-Path $venv "Scripts\python.exe"
$bundledPython = Join-Path $HOME ".cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"

function Resolve-BasePython {
  if ($env:PYTHON -and (Test-Path $env:PYTHON)) {
    return $env:PYTHON
  }
  if (Test-Path $bundledPython) {
    return $bundledPython
  }
  $cmd = Get-Command python -ErrorAction SilentlyContinue
  if ($cmd) {
    return $cmd.Source
  }
  throw "No Python executable found. Install Python 3.10+ or set PYTHON to python.exe."
}

if (!(Test-Path $python)) {
  $basePython = Resolve-BasePython
  & $basePython -m venv $venv
}

& $python -m pip install --upgrade pip
& $python -m pip install -r (Join-Path $root "requirements-finbert.txt")
& $python -m uvicorn services.finbert_service:app --host 127.0.0.1 --port 8090
