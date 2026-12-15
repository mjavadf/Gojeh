<div align="center">

<img src="assets/gojeh-icon.png" alt="Gojeh Icon" width="116" height="116" />

# Gojeh

**A lightweight, chic, music-aware Pomodoro timer for Windows.**

*Gojeh* (گوجه — *tomato* in Persian) is built with a thin **.NET 10 + WebView2** native Windows shell and a modern **React + TypeScript** UI. No Electron bloat, no subscriptions, no accounts.

<sub>*Fun note: In Persian, counted nouns stay singular — so Gojeh tracks **"5 Gojeh today"**, not "5 Gojehs".*</sub>

[![Windows 10 / 11](https://img.shields.io/badge/Windows-10%20%2F%2011-0078D6?style=flat-square&logo=windows)](../../releases)
[![.NET 10](https://img.shields.io/badge/.NET-10-512BD4?style=flat-square&logo=dotnet)](https://dotnet.microsoft.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-34d399?style=flat-square)](LICENSE)
[![Vibe-coded with Antigravity](https://img.shields.io/badge/Vibe--coded%20with-Antigravity-ff5d47?style=flat-square)](https://antigravity.google/)

[Download](#-download) · [Features](#-features) · [Shortcuts](#-keyboard-shortcuts) · [Build from Source](#-build-from-source) · [Roadmap](#-roadmap)

</div>

---

<div align="center">

| Blurred Spotify Cover | Phase Glow | Settings & Music Sync |
| :---: | :---: | :---: |
| <img src="assets/screenshots/focus-cover.png" alt="Gojeh Focus Card with Blurred Spotify Cover" width="250" /> | <img src="assets/screenshots/focus-phase.png" alt="Gojeh Focus Card with Phase Glow" width="250" /> | <img src="assets/screenshots/settings.png" alt="Gojeh Settings Drawer" width="250" /> |

<br />

**Collapsible Always-on-Top Mini Pill**

<img src="assets/screenshots/mini-pill.png" alt="Gojeh Mini Pill Mode" width="215" />

</div>

---

## Why Gojeh?

Windows' built-in timer feels clunky, while most polished Pomodoro apps are either paid subscriptions or heavy Electron wrappers eating hundreds of megabytes just to count down 25 minutes.

**Gojeh** is designed to stay out of your way until you glance at it: crisp Windows 11 rounded chrome, a subtle focus heartbeat, native Spotify control with zero login, and a live progress ring right on your taskbar icon.

---

## ✨ Features

### Design & Flow
- **Dark, Light & System Themes (`T`)** — Switch between obsidian dark glass, porcelain light glass, or automatic Windows System theme — with matching native DWM chrome and tray menu.
- **Independent App Card & Mini Pill Look** — Customize theme, backdrop, and corner radius (`Sharp` to `Capsule`) separately for the main card and the floating Mini Pill.
- **Phase-Tinted Atmosphere & Heartbeat** — Distinct mood hues for **Focus** (warm coral), **Short Break** (sage mint), and **Long Break** (twilight indigo) with a gentle, non-distracting breathing pulse while running.
- **Always-on-Top Mini Pill (`M`)** — Collapses into a tiny floating corner/taskbar widget that stays above the Windows taskbar without stealing focus and remembers its own screen coordinates and size separately from the full card.
- **Fluid, Collision-Free Resizing** — Drag any edge or corner; container-aware typography and SVG geometry scale cleanly at every size.
- **Right-Click Inline Time Edit** — Right-click the `MM:SS` readout (Card or Mini Pill) to type minutes (`40`, `1.5`) or exact `MM:SS` (`12:30`) — saved automatically.

### Music & Atmosphere *(Zero Login, Zero API Keys)*
- **Built-in Ambient Soundscape (`N`)** — Infinite zero-loop stereo **Brown**, **Pink**, **White**, and **Speech Blocker** (vocal-band chatter masker) synthesized in real time via Web Audio (`0 KB` audio assets), with multi-layer mixing, a **Warm ↔ Bright Tone** slider, Focus-only or continuous playback, chime ducking, and seamless layering underneath Spotify.
- **Native Spotify & Media Sync** — Uses Windows' built-in media session API (GSMTC), working out of the box with **Spotify Free & Premium** (and optionally any Windows media app):
  - Automatically plays music when Focus starts and pauses when Focus pauses or finishes.
- **3 Switchable Backdrops** — Choose between **Phase**, **Blur Cover** (live blurred album art), or **Cover Color** (vibrant palette extracted in real time from the current track).
- **Collapsible Now-Playing Bar** — Shows album art, track title/artist, and `Prev / Play-Pause / Next` buttons, or tucks into a tiny whisper pill with one click.

### Native Windows Craft
- **Live Dynamic Taskbar & Tray Icon** — Your Windows taskbar and system tray icon shifts color by phase and fills a clockwise progress arc in sync with the timer.
- **Custom Chime Picker** — 4 synthesized Web Audio chimes (**Triad**, **Bell**, **Marimba**, **Minimal**) or bring your own `.mp3`, `.wav`, `.ogg`, `.m4a`, or `.flac` file.
- **Built-in Update Checker (Velopack)** — Automatically checks GitHub Releases on startup (toggleable) and lets you apply tiny binary delta updates with one click — never auto-restarts or updates without your permission.
- **Drift-Free & Local-First** — Wall-clock accurate timer (no throttling drift while hidden in the tray), automatic low-memory WebView2 idling in the tray, global hotkeys, Windows notifications, optional launch-at-startup, and 100% local JSON persistence in `%AppData%\Gojeh\`.

---

## 📦 Download

Download the latest version from **[GitHub Releases](https://github.com/mjavadf/Gojeh/releases)**:

| Package | Size | Recommended For |
| :--- | :---: | :--- |
| **`Gojeh-win.msi`** *(Recommended)* | ~60 MB | **Most users** — interactive Windows Installer wizard (no surprise auto-install), Start Menu & Desktop shortcuts, clean Uninstall, and tiny in-app delta updates. |
| **`Gojeh-win-Portable.zip`** | ~59 MB | **Portable standalone** — unzip and run anywhere with zero prerequisites. |
| **`Gojeh-vX.Y.Z-win-x64-lite.zip`** | ~7 MB | **Smallest download** — portable build requiring [.NET 10 Desktop Runtime](https://dotnet.microsoft.com/en-us/download/dotnet/10.0). |

> [!NOTE]
> **Windows SmartScreen:** Because Gojeh is an unsigned open-source app, Windows may display *"Windows protected your PC"* on first launch. Click **More info → Run anyway**, verify the archive hash against `SHA256SUMS.txt`, or build it yourself from source below.

---

## ⌨️ Keyboard Shortcuts

| Context | Shortcut | Action |
| :--- | :--- | :--- |
| **Global** *(from any app)* | `Ctrl + Alt + P` | Start / Pause timer |
| **Global** *(from any app)* | `Ctrl + Alt + G` | Show / Hide Gojeh |
| In-app | `Space` | Start / Pause |
| In-app | `R` / `S` | Reset / Skip phase |
| In-app | `M` | Toggle Mini Pill / Full Card |
| In-app | `P` | Toggle Always on Top |
| In-app | `N` | Toggle Ambient Soundscape |
| In-app | `T` | Cycle Theme |
| In-app | `,` | Open / Close Settings |
| In-app | `Esc` | Close Settings or hide to tray |
| In-app | **Right-click `MM:SS`** | Edit duration inline (persisted) |

---

## 🛠️ Build from Source

**Prerequisites:** Windows 10/11, [Node.js 20+](https://nodejs.org/), and [.NET 10 SDK](https://dotnet.microsoft.com/en-us/download/dotnet/10.0).

```powershell
# Build UI + Windows executable into .\dist\Gojeh.exe
.\build.ps1

# Launch Gojeh
.\run.ps1

# Live hot-reload dev mode (Vite HMR inside the native WebView2 window)
.\dev.ps1

# Package Lite + Standalone release ZIPs + SHA256SUMS.txt into .\release\
.\release.ps1 -Version "1.0.0"
```

<details>
<summary><strong>Project Architecture</strong></summary>

```text
src/
├── Gojeh.Host/                  # Thin .NET 10 WinForms + WebView2 native shell
│   ├── MainForm.cs              # Borderless DWM chrome, resizing, hotkeys, bridge, low-RAM tray mode
│   ├── TrayManager.cs           # Dynamic phase-colored & clockwise-progress taskbar/tray icon
│   ├── MediaControlService.cs   # Native Windows GSMTC Spotify/media sync + cover palette extractor
│   ├── StorageService.cs        # Atomic JSON persistence in %AppData%\Gojeh\
│   └── StartupManager.cs        # Optional HKCU Windows startup registration
└── ui/                          # React + TypeScript + Vite frontend
    └── src/
        ├── engine/              # Wall-clock TimerEngine state machine + Web Audio soundEngine
        ├── bridge/              # Typed hostBridge (with localStorage fallback for browser preview)
        └── components/          # TimerRing, MiniPill, NowPlayingBar, SettingsDrawer, ResizeHandles
```

</details>

---

## 🗺️ Roadmap

- [ ] Focus history & streak heatmap drawer *(completed sessions are already logged locally)*
- [ ] Optional per-session focus intention / mini task list
- [ ] Offline synthesized ambient soundscapes *(brown noise, soft rain)*
- [ ] Automatic Windows Focus Assist (Do Not Disturb) during Focus sessions

---

## Privacy

Gojeh collects **zero telemetry** and requires **zero accounts**. All settings, window layouts, custom chimes, and session logs live strictly on your machine under `%AppData%\Gojeh\`. The only optional network request is checking [GitHub Releases](https://github.com/mjavadf/Gojeh/releases) for new versions (which can be disabled anytime under **Settings → Updates**).

---

<div align="center">

Vibe-coded with ❤️ using **Antigravity** · Released under the [MIT License](LICENSE)

</div>
