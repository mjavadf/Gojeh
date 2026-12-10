import React, { useEffect, useRef, useState } from 'react';
import { formatTime, parseTimeInputToMs, PHASE_META, TimerSnapshot } from '../engine/types';
import { ExpandIcon, PauseIcon, PlayIcon } from './Icons';

interface MiniPillProps {
  snapshot: TimerSnapshot;
  onToggle: () => void;
  onPauseForEdit: () => void;
  onSetCustomTime: (durationMs: number) => void;
  onExpand: () => void;
  onDragStart: () => void;
}

export const MiniPill: React.FC<MiniPillProps> = ({
  snapshot,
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
      className={`mini-pill ${isRunning ? 'is-running' : ''}`}
      onMouseDown={handleMouseDown}
      onDoubleClick={() => {
        if (!editing) onExpand();
      }}
      title={`${meta.label} · Drag to move · Right-click time to edit · Double-click to expand`}
    >
      <div className="mini-left">
        <span className={`mini-dot ${isRunning ? 'is-pulsing' : ''}`} />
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

      <div className="mini-progress-track">
        <div
          className="mini-progress-fill"
          style={{ width: `${Math.round(snapshot.progress * 1000) / 10}%` }}
        />
      </div>
    </div>
  );
};
