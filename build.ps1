param(
    [ValidateSet("Debug", "Release")]
    [string]$Configuration = "Release"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

# Prefer locally installed .NET SDK if present, otherwise fall back to PATH
$localDotnet = Join-Path $env:USERPROFILE ".dotnet\dotnet.exe"
$dotnet = if (Test-Path $localDotnet) { $localDotnet } else { "dotnet" }

Write-Host "==> Building Gojeh UI..." -ForegroundColor Cyan
Push-Location (Join-Path $root "src\ui")
try {
    if (-not (Test-Path "node_modules")) {
        npm install
    }
    npm run build
} finally {
    Pop-Location
}

Write-Host "==> Building Gojeh Host ($Configuration)..." -ForegroundColor Cyan
$csproj = Join-Path $root "src\Gojeh.Host\Gojeh.Host.csproj"
$outDir = Join-Path $root "dist"

if (Test-Path $outDir) {
    Remove-Item $outDir -Recurse -Force
}

& $dotnet build $csproj -c $Configuration -o $outDir
if ($LASTEXITCODE -ne 0) {
    throw "dotnet build failed with exit code $LASTEXITCODE"
}

Write-Host "`nDone! Executable ready at: $outDir\Gojeh.exe" -ForegroundColor Green
