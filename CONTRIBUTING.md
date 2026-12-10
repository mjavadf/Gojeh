# Contributing to Gojeh

Thanks for your interest in contributing to **Gojeh**!

## Prerequisites (Windows 10/11)

- **Node.js 20+** (`node` / `npm`)
- **.NET 10 SDK** (`dotnet`)
- **Microsoft Edge WebView2 Runtime** (pre-installed on Windows 11 and modern Windows 10)

## Local Development

```powershell
# Hot-reloading Vite UI inside the native Windows WebView2 window
.\dev.ps1

# Full production build into .\dist\Gojeh.exe
.\build.ps1

# Build & launch
.\run.ps1

# Package portable Lite + Standalone release ZIPs into .\release\
.\release.ps1 -Version "1.0.0"
```

## Architecture Overview

- `src/ui/src/engine/` — Pure, wall-clock accurate Pomodoro state machine (`timerEngine.ts`), types, and Web Audio chime synthesizer (`soundEngine.ts`).
- `src/ui/src/bridge/` — Typed JSON message contract between the Web UI and the native C# host (`hostBridge.ts`).
- `src/ui/src/components/` — Modular React components (`TimerRing`, `MiniPill`, `NowPlayingBar`, `SettingsDrawer`, `ResizeHandles`).
- `src/Gojeh.Host/` — Thin .NET 10 WinForms + WebView2 Windows shell (`MainForm.cs`, `TrayManager.cs`, `MediaControlService.cs`, `StorageService.cs`, `StartupManager.cs`).

## Pull Request Guidelines

1. Keep Gojeh **lightweight, minimal, and fast** — avoid heavy dependencies.
2. Make sure `.\build.ps1` succeeds with **0 warnings and 0 errors**.
3. Keep PRs focused on a single feature or fix and describe how you tested it on Windows.
