# Changelog

All notable changes to **Gojeh** are documented in this file.

## [1.3.1] - 2026-12-18

### Added
- **Persistent Timer State Across Restarts & Closures** — Gojeh now atomically saves your active phase, remaining time, progress, and cycle count to `%AppData%\Gojeh\timer.json` on state changes, every second while running, and on app quit / Windows shutdown (`SessionEnding`). When reopened, an in-progress timer resumes **paused** at the exact saved time and phase.
- **Configurable New-Day Timer Reset ("Reset timer on new day")** — choose in **Settings → Timer → Flow & Stats** whether reopening Gojeh after your logical day reset hour starts a fresh Focus session (default) or restores the unfinished timer from the previous day.

## [1.3.0] - 2026-12-15

### Added
- **Built-in Ambient Soundscape (Zero Audio Assets, 100% Offline)** — real-time infinite-stream stereo `AudioWorklet` noise generator with zero looping seams and zero idle CPU when silenced:
  - **Brown (`−6 dB/oct`)**, **Pink (`−3 dB/oct`)**, **White (`0 dB/oct`)**, and **Speech Blocker** (LTASS vocal-band masking curve across `250 Hz – 4 kHz` to blur nearby chatter without ear fatigue).
  - **Multi-Layer Mixer & Tone Control** — blend any combination of noises with per-layer balance sliders, master volume, and a Baxandall **Tone (`Warm ↔ Neutral ↔ Bright`)** slider.
  - **Quick Soundscape Popover & Theme Polish** — accessible from the title bar waveform button (with animated playing bars) and **Settings → Music**, styled across all 5 themes (`Dark`, `Light`, `Aurora`, `Paper`, `Max Focus`).
  - **Focus Sync, Live Preview & Chime Ducking** — choose **Focus only** (auto-fades in on Focus, out on pause/break, with live preview while adjusting) or **Always** (continuous), with automatic volume ducking when completion chimes play.
  - **Quick Toggles** — press **`N`** anytime to toggle ambient soundscape (with HUD toast) or toggle **Ambient Sound** from the Windows system tray menu.

## [1.2.3] - 2026-12-15

### Added
- **Configurable Day Rollover ("New day starts at")** — choose when your logical day resets (`12 AM`–`6 AM`, default `5 AM`) in **Settings → Timer → Flow & Stats**, keeping late-night focus sessions grouped together even across app restarts.

### Fixed
- **Stale Daily Count & Cycle Dots Overnight** — daily Gojeh counts, tray tooltip stats, and cycle dots now automatically refresh when a new day begins (including after PC sleep/wake), while safely deferring rollover if a timer is actively running or paused until it returns to idle.
- **Consistent "Reset today" Cutoff** — clearing today's stats now uses the same configured logical day cutoff as the daily counter.

## [1.2.2] - 2026-12-14

### Improved
- **Authentic Persian Counting Copy** — updated daily counter text to `<x> Gojeh today` (and `(<x> Gojeh)` in Settings) and documented the Persian singular-after-numbers grammar note in `README.md`.

## [1.2.1] - 2026-12-14

### Added
- **Max Focus Theme** — an ultra-minimal, 100% achromatic greyscale theme designed for zero visual distraction: matte charcoal surface, whisper-thin 3px precision progress ring, default monospace numerals, flat architectural controls, grayscale icons/album art, and a matching monochrome taskbar & tray icon.
- **Theme-Cycle HUD Toast (`T`)** — briefly displays the active theme's name in a sleek floating pill on the App Card and a centered frosted badge on the Mini Pill whenever you cycle themes with the `T` shortcut.

### Improved
- **Balanced 3×2 Theme Picker** — `Max Focus` completes a symmetric 6-card grid for App Card, and Mini Pill now features a dedicated **Match App Card** toggle right above the 3×2 theme grid.

## [1.2.0] - 2026-12-14

### Added
- **Two Signature Bespoke Themes — Aurora Glass & Paper Ember**:
  - **Aurora Glass** (*Spatial / Liquid Glass*): Translucent midnight-indigo glass with slow GPU-composited northern-lights ribbons shifting by phase, a hollow transparent ring center, a 2-color gradient progress arc with a glowing leading tip orb, and specular frosted glass controls.
  - **Paper Ember** (*Tactile Craft Stationery*): Warm cream parchment with subtle paper grain, phase-aware minimalist scenery (golden sun & hills on Focus, morning sage mist on Break, twilight crescent moon & stars on Rest), 60 analog clock dial tick marks, warm editorial serif numerals, tactile press-down letterpress buttons, dashed footer rule, and hollow-to-filled ink stamp cycle dots.
- **Visual Theme Swatch Picker & Live Mini Pill Preview**: Redesigned **Settings → Look** (and Onboarding) with visual theme preview cards, compact 2-column Corners & Opacity sliders, and an interactive **Live Mini Pill Preview** showing your exact Mini Pill look in real time.
- **Per-Theme Saved Look Profiles**: Background style, Focus accent, Timer font, Corner radius, and Opacity are now remembered independently for each theme (`Dark`, `Light`, `Aurora`, `Paper`).
- **Focus Accent Swatches, Timer Fonts & Opacity Sliders**: Customize Focus accents (including dynamic **Album Cover Sync**), switch countdown typography (`Default`, `Rounded`, `Mono`), and adjust Card & Mini Pill surface opacity (`55%–100%`) independently while keeping numerals razor-sharp.
- **Auto-Hide Mini Pill Controls**: Optional Zen Mini Pill toggle that smoothly glides buttons away 3 seconds after hover-out and reveals them immediately on hover.

### Improved & Fixed
- **Micro-Interactions & Tactile Polish**: Added a smooth spring-gliding active phase indicator with icons (`Focus`, `Break`, `Rest`), calm celebratory ring ripple + dot pop-in on Focus completion, and crisp icons on all 4 Settings tabs.
- **Theme-Matched Taskbar & Tray Icons**: Live taskbar and system tray progress ring colors now sync dynamically to your active theme and Focus accent (with crisp leaf contrast on green accents).
- **Dark Obsidian & Light Porcelain Refinements**: Added subtle frosted ceramic ring depth to Light Porcelain and refined specular hairlines on Dark Obsidian; pressing `T` now cycles cleanly across all 4 themes.

## [1.1.1] - 2026-12-10

### Improved & Fixed
- **Silky Rounded Corners, Borders & Soft Shadows** — migrated the native host window to a transparent per-pixel alpha WPF + WebView2 composition shell, eliminating jagged edges, deformed 1px borders at large corner radii, and clipped/heavy legacy drop shadows in both Dark and Light themes.
- **Mini Pill Circular Progress Ring** — replaced the bottom edge bar with a crisp clockwise SVG progress ring around the pulsing phase dot that stays visible and clean at every corner radius (including full Capsule).
- **Crisp Multi-Monitor DPI Rendering (`PerMonitorV2`)** — added an explicit `PerMonitorV2` DPI manifest so text and graphics stay razor-sharp when moving Gojeh between displays with different scaling factors.
- **Settings Consistency & Efficiency** — renamed the Mini Pill `Auto` theme option to `System` to match the App Card, and persisted window bounds once on drag completion (`WM_EXITSIZEMOVE`) instead of on every movement frame.

## [1.1.0] - 2026-12-10

### Added
- **Light & System Themes** — chic porcelain-glass Light theme and automatic Windows System theme sync (with matching native Windows 11 DWM border, tray menu theme, and `T` quick-toggle shortcut).
- **4-Tab Settings Drawer** — organized into clean **Timer**, **Look**, **Music**, and **System** tabs with minimal scrolling.
- **Independent App Card & Mini Pill Styling** — customize Theme, Background style (`Phase` / `Blur Cover` / `Cover Color`), and Corner Radius (`0–28px` / full `Capsule`) separately for the App Card and Mini Pill.

### Improved & Fixed
- **Mini Pill Stays Above the Windows Taskbar** — re-asserts topmost Z-order without stealing focus and supports docking/remembering coordinates right over the taskbar.
- **Cleaner Title Bar** — removed redundant minimize button; `×` hides cleanly to the system tray (Quit remains in **Settings → System** and the tray menu).

## [1.0.2] - 2026-12-10

### Fixed & Improved
- **Native Windows 11 Toast Notifications** — upgraded from `ShowBalloonTip` to WinRT `ToastNotificationManager` with crisp phase-colored Gojeh icons (`Focus` coral, `Short Break` mint, `Long Break` indigo) and click-to-focus window activation.
- **Clean Notification App Name** — registered the `Gojeh` AppUserModelID in HKCU (cleaned up on uninstall) so Windows notifications show `[🍅] Gojeh` instead of a raw ID string.

## [1.0.1] - 2026-12-10

### Added
- **Interactive Windows Installer Wizard (`Gojeh-win.msi`)** — replaces surprise one-click auto-install with a standard Windows Installer wizard while keeping Velopack delta updates.
- **First-Launch Setup Wizard** — guided 3-step onboarding card letting new users customize durations (with presets), live-previewed backdrop style, and Spotify/music sync right after installing (also re-openable anytime from Settings).
- **Native Windows Taskbar Progress Bar (`ITaskbarList3`)** — renders a live phase-colored progress fill on the taskbar button (red for Focus, green for Break, amber when Paused), even when pinned.
- **Winget Manifest Generator** (`winget/generate-manifest.ps1`) for submitting Gojeh to `microsoft/winget-pkgs`.

### Fixed
- **Taskbar icon now updates live on installed builds** — decoupled the running window's AppUserModelID from Velopack's static shortcut icon and explicitly dispatches `WM_SETICON` (`ICON_BIG` / `ICON_SMALL`) so the phase-colored tomato + clockwise progress arc animates in the Windows 11 taskbar, not just the system tray.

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
