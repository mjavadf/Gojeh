import React from 'react';
import { PillThemeMode, ThemeMode } from '../engine/types';

interface ThemeOption<T extends string> {
  id: T;
  label: string;
  swatchClass: string;
  title: string;
}

const CARD_THEME_OPTIONS: ThemeOption<ThemeMode>[] = [
  {
    id: 'dark',
    label: 'Dark',
    swatchClass: 'theme-swatch-dark',
    title: 'Dark Obsidian',
  },
  {
    id: 'light',
    label: 'Light',
    swatchClass: 'theme-swatch-light',
    title: 'Light Porcelain',
  },
  {
    id: 'system',
    label: 'System',
    swatchClass: 'theme-swatch-system',
    title: 'Follow Windows Light/Dark mode',
  },
  {
    id: 'aurora',
    label: 'Aurora',
    swatchClass: 'theme-swatch-aurora',
    title: 'Aurora Glass — translucent midnight indigo & luminous accents',
  },
  {
    id: 'paper',
    label: 'Paper',
    swatchClass: 'theme-swatch-paper',
    title: 'Paper Ember — warm tactile parchment & earthy terracotta',
  },
  {
    id: 'maxFocus',
    label: 'Max Focus',
    swatchClass: 'theme-swatch-maxfocus',
    title: 'Max Focus — ultra-minimal monochrome greyscale, zero distraction',
  },
];

interface CardThemePickerProps {
  value: ThemeMode;
  onChange: (theme: ThemeMode) => void;
}

export const CardThemePicker: React.FC<CardThemePickerProps> = ({ value, onChange }) => (
  <div className="theme-grid" role="radiogroup" aria-label="App Card theme">
    {CARD_THEME_OPTIONS.map((opt) => {
      const active = value === opt.id;
      return (
        <button
          key={opt.id}
          type="button"
          role="radio"
          aria-checked={active}
          className={`theme-card ${active ? 'is-active' : ''}`}
          onClick={() => onChange(opt.id)}
          title={opt.title}
        >
          <span className={`theme-swatch ${opt.swatchClass}`} aria-hidden="true">
            <span className="theme-swatch-ring">
              <span className="theme-swatch-dot" />
            </span>
            {active && <span className="theme-swatch-check">✓</span>}
          </span>
          <span className="theme-card-name">{opt.label}</span>
        </button>
      );
    })}
  </div>
);

interface PillThemePickerProps {
  value: PillThemeMode;
  onChange: (theme: PillThemeMode) => void;
}

export const PillThemePicker: React.FC<PillThemePickerProps> = ({ value, onChange }) => {
  const isMatch = value === 'match';
  return (
    <div className="pill-theme-picker" role="radiogroup" aria-label="Mini Pill theme">
      <button
        type="button"
        role="radio"
        aria-checked={isMatch}
        className={`pill-match-btn ${isMatch ? 'is-active' : ''}`}
        onClick={() => onChange('match')}
        title="Match the App Card theme automatically"
      >
        <span>Match App Card</span>
        {isMatch && <span className="pill-match-check" aria-hidden="true">✓</span>}
      </button>

      <div className="theme-grid">
        {CARD_THEME_OPTIONS.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={active}
              className={`theme-card ${active ? 'is-active' : ''}`}
              onClick={() => onChange(opt.id)}
              title={opt.title}
            >
              <span className={`theme-swatch ${opt.swatchClass}`} aria-hidden="true">
                <span className="theme-swatch-ring">
                  <span className="theme-swatch-dot" />
                </span>
                {active && <span className="theme-swatch-check">✓</span>}
              </span>
              <span className="theme-card-name">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
