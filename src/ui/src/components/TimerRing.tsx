import React, { useEffect, useRef, useState } from 'react';
import { formatTime, parseTimeInputToMs, PHASE_META, TimerSnapshot } from '../engine/types';

interface TimerRingProps {
  snapshot: TimerSnapshot;
  onToggle: () => void;
  onPauseForEdit: () => void;
  onSetCustomTime: (durationMs: number) => void;
}

const SIZE = 216;
const STROKE = 6;
const RADIUS = (SIZE - STROKE * 2) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export const TimerRing: React.FC<TimerRingProps> = ({
  snapshot,
  onToggle,
  onPauseForEdit,
  onSetCustomTime,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [invalid, setInvalid] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const dashOffset = CIRCUMFERENCE * (1 - snapshot.progress);
  const meta = PHASE_META[snapshot.phase];
  const statusLabel =
    snapshot.status === 'running'
      ? meta.label
      : snapshot.status === 'paused'
        ? 'Paused'
        : 'Ready';

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const openEditor = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (snapshot.status === 'running') {
      onPauseForEdit();
    }
    setDraft(formatTime(snapshot.remainingMs));
    setInvalid(false);
    setEditing(true);
  };

  const cancelEditor = () => {
    setEditing(false);
    setInvalid(false);
  };

  const commitEditor = () => {
    const parsed = parseTimeInputToMs(draft);
    if (parsed !== null) {
      onSetCustomTime(parsed);
      setEditing(false);
      setInvalid(false);
    } else {
      setEditing(false);
      setInvalid(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      const parsed = parseTimeInputToMs(draft);
      if (parsed === null) {
        setInvalid(true);
        return;
      }
      onSetCustomTime(parsed);
      setEditing(false);
      setInvalid(false);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelEditor();
    }
  };

  return (
    <div className="ring-slot">
      <div className="ring-wrap">
        <div className={`ring-glow ${snapshot.status === 'running' ? 'is-running' : ''}`} />
      <div
        role="button"
        tabIndex={0}
        className={`ring-button ${editing ? 'is-editing' : ''}`}
        onClick={() => {
          if (!editing) onToggle();
        }}
        onKeyDown={(e) => {
          if (!editing && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onToggle();
          }
        }}
        title={
          editing
            ? 'Type minutes (e.g. 30) or MM:SS (e.g. 12:30) and press Enter'
            : `${snapshot.status === 'running' ? 'Click to pause' : 'Click to start'} · Right-click time to edit`
        }
      >
        <svg className="ring-svg" viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <circle
            className="ring-track"
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            strokeWidth={STROKE}
          />
          <circle
            className="ring-progress"
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            strokeWidth={STROKE}
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
          />
        </svg>

        <div className="ring-center">
          {editing ? (
            <div
              className="time-editor"
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <input
                ref={inputRef}
                type="text"
                inputMode="numeric"
                className={`time-editor-input ${invalid ? 'is-invalid' : ''}`}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (invalid) setInvalid(false);
                }}
                onKeyDown={handleKeyDown}
                onBlur={commitEditor}
                maxLength={6}
                aria-label="Edit timer duration"
              />
              <span className="time-editor-hint">mins or mm:ss</span>
            </div>
          ) : (
            <span
              className="ring-time"
              onContextMenu={openEditor}
              title="Right-click to edit time"
            >
              {formatTime(snapshot.remainingMs)}
            </span>
          )}

          {!editing && (
            <span className="ring-status">
              <span className={`status-dot ${snapshot.status === 'running' ? 'is-pulsing' : ''}`} />
              {statusLabel}
            </span>
          )}
        </div>
      </div>
      </div>
    </div>
  );
};
