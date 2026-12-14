import React, { useEffect, useState } from 'react';
import {
  ACCENT_SWATCHES,
  ChimePreset,
  GojehSettings,
  MediaStatus,
  TimerFont,
  UpdateState,
} from '../engine/types';
import { ClockIcon, CloseIcon, MusicNoteIcon, PaletteIcon, SlidersIcon } from './Icons';
import { CardThemePicker, PillThemePicker } from './ThemePicker';

interface SettingsDrawerProps {
  open: boolean;
  settings: GojehSettings;
  todayCount: number;
  mediaStatus: MediaStatus | null;
  updateState: UpdateState;
  hasCustomChime: boolean;
  onChange: (patch: Partial<GojehSettings>) => void;
  onRefreshMediaStatus: () => void;
  onPickCustomChime: () => void;
  onTestSound: (presetOverride?: ChimePreset) => void;
  onResetTodayStats: () => void;
  onCheckUpdates: () => void;
  onInstallUpdate: () => void;
  onOpenReleasePage: () => void;
  onOpenOnboarding: () => void;
  onQuit: () => void;
  onClose: () => void;
}

type SettingsTab = 'timer' | 'look' | 'music' | 'system';
type LookTarget = 'card' | 'pill';

const TABS: { id: SettingsTab; label: string }[] = [
  { id: 'timer', label: 'Timer' },
  { id: 'look', label: 'Look' },
  { id: 'music', label: 'Music' },
  { id: 'system', label: 'System' },
];

const CHIME_PRESETS: { id: ChimePreset; label: string }[] = [
  { id: 'triad', label: 'Triad' },
  { id: 'bell', label: 'Bell' },
  { id: 'marimba', label: 'Marimba' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'custom', label: 'Custom' },
];

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  settings,
  todayCount,
  mediaStatus,
  updateState,
  hasCustomChime,
  onChange,
  onRefreshMediaStatus,
  onPickCustomChime,
  onTestSound,
  onResetTodayStats,
  onCheckUpdates,
  onInstallUpdate,
  onOpenReleasePage,
  onOpenOnboarding,
  onQuit,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('timer');
  const [lookTarget, setLookTarget] = useState<LookTarget>('card');
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!confirmReset) return;
    const t = window.setTimeout(() => setConfirmReset(false), 3200);
    return () => window.clearTimeout(t);
  }, [confirmReset]);

  useEffect(() => {
    if (!open) setConfirmReset(false);
  }, [open]);

  if (!open) return null;

  const clampNum = (value: string, min: number, max: number, fallback: number) => {
    const parsed = parseInt(value, 10);
    if (Number.isNaN(parsed)) return fallback;
    return Math.min(max, Math.max(min, parsed));
  };

  const handleResetClick = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    onResetTodayStats();
    setConfirmReset(false);
  };

  const hasUpdateAvailable = updateState.status === 'available';

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()} aria-label="Settings">
        <div className="drawer-header">
          <h2>Settings</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close settings">
            <CloseIcon size={14} />
          </button>
        </div>

        <nav className="settings-tabs" aria-label="Settings sections">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`settings-tab ${activeTab === tab.id ? 'is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span className="settings-tab-icon" aria-hidden="true">
                {tab.id === 'timer' && <ClockIcon size={12} />}
                {tab.id === 'look' && <PaletteIcon size={12} />}
                {tab.id === 'music' && <MusicNoteIcon size={12} />}
                {tab.id === 'system' && <SlidersIcon size={12} />}
              </span>
              <span>{tab.label}</span>
              {tab.id === 'system' && hasUpdateAvailable && (
                <span className="tab-badge-dot" aria-hidden="true" />
              )}
            </button>
          ))}
        </nav>

        <div className="drawer-body">
          {activeTab === 'timer' && (
            <>
              <section className="setting-group">
                <h3 className="group-label">Durations (minutes)</h3>
                <div className="duration-grid">
                  <label className="num-field">
                    <span>Focus</span>
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={settings.focusMinutes}
                      onChange={(e) => {
                        const mins = clampNum(e.target.value, 1, 180, settings.focusMinutes);
                        onChange({
                          focusMinutes: mins,
                          focusDurationSeconds: mins * 60,
                        });
                      }}
                    />
                  </label>

                  <label className="num-field">
                    <span>Short</span>
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={settings.shortBreakMinutes}
                      onChange={(e) => {
                        const mins = clampNum(
                          e.target.value,
                          1,
                          180,
                          settings.shortBreakMinutes,
                        );
                        onChange({
                          shortBreakMinutes: mins,
                          shortBreakDurationSeconds: mins * 60,
                        });
                      }}
                    />
                  </label>

                  <label className="num-field">
                    <span>Long</span>
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={settings.longBreakMinutes}
                      onChange={(e) => {
                        const mins = clampNum(
                          e.target.value,
                          1,
                          180,
                          settings.longBreakMinutes,
                        );
                        onChange({
                          longBreakMinutes: mins,
                          longBreakDurationSeconds: mins * 60,
                        });
                      }}
                    />
                  </label>
                </div>

                <div className="setting-row">
                  <span>Long break after</span>
                  <div className="stepper">
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          longBreakInterval: Math.max(2, settings.longBreakInterval - 1),
                        })
                      }
                    >
                      −
                    </button>
                    <span>{settings.longBreakInterval}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          longBreakInterval: Math.min(8, settings.longBreakInterval + 1),
                        })
                      }
                    >
                      +
                    </button>
                  </div>
                </div>
              </section>

              <section className="setting-group">
                <h3 className="group-label">Flow &amp; Stats</h3>

                <label className="toggle-row">
                  <span>Auto-start breaks</span>
                  <input
                    type="checkbox"
                    checked={settings.autoStartBreaks}
                    onChange={(e) => onChange({ autoStartBreaks: e.target.checked })}
                  />
                </label>

                <label className="toggle-row">
                  <span>Auto-start focus</span>
                  <input
                    type="checkbox"
                    checked={settings.autoStartFocus}
                    onChange={(e) => onChange({ autoStartFocus: e.target.checked })}
                  />
                </label>

                <div className="setting-row">
                  <span>
                    Today&apos;s stats{' '}
                    <span className="muted-inline">({todayCount} gojehs)</span>
                  </span>
                  <button
                    type="button"
                    className={`chip-btn ${confirmReset ? 'chip-btn-danger' : ''}`}
                    onClick={handleResetClick}
                    disabled={todayCount === 0}
                  >
                    {confirmReset ? 'Confirm reset' : 'Reset today'}
                  </button>
                </div>
              </section>
            </>
          )}

          {activeTab === 'look' && (
            <section className="setting-group">
              <div className="segmented segmented-two">
                <button
                  type="button"
                  className={lookTarget === 'card' ? 'is-active' : ''}
                  onClick={() => setLookTarget('card')}
                >
                  App Card
                </button>
                <button
                  type="button"
                  className={lookTarget === 'pill' ? 'is-active' : ''}
                  onClick={() => setLookTarget('pill')}
                >
                  Mini Pill
                </button>
              </div>

              {lookTarget === 'card' ? (
                <>
                  <div className="setting-col">
                    <span className="sub-label">Card theme</span>
                    <CardThemePicker
                      value={settings.theme}
                      onChange={(theme) => onChange({ theme })}
                    />
                  </div>

                  <div className="setting-col">
                    <span className="sub-label">Card background</span>
                    <div className="segmented segmented-full">
                      <button
                        type="button"
                        className={settings.backgroundMode === 'phase' ? 'is-active' : ''}
                        onClick={() => onChange({ backgroundMode: 'phase' })}
                      >
                        Phase
                      </button>
                      <button
                        type="button"
                        className={settings.backgroundMode === 'blurredCover' ? 'is-active' : ''}
                        onClick={() => onChange({ backgroundMode: 'blurredCover' })}
                      >
                        Blur Cover
                      </button>
                      <button
                        type="button"
                        className={settings.backgroundMode === 'coverColor' ? 'is-active' : ''}
                        onClick={() => onChange({ backgroundMode: 'coverColor' })}
                      >
                        Cover Color
                      </button>
                    </div>
                  </div>

                  <div className="setting-col">
                    <span className="sub-label">Focus accent</span>
                    <div className="accent-swatches" role="radiogroup" aria-label="Focus accent color">
                      {ACCENT_SWATCHES.map((swatch) => {
                        const active = (settings.accentPreset ?? 'theme') === swatch.id;
                        const isSpecial = swatch.id === 'theme' || swatch.id === 'cover';
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            aria-label={swatch.label}
                            title={swatch.label}
                            className={`accent-swatch ${active ? 'is-active' : ''} ${
                              isSpecial ? `accent-swatch-${swatch.id}` : ''
                            }`}
                            style={swatch.hex ? { background: swatch.hex } : undefined}
                            onClick={() => onChange({ accentPreset: swatch.id })}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div className="setting-col">
                    <span className="sub-label">Timer font</span>
                    <div className="segmented segmented-full">
                      {(
                        [
                          { id: 'sans', label: 'Modern' },
                          { id: 'rounded', label: 'Rounded' },
                          { id: 'mono', label: 'Mono' },
                        ] as { id: TimerFont; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className={(settings.timerFont ?? 'sans') === opt.id ? 'is-active' : ''}
                          onClick={() => onChange({ timerFont: opt.id })}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="radius-control">
                    <div className="radius-label-row">
                      <span>Card corner radius</span>
                      <span className="radius-value">
                        {settings.cardBorderRadius === 0
                          ? 'Sharp'
                          : `${settings.cardBorderRadius}px`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={28}
                      step={2}
                      value={settings.cardBorderRadius}
                      onChange={(e) =>
                        onChange({ cardBorderRadius: parseInt(e.target.value, 10) })
                      }
                      aria-label="App corner radius"
                    />
                  </div>

                  <div className="radius-control">
                    <div className="radius-label-row">
                      <span>Card opacity</span>
                      <span className="radius-value">{settings.cardOpacity ?? 100}%</span>
                    </div>
                    <input
                      type="range"
                      min={55}
                      max={100}
                      step={5}
                      value={settings.cardOpacity ?? 100}
                      onChange={(e) =>
                        onChange({ cardOpacity: parseInt(e.target.value, 10) })
                      }
                      aria-label="App card opacity"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="setting-col">
                    <span className="sub-label">Pill theme</span>
                    <PillThemePicker
                      value={settings.pillTheme}
                      onChange={(pillTheme) => onChange({ pillTheme })}
                    />
                  </div>

                  <div className="setting-col">
                    <span className="sub-label">Pill background</span>
                    <div className="segmented segmented-four">
                      <button
                        type="button"
                        className={settings.pillBackgroundMode === 'match' ? 'is-active' : ''}
                        onClick={() => onChange({ pillBackgroundMode: 'match' })}
                      >
                        Match
                      </button>
                      <button
                        type="button"
                        className={settings.pillBackgroundMode === 'phase' ? 'is-active' : ''}
                        onClick={() => onChange({ pillBackgroundMode: 'phase' })}
                      >
                        Phase
                      </button>
                      <button
                        type="button"
                        className={
                          settings.pillBackgroundMode === 'blurredCover' ? 'is-active' : ''
                        }
                        onClick={() => onChange({ pillBackgroundMode: 'blurredCover' })}
                      >
                        Blur
                      </button>
                      <button
                        type="button"
                        className={
                          settings.pillBackgroundMode === 'coverColor' ? 'is-active' : ''
                        }
                        onClick={() => onChange({ pillBackgroundMode: 'coverColor' })}
                      >
                        Color
                      </button>
                    </div>
                  </div>

                  <div className="radius-control">
                    <div className="radius-label-row">
                      <span>Pill corner radius</span>
                      <span className="radius-value">
                        {settings.pillBorderRadius === 0
                          ? 'Sharp'
                          : settings.pillBorderRadius >= 22
                            ? 'Capsule'
                            : `${settings.pillBorderRadius}px`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={28}
                      step={2}
                      value={settings.pillBorderRadius}
                      onChange={(e) =>
                        onChange({ pillBorderRadius: parseInt(e.target.value, 10) })
                      }
                      aria-label="Mini pill corner radius"
                    />
                  </div>

                  <div className="radius-control">
                    <div className="radius-label-row">
                      <span>Pill opacity</span>
                      <span className="radius-value">{settings.pillOpacity ?? 100}%</span>
                    </div>
                    <input
                      type="range"
                      min={55}
                      max={100}
                      step={5}
                      value={settings.pillOpacity ?? 100}
                      onChange={(e) =>
                        onChange({ pillOpacity: parseInt(e.target.value, 10) })
                      }
                      aria-label="Mini pill opacity"
                    />
                  </div>

                  <p className="look-tip">
                    Tip: Lower Pill opacity or pick <strong>Aurora</strong> to let your desktop
                    peek softly through the floating timer.
                  </p>
                </>
              )}
            </section>
          )}

          {activeTab === 'music' && (
            <section className="setting-group">
              <h3 className="group-label">Spotify &amp; Media Sync</h3>

              <label className="toggle-row">
                <span>Play on Focus, pause on break</span>
                <input
                  type="checkbox"
                  checked={settings.mediaAutoControl}
                  onChange={(e) => onChange({ mediaAutoControl: e.target.checked })}
                />
              </label>

              <label className="toggle-row">
                <span>Show Now Playing bar</span>
                <input
                  type="checkbox"
                  checked={settings.showNowPlaying}
                  onChange={(e) => onChange({ showNowPlaying: e.target.checked })}
                />
              </label>

              <div className="setting-row">
                <span>Player</span>
                <div className="segmented">
                  <button
                    type="button"
                    className={settings.mediaTarget === 'spotify' ? 'is-active' : ''}
                    onClick={() => onChange({ mediaTarget: 'spotify' })}
                  >
                    Spotify
                  </button>
                  <button
                    type="button"
                    className={settings.mediaTarget === 'any' ? 'is-active' : ''}
                    onClick={() => onChange({ mediaTarget: 'any' })}
                  >
                    Any app
                  </button>
                </div>
              </div>

              <div className="media-status-pill">
                {mediaStatus?.detected && mediaStatus.thumbnailDataUrl ? (
                  <img
                    src={mediaStatus.thumbnailDataUrl}
                    alt=""
                    className="media-status-thumb"
                  />
                ) : (
                  <span
                    className={`media-status-dot ${mediaStatus?.detected ? 'is-connected' : ''}`}
                  />
                )}
                <span className="media-status-text">
                  {mediaStatus?.detected
                    ? mediaStatus.track
                      ? `${mediaStatus.appName ?? 'Spotify'} · ${mediaStatus.track}`
                      : `${mediaStatus.appName ?? 'Spotify'} ready`
                    : settings.mediaTarget === 'spotify'
                      ? 'Open Spotify desktop to sync'
                      : 'No active Windows media session'}
                </span>
                <button
                  type="button"
                  className="chip-btn"
                  onClick={onRefreshMediaStatus}
                  title="Refresh media session status"
                >
                  Check
                </button>
              </div>
            </section>
          )}

          {activeTab === 'system' && (
            <>
              <section className="setting-group">
                <h3 className="group-label">Alerts &amp; Sound</h3>

                <label className="toggle-row">
                  <span>Chime sound</span>
                  <input
                    type="checkbox"
                    checked={settings.soundEnabled}
                    onChange={(e) => onChange({ soundEnabled: e.target.checked })}
                  />
                </label>

                {settings.soundEnabled && (
                  <>
                    <div className="chime-grid">
                      {CHIME_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          className={`chime-chip ${settings.chimePreset === preset.id ? 'is-active' : ''}`}
                          onClick={() => {
                            onChange({ chimePreset: preset.id });
                            if (preset.id !== 'custom' || hasCustomChime) {
                              onTestSound(preset.id);
                            }
                          }}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    {settings.chimePreset === 'custom' && (
                      <div className="custom-chime-row">
                        <span
                          className="custom-chime-name"
                          title={settings.customChimeName ?? ''}
                        >
                          {settings.customChimeName ?? 'No audio file selected'}
                        </span>
                        <button type="button" className="chip-btn" onClick={onPickCustomChime}>
                          Browse…
                        </button>
                      </div>
                    )}

                    <div className="volume-row">
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={settings.soundVolume}
                        onChange={(e) => onChange({ soundVolume: parseFloat(e.target.value) })}
                        aria-label="Chime volume"
                      />
                      <button type="button" className="chip-btn" onClick={() => onTestSound()}>
                        Test
                      </button>
                    </div>
                  </>
                )}

                <label className="toggle-row">
                  <span>Windows notifications</span>
                  <input
                    type="checkbox"
                    checked={settings.notificationsEnabled}
                    onChange={(e) => onChange({ notificationsEnabled: e.target.checked })}
                  />
                </label>

                <label className="toggle-row">
                  <span>Launch at startup</span>
                  <input
                    type="checkbox"
                    checked={settings.launchAtStartup}
                    onChange={(e) => onChange({ launchAtStartup: e.target.checked })}
                  />
                </label>
              </section>

              <section className="setting-group">
                <h3 className="group-label">Updates</h3>

                <label className="toggle-row">
                  <span>Auto-check on startup</span>
                  <input
                    type="checkbox"
                    checked={settings.autoCheckUpdates}
                    onChange={(e) => onChange({ autoCheckUpdates: e.target.checked })}
                  />
                </label>

                <div className="update-row">
                  <div className="update-meta">
                    <span className="update-ver">Gojeh v{updateState.currentVersion}</span>
                    <span className="update-status-text">
                      {updateState.status === 'checking' && 'Checking GitHub Releases…'}
                      {updateState.status === 'upToDate' && 'Up to date'}
                      {updateState.status === 'available' &&
                        `v${updateState.availableVersion} available`}
                      {updateState.status === 'downloading' &&
                        `Downloading update (${updateState.progress ?? 0}%)…`}
                      {updateState.status === 'restarting' && 'Applying update & restarting…'}
                      {updateState.status === 'error' &&
                        (updateState.message ?? 'Update check failed')}
                      {updateState.status === 'idle' && 'Manual install only'}
                    </span>
                  </div>

                  {updateState.status === 'available' ? (
                    <button
                      type="button"
                      className="chip-btn chip-btn-accent"
                      onClick={updateState.canAutoInstall ? onInstallUpdate : onOpenReleasePage}
                    >
                      {updateState.canAutoInstall ? 'Update' : 'Download'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={onCheckUpdates}
                      disabled={
                        updateState.status === 'checking' ||
                        updateState.status === 'downloading' ||
                        updateState.status === 'restarting'
                      }
                    >
                      {updateState.status === 'checking'
                        ? 'Checking…'
                        : updateState.status === 'downloading'
                          ? `${updateState.progress ?? 0}%`
                          : 'Check'}
                    </button>
                  )}
                </div>
              </section>

              <section className="shortcuts-hint">
                <span>Hotkeys:</span> <code>Ctrl+Alt+P</code> Start/Pause ·{' '}
                <code>Ctrl+Alt+G</code> Show/Hide · <code>T</code> Theme
              </section>

              <div className="drawer-footer-actions">
                <button type="button" className="secondary-full-btn" onClick={onOpenOnboarding}>
                  Run Setup Wizard
                </button>
                <button type="button" className="quit-btn" onClick={onQuit}>
                  Quit Gojeh
                </button>
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
};
