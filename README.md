<div align="center">

<img src="assets/gojeh-icon.png" alt="Gojeh Icon" width="116" height="116" />

# Gojeh

**A lightweight, chic, music-aware Pomodoro timer for Windows.**

*Gojeh* (گوجه — *tomato* in Persian) is built with a thin **.NET 10 + WPF WebView2** native Windows shell and a modern **React + TypeScript** UI. No Electron bloat, no subscriptions, no accounts.

<sub>*Fun note: In Persian, counted nouns stay singular — so Gojeh tracks **"5 Gojeh today"**, not "5 Gojehs".*</sub>

[![Windows 10 / 11](https://img.shields.io/badge/Windows-10%20%2F%2011-0078D6?style=flat-square&logo=windows)](../../releases)
[![.NET 10](https://img.shields.io/badge/.NET-10-512BD4?style=flat-square&logo=dotnet)](https://dotnet.microsoft.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-34d399?style=flat-square)](LICENSE)
[![Vibe-coded with Antigravity](https://img.shields.io/badge/Vibe--coded%20with-Antigravity-ff5d47?style=flat-square)](https://antigravity.google/)

[Download](#-download) · [Features](#-features) · [Shortcuts](#-keyboard-shortcuts) · [Build from Source](#-build-from-source) · [Roadmap](#-roadmap)

</div>

---

<div align="center">

| Aurora Glass | Paper Ember | Max Focus |
| :---: | :---: | :---: |
| <img src="assets/screenshots/theme-aurora.png" alt="Gojeh Aurora Glass Theme" width="250" /> | <img src="assets/screenshots/theme-paper.png" alt="Gojeh Paper Ember Theme" width="250" /> | <img src="assets/screenshots/theme-maxfocus.png" alt="Gojeh Max Focus Monochrome Theme" width="250" /> |

| Blurred Spotify Cover | Ambient Soundscape | 4-Tab Settings & Themes |
| :---: | :---: | :---: |
| <img src="assets/screenshots/focus-cover.png" alt="Gojeh Focus Card with Blurred Spotify Cover" width="250" /> | <img src="assets/screenshots/soundscape.png" alt="Gojeh Ambient Soundscape Popover" width="250" /> | <img src="assets/screenshots/settings.png" alt="Gojeh Settings & Visual Theme Picker" width="250" /> |

<br />

**Collapsible Always-on-Top Mini Pill**

<img src="assets/screenshots/mini-pill.png" alt="Gojeh Mini Pill Mode with Live Progress Ring" width="220" />

</div>

---

## Why Gojeh?

Windows' built-in timer feels clunky, while most polished Pomodoro apps are either paid subscriptions or heavy Electron wrappers eating hundreds of megabytes just to count down 25 minutes.

**Gojeh** is designed to stay out of your way until you glance at it: silky per-pixel alpha rounded corners, 5 handcrafted themes, built-in zero-loop ambient focus noise, native Spotify control with zero login, and a live theme-matched progress ring right on your taskbar icon.

---

## ✨ Features

### Bespoke Themes & Visual Craft
- **5 Handcrafted Themes + System Auto (`T`)** — Cycle anytime with a sleek floating HUD toast:
  - **Dark Obsidian** & **Light Porcelain** (plus **System** auto-follow)
  - **Aurora Glass** — Translucent midnight-indigo glass with slow northern-lights ribbons, hollow ring center, and a 2-color gradient progress arc with a glowing tip orb.
  - **Paper Ember** — Warm parchment stationery with subtle paper grain, phase-aware minimalist scenery (sun & hills / sage mist / twilight moon), 60 analog clock dial ticks, editorial serif numerals, and letterpress controls.
  - **Max Focus** — 100% achromatic greyscale monochrome with a whisper-thin 3px precision ring, monospace numerals, and matching monochrome taskbar/tray icon.
- **Per-Theme Saved Look Profiles** — Background mode, Focus accent swatch (including live **Album Cover Sync**), timer font (`Default`, `Rounded`, `Mono`), corner radius (`Sharp` to `Capsule`), and surface opacity (`55%–100%`) are remembered independently for every theme.
- **Independent App Card & Mini Pill Look** — Customize the floating **Mini Pill (`M`)** separately from the full card with a **Live Mini Pill Preview** in Settings, circular SVG progress ring, optional **Auto-Hide Controls** until hover, and separate saved position/size.
- **Fluid, Collision-Free Resizing & Inline Edit** — Drag any edge or corner (PerMonitorV2 DPI crisp); right-click `MM:SS` on the Card or Mini Pill to type minutes (`40`, `1.5`) or exact `MM:SS` (`12:30`).

### Built-in Ambient Soundscape & Spotify Sync *(Zero Login, Zero API Keys)*
- **Built-in Ambient Soundscape (`N`)** — Infinite zero-loop stereo `AudioWorklet` noise generator (`0 KB` audio assets, 100% offline, zero idle CPU when silenced):
  - **Brown (`−6 dB/oct`)**, **Pink (`−3 dB/oct`)**, **White (`0 dB/oct`)**, and **Speech Blocker** (LTASS vocal-band masking across `250 Hz – 4 kHz` to blur nearby chatter without ear fatigue).
  - Multi-layer mixing with per-layer balance sliders, a **Warm ↔ Bright Tone** EQ slider, **Focus only** or **Always** playback, live preview while adjusting, automatic chime ducking, and seamless layering underneath Spotify.
- **Native Spotify & Media Sync** — Uses Windows' built-in media session API (GSMTC), working out of the box with **Spotify Free & Premium** (and optionally any Windows media app) to auto-play on Focus and pause on Break.
- **3 Switchable Backdrops & Now-Playing Bar** — Choose **Phase**, **Blur Cover** (live blurred album art), or **Cover Color** (real-time palette extraction), paired with a collapsible Now-Playing bar (`Prev / Play-Pause / Next`).

### Smart Daily Flow & Native Windows Integration
- **Configurable Logical Day Rollover (*"New day starts at"*)** — Choose when your day resets (`12 AM`–`6 AM`, default `5 AM`) so late-night study sessions stay grouped together even across app restarts; automatically refreshes daily stats and cycle dots after sleep/wake without ever interrupting an active timer.
- **Live Theme-Matched Taskbar & Tray Icon** — Your Windows taskbar and system tray icon syncs to your active phase, theme, and Focus accent with a clockwise live progress arc and quick tray toggles (including **Ambient Sound**).
- **Custom Chime Picker** — 4 synthesized Web Audio chimes (**Triad**, **Bell**, **Marimba**, **Minimal**) or bring your own `.mp3`, `.wav`, `.ogg`, `.m4a`, or `.flac` file.
- **Built-in Update Checker (Velopack)** — Automatically checks GitHub Releases on startup (toggleable) with one-click delta updates — never auto-restarts or updates without your permission.
- **Drift-Free & Local-First** — Wall-clock accurate timer, low-memory WebView2 idling in the tray, global hotkeys, Windows Toast notifications, optional launch-at-startup, and 100% local JSON persistence in `%AppData%\Gojeh\`.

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
| In-app | `T` | Cycle Theme (with HUD toast) |
| In-app | `,` | Open / Close Settings |
| In-app | `Esc` | Close Popover / Settings or hide to tray |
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

# Package Velopack MSI, Portable ZIP, Lite ZIP + SHA256SUMS.txt into .\release\
.\release.ps1 -Version "1.3.1"
```

<details>
<summary><strong>Project Architecture</strong></summary>

```text
src/
├── Gojeh.Host/                  # Thin .NET 10 WPF + WebView2CompositionControl native shell
│   ├── MainWindow.cs            # Per-pixel alpha corners, resizing, hotkeys, bridge, low-RAM tray mode
│   ├── TrayManager.cs           # Dynamic theme/accent-matched taskbar & tray progress icon + menu
│   ├── MediaControlService.cs   # Native Windows GSMTC Spotify/media sync + cover palette extractor
│   ├── NotificationService.cs   # Native Windows Toast notifications with rendered phase icons
│   ├── UpdateService.cs         # Velopack GitHub Releases update checker & delta installer
│   ├── StorageService.cs        # Atomic JSON persistence & logical-day stats in %AppData%\Gojeh\
│   └── StartupManager.cs        # Optional HKCU Windows startup registration
└── ui/                          # React + TypeScript + Vite frontend
    └── src/
        ├── engine/              # Wall-clock TimerEngine, AudioWorklet AmbientEngine, Web Audio chimes
        ├── bridge/              # Typed hostBridge (with localStorage fallback for browser preview)
        └── components/          # TimerRing, MiniPill, SoundscapePopover, NowPlayingBar, SettingsDrawer, ThemePicker
```

</details>

---

## 🗺️ Roadmap

- [ ] Focus history & streak heatmap drawer *(completed sessions are already logged locally)*
- [ ] Optional per-session focus intention / mini task list
- [x] Offline synthesized ambient soundscapes *(Brown, Pink, White & Speech Blocker with Tone EQ)*
- [ ] Automatic Windows Focus Assist (Do Not Disturb) during Focus sessions

---

## Privacy

Gojeh collects **zero telemetry** and requires **zero accounts**. All settings, window layouts, custom chimes, and session logs live strictly on your machine under `%AppData%\Gojeh\`. The only optional network request is checking [GitHub Releases](https://github.com/mjavadf/Gojeh/releases) for new versions (which can be disabled anytime under **Settings → System**).

---

<div align="center">

Vibe-coded with ❤️ using **Antigravity** · Released under the [MIT License](LICENSE)

</div>
