import {
  getPhaseDurationSeconds,
  GojehSettings,
  PersistedTimerState,
  Phase,
  SessionRecord,
  TimerSnapshot,
} from './types';

export interface TimerEngineEvents {
  onChange: (snapshot: TimerSnapshot) => void;
  onPhaseComplete: (completedPhase: Phase, nextPhase: Phase, record: SessionRecord) => void;
}

/**
 * Wall-clock accurate Pomodoro state machine.
 * Decoupled from React and the native host so future extensions
 * (tasks, strict mode, plugins, stats) can subscribe cleanly.
 */
export class TimerEngine {
  private settings: GojehSettings;
  private events: TimerEngineEvents;

  private phase: Phase = 'focus';
  private status: 'idle' | 'running' | 'paused' = 'idle';
  private totalMs: number;
  private remainingMs: number;
  private targetEndMs: number | null = null;
  private cycleCount = 0;
  private tickHandle: number | null = null;

  constructor(settings: GojehSettings, events: TimerEngineEvents) {
    this.settings = { ...settings };
    this.events = events;
    this.totalMs = this.getPhaseDurationMs('focus');
    this.remainingMs = this.totalMs;
  }

  public getSnapshot(): TimerSnapshot {
    if (this.status === 'running' && this.targetEndMs !== null) {
      this.syncRemaining();
    }
    const clampedRemaining = Math.max(0, this.remainingMs);
    const progress =
      this.totalMs > 0 ? Math.min(1, Math.max(0, 1 - clampedRemaining / this.totalMs)) : 0;

    return {
      phase: this.phase,
      status: this.status,
      remainingMs: clampedRemaining,
      totalMs: this.totalMs,
      progress,
      cycleCount: this.cycleCount,
    };
  }

  public updateSettings(next: GojehSettings): void {
    const prevDuration = this.getPhaseDurationMs(this.phase);
    this.settings = { ...next };
    const newDuration = this.getPhaseDurationMs(this.phase);

    if (this.status === 'idle' && prevDuration !== newDuration) {
      this.totalMs = newDuration;
      this.remainingMs = newDuration;
      this.emitChange();
    }
  }

  public start(): void {
    if (this.status === 'running') return;
    if (this.remainingMs <= 0) {
      this.remainingMs = this.getPhaseDurationMs(this.phase);
      this.totalMs = this.remainingMs;
    }

    this.status = 'running';
    this.targetEndMs = Date.now() + this.remainingMs;
    this.startTicker();
    this.emitChange();
  }

  public pause(): void {
    if (this.status !== 'running') return;
    this.syncRemaining();
    this.status = 'paused';
    this.targetEndMs = null;
    this.stopTicker();
    this.emitChange();
  }

  public toggle(): void {
    if (this.status === 'running') {
      this.pause();
    } else {
      this.start();
    }
  }

  public reset(): void {
    this.stopTicker();
    this.status = 'idle';
    this.targetEndMs = null;
    this.totalMs = this.getPhaseDurationMs(this.phase);
    this.remainingMs = this.totalMs;
    this.emitChange();
  }

  public selectPhase(phase: Phase): void {
    this.stopTicker();
    this.phase = phase;
    this.status = 'idle';
    this.targetEndMs = null;
    this.totalMs = this.getPhaseDurationMs(phase);
    this.remainingMs = this.totalMs;
    this.emitChange();
  }

  public setCustomDuration(durationMs: number): void {
    const safeMs = Math.min(180 * 60 * 1000, Math.max(5000, Math.round(durationMs)));
    this.stopTicker();
    this.status = 'idle';
    this.targetEndMs = null;
    this.totalMs = safeMs;
    this.remainingMs = safeMs;
    this.emitChange();
  }

  public skip(): void {
    const nextPhase = this.computeNextPhase(false);
    this.selectPhase(nextPhase);
  }

  public resetCycle(): void {
    this.cycleCount = 0;
    this.emitChange();
  }

  public setCycleCount(count: number): void {
    const next = Math.max(0, Math.floor(count));
    if (this.cycleCount === next) return;
    this.cycleCount = next;
    this.emitChange();
  }

  public restoreState(saved: PersistedTimerState): void {
    const validPhase: Phase =
      saved.phase === 'focus' || saved.phase === 'shortBreak' || saved.phase === 'longBreak'
        ? saved.phase
        : 'focus';

    this.stopTicker();
    this.phase = validPhase;
    this.targetEndMs = null;
    this.cycleCount =
      typeof saved.cycleCount === 'number' && Number.isFinite(saved.cycleCount)
        ? Math.max(0, Math.floor(saved.cycleCount))
        : 0;

    const fallbackDurationMs = this.getPhaseDurationMs(validPhase);
    const savedTotalMs =
      typeof saved.totalMs === 'number' && Number.isFinite(saved.totalMs)
        ? Math.min(180 * 60 * 1000, Math.max(5000, Math.round(saved.totalMs)))
        : fallbackDurationMs;
    const savedRemainingMs =
      typeof saved.remainingMs === 'number' && Number.isFinite(saved.remainingMs)
        ? Math.max(0, Math.min(savedTotalMs, Math.round(saved.remainingMs)))
        : 0;

    const wasActive =
      (saved.status === 'running' || saved.status === 'paused') && savedRemainingMs > 0;

    if (wasActive) {
      this.status = 'paused';
      this.totalMs = savedTotalMs;
      this.remainingMs = savedRemainingMs;
    } else {
      this.status = 'idle';
      this.totalMs = fallbackDurationMs;
      this.remainingMs = fallbackDurationMs;
    }

    this.emitChange();
  }

  /** Used only by automated --capture-screenshots showcase mode. */
  public setDemoState(
    remainingSeconds: number,
    totalSeconds: number,
    cycleCount: number,
    status: 'idle' | 'running' | 'paused',
  ): void {
    this.stopTicker();
    this.phase = 'focus';
    this.totalMs = Math.max(5000, totalSeconds * 1000);
    this.remainingMs = Math.max(0, Math.min(this.totalMs, remainingSeconds * 1000));
    this.cycleCount = Math.max(0, Math.floor(cycleCount));
    this.status = status;
    this.targetEndMs = null;
    this.emitChange();
  }

  public destroy(): void {
    this.stopTicker();
  }

  private getPhaseDurationMs(phase: Phase): number {
    return getPhaseDurationSeconds(this.settings, phase) * 1000;
  }

  private computeNextPhase(completedNaturally: boolean): Phase {
    if (this.phase === 'focus') {
      const nextCycle = completedNaturally ? this.cycleCount + 1 : this.cycleCount + 1;
      const interval = Math.max(1, this.settings.longBreakInterval);
      if (nextCycle >= interval) {
        return 'longBreak';
      }
      return 'shortBreak';
    }
    return 'focus';
  }

  private startTicker(): void {
    this.stopTicker();
    this.tickHandle = window.setInterval(() => {
      if (this.status !== 'running' || this.targetEndMs === null) return;
      this.syncRemaining();

      if (this.remainingMs <= 0) {
        this.handleComplete();
      } else {
        this.emitChange();
      }
    }, 200);
  }

  private stopTicker(): void {
    if (this.tickHandle !== null) {
      window.clearInterval(this.tickHandle);
      this.tickHandle = null;
    }
  }

  private syncRemaining(): void {
    if (this.targetEndMs === null) return;
    this.remainingMs = Math.max(0, this.targetEndMs - Date.now());
  }

  private handleComplete(): void {
    this.stopTicker();
    const completedPhase = this.phase;
    const completedDurationSeconds = Math.round(this.totalMs / 1000);

    let nextPhase: Phase;
    if (completedPhase === 'focus') {
      this.cycleCount += 1;
      const interval = Math.max(1, this.settings.longBreakInterval);
      if (this.cycleCount >= interval) {
        nextPhase = 'longBreak';
      } else {
        nextPhase = 'shortBreak';
      }
    } else {
      if (completedPhase === 'longBreak') {
        this.cycleCount = 0;
      }
      nextPhase = 'focus';
    }

    const record: SessionRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      phase: completedPhase,
      durationSeconds: completedDurationSeconds,
      completedAt: new Date().toISOString(),
    };

    this.phase = nextPhase;
    this.totalMs = this.getPhaseDurationMs(nextPhase);
    this.remainingMs = this.totalMs;
    this.status = 'idle';
    this.targetEndMs = null;

    this.events.onPhaseComplete(completedPhase, nextPhase, record);

    const shouldAutoStart =
      (nextPhase === 'focus' && this.settings.autoStartFocus) ||
      (nextPhase !== 'focus' && this.settings.autoStartBreaks);

    if (shouldAutoStart) {
      this.start();
    } else {
      this.emitChange();
    }
  }

  private emitChange(): void {
    this.events.onChange(this.getSnapshot());
  }
}
