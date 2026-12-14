import React, { useEffect, useRef, useState } from 'react';
import { formatTime, parseTimeInputToMs, PHASE_META, TimerSnapshot } from '../engine/types';
import { ExpandIcon, PauseIcon, PlayIcon } from './Icons';

interface MiniPillProps {
  snapshot: TimerSnapshot;
  autoHideControls?: boolean;
  onToggle: () => void;
  onPauseForEdit: () => void;
  onSetCustomTime: (durationMs: number) => void;
  onExpand: () => void;
  onDragStart: () => void;
}

const RING_SIZE = 22;
const RING_STROKE = 2.4;
const RING_RADIUS = (RING_SIZE - RING_STROKE * 2) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const MiniPill: React.FC<MiniPillProps> = ({
  snapshot,
  autoHideControls = false,
  onToggle,
  onPauseForEdit,
  onSetCustomTime,
  onExpand,
  onDragStart,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isRunning = snapshot.status === 'running';
  const meta = PHASE_META[snapshot.phase];
  const dashOffset = RING_CIRCUMFERENCE * (1 - snapshot.progress);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button, input')) return;
    onDragStart();
  };

  const openEditor = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isRunning) onPauseForEdit();
    setDraft(formatTime(snapshot.remainingMs));
    setEditing(true);
  };

  const commitEditor = () => {
    const parsed = parseTimeInputToMs(draft);
    if (parsed !== null) {
      onSetCustomTime(parsed);
    }
    setEditing(false);
  };

  return (
    <div
      className={`mini-pill ${isRunning ? 'is-running' : ''} ${
        autoHideControls && !editing ? 'auto-hide-controls' : ''
      }`}
      onMouseDown={handleMouseDown}
      onDoubleClick={() => {
        if (!editing) onExpand();
      }}
      title={`${meta.label} · Drag to move · Right-click time to edit · Double-click to expand`}
    >
      <div className="mini-left">
        <div className="mini-ring-wrap" aria-hidden="true">
          <svg
            className="mini-ring-svg"
            width={RING_SIZE}
            height={RING_SIZE}
            viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
          >
            <circle
              className="mini-ring-track"
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              strokeWidth={RING_STROKE}
            />
            {snapshot.progress > 0 && (
              <circle
                className="mini-ring-progress"
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_RADIUS}
                strokeWidth={RING_STROKE}
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={dashOffset}
              />
            )}
          </svg>
          <span className={`mini-dot ${isRunning ? 'is-pulsing' : ''}`} />
        </div>

        {editing ? (
          <input
            ref={inputRef}
            type="text"
            className="mini-time-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onBlur={commitEditor}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') {
                e.preventDefault();
                commitEditor();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setEditing(false);
              }
            }}
            maxLength={6}
            aria-label="Edit timer duration"
          />
        ) : (
          <span
            className="mini-time"
            onContextMenu={openEditor}
            title="Right-click to edit time"
          >
            {formatTime(snapshot.remainingMs)}
          </span>
        )}
      </div>

      <div className="mini-actions">
        <button
          type="button"
          className="mini-btn mini-btn-play"
          onClick={onToggle}
          title={isRunning ? 'Pause (Space)' : 'Start (Space)'}
          aria-label={isRunning ? 'Pause' : 'Start'}
        >
          {isRunning ? <PauseIcon size={13} /> : <PlayIcon size={13} />}
        </button>

        <button
          type="button"
          className="mini-btn"
          onClick={onExpand}
          title="Expand to full card (M)"
          aria-label="Expand to full card"
        >
          <ExpandIcon size={13} />
        </button>
      </div>
    </div>
  );
};
