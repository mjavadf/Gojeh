import React, { useEffect, useRef, useState } from 'react';
import { formatTime, parseTimeInputToMs, PHASE_META, TimerSnapshot } from '../engine/types';

interface TimerRingProps {
  snapshot: TimerSnapshot;
  celebrating?: boolean;
  onToggle: () => void;
  onPauseForEdit: () => void;
  onSetCustomTime: (durationMs: number) => void;
}

const SIZE = 216;
const CENTER = SIZE / 2;
const STROKE = 6;
const RADIUS = (SIZE - STROKE * 2) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const DIAL_TICKS = Array.from({ length: 60 }, (_, i) => {
  const angle = (i / 60) * Math.PI * 2;
  const isMajor = i % 5 === 0;
  const rOuter = RADIUS - 6;
  const rInner = isMajor ? RADIUS - 13 : RADIUS - 9.5;
  return {
    i,
    isMajor,
    x1: CENTER + rInner * Math.cos(angle),
    y1: CENTER + rInner * Math.sin(angle),
    x2: CENTER + rOuter * Math.cos(angle),
    y2: CENTER + rOuter * Math.sin(angle),
  };
});

export const TimerRing: React.FC<TimerRingProps> = ({
  snapshot,
  celebrating = false,
  onToggle,
  onPauseForEdit,
  onSetCustomTime,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [invalid, setInvalid] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const dashOffset = CIRCUMFERENCE * (1 - snapshot.progress);
  const tipAngle = snapshot.progress * Math.PI * 2;
  const tipX = CENTER + RADIUS * Math.cos(tipAngle);
  const tipY = CENTER + RADIUS * Math.sin(tipAngle);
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
        {celebrating && <div className="ring-celebrate-wave" aria-hidden="true" />}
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
          <defs>
            <linearGradient id="auroraRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--aurora-arc-start, var(--accent))" />
              <stop offset="100%" stopColor="var(--aurora-arc-end, var(--accent))" />
            </linearGradient>
          </defs>
          <circle
            className="ring-track"
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            strokeWidth={STROKE}
          />
          <g className="ring-ticks" aria-hidden="true">
            {DIAL_TICKS.map((t) => (
              <line
                key={t.i}
                className={t.isMajor ? 'ring-tick-major' : 'ring-tick-minor'}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
              />
            ))}
          </g>
          <circle
            className="ring-progress"
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            strokeWidth={STROKE}
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
          />
          {snapshot.progress > 0.002 && (
            <g className="ring-tip-orb" aria-hidden="true">
              <circle className="ring-tip-halo" cx={tipX} cy={tipY} r={8.5} />
              <circle className="ring-tip-dot" cx={tipX} cy={tipY} r={3.6} />
            </g>
          )}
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
