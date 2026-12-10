import React from 'react';
import { Phase, PHASE_META } from '../engine/types';

interface PhaseTabsProps {
  current: Phase;
  onSelect: (phase: Phase) => void;
}

const PHASES: Phase[] = ['focus', 'shortBreak', 'longBreak'];

export const PhaseTabs: React.FC<PhaseTabsProps> = ({ current, onSelect }) => {
  return (
    <nav className="phase-tabs" aria-label="Timer phase">
      {PHASES.map((phase) => {
        const active = phase === current;
        return (
          <button
            key={phase}
            type="button"
            className={`phase-tab ${active ? 'is-active' : ''}`}
            onClick={() => onSelect(phase)}
          >
            {PHASE_META[phase].shortLabel}
          </button>
        );
      })}
    </nav>
  );
};
