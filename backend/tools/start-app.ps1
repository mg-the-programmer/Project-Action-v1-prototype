param([switch]$Development)

$ErrorActionPreference = 'Stop'
$repository = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$python = Join-Path $repository 'backend\.venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $python)) {
    throw 'Create backend/.venv and install the project first: python -m pip install -e "./backend[dev]"'
}
Set-Location -LiteralPath $repository
if ($Development) {
    & $python backend/tools/start_app.py --development
}
else {
    & $python backend/tools/start_app.py
}
exit $LASTEXITCODE
