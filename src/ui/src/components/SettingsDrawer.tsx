import React, { useEffect, useState } from 'react';
import {
  ACCENT_SWATCHES,
  AMBIENT_SOUNDS,
  AmbientSoundId,
  ChimePreset,
  clampAmbientTone,
  clampDayResetHour,
  formatAmbientTone,
  formatDayResetHour,
  getThemeLook,
  GojehSettings,
  hexToRgba,
  isLightSurfaceTheme,
  MAX_DAY_RESET_HOUR,
  MediaStatus,
  MIN_DAY_RESET_HOUR,
  Phase,
  PHASE_META,
  ResolvedTheme,
  resolveFocusAccentHex,
  ThemeLookProfile,
  TimerFont,
  UpdateState,
} from '../engine/types';
import {
  ClockIcon,
  CloseIcon,
  ExpandIcon,
  MusicNoteIcon,
  PaletteIcon,
  PauseIcon,
  SlidersIcon,
} from './Icons';
import { CardThemePicker, PillThemePicker } from './ThemePicker';

interface SettingsDrawerProps {
  open: boolean;
  requestedTab?: SettingsTab | null;
  settings: GojehSettings;
  todayCount: number;
  mediaStatus: MediaStatus | null;
  updateState: UpdateState;
  hasCustomChime: boolean;
  resolvedCardTheme: ResolvedTheme;
  resolvedPillTheme: ResolvedTheme;
  activePhase: Phase;
  formattedTime: string;
  onChange: (patch: Partial<GojehSettings>) => void;
  onUpdateThemeLook: (theme: ResolvedTheme, patch: Partial<ThemeLookProfile>) => void;
  onToggleAmbientEnabled: (enabled: boolean) => void;
  onToggleAmbientLayer: (id: AmbientSoundId) => void;
  onAmbientVolumeChange: (volume: number) => void;
  onAmbientToneChange: (tone: number) => void;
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

export type SettingsTab = 'timer' | 'look' | 'music' | 'system';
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

const THEME_LABELS: Record<ResolvedTheme, string> = {
  dark: 'Dark',
  light: 'Light',
  aurora: 'Aurora',
  paper: 'Paper',
  maxFocus: 'Max Focus',
};

const PREVIEW_RING_SIZE = 22;
const PREVIEW_RING_STROKE = 2.4;
const PREVIEW_RING_R = (PREVIEW_RING_SIZE - PREVIEW_RING_STROKE * 2) / 2;
const PREVIEW_RING_C = 2 * Math.PI * PREVIEW_RING_R;

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  requestedTab,
  settings,
  todayCount,
  mediaStatus,
  updateState,
  hasCustomChime,
  resolvedCardTheme,
  resolvedPillTheme,
  activePhase,
  formattedTime,
  onChange,
  onUpdateThemeLook,
  onToggleAmbientEnabled,
  onToggleAmbientLayer,
  onAmbientVolumeChange,
  onAmbientToneChange,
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

  useEffect(() => {
    if (open && requestedTab) {
      setActiveTab(requestedTab);
    }
  }, [open, requestedTab]);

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

  const cardLook = getThemeLook(settings, resolvedCardTheme);
  const pillLook = getThemeLook(settings, resolvedPillTheme);

  // Compute live Mini Pill preview tokens matching App.tsx 1:1
  const pillPreviewPalette = PHASE_META[activePhase].palettes[resolvedPillTheme];
  const pillPreviewIsLight = isLightSurfaceTheme(resolvedPillTheme);
  const pillPreviewBgMode =
    pillLook.pillBackgroundMode === 'match' ? cardLook.backgroundMode : pillLook.pillBackgroundMode;
  const pillPreviewUseBlur =
    pillPreviewBgMode === 'blurredCover' &&
    Boolean(mediaStatus?.detected && mediaStatus.thumbnailDataUrl);
  const pillPreviewUseCoverColor =
    pillPreviewBgMode === 'coverColor' && Boolean(mediaStatus?.detected && mediaStatus.coverRgb);
  const pillPreviewCoverRgb = mediaStatus?.coverRgb;
  const pillPreviewAccent =
    activePhase === 'focus'
      ? resolveFocusAccentHex(
          pillLook.accentPreset,
          pillPreviewPalette.accent,
          pillPreviewIsLight,
          pillPreviewCoverRgb,
        )
      : pillPreviewPalette.accent;
  const pillPreviewMixBase =
    resolvedPillTheme === 'paper'
      ? '#f7f3ea'
      : resolvedPillTheme === 'light'
        ? '#f7f7fa'
        : resolvedPillTheme === 'aurora'
          ? '#0e1124'
          : resolvedPillTheme === 'maxFocus'
            ? '#121212'
            : '#0f1015';
  const pillPreviewRadius = Math.max(0, Math.min(28, pillLook.pillBorderRadius));
  const pillPreviewOpacity = Math.max(55, Math.min(100, pillLook.pillOpacity)) / 100;
  const pillPreviewStyle = {
    '--win-radius': `${pillPreviewRadius}px`,
    '--win-opacity': pillPreviewOpacity,
    '--accent': pillPreviewAccent,
    '--accent-glow':
      pillPreviewUseCoverColor && pillPreviewCoverRgb
        ? `rgba(${pillPreviewCoverRgb}, ${pillPreviewIsLight ? 0.28 : 0.42})`
        : hexToRgba(pillPreviewAccent, pillPreviewIsLight ? 0.26 : 0.38),
    '--tint-top':
      pillPreviewUseCoverColor && pillPreviewCoverRgb
        ? `rgba(${pillPreviewCoverRgb}, ${pillPreviewIsLight ? 0.24 : 0.34})`
        : pillPreviewPalette.tintTop,
    '--surface':
      pillPreviewUseCoverColor && pillPreviewCoverRgb
        ? `color-mix(in srgb, rgb(${pillPreviewCoverRgb}) ${pillPreviewIsLight ? '12%' : '18%'}, ${pillPreviewMixBase})`
        : pillPreviewPalette.surface,
  } as React.CSSProperties;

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

                <div
                  className="setting-row"
                  title="Sessions completed before this hour count toward the previous day"
                >
                  <span>New day starts at</span>
                  <div className="stepper">
                    <button
                      type="button"
                      disabled={clampDayResetHour(settings.dayResetHour) <= MIN_DAY_RESET_HOUR}
                      aria-label="Earlier day reset hour"
                      onClick={() =>
                        onChange({
                          dayResetHour: Math.max(
                            MIN_DAY_RESET_HOUR,
                            clampDayResetHour(settings.dayResetHour) - 1,
                          ),
                        })
                      }
                    >
                      −
                    </button>
                    <span className="stepper-value-time">
                      {formatDayResetHour(settings.dayResetHour)}
                    </span>
                    <button
                      type="button"
                      disabled={clampDayResetHour(settings.dayResetHour) >= MAX_DAY_RESET_HOUR}
                      aria-label="Later day reset hour"
                      onClick={() =>
                        onChange({
                          dayResetHour: Math.min(
                            MAX_DAY_RESET_HOUR,
                            clampDayResetHour(settings.dayResetHour) + 1,
                          ),
                        })
                      }
                    >
                      +
                    </button>
                  </div>
                </div>

                <label
                  className="toggle-row"
                  title="Start a fresh Focus session on a new day instead of restoring an unfinished timer from the previous day"
                >
                  <span>Reset timer on new day</span>
                  <input
                    type="checkbox"
                    checked={settings.resetTimerOnNewDay}
                    onChange={(e) => onChange({ resetTimerOnNewDay: e.target.checked })}
                  />
                </label>

                <div className="setting-row">
                  <span>
                    Today&apos;s stats{' '}
                    <span className="muted-inline">({todayCount} Gojeh)</span>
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
                    <div className="sub-label-row">
                      <span className="sub-label">Card background</span>
                      <span className="profile-tag">Saved for {THEME_LABELS[resolvedCardTheme]}</span>
                    </div>
                    <div className="segmented segmented-full">
                      <button
                        type="button"
                        className={cardLook.backgroundMode === 'phase' ? 'is-active' : ''}
                        onClick={() => onUpdateThemeLook(resolvedCardTheme, { backgroundMode: 'phase' })}
                      >
                        Phase
                      </button>
                      <button
                        type="button"
                        className={cardLook.backgroundMode === 'blurredCover' ? 'is-active' : ''}
                        onClick={() =>
                          onUpdateThemeLook(resolvedCardTheme, { backgroundMode: 'blurredCover' })
                        }
                      >
                        Blur Cover
                      </button>
                      <button
                        type="button"
                        className={cardLook.backgroundMode === 'coverColor' ? 'is-active' : ''}
                        onClick={() =>
                          onUpdateThemeLook(resolvedCardTheme, { backgroundMode: 'coverColor' })
                        }
                      >
                        Cover Color
                      </button>
                    </div>
                  </div>

                  <div className="setting-col">
                    <span className="sub-label">Focus accent</span>
                    <div className="accent-swatches" role="radiogroup" aria-label="Focus accent color">
                      {ACCENT_SWATCHES.map((swatch) => {
                        const active = cardLook.accentPreset === swatch.id;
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
                            onClick={() =>
                              onUpdateThemeLook(resolvedCardTheme, { accentPreset: swatch.id })
                            }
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
                          { id: 'sans', label: 'Default' },
                          { id: 'rounded', label: 'Rounded' },
                          { id: 'mono', label: 'Mono' },
                        ] as { id: TimerFont; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className={cardLook.timerFont === opt.id ? 'is-active' : ''}
                          onClick={() =>
                            onUpdateThemeLook(resolvedCardTheme, { timerFont: opt.id })
                          }
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="slider-grid">
                    <div className="radius-control">
                      <div className="radius-label-row">
                        <span>Corners</span>
                        <span className="radius-value">
                          {cardLook.cardBorderRadius === 0
                            ? 'Sharp'
                            : `${cardLook.cardBorderRadius}px`}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={28}
                        step={2}
                        value={cardLook.cardBorderRadius}
                        onChange={(e) =>
                          onUpdateThemeLook(resolvedCardTheme, {
                            cardBorderRadius: parseInt(e.target.value, 10),
                          })
                        }
                        aria-label="App corner radius"
                      />
                    </div>

                    <div className="radius-control">
                      <div className="radius-label-row">
                        <span>Opacity</span>
                        <span className="radius-value">{cardLook.cardOpacity}%</span>
                      </div>
                      <input
                        type="range"
                        min={55}
                        max={100}
                        step={5}
                        value={cardLook.cardOpacity}
                        onChange={(e) =>
                          onUpdateThemeLook(resolvedCardTheme, {
                            cardOpacity: parseInt(e.target.value, 10),
                          })
                        }
                        aria-label="App card opacity"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div
                    className="pill-preview-stage"
                    aria-label="Live Mini Pill preview"
                    title={
                      settings.pillAutoHideControls
                        ? 'Live preview — hover the pill to test auto-hidden buttons'
                        : 'Live preview of your Mini Pill'
                    }
                  >
                    <span className="pill-preview-label">Live preview</span>
                    <div
                      className="pill-preview-host"
                      data-theme={resolvedPillTheme}
                      data-phase={activePhase}
                      data-timer-font={pillLook.timerFont}
                    >
                      <div
                        className={`app-root mode-mini pill-preview-box ${
                          pillPreviewUseBlur ? 'has-blurred-cover' : ''
                        }`}
                        style={pillPreviewStyle}
                      >
                        <div className="surface-layer" aria-hidden="true" />
                        {pillPreviewUseBlur && mediaStatus?.thumbnailDataUrl && (
                          <div
                            className="cover-backdrop cover-backdrop-mini"
                            style={{ backgroundImage: `url("${mediaStatus.thumbnailDataUrl}")` }}
                            aria-hidden="true"
                          />
                        )}
                        <div
                          className={`mini-pill pill-preview-inner ${
                            settings.pillAutoHideControls ? 'auto-hide-controls' : ''
                          }`}
                        >
                          <div className="mini-left">
                            <div className="mini-ring-wrap" aria-hidden="true">
                              <svg
                                className="mini-ring-svg"
                                width={PREVIEW_RING_SIZE}
                                height={PREVIEW_RING_SIZE}
                                viewBox={`0 0 ${PREVIEW_RING_SIZE} ${PREVIEW_RING_SIZE}`}
                              >
                                <circle
                                  className="mini-ring-track"
                                  cx={PREVIEW_RING_SIZE / 2}
                                  cy={PREVIEW_RING_SIZE / 2}
                                  r={PREVIEW_RING_R}
                                  strokeWidth={PREVIEW_RING_STROKE}
                                />
                                <circle
                                  className="mini-ring-progress"
                                  cx={PREVIEW_RING_SIZE / 2}
                                  cy={PREVIEW_RING_SIZE / 2}
                                  r={PREVIEW_RING_R}
                                  strokeWidth={PREVIEW_RING_STROKE}
                                  strokeDasharray={PREVIEW_RING_C}
                                  strokeDashoffset={PREVIEW_RING_C * 0.34}
                                />
                              </svg>
                              <span className="mini-dot is-pulsing" />
                            </div>
                            <span className="mini-time pill-preview-time">{formattedTime}</span>
                          </div>
                          <div className="mini-actions">
                            <span className="mini-btn mini-btn-play" aria-hidden="true">
                              <PauseIcon size={12} />
                            </span>
                            <span className="mini-btn" aria-hidden="true">
                              <ExpandIcon size={12} />
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="setting-col">
                    <span className="sub-label">Pill theme</span>
                    <PillThemePicker
                      value={settings.pillTheme}
                      onChange={(pillTheme) => onChange({ pillTheme })}
                    />
                  </div>

                  <div className="setting-col">
                    <div className="sub-label-row">
                      <span className="sub-label">Pill background</span>
                      <span className="profile-tag">Saved for {THEME_LABELS[resolvedPillTheme]}</span>
                    </div>
                    <div className="segmented segmented-four">
                      <button
                        type="button"
                        className={pillLook.pillBackgroundMode === 'match' ? 'is-active' : ''}
                        onClick={() =>
                          onUpdateThemeLook(resolvedPillTheme, { pillBackgroundMode: 'match' })
                        }
                      >
                        Match
                      </button>
                      <button
                        type="button"
                        className={pillLook.pillBackgroundMode === 'phase' ? 'is-active' : ''}
                        onClick={() =>
                          onUpdateThemeLook(resolvedPillTheme, { pillBackgroundMode: 'phase' })
                        }
                      >
                        Phase
                      </button>
                      <button
                        type="button"
                        className={
                          pillLook.pillBackgroundMode === 'blurredCover' ? 'is-active' : ''
                        }
                        onClick={() =>
                          onUpdateThemeLook(resolvedPillTheme, {
                            pillBackgroundMode: 'blurredCover',
                          })
                        }
                      >
                        Blur
                      </button>
                      <button
                        type="button"
                        className={
                          pillLook.pillBackgroundMode === 'coverColor' ? 'is-active' : ''
                        }
                        onClick={() =>
                          onUpdateThemeLook(resolvedPillTheme, {
                            pillBackgroundMode: 'coverColor',
                          })
                        }
                      >
                        Color
                      </button>
                    </div>
                  </div>

                  <div className="slider-grid">
                    <div className="radius-control">
                      <div className="radius-label-row">
                        <span>Corners</span>
                        <span className="radius-value">
                          {pillLook.pillBorderRadius === 0
                            ? 'Sharp'
                            : pillLook.pillBorderRadius >= 22
                              ? 'Capsule'
                              : `${pillLook.pillBorderRadius}px`}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={28}
                        step={2}
                        value={pillLook.pillBorderRadius}
                        onChange={(e) =>
                          onUpdateThemeLook(resolvedPillTheme, {
                            pillBorderRadius: parseInt(e.target.value, 10),
                          })
                        }
                        aria-label="Mini pill corner radius"
                      />
                    </div>

                    <div className="radius-control">
                      <div className="radius-label-row">
                        <span>Opacity</span>
                        <span className="radius-value">{pillLook.pillOpacity}%</span>
                      </div>
                      <input
                        type="range"
                        min={55}
                        max={100}
                        step={5}
                        value={pillLook.pillOpacity}
                        onChange={(e) =>
                          onUpdateThemeLook(resolvedPillTheme, {
                            pillOpacity: parseInt(e.target.value, 10),
                          })
                        }
                        aria-label="Mini pill opacity"
                      />
                    </div>
                  </div>

                  <label className="toggle-row">
                    <span>Auto-hide buttons until hover</span>
                    <input
                      type="checkbox"
                      checked={Boolean(settings.pillAutoHideControls)}
                      onChange={(e) => onChange({ pillAutoHideControls: e.target.checked })}
                    />
                  </label>
                </>
              )}
            </section>
          )}

          {activeTab === 'music' && (
            <>
              <section className="setting-group">
                <h3 className="group-label">Ambient Soundscape</h3>

                <label className="toggle-row">
                  <span>Enable ambient noise</span>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.ambientEnabled)}
                    onChange={(e) => onToggleAmbientEnabled(e.target.checked)}
                  />
                </label>

                <div className="chime-grid">
                  {AMBIENT_SOUNDS.map((sound) => {
                    const active =
                      Boolean(settings.ambientEnabled) &&
                      (settings.ambientMix?.[sound.id] ?? 0) > 0.001;
                    return (
                      <button
                        key={sound.id}
                        type="button"
                        className={`chime-chip ${active ? 'is-active' : ''}`}
                        onClick={() => onToggleAmbientLayer(sound.id)}
                        title={sound.tagline}
                      >
                        {sound.label}
                      </button>
                    );
                  })}
                </div>

                <div className="volume-row">
                  <span className="muted-inline" style={{ fontSize: 11.5, minWidth: 52 }}>
                    Vol {Math.round((settings.ambientVolume ?? 0.5) * 100)}%
                  </span>
                  <input
                    type="range"
                    min={0.05}
                    max={1}
                    step={0.05}
                    value={settings.ambientVolume ?? 0.5}
                    onChange={(e) => onAmbientVolumeChange(parseFloat(e.target.value))}
                    aria-label="Ambient volume"
                  />
                </div>

                <div className="volume-row">
                  <button
                    type="button"
                    className="soundscape-tone-reset"
                    style={{ minWidth: 52, textAlign: 'left' }}
                    onClick={() => onAmbientToneChange(0)}
                    title="Click to reset tone to Neutral"
                  >
                    {formatAmbientTone(settings.ambientTone)}
                  </button>
                  <input
                    type="range"
                    min={-1}
                    max={1}
                    step={0.05}
                    value={clampAmbientTone(settings.ambientTone)}
                    onChange={(e) => onAmbientToneChange(parseFloat(e.target.value))}
                    onDoubleClick={() => onAmbientToneChange(0)}
                    aria-label="Ambient tone"
                  />
                </div>

                <div className="setting-row">
                  <span>Play during</span>
                  <div className="segmented">
                    <button
                      type="button"
                      className={settings.ambientSyncMode !== 'always' ? 'is-active' : ''}
                      onClick={() => onChange({ ambientSyncMode: 'focusOnly' })}
                    >
                      Focus only
                    </button>
                    <button
                      type="button"
                      className={settings.ambientSyncMode === 'always' ? 'is-active' : ''}
                      onClick={() => onChange({ ambientSyncMode: 'always' })}
                    >
                      Always
                    </button>
                  </div>
                </div>
              </section>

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
            </>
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
