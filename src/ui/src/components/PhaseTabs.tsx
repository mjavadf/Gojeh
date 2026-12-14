import React from 'react';
import { Phase, PHASE_META } from '../engine/types';
import { CoffeeIcon, MoonIcon, TomatoMark } from './Icons';

interface PhaseTabsProps {
  current: Phase;
  onSelect: (phase: Phase) => void;
}

const PHASES: Phase[] = ['focus', 'shortBreak', 'longBreak'];

function renderPhaseIcon(phase: Phase) {
  switch (phase) {
    case 'focus':
      return <TomatoMark size={13} />;
    case 'shortBreak':
      return <CoffeeIcon size={13} />;
    case 'longBreak':
      return <MoonIcon size={13} />;
  }
}

export const PhaseTabs: React.FC<PhaseTabsProps> = ({ current, onSelect }) => {
  const activeIndex = Math.max(0, PHASES.indexOf(current));

  return (
    <nav className="phase-tabs" aria-label="Timer phase">
      <span
        className="phase-tab-glider"
        style={{ transform: `translateX(${activeIndex * 100}%)` }}
        aria-hidden="true"
      />
      {PHASES.map((phase) => {
        const active = phase === current;
        return (
          <button
            key={phase}
            type="button"
            className={`phase-tab ${active ? 'is-active' : ''}`}
            onClick={() => onSelect(phase)}
          >
            <span className={`phase-tab-icon phase-tab-icon-${phase}`} aria-hidden="true">
              {renderPhaseIcon(phase)}
            </span>
            <span>{PHASE_META[phase].shortLabel}</span>
          </button>
        );
      })}
    </nav>
  );
};
