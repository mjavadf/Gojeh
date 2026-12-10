import React from 'react';
import { CloseIcon, HideIcon, MiniModeIcon, PinIcon, SettingsIcon, TomatoMark } from './Icons';

interface TitleBarProps {
  alwaysOnTop: boolean;
  hasUpdateAvailable: boolean;
  onDragStart: () => void;
  onTogglePin: () => void;
  onEnterMiniMode: () => void;
  onToggleSettings: () => void;
  onHideToTray: () => void;
  onQuit: () => void;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  alwaysOnTop,
  hasUpdateAvailable,
  onDragStart,
  onTogglePin,
  onEnterMiniMode,
  onToggleSettings,
  onHideToTray,
  onQuit,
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
          aria-label="Hide to tray"
        >
          <HideIcon size={14} />
        </button>

        <button
          type="button"
          className="icon-btn icon-btn-quit"
          onClick={onQuit}
          title="Quit Gojeh"
          aria-label="Quit Gojeh"
        >
          <CloseIcon size={14} />
        </button>
      </div>
    </header>
  );
};
