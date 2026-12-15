import React from 'react';
import {
  AMBIENT_SOUNDS,
  AmbientMix,
  AmbientSoundId,
  AmbientSyncMode,
  clampAmbientTone,
  formatAmbientTone,
} from '../engine/types';
import { AmbientSoundIcon, CloseIcon } from './Icons';

interface SoundscapePopoverProps {
  open: boolean;
  enabled: boolean;
  playing: boolean;
  previewing: boolean;
  volume: number;
  tone: number;
  syncMode: AmbientSyncMode;
  mix: AmbientMix;
  onToggleEnabled: (enabled: boolean) => void;
  onToggleLayer: (id: AmbientSoundId) => void;
  onLayerVolume: (id: AmbientSoundId, volume: number) => void;
  onMasterVolume: (volume: number) => void;
  onToneChange: (tone: number) => void;
  onSyncModeChange: (mode: AmbientSyncMode) => void;
  onClose: () => void;
}

export const SoundscapePopover: React.FC<SoundscapePopoverProps> = ({
  open,
  enabled,
  playing,
  previewing,
  volume,
  tone,
  syncMode,
  mix,
  onToggleEnabled,
  onToggleLayer,
  onLayerVolume,
  onMasterVolume,
  onToneChange,
  onSyncModeChange,
  onClose,
}) => {
  if (!open) return null;

  const activeSounds = AMBIENT_SOUNDS.filter((s) => (mix[s.id] ?? 0) > 0.001);

  const statusText = !enabled
    ? 'Off'
    : previewing
      ? 'Live preview · plays on Focus'
      : playing
        ? 'Playing'
        : 'Ready for Focus';

  return (
    <div className="soundscape-backdrop" onClick={onClose}>
      <section
        className="soundscape-popover"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Ambient Soundscape"
      >
        <div className="soundscape-header">
          <div className="soundscape-title-wrap">
            <h3 className="soundscape-title">Soundscape</h3>
            <span className={`soundscape-status ${playing ? 'is-live' : ''}`}>{statusText}</span>
          </div>
          <div className="soundscape-header-actions">
            <label className="soundscape-switch" title={enabled ? 'Turn off soundscape' : 'Turn on soundscape'}>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => onToggleEnabled(e.target.checked)}
                aria-label="Enable ambient soundscape"
              />
            </label>
            <button
              type="button"
              className="icon-btn soundscape-close"
              onClick={onClose}
              aria-label="Close soundscape"
            >
              <CloseIcon size={13} />
            </button>
          </div>
        </div>

        <div className="soundscape-grid" role="group" aria-label="Ambient sound layers">
          {AMBIENT_SOUNDS.map((sound) => {
            const level = mix[sound.id] ?? 0;
            const isSelected = level > 0.001;
            const isActive = enabled && isSelected;
            return (
              <button
                key={sound.id}
                type="button"
                className={`sound-tile ${isActive ? 'is-active' : isSelected ? 'is-selected-muted' : ''}`}
                onClick={() => onToggleLayer(sound.id)}
                title={`${sound.label} — ${sound.tagline}`}
                aria-pressed={isActive}
              >
                <span className="sound-tile-icon">
                  <AmbientSoundIcon id={sound.id} size={15} />
                </span>
                <span className="sound-tile-label">{sound.label}</span>
              </button>
            );
          })}
        </div>

        <div className="soundscape-master">
          <div className="soundscape-slider-header">
            <span>Volume</span>
            <span className="soundscape-pct">{Math.round(volume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => onMasterVolume(parseFloat(e.target.value))}
            aria-label="Soundscape master volume"
          />
        </div>

        <div className="soundscape-master">
          <div className="soundscape-slider-header">
            <span>Tone</span>
            <button
              type="button"
              className={`soundscape-tone-reset ${Math.abs(clampAmbientTone(tone)) >= 0.05 ? 'is-adjusted' : ''}`}
              onClick={() => onToneChange(0)}
              title="Click to reset to neutral spectrum"
            >
              {formatAmbientTone(tone)}
            </button>
          </div>
          <input
            type="range"
            min={-1}
            max={1}
            step={0.05}
            value={clampAmbientTone(tone)}
            onChange={(e) => onToneChange(parseFloat(e.target.value))}
            onDoubleClick={() => onToneChange(0)}
            aria-label="Soundscape tone (Warm to Bright)"
          />
          <div className="soundscape-tone-ends" aria-hidden="true">
            <span>Warm</span>
            <span>Bright</span>
          </div>
        </div>

        {activeSounds.length > 1 && (
          <div className="soundscape-mixer">
            <span className="soundscape-mixer-label">Layer balance</span>
            {activeSounds.map((sound) => {
              const level = mix[sound.id] ?? 0.7;
              return (
                <div key={sound.id} className="soundscape-layer-row">
                  <span className="soundscape-layer-name">{sound.label}</span>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={level}
                    onChange={(e) => onLayerVolume(sound.id, parseFloat(e.target.value))}
                    aria-label={`${sound.label} volume`}
                  />
                  <span className="soundscape-layer-pct">{Math.round(level * 100)}%</span>
                </div>
              );
            })}
          </div>
        )}

        <div className="soundscape-footer">
          <span className="soundscape-sync-label">Playback</span>
          <div className="segmented soundscape-segmented">
            <button
              type="button"
              className={syncMode === 'focusOnly' ? 'is-active' : ''}
              onClick={() => onSyncModeChange('focusOnly')}
            >
              Focus only
            </button>
            <button
              type="button"
              className={syncMode === 'always' ? 'is-active' : ''}
              onClick={() => onSyncModeChange('always')}
            >
              Always
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
