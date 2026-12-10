param(
    [Parameter(Mandatory = $true)]
    [string]$Version,
    [string]$Repo = "mjavadf/Gojeh",
    [string]$OutputDir = ""
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
if ([string]::IsNullOrWhiteSpace($OutputDir)) {
    $OutputDir = Join-Path $root "winget\manifests\m\mjavadf\Gojeh\$Version"
}

$tag = "v$Version"
$installerFile = "Gojeh-win.msi"
$installerUrl = "https://github.com/$Repo/releases/download/$tag/$installerFile"
$sumsUrl = "https://github.com/$Repo/releases/download/$tag/SHA256SUMS.txt"

Write-Host "==> Fetching SHA256SUMS.txt from $sumsUrl ..." -ForegroundColor Cyan
$sums = Invoke-RestMethod -Uri $sumsUrl -Headers @{ "User-Agent" = "Gojeh-Winget-Generator" }
$match = ($sums -split "`r?`n") | Where-Object { $_ -match "\s+$installerFile$" } | Select-Object -First 1

if (-not $match) {
    throw "Could not find SHA-256 entry for $installerFile in $sumsUrl"
}

$sha256 = ($match.Trim() -split "\s+")[0].ToUpperInvariant()
Write-Host "    Found SHA256: $sha256" -ForegroundColor Green

New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null

$versionYaml = @"
# yaml-language-server: `$schema=https://aka.ms/winget-manifest.version.1.6.0.schema.json

PackageIdentifier: mjavadf.Gojeh
PackageVersion: $Version
DefaultLocale: en-US
ManifestType: version
ManifestVersion: 1.6.0
"@

$installerYaml = @"
# yaml-language-server: `$schema=https://aka.ms/winget-manifest.installer.1.6.0.schema.json

PackageIdentifier: mjavadf.Gojeh
PackageVersion: $Version
InstallerLocale: en-US
MinimumOSVersion: 10.0.19041.0
InstallerType: msi
UpgradeBehavior: install
Installers:
- Architecture: x64
  InstallerUrl: $installerUrl
  InstallerSha256: $sha256
ManifestType: installer
ManifestVersion: 1.6.0
"@

$localeYaml = @"
# yaml-language-server: `$schema=https://aka.ms/winget-manifest.defaultLocale.1.6.0.schema.json

PackageIdentifier: mjavadf.Gojeh
PackageVersion: $Version
PackageLocale: en-US
Publisher: Javad Farokhi
PublisherUrl: https://github.com/mjavadf
PublisherSupportUrl: https://github.com/$Repo/issues
PackageName: Gojeh
PackageUrl: https://github.com/$Repo
License: MIT
LicenseUrl: https://github.com/$Repo/blob/main/LICENSE
ShortDescription: A lightweight, chic, music-aware Pomodoro timer for Windows.
Description: >-
  Gojeh is a lightweight, dark-glass Pomodoro timer for Windows built with .NET 10
  and WebView2. Features include an always-on-top Mini Pill mode, native zero-setup
  Spotify and Windows media sync, blurred album cover backdrops, a live phase-colored
  taskbar and tray progress icon, and customizable chimes.
Tags:
- pomodoro
- timer
- productivity
- focus
- spotify
ReleaseNotesUrl: https://github.com/$Repo/releases/tag/$tag
ManifestType: defaultLocale
ManifestVersion: 1.6.0
"@

Set-Content -Path (Join-Path $OutputDir "mjavadf.Gojeh.yaml") -Value $versionYaml -Encoding utf8
Set-Content -Path (Join-Path $OutputDir "mjavadf.Gojeh.installer.yaml") -Value $installerYaml -Encoding utf8
Set-Content -Path (Join-Path $OutputDir "mjavadf.Gojeh.locale.en-US.yaml") -Value $localeYaml -Encoding utf8

Write-Host "==> Validating manifests with winget..." -ForegroundColor Cyan
winget validate --manifest $OutputDir
Write-Host "`nWinget manifests generated in: $OutputDir" -ForegroundColor Green
