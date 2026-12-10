import React, { useState } from 'react';
import { BackgroundMode, GojehSettings, MediaStatus } from '../engine/types';
import { TomatoMark } from './Icons';

interface OnboardingWizardProps {
  open: boolean;
  settings: GojehSettings;
  mediaStatus: MediaStatus | null;
  onChange: (patch: Partial<GojehSettings>) => void;
  onRefreshMediaStatus: () => void;
  onFinish: () => void;
}

const RHYTHM_PRESETS = [
  { id: 'classic', label: 'Classic', focus: 25, short: 5, long: 15 },
  { id: 'deep', label: 'Deep Work', focus: 50, short: 10, long: 20 },
  { id: 'sprint', label: 'Sprint', focus: 15, short: 3, long: 10 },
] as const;

const BACKDROP_OPTIONS: {
  id: BackgroundMode;
  title: string;
  desc: string;
  swatch: string;
}[] = [
  {
    id: 'phase',
    title: 'Phase Glow',
    desc: 'Warm coral, mint, and indigo heartbeat by phase',
    swatch: 'radial-gradient(circle at 30% 30%, #ff5d47, #2b1318 75%)',
  },
  {
    id: 'blurredCover',
    title: 'Blur Cover',
    desc: 'Frosted album art from your currently playing track',
    swatch: 'linear-gradient(135deg, #f97316 0%, #8b5cf6 55%, #0f172a 100%)',
  },
  {
    id: 'coverColor',
    title: 'Cover Color',
    desc: 'Dynamic ambient tint matched to your song palette',
    swatch: 'radial-gradient(circle at 40% 35%, #34d399, #1e1b4b 78%)',
  },
];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  open,
  settings,
  mediaStatus,
  onChange,
  onRefreshMediaStatus,
  onFinish,
}) => {
  const [step, setStep] = useState<0 | 1 | 2>(0);

  if (!open) return null;

  const clampNum = (value: string, min: number, max: number, fallback: number) => {
    const parsed = parseInt(value, 10);
    if (Number.isNaN(parsed)) return fallback;
    return Math.min(max, Math.max(min, parsed));
  };

  const applyPreset = (focus: number, shortBreak: number, longBreak: number) => {
    onChange({
      focusMinutes: focus,
      focusDurationSeconds: focus * 60,
      shortBreakMinutes: shortBreak,
      shortBreakDurationSeconds: shortBreak * 60,
      longBreakMinutes: longBreak,
      longBreakDurationSeconds: longBreak * 60,
    });
  };

  return (
    <div className="wizard-overlay" role="dialog" aria-modal="true" aria-label="Gojeh Setup Wizard">
      <div className="wizard-card">
        <div className="wizard-top">
          <div className="wizard-steps" aria-label={`Step ${step + 1} of 3`}>
            {[0, 1, 2].map((idx) => (
              <span
                key={idx}
                className={`wizard-step-bar ${idx === step ? 'is-current' : idx < step ? 'is-done' : ''}`}
              />
            ))}
          </div>
          <button type="button" className="wizard-skip" onClick={onFinish}>
            Skip
          </button>
        </div>

        <div className="wizard-content">
          {step === 0 && (
            <>
              <div className="wizard-hero">
                <span className="wizard-logo">
                  <TomatoMark size={22} />
                </span>
                <div>
                  <h2>Welcome to Gojeh</h2>
                  <p>Choose your focus rhythm. You can tweak it anytime.</p>
                </div>
              </div>

              <div className="preset-row">
                {RHYTHM_PRESETS.map((p) => {
                  const active =
                    settings.focusMinutes === p.focus &&
                    settings.shortBreakMinutes === p.short &&
                    settings.longBreakMinutes === p.long;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`preset-pill ${active ? 'is-active' : ''}`}
                      onClick={() => applyPreset(p.focus, p.short, p.long)}
                    >
                      <span className="preset-name">{p.label}</span>
                      <span className="preset-nums">
                        {p.focus}/{p.short}/{p.long}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="duration-grid">
                <label className="num-field">
                  <span>Focus (min)</span>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={settings.focusMinutes}
                    onChange={(e) => {
                      const mins = clampNum(e.target.value, 1, 180, settings.focusMinutes);
                      onChange({ focusMinutes: mins, focusDurationSeconds: mins * 60 });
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
                      const mins = clampNum(e.target.value, 1, 180, settings.shortBreakMinutes);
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
                      const mins = clampNum(e.target.value, 1, 180, settings.longBreakMinutes);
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
            </>
          )}

          {step === 1 && (
            <>
              <div className="wizard-heading">
                <h2>Theme &amp; Backdrop</h2>
                <p>Preview updates live behind this card.</p>
              </div>

              <div className="segmented segmented-full">
                <button
                  type="button"
                  className={settings.theme === 'dark' ? 'is-active' : ''}
                  onClick={() => onChange({ theme: 'dark' })}
                >
                  Dark
                </button>
                <button
                  type="button"
                  className={settings.theme === 'light' ? 'is-active' : ''}
                  onClick={() => onChange({ theme: 'light' })}
                >
                  Light
                </button>
                <button
                  type="button"
                  className={settings.theme === 'system' ? 'is-active' : ''}
                  onClick={() => onChange({ theme: 'system' })}
                >
                  System
                </button>
              </div>

              <div className="backdrop-cards">
                {BACKDROP_OPTIONS.map((opt) => {
                  const active = settings.backgroundMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`backdrop-card ${active ? 'is-active' : ''}`}
                      onClick={() => onChange({ backgroundMode: opt.id })}
                    >
                      <span
                        className="backdrop-swatch"
                        style={{ background: opt.swatch }}
                        aria-hidden="true"
                      />
                      <span className="backdrop-copy">
                        <strong>{opt.title}</strong>
                        <span>{opt.desc}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <label className="toggle-row">
                <span>Keep Gojeh always on top</span>
                <input
                  type="checkbox"
                  checked={settings.alwaysOnTop}
                  onChange={(e) => onChange({ alwaysOnTop: e.target.checked })}
                />
              </label>
            </>
          )}

          {step === 2 && (
            <>
              <div className="wizard-heading">
                <h2>Music &amp; Startup</h2>
                <p>Sync Spotify or any Windows media player — zero login needed.</p>
              </div>

              <label className="toggle-row">
                <span>Play on Focus, pause on break</span>
                <input
                  type="checkbox"
                  checked={settings.mediaAutoControl}
                  onChange={(e) => onChange({ mediaAutoControl: e.target.checked })}
                />
              </label>

              <label className="toggle-row">
                <span>Show collapsible Now Playing bar</span>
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
                  <img src={mediaStatus.thumbnailDataUrl} alt="" className="media-status-thumb" />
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
                      ? 'Open Spotify desktop to link'
                      : 'No active media player yet'}
                </span>
                <button type="button" className="chip-btn" onClick={onRefreshMediaStatus}>
                  Check
                </button>
              </div>

              <label className="toggle-row">
                <span>Launch Gojeh at Windows startup</span>
                <input
                  type="checkbox"
                  checked={settings.launchAtStartup}
                  onChange={(e) => onChange({ launchAtStartup: e.target.checked })}
                />
              </label>
            </>
          )}
        </div>

        <div className="wizard-footer">
          {step > 0 ? (
            <button
              type="button"
              className="wizard-btn-ghost"
              onClick={() => setStep((s) => (s > 0 ? ((s - 1) as 0 | 1 | 2) : 0))}
            >
              Back
            </button>
          ) : (
            <span />
          )}

          {step < 2 ? (
            <button
              type="button"
              className="wizard-btn-primary"
              onClick={() => setStep((s) => (s < 2 ? ((s + 1) as 0 | 1 | 2) : 2))}
            >
              Next
            </button>
          ) : (
            <button type="button" className="wizard-btn-primary" onClick={onFinish}>
              Start Focusing
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
