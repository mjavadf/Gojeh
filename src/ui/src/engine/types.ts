export type Phase = 'focus' | 'shortBreak' | 'longBreak';

export type WindowMode = 'card' | 'mini';

export type MediaTarget = 'spotify' | 'any';

export type AmbientSoundId = 'brown' | 'pink' | 'white' | 'speech';

export type AmbientSyncMode = 'focusOnly' | 'always';

export type AmbientMix = Partial<Record<AmbientSoundId, number>>;

export interface AmbientSoundMeta {
  id: AmbientSoundId;
  label: string;
  tagline: string;
}

export const AMBIENT_SOUNDS: AmbientSoundMeta[] = [
  { id: 'brown', label: 'Brown', tagline: 'Deep warm focus noise (−6 dB/oct)' },
  { id: 'pink', label: 'Pink', tagline: 'Balanced natural noise (−3 dB/oct)' },
  { id: 'white', label: 'White', tagline: 'Crisp full-spectrum noise (0 dB/oct)' },
  { id: 'speech', label: 'Speech Blocker', tagline: 'Masks voices & office chatter (250 Hz–4 kHz)' },
];

export const DEFAULT_AMBIENT_MIX: AmbientMix = { brown: 0.7 };

export function clampAmbientTone(tone: number | undefined): number {
  if (typeof tone !== 'number' || !Number.isFinite(tone)) return 0;
  return Math.min(1, Math.max(-1, Math.round(tone * 20) / 20));
}

export function formatAmbientTone(tone: number | undefined): string {
  const t = clampAmbientTone(tone);
  if (Math.abs(t) < 0.05) return 'Neutral';
  const pct = Math.round(Math.abs(t) * 100);
  return t < 0 ? `Warm ${pct}%` : `Bright ${pct}%`;
}

export function sanitizeAmbientMix(mix: AmbientMix | undefined | null): AmbientMix {
  const clean: AmbientMix = {};
  if (!mix || typeof mix !== 'object') return { ...DEFAULT_AMBIENT_MIX };
  for (const sound of AMBIENT_SOUNDS) {
    const val = mix[sound.id];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0.001) {
      clean[sound.id] = Math.min(1, Math.max(0.05, Math.round(val * 100) / 100));
    }
  }
  return clean;
}

export function hasActiveAmbientLayers(mix: AmbientMix | undefined | null): boolean {
  if (!mix) return false;
  return AMBIENT_SOUNDS.some((s) => {
    const v = mix[s.id];
    return typeof v === 'number' && v > 0.001;
  });
}

export type BackgroundMode = 'phase' | 'blurredCover' | 'coverColor';

export type PillBackgroundMode = 'match' | BackgroundMode;

export type ResolvedTheme = 'dark' | 'light' | 'aurora' | 'paper' | 'maxFocus';

export type ThemeMode = 'dark' | 'light' | 'system' | 'aurora' | 'paper' | 'maxFocus';

export const THEME_DISPLAY_NAMES: Record<ResolvedTheme, string> = {
  dark: 'Dark',
  light: 'Light',
  aurora: 'Aurora Glass',
  paper: 'Paper Ember',
  maxFocus: 'Max Focus',
};

export type PillThemeMode = 'match' | ThemeMode;

export type AccentPreset =
  | 'theme'
  | 'tomato'
  | 'coral'
  | 'matcha'
  | 'amber'
  | 'lavender'
  | 'sky'
  | 'cover';

export type TimerFont = 'sans' | 'rounded' | 'mono';

export interface ThemeLookProfile {
  backgroundMode?: BackgroundMode;
  pillBackgroundMode?: PillBackgroundMode;
  accentPreset?: AccentPreset;
  timerFont?: TimerFont;
  cardBorderRadius?: number;
  pillBorderRadius?: number;
  cardOpacity?: number;
  pillOpacity?: number;
}

export type ResolvedThemeLook = Required<ThemeLookProfile>;

export const DEFAULT_THEME_PROFILES: Record<ResolvedTheme, ResolvedThemeLook> = {
  dark: {
    backgroundMode: 'phase',
    pillBackgroundMode: 'match',
    accentPreset: 'theme',
    timerFont: 'sans',
    cardBorderRadius: 8,
    pillBorderRadius: 16,
    cardOpacity: 100,
    pillOpacity: 100,
  },
  light: {
    backgroundMode: 'phase',
    pillBackgroundMode: 'match',
    accentPreset: 'theme',
    timerFont: 'sans',
    cardBorderRadius: 10,
    pillBorderRadius: 18,
    cardOpacity: 100,
    pillOpacity: 100,
  },
  aurora: {
    backgroundMode: 'phase',
    pillBackgroundMode: 'match',
    accentPreset: 'theme',
    timerFont: 'sans',
    cardBorderRadius: 16,
    pillBorderRadius: 24,
    cardOpacity: 95,
    pillOpacity: 95,
  },
  paper: {
    backgroundMode: 'phase',
    pillBackgroundMode: 'match',
    accentPreset: 'theme',
    timerFont: 'sans',
    cardBorderRadius: 14,
    pillBorderRadius: 22,
    cardOpacity: 100,
    pillOpacity: 100,
  },
  maxFocus: {
    backgroundMode: 'phase',
    pillBackgroundMode: 'match',
    accentPreset: 'theme',
    timerFont: 'sans',
    cardBorderRadius: 4,
    pillBorderRadius: 8,
    cardOpacity: 100,
    pillOpacity: 100,
  },
};

export function getThemeLook(
  settings: GojehSettings,
  theme: ResolvedTheme,
): ResolvedThemeLook {
  const defaults = DEFAULT_THEME_PROFILES[theme];
  const saved = settings.themeProfiles?.[theme];
  if (saved) {
    return {
      backgroundMode: saved.backgroundMode ?? defaults.backgroundMode,
      pillBackgroundMode: saved.pillBackgroundMode ?? defaults.pillBackgroundMode,
      accentPreset: saved.accentPreset ?? defaults.accentPreset,
      timerFont: saved.timerFont ?? defaults.timerFont,
      cardBorderRadius: saved.cardBorderRadius ?? defaults.cardBorderRadius,
      pillBorderRadius: saved.pillBorderRadius ?? defaults.pillBorderRadius,
      cardOpacity: saved.cardOpacity ?? defaults.cardOpacity,
      pillOpacity: saved.pillOpacity ?? defaults.pillOpacity,
    };
  }

  // Graceful fallback for existing settings.json before themeProfiles is seeded
  const matchesLegacyTheme =
    settings.theme === theme ||
    (settings.theme === 'system' && (theme === 'dark' || theme === 'light'));
  if (!settings.themeProfiles && matchesLegacyTheme) {
    return {
      backgroundMode: settings.backgroundMode ?? defaults.backgroundMode,
      pillBackgroundMode: settings.pillBackgroundMode ?? defaults.pillBackgroundMode,
      accentPreset: settings.accentPreset ?? defaults.accentPreset,
      timerFont: settings.timerFont ?? defaults.timerFont,
      cardBorderRadius: settings.cardBorderRadius ?? defaults.cardBorderRadius,
      pillBorderRadius: settings.pillBorderRadius ?? defaults.pillBorderRadius,
      cardOpacity: settings.cardOpacity ?? defaults.cardOpacity,
      pillOpacity: settings.pillOpacity ?? defaults.pillOpacity,
    };
  }

  return { ...defaults };
}

export function patchThemeLook(
  settings: GojehSettings,
  theme: ResolvedTheme,
  patch: Partial<ThemeLookProfile>,
): GojehSettings {
  const currentForTheme = getThemeLook(settings, theme);
  const nextForTheme: ResolvedThemeLook = { ...currentForTheme, ...patch };
  return {
    ...settings,
    themeProfiles: {
      ...(settings.themeProfiles ?? {}),
      [theme]: nextForTheme,
    },
  };
}

export interface AccentSwatch {
  id: AccentPreset;
  label: string;
  hex?: string;
  lightHex?: string;
}

export const ACCENT_SWATCHES: AccentSwatch[] = [
  { id: 'theme', label: 'Theme default' },
  { id: 'tomato', label: 'Tomato', hex: '#ff5d47', lightHex: '#d94836' },
  { id: 'coral', label: 'Rose Coral', hex: '#ff5b7f', lightHex: '#db3c66' },
  { id: 'matcha', label: 'Matcha', hex: '#34d399', lightHex: '#1f8a65' },
  { id: 'amber', label: 'Amber', hex: '#f59e0b', lightHex: '#c97706' },
  { id: 'lavender', label: 'Lavender', hex: '#8b6cff', lightHex: '#6c4ee8' },
  { id: 'sky', label: 'Sky', hex: '#38bdf8', lightHex: '#2579b8' },
  { id: 'cover', label: 'Match album cover' },
];

export function isLightSurfaceTheme(theme: ResolvedTheme): boolean {
  return theme === 'light' || theme === 'paper';
}

export function resolveThemeMode(
  theme: ThemeMode | undefined,
  systemPrefersLight: boolean,
): ResolvedTheme {
  if (
    theme === 'light' ||
    theme === 'dark' ||
    theme === 'aurora' ||
    theme === 'paper' ||
    theme === 'maxFocus'
  ) {
    return theme;
  }
  return systemPrefersLight ? 'light' : 'dark';
}

export function rgbStringToHex(rgb: string | undefined): string | null {
  if (!rgb) return null;
  const parts = rgb.split(',').map((p) => Number(p.trim()));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  return (
    '#' +
    parts
      .map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'))
      .join('')
  );
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(255, 93, 71, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function resolveFocusAccentHex(
  preset: AccentPreset | undefined,
  defaultHex: string,
  isLight: boolean,
  coverRgb: string | undefined,
): string {
  if (!preset || preset === 'theme') return defaultHex;
  if (preset === 'cover') {
    return rgbStringToHex(coverRgb) ?? defaultHex;
  }
  const match = ACCENT_SWATCHES.find((s) => s.id === preset);
  if (!match) return defaultHex;
  return (isLight ? match.lightHex : match.hex) ?? defaultHex;
}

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
  dayResetHour: number; // 0..6 local hour when a new logical day starts
  resetTimerOnNewDay: boolean;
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
  ambientEnabled: boolean;
  ambientVolume: number; // 0..1
  ambientTone: number; // -1..1 (Warm <-> Bright)
  ambientSyncMode: AmbientSyncMode;
  ambientMix: AmbientMix;
  backgroundMode: BackgroundMode;
  theme: ThemeMode;
  pillTheme: PillThemeMode;
  pillBackgroundMode: PillBackgroundMode;
  cardBorderRadius: number;
  pillBorderRadius: number;
  cardOpacity: number; // 55..100
  pillOpacity: number; // 55..100
  pillAutoHideControls: boolean;
  accentPreset: AccentPreset;
  timerFont: TimerFont;
  themeProfiles?: Partial<Record<ResolvedTheme, ThemeLookProfile>>;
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

export interface PersistedTimerState {
  phase: Phase;
  status: 'idle' | 'running' | 'paused';
  remainingMs: number;
  totalMs: number;
  cycleCount: number;
  savedAt: string; // ISO timestamp
}

export interface PersistedState {
  settings: GojehSettings;
  sessions: SessionRecord[];
  customChimeDataUrl?: string;
  timerState?: PersistedTimerState | null;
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
  dayResetHour: 5,
  resetTimerOnNewDay: true,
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
  ambientEnabled: false,
  ambientVolume: 0.5,
  ambientTone: 0,
  ambientSyncMode: 'focusOnly',
  ambientMix: { brown: 0.7 },
  backgroundMode: 'phase',
  theme: 'dark',
  pillTheme: 'match',
  pillBackgroundMode: 'match',
  cardBorderRadius: 8,
  pillBorderRadius: 16,
  cardOpacity: 100,
  pillOpacity: 100,
  pillAutoHideControls: false,
  accentPreset: 'theme',
  timerFont: 'sans',
  showNowPlaying: true,
  nowPlayingCollapsed: false,
  autoCheckUpdates: true,
  onboardingCompleted: false,
};

export interface PhasePalette {
  accent: string;
  glow: string;
  tintTop: string;
  tintBottom: string;
  surface: string;
}

export const PHASE_META: Record<
  Phase,
  {
    label: string;
    shortLabel: string;
    palettes: Record<ResolvedTheme, PhasePalette>;
  }
> = {
  focus: {
    label: 'Focus',
    shortLabel: 'Focus',
    palettes: {
      dark: {
        accent: '#ff5d47',
        glow: 'rgba(255, 93, 71, 0.36)',
        tintTop: 'rgba(235, 58, 42, 0.25)',
        tintBottom: 'rgba(165, 24, 34, 0.16)',
        surface: '#150d10',
      },
      light: {
        accent: '#e84935',
        glow: 'rgba(232, 73, 53, 0.24)',
        tintTop: 'rgba(255, 115, 92, 0.26)',
        tintBottom: 'rgba(255, 168, 150, 0.22)',
        surface: '#fdf4f2',
      },
      aurora: {
        accent: '#ff5b6e',
        glow: 'rgba(255, 91, 110, 0.38)',
        tintTop: 'rgba(255, 91, 110, 0.30)',
        tintBottom: 'rgba(139, 108, 255, 0.28)',
        surface: '#14162e',
      },
      paper: {
        accent: '#d14a3a',
        glow: 'rgba(209, 74, 58, 0.25)',
        tintTop: 'rgba(209, 74, 58, 0.16)',
        tintBottom: 'rgba(227, 185, 146, 0.24)',
        surface: '#fff9f1',
      },
      maxFocus: {
        accent: '#d4d4d4',
        glow: 'rgba(212, 212, 212, 0.14)',
        tintTop: 'rgba(255, 255, 255, 0.03)',
        tintBottom: 'rgba(255, 255, 255, 0.02)',
        surface: '#121212',
      },
    },
  },
  shortBreak: {
    label: 'Short Break',
    shortLabel: 'Break',
    palettes: {
      dark: {
        accent: '#34d399',
        glow: 'rgba(52, 211, 153, 0.32)',
        tintTop: 'rgba(34, 197, 138, 0.22)',
        tintBottom: 'rgba(14, 122, 92, 0.14)',
        surface: '#0c1512',
      },
      light: {
        accent: '#10b981',
        glow: 'rgba(16, 185, 129, 0.22)',
        tintTop: 'rgba(52, 211, 153, 0.24)',
        tintBottom: 'rgba(110, 231, 183, 0.20)',
        surface: '#f1fbf7',
      },
      aurora: {
        accent: '#2edac3',
        glow: 'rgba(46, 218, 195, 0.34)',
        tintTop: 'rgba(46, 218, 195, 0.28)',
        tintBottom: 'rgba(72, 118, 255, 0.26)',
        surface: '#0e182a',
      },
      paper: {
        accent: '#3e8b6d',
        glow: 'rgba(62, 139, 109, 0.22)',
        tintTop: 'rgba(62, 139, 109, 0.15)',
        tintBottom: 'rgba(216, 206, 184, 0.22)',
        surface: '#f8faf4',
      },
      maxFocus: {
        accent: '#9e9e9e',
        glow: 'rgba(158, 158, 158, 0.12)',
        tintTop: 'rgba(255, 255, 255, 0.025)',
        tintBottom: 'rgba(255, 255, 255, 0.015)',
        surface: '#121212',
      },
    },
  },
  longBreak: {
    label: 'Long Break',
    shortLabel: 'Rest',
    palettes: {
      dark: {
        accent: '#818cf8',
        glow: 'rgba(129, 140, 248, 0.34)',
        tintTop: 'rgba(108, 118, 246, 0.24)',
        tintBottom: 'rgba(67, 56, 180, 0.16)',
        surface: '#0e101a',
      },
      light: {
        accent: '#6366f1',
        glow: 'rgba(99, 102, 241, 0.24)',
        tintTop: 'rgba(129, 140, 248, 0.26)',
        tintBottom: 'rgba(165, 180, 252, 0.22)',
        surface: '#f3f4fe',
      },
      aurora: {
        accent: '#8b6cff',
        glow: 'rgba(139, 108, 255, 0.36)',
        tintTop: 'rgba(139, 108, 255, 0.32)',
        tintBottom: 'rgba(56, 189, 248, 0.24)',
        surface: '#121230',
      },
      paper: {
        accent: '#4a7dba',
        glow: 'rgba(74, 125, 186, 0.22)',
        tintTop: 'rgba(74, 125, 186, 0.16)',
        tintBottom: 'rgba(214, 208, 198, 0.22)',
        surface: '#f5f7fa',
      },
      maxFocus: {
        accent: '#7a7a7a',
        glow: 'rgba(122, 122, 122, 0.10)',
        tintTop: 'rgba(255, 255, 255, 0.02)',
        tintBottom: 'rgba(255, 255, 255, 0.01)',
        surface: '#121212',
      },
    },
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

export const MIN_DAY_RESET_HOUR = 0;
export const MAX_DAY_RESET_HOUR = 6;
export const DEFAULT_DAY_RESET_HOUR = 5;

export function clampDayResetHour(hour: number | undefined): number {
  if (typeof hour !== 'number' || !Number.isFinite(hour)) {
    return DEFAULT_DAY_RESET_HOUR;
  }
  return Math.min(MAX_DAY_RESET_HOUR, Math.max(MIN_DAY_RESET_HOUR, Math.round(hour)));
}

export function formatDayResetHour(hour: number | undefined): string {
  const h = clampDayResetHour(hour);
  return h === 0 ? '12 AM' : `${h} AM`;
}

/**
 * Returns the YYYY-MM-DD key for the logical day containing `date`.
 * Hours before `dayResetHour` (local time) belong to the previous calendar day,
 * keeping late-night focus sessions grouped together without DST drift.
 */
export function getLogicalDayKey(date: Date, dayResetHour = DEFAULT_DAY_RESET_HOUR): string {
  const resetHour = clampDayResetHour(dayResetHour);
  const logical = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (date.getHours() < resetHour) {
    logical.setDate(logical.getDate() - 1);
  }
  const y = logical.getFullYear();
  const m = String(logical.getMonth() + 1).padStart(2, '0');
  const d = String(logical.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Milliseconds from `now` until just after the next local `dayResetHour:00:00` boundary.
 */
export function getMsUntilNextDayReset(now: Date, dayResetHour = DEFAULT_DAY_RESET_HOUR): number {
  const resetHour = clampDayResetHour(dayResetHour);
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), resetHour, 0, 1, 0);
  if (next.getTime() <= now.getTime()) {
    next.setDate(next.getDate() + 1);
  }
  return Math.max(1000, next.getTime() - now.getTime());
}

export function getTodayIsoDate(dayResetHour = DEFAULT_DAY_RESET_HOUR): string {
  return getLogicalDayKey(new Date(), dayResetHour);
}

export function countTodayFocusSessions(
  sessions: SessionRecord[],
  dayResetHour = DEFAULT_DAY_RESET_HOUR,
  logicalDayKey?: string,
): number {
  const targetDay = logicalDayKey ?? getLogicalDayKey(new Date(), dayResetHour);
  return sessions.filter((s) => {
    if (s.phase !== 'focus') return false;
    const dt = new Date(s.completedAt);
    if (Number.isNaN(dt.getTime())) return false;
    return getLogicalDayKey(dt, dayResetHour) === targetDay;
  }).length;
}
