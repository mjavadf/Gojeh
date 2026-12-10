export type Phase = 'focus' | 'shortBreak' | 'longBreak';

export type WindowMode = 'card' | 'mini';

export type MediaTarget = 'spotify' | 'any';

export type BackgroundMode = 'phase' | 'blurredCover' | 'coverColor';

export type PillBackgroundMode = 'match' | BackgroundMode;

export type ThemeMode = 'dark' | 'light' | 'system';

export type PillThemeMode = 'match' | ThemeMode;

export type ChimePreset = 'triad' | 'bell' | 'marimba' | 'minimal' | 'custom';

export interface MediaStatus {
  detected: boolean;
  appName?: string;
  track?: string;
  isPlaying: boolean;
  thumbnailDataUrl?: string;
  coverRgb?: string;
}

export interface UpdateState {
  status: 'idle' | 'checking' | 'upToDate' | 'available' | 'downloading' | 'restarting' | 'error';
  currentVersion: string;
  availableVersion?: string;
  canAutoInstall: boolean;
  progress?: number;
  releaseUrl?: string;
  message?: string;
}

export interface GojehSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  focusDurationSeconds?: number;
  shortBreakDurationSeconds?: number;
  longBreakDurationSeconds?: number;
  longBreakInterval: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  soundEnabled: boolean;
  soundVolume: number; // 0..1
  chimePreset: ChimePreset;
  customChimeName?: string;
  notificationsEnabled: boolean;
  alwaysOnTop: boolean;
  launchAtStartup: boolean;
  mediaAutoControl: boolean;
  mediaTarget: MediaTarget;
  backgroundMode: BackgroundMode;
  theme: ThemeMode;
  pillTheme: PillThemeMode;
  pillBackgroundMode: PillBackgroundMode;
  cardBorderRadius: number;
  pillBorderRadius: number;
  showNowPlaying: boolean;
  nowPlayingCollapsed: boolean;
  autoCheckUpdates: boolean;
  onboardingCompleted: boolean;
}

export interface SessionRecord {
  id: string;
  phase: Phase;
  durationSeconds: number;
  completedAt: string; // ISO timestamp
  label?: string; // reserved for v2 tasks/tags
}

export interface PersistedState {
  settings: GojehSettings;
  sessions: SessionRecord[];
  customChimeDataUrl?: string;
}

export interface TimerSnapshot {
  phase: Phase;
  status: 'idle' | 'running' | 'paused';
  remainingMs: number;
  totalMs: number;
  progress: number; // 0..1 (elapsed fraction)
  cycleCount: number; // completed focus sessions in current cycle (0..longBreakInterval)
}

export const DEFAULT_SETTINGS: GojehSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakInterval: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  soundEnabled: true,
  soundVolume: 0.65,
  chimePreset: 'triad',
  notificationsEnabled: true,
  alwaysOnTop: false,
  launchAtStartup: false,
  mediaAutoControl: true,
  mediaTarget: 'spotify',
  backgroundMode: 'phase',
  theme: 'dark',
  pillTheme: 'match',
  pillBackgroundMode: 'match',
  cardBorderRadius: 8,
  pillBorderRadius: 16,
  showNowPlaying: true,
  nowPlayingCollapsed: false,
  autoCheckUpdates: true,
  onboardingCompleted: false,
};

export const PHASE_META: Record<
  Phase,
  {
    label: string;
    shortLabel: string;
    accent: string;
    glow: string;
    tintTop: string;
    tintBottom: string;
    surface: string;
    lightAccent: string;
    lightGlow: string;
    lightTintTop: string;
    lightTintBottom: string;
    lightSurface: string;
  }
> = {
  focus: {
    label: 'Focus',
    shortLabel: 'Focus',
    accent: '#ff5d47',
    glow: 'rgba(255, 93, 71, 0.36)',
    tintTop: 'rgba(235, 58, 42, 0.25)',
    tintBottom: 'rgba(165, 24, 34, 0.16)',
    surface: '#150d10',
    lightAccent: '#e84935',
    lightGlow: 'rgba(232, 73, 53, 0.24)',
    lightTintTop: 'rgba(255, 115, 92, 0.26)',
    lightTintBottom: 'rgba(255, 168, 150, 0.22)',
    lightSurface: '#fdf4f2',
  },
  shortBreak: {
    label: 'Short Break',
    shortLabel: 'Break',
    accent: '#34d399',
    glow: 'rgba(52, 211, 153, 0.32)',
    tintTop: 'rgba(34, 197, 138, 0.22)',
    tintBottom: 'rgba(14, 122, 92, 0.14)',
    surface: '#0c1512',
    lightAccent: '#10b981',
    lightGlow: 'rgba(16, 185, 129, 0.22)',
    lightTintTop: 'rgba(52, 211, 153, 0.24)',
    lightTintBottom: 'rgba(110, 231, 183, 0.20)',
    lightSurface: '#f1fbf7',
  },
  longBreak: {
    label: 'Long Break',
    shortLabel: 'Rest',
    accent: '#818cf8',
    glow: 'rgba(129, 140, 248, 0.34)',
    tintTop: 'rgba(108, 118, 246, 0.24)',
    tintBottom: 'rgba(67, 56, 180, 0.16)',
    surface: '#0e101a',
    lightAccent: '#6366f1',
    lightGlow: 'rgba(99, 102, 241, 0.24)',
    lightTintTop: 'rgba(129, 140, 248, 0.26)',
    lightTintBottom: 'rgba(165, 180, 252, 0.22)',
    lightSurface: '#f3f4fe',
  },
};

/**
 * Parses user-typed durations like "25", "25:00", "12:30", "0:45", or "1.5" (minutes).
 * Returns milliseconds clamped between 5 seconds and 180 minutes, or null if invalid.
 */
export function parseTimeInputToMs(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let totalSeconds: number;
  if (trimmed.includes(':')) {
    const parts = trimmed.split(':').map((p) => p.trim());
    if (parts.length !== 2) return null;
    const mins = parts[0] === '' ? 0 : Number(parts[0]);
    const secs = parts[1] === '' ? 0 : Number(parts[1]);
    if (!Number.isFinite(mins) || !Number.isFinite(secs) || mins < 0 || secs < 0 || secs >= 6000) {
      return null;
    }
    totalSeconds = Math.round(mins * 60 + secs);
  } else {
    const mins = Number(trimmed);
    if (!Number.isFinite(mins) || mins <= 0) return null;
    totalSeconds = Math.round(mins * 60);
  }

  if (totalSeconds <= 0) return null;
  const clampedSeconds = Math.min(180 * 60, Math.max(5, totalSeconds));
  return clampedSeconds * 1000;
}

export function getPhaseDurationSeconds(settings: GojehSettings, phase: Phase): number {
  switch (phase) {
    case 'focus':
      return Math.max(5, settings.focusDurationSeconds ?? Math.max(1, settings.focusMinutes) * 60);
    case 'shortBreak':
      return Math.max(
        5,
        settings.shortBreakDurationSeconds ?? Math.max(1, settings.shortBreakMinutes) * 60,
      );
    case 'longBreak':
      return Math.max(
        5,
        settings.longBreakDurationSeconds ?? Math.max(1, settings.longBreakMinutes) * 60,
      );
  }
}

export function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function countTodayFocusSessions(sessions: SessionRecord[]): number {
  const today = getTodayIsoDate();
  return sessions.filter((s) => {
    if (s.phase !== 'focus') return false;
    const dt = new Date(s.completedAt);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    return key === today;
  }).length;
}
