import React from 'react';
import { PauseIcon, PlayIcon, ResetIcon, SkipIcon } from './Icons';

interface ControlsProps {
  isRunning: boolean;
  canReset: boolean;
  onToggle: () => void;
  onReset: () => void;
  onSkip: () => void;
}

export const Controls: React.FC<ControlsProps> = ({
  isRunning,
  canReset,
  onToggle,
  onReset,
  onSkip,
}) => {
  return (
    <div className="controls">
      <button
        type="button"
        className="ctrl-secondary"
        onClick={onReset}
        disabled={!canReset}
        title="Reset timer (R)"
        aria-label="Reset timer"
      >
        <ResetIcon size={16} />
      </button>

      <button
        type="button"
        className={`ctrl-primary ${isRunning ? 'is-running' : ''}`}
        onClick={onToggle}
        title={isRunning ? 'Pause (Space)' : 'Start (Space)'}
      >
        {isRunning ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
        <span>{isRunning ? 'Pause' : 'Start'}</span>
      </button>

      <button
        type="button"
        className="ctrl-secondary"
        onClick={onSkip}
        title="Skip to next phase (S)"
        aria-label="Skip phase"
      >
        <SkipIcon size={16} />
      </button>
    </div>
  );
};
