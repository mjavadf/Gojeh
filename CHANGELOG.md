# Changelog

All notable changes to **Gojeh** are documented in this file.

## [1.0.0] - 2026-12-10

### Added
- **Floating Dark-Glass Pomodoro Card** with phase-aware ambient glow and subtle focus heartbeat (`Focus`, `Short Break`, `Long Break`).
- **Collapsible Always-on-Top Mini Pill** (`M`) with independent remembered screen position and dimensions.
- **Native Borderless Resizing** across all 8 edges and corners with container-aware fluid scaling (zero layout collisions).
- **Right-Click Inline Time Editing** — right-click timer numbers in Card or Mini Pill mode to type minutes (`40`, `1.5`) or `MM:SS` (`12:30`), persisted automatically.
- **Spotify & Windows Media Sync (Zero Setup)** via Windows GSMTC:
  - Auto-play music when Focus starts, auto-pause on pause/break/completion.
  - **3 Backdrop Styles**: Phase Glow, Blurred Album Cover, and Cover Color Sync (real-time track updates).
  - **Collapsible Now-Playing Bar** with album art, track info, and Play/Pause/Prev/Next controls.
- **Live Dynamic Taskbar & System Tray Icon** — flat 2D tomato + circular progress arc filling clockwise in sync with the timer and tinted by phase.
- **Custom Chime Picker** — 4 synthesized Web Audio presets (`Triad`, `Bell`, `Marimba`, `Minimal`) plus custom `.mp3`/`.wav`/`.ogg`/`.m4a`/`.flac` file support.
- **Velopack Installer & In-App Update Checker** — 2-second Windows installer (`Gojeh-win-Setup.exe`) with Start Menu shortcut, clean uninstall, automatic startup update check (toggleable), and manual one-click delta updates via GitHub Releases (`mjavadf/Gojeh`).
- **Local Persistence & System Integration** — `%AppData%\Gojeh\` JSON storage, today's stats reset, Windows notifications, global hotkeys (`Ctrl+Alt+P`, `Ctrl+Alt+G`), optional launch at startup, and low-memory tray idling.
