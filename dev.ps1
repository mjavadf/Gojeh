$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$localDotnet = Join-Path $env:USERPROFILE ".dotnet\dotnet.exe"
$dotnet = if (Test-Path $localDotnet) { $localDotnet } else { "dotnet" }

Write-Host "==> Starting Vite dev server (HMR)..." -ForegroundColor Cyan
$vite = Start-Process -FilePath "npm.cmd" -ArgumentList "run", "dev" -WorkingDirectory (Join-Path $root "src\ui") -PassThru

Start-Sleep -Seconds 2

try {
    Write-Host "==> Launching Gojeh Host connected to http://localhost:5173 ..." -ForegroundColor Cyan
    & $dotnet run --project (Join-Path $root "src\Gojeh.Host\Gojeh.Host.csproj") -- --dev
} finally {
    if ($vite -and -not $vite.HasExited) {
        Stop-Process -Id $vite.Id -Force -ErrorAction SilentlyContinue
    }
}
