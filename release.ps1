param(
    [string]$Version = "1.0.0",
    [string]$Runtime = "win-x64",
    [string]$RepoUrl = "https://github.com/mjavadf/Gojeh",
    [switch]$SkipUiInstall,
    [switch]$DownloadPreviousForDelta
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

$localDotnet = Join-Path $env:USERPROFILE ".dotnet\dotnet.exe"
$dotnet = if (Test-Path $localDotnet) { $localDotnet } else { "dotnet" }

$csproj = Join-Path $root "src\Gojeh.Host\Gojeh.Host.csproj"
$iconPath = Join-Path $root "src\Gojeh.Host\assets\gojeh.ico"
$releaseRoot = Join-Path $root "release"
$stagingRoot = Join-Path $releaseRoot "_staging"

Write-Host "==> Building Gojeh UI (v$Version)..." -ForegroundColor Cyan
Push-Location (Join-Path $root "src\ui")
try {
    if (-not $SkipUiInstall -and -not (Test-Path "node_modules")) {
        npm ci
    }
    npm run build
} finally {
    Pop-Location
}

if (Test-Path $releaseRoot) {
    Remove-Item $releaseRoot -Recurse -Force
}
New-Item -ItemType Directory -Force -Path $stagingRoot | Out-Null

# Locate or install Velopack CLI (vpk)
$vpkToolsDir = Join-Path $env:USERPROFILE ".dotnet\tools"
$vpkExe = Join-Path $vpkToolsDir "vpk.exe"
$vpk = if (Get-Command vpk -ErrorAction SilentlyContinue) {
    (Get-Command vpk).Source
} elseif (Test-Path $vpkExe) {
    $vpkExe
} else {
    Write-Host "==> Installing Velopack CLI (vpk)..." -ForegroundColor Cyan
    & $dotnet tool install -g vpk | Out-Host
    if (Test-Path $vpkExe) { $vpkExe } else { "vpk" }
}

if ($DownloadPreviousForDelta) {
    Write-Host "==> Checking for previous GitHub release to generate delta patches..." -ForegroundColor Cyan
    try {
        & $vpk download github --repoUrl $RepoUrl --outputDir $releaseRoot | Out-Host
    } catch {
        Write-Host "    No previous release found (normal for v1.0.0) — skipping delta." -ForegroundColor Yellow
    }
}

function Publish-ToStage {
    param(
        [string]$StageName,
        [bool]$SelfContained
    )

    $stageDir = Join-Path $stagingRoot $StageName
    $scArg = if ($SelfContained) { "true" } else { "false" }

    Write-Host "==> Publishing $StageName (SelfContained=$SelfContained)..." -ForegroundColor Cyan
    & $dotnet publish $csproj `
        -c Release `
        -r $Runtime `
        --self-contained $scArg `
        -p:Version=$Version `
        -p:DebugType=none `
        -p:DebugSymbols=false `
        -p:AllowedReferenceRelatedFileExtensions=.none `
        -o $stageDir | Out-Host

    if ($LASTEXITCODE -ne 0) {
        throw "dotnet publish ($StageName) failed with exit code $LASTEXITCODE"
    }

    Get-ChildItem $stageDir -Recurse -Include *.pdb,*.xml -File | Remove-Item -Force -ErrorAction SilentlyContinue
    return $stageDir
}

# 1. Self-contained Velopack Installer + Portable ZIP + Update feed (.nupkg / releases.win.json)
$standaloneStage = Publish-ToStage -StageName "Gojeh-standalone" -SelfContained $true

Write-Host "==> Packing Velopack MSI Wizard, Setup.exe & Portable.zip (v$Version, $Runtime)..." -ForegroundColor Cyan
& $vpk pack `
    --packId Gojeh `
    --packVersion $Version `
    --packTitle "Gojeh" `
    --packAuthors "Javad Farokhi" `
    --runtime $Runtime `
    --packDir $standaloneStage `
    --mainExe "Gojeh.exe" `
    --icon $iconPath `
    --splashProgressColor "#FF5D47" `
    --msi `
    --msiVersion $Version `
    --outputDir $releaseRoot | Out-Host

if ($LASTEXITCODE -ne 0) {
    throw "vpk pack failed with exit code $LASTEXITCODE"
}

# 2. Also build tiny Lite portable ZIP (requires .NET 10 Desktop Runtime)
$liteStage = Publish-ToStage -StageName "Gojeh-lite" -SelfContained $false
$readme = Join-Path $root "README.md"
if (Test-Path $readme) {
    Copy-Item $readme (Join-Path $liteStage "README.md") -Force
}
$liteZip = Join-Path $releaseRoot "Gojeh-v$Version-$Runtime-lite.zip"
Write-Host "==> Compressing Gojeh-v$Version-$Runtime-lite.zip..." -ForegroundColor Cyan
Compress-Archive -Path (Join-Path $liteStage "*") -DestinationPath $liteZip -CompressionLevel Optimal

# Clean up staging directory
Remove-Item $stagingRoot -Recurse -Force

# Generate SHA256SUMS.txt for all downloadable executables, installers & archives
$checksumPath = Join-Path $releaseRoot "SHA256SUMS.txt"
$artifactFiles = Get-ChildItem $releaseRoot -File | Where-Object { $_.Extension -in @('.msi', '.exe', '.zip', '.nupkg') } | Sort-Object Name
$lines = foreach ($file in $artifactFiles) {
    $hash = (Get-FileHash -Path $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  $($file.Name)"
}
Set-Content -Path $checksumPath -Value $lines -Encoding ascii

Write-Host "`nRelease artifacts ready in $releaseRoot :" -ForegroundColor Green
Get-ChildItem $releaseRoot -File | Select-Object Name, @{N='MB';E={[math]::Round($_.Length/1MB,2)}} | Format-Table -AutoSize
