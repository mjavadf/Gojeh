import React from 'react';
import {
  CloseIcon,
  MiniModeIcon,
  PinIcon,
  SettingsIcon,
  SoundWaveIcon,
  TomatoMark,
} from './Icons';

interface TitleBarProps {
  alwaysOnTop: boolean;
  hasUpdateAvailable: boolean;
  ambientEnabled: boolean;
  ambientPlaying: boolean;
  soundscapeOpen: boolean;
  onDragStart: () => void;
  onToggleSoundscape: () => void;
  onTogglePin: () => void;
  onEnterMiniMode: () => void;
  onToggleSettings: () => void;
  onHideToTray: () => void;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  alwaysOnTop,
  hasUpdateAvailable,
  ambientEnabled,
  ambientPlaying,
  soundscapeOpen,
  onDragStart,
  onToggleSoundscape,
  onTogglePin,
  onEnterMiniMode,
  onToggleSettings,
  onHideToTray,
}) => {
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    onDragStart();
  };

  return (
    <header className="titlebar" onMouseDown={handleMouseDown}>
      <div className="brand">
        <span className="brand-mark">
          <TomatoMark size={16} />
        </span>
        <span className="brand-name">Gojeh</span>
      </div>

      <div className="titlebar-actions">
        <button
          type="button"
          className={`icon-btn icon-btn-soundscape ${
            ambientEnabled || soundscapeOpen ? 'is-active' : ''
          } ${ambientPlaying ? 'is-playing' : ''}`}
          onClick={onToggleSoundscape}
          title={
            ambientPlaying
              ? 'Ambient Soundscape — Playing (N to toggle)'
              : ambientEnabled
                ? 'Ambient Soundscape — Armed for Focus (N to toggle)'
                : 'Ambient Soundscape (N to toggle)'
          }
          aria-label="Ambient soundscape"
          aria-expanded={soundscapeOpen}
        >
          <SoundWaveIcon size={14} className="soundwave-svg" />
        </button>

        <button
          type="button"
          className={`icon-btn ${alwaysOnTop ? 'is-active' : ''}`}
          onClick={onTogglePin}
          title={alwaysOnTop ? 'Unpin window (P)' : 'Always on top (P)'}
          aria-label="Toggle always on top"
        >
          <PinIcon size={14} filled={alwaysOnTop} />
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={onEnterMiniMode}
          title="Mini pill mode (M)"
          aria-label="Switch to mini pill mode"
        >
          <MiniModeIcon size={14} />
        </button>

        <button
          type="button"
          className="icon-btn icon-btn-settings"
          onClick={onToggleSettings}
          title={hasUpdateAvailable ? 'Update available — Open Settings (,)' : 'Settings (,)'}
          aria-label="Open settings"
        >
          <SettingsIcon size={14} />
          {hasUpdateAvailable && <span className="update-badge-dot" aria-hidden="true" />}
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={onHideToTray}
          title="Hide to system tray (Esc)"
          aria-label="Hide to system tray"
        >
          <CloseIcon size={14} />
        </button>
      </div>
    </header>
  );
};
