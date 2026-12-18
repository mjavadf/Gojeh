import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { hostBridge } from './bridge/hostBridge';
import { Controls } from './components/Controls';
import { DailyDots } from './components/DailyDots';
import { AuroraRibbons, PaperScenery } from './components/Icons';
import { MiniPill } from './components/MiniPill';
import { NowPlayingBar } from './components/NowPlayingBar';
import { OnboardingWizard } from './components/OnboardingWizard';
import { PhaseTabs } from './components/PhaseTabs';
import { ResizeHandles } from './components/ResizeHandles';
import { SettingsDrawer, SettingsTab } from './components/SettingsDrawer';
import { SoundscapePopover } from './components/SoundscapePopover';
import { TimerRing } from './components/TimerRing';
import { TitleBar } from './components/TitleBar';
import { AmbientEngine } from './engine/ambientEngine';
import { playCompletionChime, playSoftClick } from './engine/soundEngine';
import { TimerEngine } from './engine/timerEngine';
import {
  AmbientSoundId,
  ChimePreset,
  clampAmbientTone,
  clampDayResetHour,
  countTodayFocusSessions,
  DEFAULT_AMBIENT_MIX,
  DEFAULT_SETTINGS,
  formatTime,
  getLogicalDayKey,
  getMsUntilNextDayReset,
  getThemeLook,
  GojehSettings,
  hasActiveAmbientLayers,
  hexToRgba,
  isLightSurfaceTheme,
  MediaStatus,
  patchThemeLook,
  Phase,
  PHASE_META,
  ResolvedTheme,
  resolveFocusAccentHex,
  resolveThemeMode,
  sanitizeAmbientMix,
  SessionRecord,
  THEME_DISPLAY_NAMES,
  ThemeLookProfile,
  TimerSnapshot,
  UpdateState,
  WindowMode,
} from './engine/types';

const THEME_CYCLE: ResolvedTheme[] = ['dark', 'light', 'aurora', 'paper', 'maxFocus'];

export const App: React.FC = () => {
  const [settings, setSettings] = useState<GojehSettings>(DEFAULT_SETTINGS);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [activeDayKey, setActiveDayKey] = useState<string>(() =>
    getLogicalDayKey(new Date(), DEFAULT_SETTINGS.dayResetHour),
  );
  const [mode, setMode] = useState<WindowMode>('card');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsRequestedTab, setSettingsRequestedTab] = useState<SettingsTab | null>(null);
  const [soundscapeOpen, setSoundscapeOpen] = useState(false);
  const [ambientAuditioning, setAmbientAuditioning] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [systemPrefersLight, setSystemPrefersLight] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: light)').matches
      : false,
  );
  const [mediaStatus, setMediaStatus] = useState<MediaStatus | null>(null);
  const [customChimeDataUrl, setCustomChimeDataUrl] = useState<string | null>(null);
  const [updateState, setUpdateState] = useState<UpdateState>({
    status: 'idle',
    currentVersion: '1.0.0',
    canAutoInstall: false,
  });
  const [celebrating, setCelebrating] = useState(false);
  const celebrateTimerRef = useRef<number | null>(null);
  const [themeToast, setThemeToast] = useState<{ label: string; seq: number } | null>(null);
  const themeToastTimerRef = useRef<number | null>(null);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const sessionsRef = useRef(sessions);
  sessionsRef.current = sessions;
  const activeDayKeyRef = useRef(activeDayKey);
  activeDayKeyRef.current = activeDayKey;
  const prevResetHourRef = useRef(settings.dayResetHour);
  const customChimeRef = useRef(customChimeDataUrl);
  customChimeRef.current = customChimeDataUrl;
  const wasFocusRunningRef = useRef(false);
  const hasLoadedInitialStateRef = useRef(false);

  const engineRef = useRef<TimerEngine | null>(null);
  const ambientEngineRef = useRef<AmbientEngine | null>(null);
  const [snapshot, setSnapshot] = useState<TimerSnapshot>(() => ({
    phase: 'focus',
    status: 'idle',
    remainingMs: DEFAULT_SETTINGS.focusMinutes * 60 * 1000,
    totalMs: DEFAULT_SETTINGS.focusMinutes * 60 * 1000,
    progress: 0,
    cycleCount: 0,
  }));
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  const handlePhaseComplete = useCallback(
    (completedPhase: Phase, nextPhase: Phase, record: SessionRecord) => {
      const currentSettings = settingsRef.current;

      setSessions((prev) => [...prev, record]);
      hostBridge.logSession(record);

      if (completedPhase === 'focus') {
        if (celebrateTimerRef.current !== null) {
          window.clearTimeout(celebrateTimerRef.current);
        }
        setCelebrating(true);
        celebrateTimerRef.current = window.setTimeout(() => {
          setCelebrating(false);
          celebrateTimerRef.current = null;
        }, 1500);
      }

      if (currentSettings.soundEnabled) {
        ambientEngineRef.current?.duckForChime();
        playCompletionChime(
          completedPhase,
          currentSettings.soundVolume,
          currentSettings.chimePreset,
          customChimeRef.current,
        );
      }

      if (currentSettings.notificationsEnabled) {
        const title =
          completedPhase === 'focus' ? 'Focus session complete' : 'Break finished';
        const body =
          nextPhase === 'focus'
            ? 'Time to dive back in.'
            : nextPhase === 'longBreak'
              ? 'Great streak — enjoy a long break.'
              : 'Take a quick breather.';
        hostBridge.notify(title, body, nextPhase, currentSettings.soundEnabled);
      }
    },
    [],
  );

  // Initialize TimerEngine and AmbientEngine once
  useEffect(() => {
    const engine = new TimerEngine(settingsRef.current, {
      onChange: (next) => setSnapshot(next),
      onPhaseComplete: handlePhaseComplete,
    });
    const ambient = new AmbientEngine();
    engineRef.current = engine;
    ambientEngineRef.current = ambient;
    setSnapshot(engine.getSnapshot());

    return () => {
      engine.destroy();
      engineRef.current = null;
      ambient.destroy();
      ambientEngineRef.current = null;
      if (celebrateTimerRef.current !== null) {
        window.clearTimeout(celebrateTimerRef.current);
        celebrateTimerRef.current = null;
      }
      if (themeToastTimerRef.current !== null) {
        window.clearTimeout(themeToastTimerRef.current);
        themeToastTimerRef.current = null;
      }
    };
  }, [handlePhaseComplete]);

  const updateSettings = useCallback((patch: Partial<GojehSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      engineRef.current?.updateSettings(next);
      hostBridge.saveSettings(next);
      if (patch.alwaysOnTop !== undefined) {
        hostBridge.setAlwaysOnTop(patch.alwaysOnTop);
      }
      return next;
    });
  }, []);

  const updateThemeLook = useCallback(
    (theme: ResolvedTheme, patch: Partial<ThemeLookProfile>) => {
      setSettings((prev) => {
        const next = patchThemeLook(prev, theme, patch);
        hostBridge.saveSettings(next);
        return next;
      });
    },
    [],
  );

  const showHudToast = useCallback((label: string, durationMs: number) => {
    if (themeToastTimerRef.current !== null) {
      window.clearTimeout(themeToastTimerRef.current);
    }
    setThemeToast((prev) => ({
      label,
      seq: (prev?.seq ?? 0) + 1,
    }));
    themeToastTimerRef.current = window.setTimeout(() => {
      setThemeToast(null);
      themeToastTimerRef.current = null;
    }, durationMs);
  }, []);

  const handleToggleAmbientEnabled = useCallback(
    (enabled: boolean) => {
      const currentMix = sanitizeAmbientMix(settingsRef.current.ambientMix);
      const nextMix =
        enabled && !hasActiveAmbientLayers(currentMix) ? { ...DEFAULT_AMBIENT_MIX } : currentMix;
      updateSettings({ ambientEnabled: enabled, ambientMix: nextMix });
      setAmbientAuditioning(enabled);
    },
    [updateSettings],
  );

  const handleToggleAmbientLayer = useCallback(
    (id: AmbientSoundId) => {
      const current = settingsRef.current;
      const mix = sanitizeAmbientMix(current.ambientMix);
      const isSelected = (mix[id] ?? 0) > 0.001;

      if (!current.ambientEnabled) {
        // Picking a sound while ambient is off enables ambient with only that sound
        const preservedLevel = isSelected ? (mix[id] ?? 0.7) : 0.7;
        updateSettings({ ambientEnabled: true, ambientMix: { [id]: preservedLevel } });
        setAmbientAuditioning(true);
        return;
      }

      if (isSelected) {
        const nextMix = { ...mix };
        delete nextMix[id];
        const remaining = hasActiveAmbientLayers(nextMix);
        updateSettings({
          ambientEnabled: remaining,
          ambientMix: nextMix,
        });
        if (!remaining) {
          setAmbientAuditioning(false);
        }
      } else {
        updateSettings({ ambientMix: { ...mix, [id]: 0.7 } });
        setAmbientAuditioning(true);
      }
    },
    [updateSettings],
  );

  const handleAmbientLayerVolume = useCallback(
    (id: AmbientSoundId, volume: number) => {
      const clamped = Math.min(1, Math.max(0.05, Math.round(volume * 100) / 100));
      const mix = sanitizeAmbientMix(settingsRef.current.ambientMix);
      updateSettings({ ambientMix: { ...mix, [id]: clamped } });
      if (settingsRef.current.ambientEnabled) {
        setAmbientAuditioning(true);
      }
    },
    [updateSettings],
  );

  const handleAmbientMasterVolume = useCallback(
    (volume: number) => {
      const clamped = Math.min(1, Math.max(0.05, Math.round(volume * 100) / 100));
      updateSettings({ ambientVolume: clamped });
      if (settingsRef.current.ambientEnabled) {
        setAmbientAuditioning(true);
      }
    },
    [updateSettings],
  );

  const handleAmbientToneChange = useCallback(
    (tone: number) => {
      updateSettings({ ambientTone: clampAmbientTone(tone) });
      if (settingsRef.current.ambientEnabled) {
        setAmbientAuditioning(true);
      }
    },
    [updateSettings],
  );

  const switchMode = useCallback((nextMode: WindowMode) => {
    setMode(nextMode);
    if (nextMode === 'mini') {
      setSettingsOpen(false);
      setSoundscapeOpen(false);
    }
    hostBridge.setWindowMode(nextMode);
  }, []);

  const persistTimerSnapshot = useCallback((snap: TimerSnapshot) => {
    hostBridge.saveTimerState({
      phase: snap.phase,
      status: snap.status,
      remainingMs: Math.round(snap.remainingMs),
      totalMs: Math.round(snap.totalMs),
      cycleCount: snap.cycleCount,
      savedAt: new Date().toISOString(),
    });
  }, []);

  const handleQuit = useCallback(() => {
    if (hasLoadedInitialStateRef.current && engineRef.current) {
      persistTimerSnapshot(engineRef.current.getSnapshot());
    }
    hostBridge.quitApp();
  }, [persistTimerSnapshot]);

  const toggleTimer = useCallback(() => {
    if (settingsRef.current.soundEnabled) {
      playSoftClick(settingsRef.current.soundVolume);
    }
    engineRef.current?.toggle();
  }, []);

  const handleSetCustomTime = useCallback(
    (durationMs: number) => {
      const engine = engineRef.current;
      if (!engine) return;
      const activePhase = engine.getSnapshot().phase;
      const seconds = Math.min(180 * 60, Math.max(5, Math.round(durationMs / 1000)));
      const minutes = Math.max(1, Math.round(seconds / 60));

      engine.setCustomDuration(seconds * 1000);

      if (activePhase === 'focus') {
        updateSettings({ focusMinutes: minutes, focusDurationSeconds: seconds });
      } else if (activePhase === 'shortBreak') {
        updateSettings({ shortBreakMinutes: minutes, shortBreakDurationSeconds: seconds });
      } else {
        updateSettings({ longBreakMinutes: minutes, longBreakDurationSeconds: seconds });
      }
    },
    [updateSettings],
  );

  // Subscribe to native host messages (initial state, tray commands, global hotkeys)
  useEffect(() => {
    const unsub = hostBridge.subscribe((msg) => {
      switch (msg.type) {
        case 'state:loaded': {
          const rawMix = msg.payload.settings?.ambientMix;
          const loadedMix =
            rawMix === undefined || rawMix === null
              ? { ...DEFAULT_AMBIENT_MIX }
              : sanitizeAmbientMix(rawMix);
          const resolvedMix =
            msg.payload.settings?.ambientEnabled && !hasActiveAmbientLayers(loadedMix)
              ? { ...DEFAULT_AMBIENT_MIX }
              : loadedMix;
          let merged: GojehSettings = {
            ...DEFAULT_SETTINGS,
            ...msg.payload.settings,
            dayResetHour: clampDayResetHour(msg.payload.settings?.dayResetHour),
            resetTimerOnNewDay:
              msg.payload.settings?.resetTimerOnNewDay ?? DEFAULT_SETTINGS.resetTimerOnNewDay,
            ambientVolume: Math.min(
              1,
              Math.max(0.05, msg.payload.settings?.ambientVolume ?? DEFAULT_SETTINGS.ambientVolume),
            ),
            ambientTone: clampAmbientTone(msg.payload.settings?.ambientTone),
            ambientSyncMode:
              msg.payload.settings?.ambientSyncMode === 'always' ? 'always' : 'focusOnly',
            ambientMix: resolvedMix,
          };
          // Seed the active theme profile once when upgrading from earlier versions without themeProfiles
          if (!merged.themeProfiles) {
            const prefersLight =
              typeof window !== 'undefined' &&
              window.matchMedia('(prefers-color-scheme: light)').matches;
            const initialTheme = resolveThemeMode(merged.theme, prefersLight);
            merged = patchThemeLook(merged, initialTheme, {
              backgroundMode: merged.backgroundMode,
              pillBackgroundMode: merged.pillBackgroundMode,
              accentPreset: merged.accentPreset,
              timerFont: merged.timerFont,
              cardBorderRadius: merged.cardBorderRadius,
              pillBorderRadius: merged.pillBorderRadius,
              cardOpacity: merged.cardOpacity,
              pillOpacity: merged.pillOpacity,
            });
          }
          prevResetHourRef.current = merged.dayResetHour;
          const loadedDayKey = getLogicalDayKey(new Date(), merged.dayResetHour);
          activeDayKeyRef.current = loadedDayKey;
          setActiveDayKey(loadedDayKey);
          const loadedSessions = msg.payload.sessions ?? [];
          setSettings(merged);
          setSessions(loadedSessions);
          setCustomChimeDataUrl(msg.payload.customChimeDataUrl ?? null);
          engineRef.current?.updateSettings(merged);

          const savedTimer = msg.payload.timerState;
          const savedAtDate = savedTimer?.savedAt ? new Date(savedTimer.savedAt) : null;
          const isSameLogicalDay =
            savedAtDate !== null &&
            !Number.isNaN(savedAtDate.getTime()) &&
            getLogicalDayKey(savedAtDate, merged.dayResetHour) === loadedDayKey;

          if (savedTimer && (isSameLogicalDay || !merged.resetTimerOnNewDay)) {
            engineRef.current?.restoreState(savedTimer);
          } else {
            engineRef.current?.selectPhase('focus');
            const todayFocusCount = countTodayFocusSessions(
              loadedSessions,
              merged.dayResetHour,
              loadedDayKey,
            );
            const interval = Math.max(1, merged.longBreakInterval);
            engineRef.current?.setCycleCount(todayFocusCount % interval);
            if (savedTimer && engineRef.current) {
              persistTimerSnapshot(engineRef.current.getSnapshot());
            }
          }

          hasLoadedInitialStateRef.current = true;
          if (!merged.onboardingCompleted) {
            setOnboardingOpen(true);
          }
          break;
        }
        case 'sessions:updated':
          setSessions(msg.payload ?? []);
          break;
        case 'sound:customLoaded':
          setCustomChimeDataUrl(msg.payload.dataUrl);
          setSettings((prev) => ({
            ...prev,
            chimePreset: 'custom',
            customChimeName: msg.payload.fileName,
          }));
          playCompletionChime('focus', settingsRef.current.soundVolume, 'custom', msg.payload.dataUrl);
          break;
        case 'media:status':
          setMediaStatus(msg.payload);
          break;
        case 'update:state':
          setUpdateState(msg.payload);
          break;
        case 'command:toggleTimer':
          toggleTimer();
          break;
        case 'command:skipPhase':
          engineRef.current?.skip();
          break;
        case 'command:resetTimer':
          engineRef.current?.reset();
          break;
        case 'command:setMode':
          setMode(msg.payload.mode);
          if (msg.payload.mode === 'mini') {
            setSettingsOpen(false);
            setSoundscapeOpen(false);
          }
          break;
        case 'command:setSettingsOpen':
          if (msg.payload.tab) setSettingsRequestedTab(msg.payload.tab);
          setSettingsOpen(Boolean(msg.payload.open));
          if (msg.payload.open) setSoundscapeOpen(false);
          break;
        case 'command:setSoundscapeOpen':
          setSoundscapeOpen(Boolean(msg.payload.open));
          if (msg.payload.open) setSettingsOpen(false);
          break;
        case 'command:setDemoTimer':
          engineRef.current?.setDemoState(
            msg.payload.remainingSeconds,
            msg.payload.totalSeconds,
            msg.payload.cycleCount,
            msg.payload.status,
          );
          break;
        case 'command:openOnboarding':
          setSettingsOpen(false);
          setSoundscapeOpen(false);
          setMode('card');
          setOnboardingOpen(true);
          break;
        case 'command:setAlwaysOnTop':
          setSettings((prev) => {
            const next = { ...prev, alwaysOnTop: msg.payload.enabled };
            hostBridge.saveSettings(next);
            return next;
          });
          break;
        case 'command:setAmbientEnabled':
          setSettings((prev) => {
            const mix = sanitizeAmbientMix(prev.ambientMix);
            const nextMix =
              msg.payload.enabled && !hasActiveAmbientLayers(mix)
                ? { ...DEFAULT_AMBIENT_MIX }
                : mix;
            const next = {
              ...prev,
              ambientEnabled: msg.payload.enabled,
              ambientMix: nextMix,
            };
            hostBridge.saveSettings(next);
            return next;
          });
          break;
      }
    });

    hostBridge.requestInitialState();
    return unsub;
  }, [persistTimerSnapshot, toggleTimer]);

  // Sync active logical day immediately when user changes dayResetHour in Settings
  useEffect(() => {
    const normalized = clampDayResetHour(settings.dayResetHour);
    if (prevResetHourRef.current !== normalized) {
      prevResetHourRef.current = normalized;
      const nextKey = getLogicalDayKey(new Date(), normalized);
      activeDayKeyRef.current = nextKey;
      setActiveDayKey(nextKey);
    }
  }, [settings.dayResetHour]);

  const checkDayRollover = useCallback(() => {
    const resetHour = clampDayResetHour(settingsRef.current.dayResetHour);
    const currentDayKey = getLogicalDayKey(new Date(), resetHour);
    if (currentDayKey === activeDayKeyRef.current) return;

    // Defer rollover while a timer is running or paused so an active session is never disrupted
    if (snapshotRef.current.status !== 'idle') return;

    activeDayKeyRef.current = currentDayKey;
    setActiveDayKey(currentDayKey);

    const newDayFocusCount = countTodayFocusSessions(
      sessionsRef.current,
      resetHour,
      currentDayKey,
    );
    if (newDayFocusCount === 0) {
      engineRef.current?.resetCycle();
    } else {
      const interval = Math.max(1, settingsRef.current.longBreakInterval);
      const mod = newDayFocusCount % interval;
      const syncedCycle = mod === 0 && snapshotRef.current.phase === 'longBreak' ? interval : mod;
      engineRef.current?.setCycleCount(syncedCycle);
    }
  }, []);

  // Watch for logical day rollover (exact cutoff timer + wake/focus/interval fallbacks)
  useEffect(() => {
    let timeoutId: number | null = null;
    const scheduleNext = () => {
      const ms = getMsUntilNextDayReset(new Date(), settings.dayResetHour);
      timeoutId = window.setTimeout(() => {
        checkDayRollover();
        scheduleNext();
      }, ms);
    };

    scheduleNext();
    const intervalId = window.setInterval(checkDayRollover, 60_000);
    const onFocusOrVisible = () => {
      if (document.visibilityState !== 'hidden') {
        checkDayRollover();
      }
    };

    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [settings.dayResetHour, checkDayRollover]);

  // Complete any deferred day rollover as soon as the timer returns to idle
  useEffect(() => {
    if (snapshot.status === 'idle') {
      checkDayRollover();
    }
  }, [snapshot.status, checkDayRollover]);

  const todayCount = useMemo(
    () => countTodayFocusSessions(sessions, settings.dayResetHour, activeDayKey),
    [sessions, settings.dayResetHour, activeDayKey],
  );

  const cardTheme = resolveThemeMode(settings.theme, systemPrefersLight);
  const pillTheme =
    settings.pillTheme === 'match'
      ? cardTheme
      : resolveThemeMode(settings.pillTheme, systemPrefersLight);
  const activeTheme: ResolvedTheme = mode === 'mini' ? pillTheme : cardTheme;
  const isLightTheme = isLightSurfaceTheme(activeTheme);

  const cardLook = getThemeLook(settings, cardTheme);
  const pillLook = getThemeLook(settings, pillTheme);
  const activeLook = mode === 'mini' ? pillLook : cardLook;

  const phaseMeta = PHASE_META[snapshot.phase];
  const palette = phaseMeta.palettes[activeTheme];
  const coverRgb = mediaStatus?.coverRgb;

  const activeAccentHex =
    snapshot.phase === 'focus'
      ? resolveFocusAccentHex(activeLook.accentPreset, palette.accent, isLightTheme, coverRgb)
      : palette.accent;

  const hasCustomFocusAccent =
    snapshot.phase === 'focus' && activeAccentHex.toLowerCase() !== palette.accent.toLowerCase();

  // Keep Windows tray + taskbar icon & tooltip synced cleanly (including theme/accent colors)
  const formattedTime = formatTime(snapshot.remainingMs);
  const remainingSeconds = Math.max(0, Math.ceil(snapshot.remainingMs / 1000));
  const progressStep = Math.round(snapshot.progress * 48);
  useEffect(() => {
    const label = PHASE_META[snapshot.phase].shortLabel;
    document.title =
      snapshot.status === 'running' ? `${formattedTime} · ${label} — Gojeh` : 'Gojeh';

    hostBridge.syncTrayState({
      phase: snapshot.phase,
      status: snapshot.status,
      formattedTime,
      todayCount,
      progress: progressStep / 48,
      accentHex: activeAccentHex,
    });
  }, [snapshot.phase, snapshot.status, progressStep, formattedTime, todayCount, activeAccentHex]);

  // Persist live timer state on transitions and once per second while counting down
  useEffect(() => {
    if (!hasLoadedInitialStateRef.current) return;
    persistTimerSnapshot(snapshotRef.current);
  }, [
    snapshot.phase,
    snapshot.status,
    remainingSeconds,
    snapshot.totalMs,
    snapshot.cycleCount,
    persistTimerSnapshot,
  ]);

  // Flush final millisecond-accurate timer state on page unload/hide
  useEffect(() => {
    const flushTimerState = () => {
      if (!hasLoadedInitialStateRef.current || !engineRef.current) return;
      persistTimerSnapshot(engineRef.current.getSnapshot());
    };

    window.addEventListener('beforeunload', flushTimerState);
    window.addEventListener('pagehide', flushTimerState);
    return () => {
      window.removeEventListener('beforeunload', flushTimerState);
      window.removeEventListener('pagehide', flushTimerState);
    };
  }, [persistTimerSnapshot]);

  // End live ambient preview once both Soundscape popover and Settings are closed
  useEffect(() => {
    if (!soundscapeOpen && !settingsOpen && ambientAuditioning) {
      setAmbientAuditioning(false);
    }
  }, [soundscapeOpen, settingsOpen, ambientAuditioning]);

  // Procedural ambient soundscape playback (syncs with Focus or runs continuously)
  const isFocusRunning = snapshot.phase === 'focus' && snapshot.status === 'running';
  const activeAmbientMix = useMemo(
    () => sanitizeAmbientMix(settings.ambientMix),
    [settings.ambientMix],
  );
  const hasAmbientLayers = hasActiveAmbientLayers(activeAmbientMix);
  const ambientPreviewing =
    Boolean(settings.ambientEnabled) &&
    hasAmbientLayers &&
    settings.ambientSyncMode !== 'always' &&
    !isFocusRunning &&
    ambientAuditioning &&
    (soundscapeOpen || settingsOpen);
  const shouldPlayAmbient =
    Boolean(settings.ambientEnabled) &&
    hasAmbientLayers &&
    (settings.ambientSyncMode === 'always' || isFocusRunning || ambientPreviewing);

  useEffect(() => {
    ambientEngineRef.current?.update(
      shouldPlayAmbient,
      settings.ambientVolume ?? DEFAULT_SETTINGS.ambientVolume,
      activeAmbientMix,
      settings.ambientTone ?? 0,
    );
  }, [shouldPlayAmbient, settings.ambientVolume, activeAmbientMix, settings.ambientTone]);

  // Sync Windows media player (Spotify / Any) with Focus running state
  useEffect(() => {
    const isFocusRunning = snapshot.phase === 'focus' && snapshot.status === 'running';
    const wasFocusRunning = wasFocusRunningRef.current;
    wasFocusRunningRef.current = isFocusRunning;

    const currentSettings = settingsRef.current;
    if (!currentSettings.mediaAutoControl) return;

    if (!wasFocusRunning && isFocusRunning) {
      hostBridge.controlMedia('play', currentSettings.mediaTarget);
    } else if (wasFocusRunning && !isFocusRunning) {
      hostBridge.controlMedia('pause', currentSettings.mediaTarget);
    }
  }, [snapshot.phase, snapshot.status]);

  // Refresh Spotify / Windows media session detection when Settings or Onboarding opens
  useEffect(() => {
    if (
      (settingsOpen || onboardingOpen) &&
      (settings.mediaAutoControl ||
        cardLook.backgroundMode !== 'phase' ||
        pillLook.pillBackgroundMode !== 'phase' ||
        activeLook.accentPreset === 'cover' ||
        settings.showNowPlaying)
    ) {
      hostBridge.requestMediaStatus(settings.mediaTarget);
    }
  }, [
    settingsOpen,
    onboardingOpen,
    settings.mediaAutoControl,
    cardLook.backgroundMode,
    pillLook.pillBackgroundMode,
    activeLook.accentPreset,
    settings.showNowPlaying,
    settings.mediaTarget,
  ]);

  // Follow Windows OS Light/Dark preference when theme is set to 'system'
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = (ev: MediaQueryListEvent) => setSystemPrefersLight(ev.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Sync resolved theme, phase & timer font to document root + native Windows tray menu
  useEffect(() => {
    document.documentElement.dataset.theme = activeTheme;
    document.documentElement.dataset.phase = snapshot.phase;
    document.documentElement.dataset.timerFont = activeLook.timerFont;
    hostBridge.syncResolvedTheme(isLightTheme);
  }, [activeTheme, isLightTheme, snapshot.phase, activeLook.timerFont]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (onboardingOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        if (e.key === 'Escape') {
          setSettingsOpen(false);
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        toggleTimer();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        engineRef.current?.reset();
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        engineRef.current?.skip();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        switchMode(mode === 'card' ? 'mini' : 'card');
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        updateSettings({ alwaysOnTop: !settingsRef.current.alwaysOnTop });
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        const nextEnabled = !settingsRef.current.ambientEnabled;
        handleToggleAmbientEnabled(nextEnabled);
        showHudToast(
          nextEnabled
            ? settingsRef.current.ambientSyncMode === 'always' ||
              (snapshotRef.current.phase === 'focus' && snapshotRef.current.status === 'running')
              ? 'Soundscape · On'
              : 'Soundscape · Ready for Focus'
            : 'Soundscape · Off',
          mode === 'mini' ? 1150 : 1450,
        );
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        const nextIdx = (THEME_CYCLE.indexOf(activeTheme) + 1) % THEME_CYCLE.length;
        const nextTheme = THEME_CYCLE[nextIdx];
        if (mode === 'mini') {
          updateSettings({ pillTheme: nextTheme });
        } else {
          updateSettings({ theme: nextTheme });
        }
        showHudToast(THEME_DISPLAY_NAMES[nextTheme], mode === 'mini' ? 1150 : 1450);
      } else if (e.key === ',') {
        e.preventDefault();
        if (mode === 'card') {
          setSoundscapeOpen(false);
          setSettingsOpen((v) => !v);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (soundscapeOpen) {
          setSoundscapeOpen(false);
        } else if (settingsOpen) {
          setSettingsOpen(false);
        } else {
          hostBridge.hideToTray();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTheme,
    handleToggleAmbientEnabled,
    mode,
    onboardingOpen,
    settingsOpen,
    showHudToast,
    soundscapeOpen,
    switchMode,
    toggleTimer,
    updateSettings,
  ]);

  const isRunning = snapshot.status === 'running';

  const activeBackgroundMode =
    mode === 'mini'
      ? pillLook.pillBackgroundMode === 'match'
        ? cardLook.backgroundMode
        : pillLook.pillBackgroundMode
      : cardLook.backgroundMode;

  const hasCoverThumb = Boolean(mediaStatus?.detected && mediaStatus.thumbnailDataUrl);
  const useBlurredCover = activeBackgroundMode === 'blurredCover' && hasCoverThumb;
  const useCoverColor =
    activeBackgroundMode === 'coverColor' &&
    Boolean(mediaStatus?.detected && mediaStatus.coverRgb);

  const activeRadius =
    mode === 'mini'
      ? Math.max(0, Math.min(28, pillLook.pillBorderRadius))
      : Math.max(0, Math.min(28, cardLook.cardBorderRadius));

  const activeOpacity =
    mode === 'mini'
      ? Math.max(55, Math.min(100, pillLook.pillOpacity)) / 100
      : Math.max(55, Math.min(100, cardLook.cardOpacity)) / 100;

  const coverMixBase =
    activeTheme === 'paper'
      ? '#f7f3ea'
      : activeTheme === 'light'
        ? '#f7f7fa'
        : activeTheme === 'aurora'
          ? '#0e1124'
          : activeTheme === 'maxFocus'
            ? '#121212'
            : '#0f1015';

  const rootStyle = {
    '--win-radius': `${activeRadius}px`,
    '--win-opacity': activeOpacity,
    '--accent': activeAccentHex,
    '--accent-glow':
      useCoverColor && coverRgb
        ? `rgba(${coverRgb}, ${isLightTheme ? 0.28 : 0.42})`
        : hasCustomFocusAccent
          ? hexToRgba(activeAccentHex, isLightTheme ? 0.26 : 0.38)
          : palette.glow,
    '--tint-top':
      useCoverColor && coverRgb
        ? `rgba(${coverRgb}, ${isLightTheme ? 0.24 : 0.34})`
        : hasCustomFocusAccent
          ? hexToRgba(activeAccentHex, isLightTheme ? 0.20 : 0.26)
          : palette.tintTop,
    '--tint-bottom':
      useCoverColor && coverRgb
        ? `rgba(${coverRgb}, ${isLightTheme ? 0.16 : 0.20})`
        : hasCustomFocusAccent
          ? hexToRgba(activeAccentHex, isLightTheme ? 0.14 : 0.18)
          : palette.tintBottom,
    '--surface':
      useCoverColor && coverRgb
        ? `color-mix(in srgb, rgb(${coverRgb}) ${isLightTheme ? '12%' : '18%'}, ${coverMixBase})`
        : palette.surface,
  } as React.CSSProperties;

  if (mode === 'mini') {
    return (
      <div className="window-shell shell-mini">
        <main
          className={`app-root mode-mini ${useBlurredCover ? 'has-blurred-cover' : ''}`}
          style={rootStyle}
        >
          <div className="surface-layer" aria-hidden="true" />
          {useBlurredCover && mediaStatus?.thumbnailDataUrl && (
            <div
              className={`cover-backdrop cover-backdrop-mini ${isRunning ? 'is-running' : ''}`}
              style={{ backgroundImage: `url("${mediaStatus.thumbnailDataUrl}")` }}
              aria-hidden="true"
            />
          )}
          <ResizeHandles
            onResizeStart={(edge) => hostBridge.startWindowResize(edge)}
            showCornerGrip={false}
          />
          <MiniPill
            snapshot={snapshot}
            autoHideControls={Boolean(settings.pillAutoHideControls)}
            onToggle={toggleTimer}
            onPauseForEdit={() => engineRef.current?.pause()}
            onSetCustomTime={handleSetCustomTime}
            onExpand={() => switchMode('card')}
            onDragStart={() => hostBridge.startWindowDrag()}
          />
          {themeToast && (
            <div
              key={themeToast.seq}
              className="theme-hud theme-hud-mini"
              role="status"
              aria-live="polite"
            >
              <span className="theme-hud-dot" aria-hidden="true" />
              <span>{themeToast.label}</span>
            </div>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="window-shell shell-card">
      <main
        className={`app-root mode-card ${useBlurredCover ? 'has-blurred-cover' : ''}`}
        style={rootStyle}
      >
      <div className="surface-layer" aria-hidden="true" />
      {useBlurredCover && mediaStatus?.thumbnailDataUrl && (
        <div
          className={`cover-backdrop ${isRunning ? 'is-running' : ''}`}
          style={{ backgroundImage: `url("${mediaStatus.thumbnailDataUrl}")` }}
          aria-hidden="true"
        />
      )}
      <div
        className={`ambient-backdrop ${isRunning ? 'is-running' : ''} ${useBlurredCover ? 'over-cover' : ''}`}
        aria-hidden="true"
      />
      {activeTheme === 'aurora' && (
        <AuroraRibbons overCover={useBlurredCover} isRunning={isRunning} />
      )}
      {activeTheme === 'paper' && (
        <PaperScenery phase={snapshot.phase} overCover={useBlurredCover} isRunning={isRunning} />
      )}
      <ResizeHandles onResizeStart={(edge) => hostBridge.startWindowResize(edge)} />

      <TitleBar
        alwaysOnTop={settings.alwaysOnTop}
        hasUpdateAvailable={updateState.status === 'available'}
        ambientEnabled={Boolean(settings.ambientEnabled)}
        ambientPlaying={shouldPlayAmbient}
        soundscapeOpen={soundscapeOpen}
        onDragStart={() => hostBridge.startWindowDrag()}
        onToggleSoundscape={() => {
          setSettingsOpen(false);
          setSoundscapeOpen((v) => !v);
        }}
        onTogglePin={() => updateSettings({ alwaysOnTop: !settings.alwaysOnTop })}
        onEnterMiniMode={() => switchMode('mini')}
        onToggleSettings={() => {
          setSoundscapeOpen(false);
          setSettingsOpen((v) => !v);
        }}
        onHideToTray={() => hostBridge.hideToTray()}
      />

      <section className="card-body">
        <PhaseTabs
          current={snapshot.phase}
          onSelect={(phase) => engineRef.current?.selectPhase(phase)}
        />

        <TimerRing
          snapshot={snapshot}
          celebrating={celebrating}
          onToggle={toggleTimer}
          onPauseForEdit={() => engineRef.current?.pause()}
          onSetCustomTime={handleSetCustomTime}
        />

        <Controls
          isRunning={isRunning}
          canReset={snapshot.status !== 'idle' || snapshot.remainingMs < snapshot.totalMs}
          onToggle={toggleTimer}
          onReset={() => engineRef.current?.reset()}
          onSkip={() => engineRef.current?.skip()}
        />
      </section>

      <NowPlayingBar
        visible={settings.showNowPlaying}
        collapsed={settings.nowPlayingCollapsed}
        mediaStatus={mediaStatus}
        onToggleCollapse={() =>
          updateSettings({ nowPlayingCollapsed: !settings.nowPlayingCollapsed })
        }
        onTogglePlayPause={() =>
          hostBridge.controlMedia(
            mediaStatus?.isPlaying ? 'pause' : 'play',
            settings.mediaTarget,
          )
        }
        onPrevTrack={() => hostBridge.controlMedia('previous', settings.mediaTarget)}
        onNextTrack={() => hostBridge.controlMedia('next', settings.mediaTarget)}
      />

      <DailyDots
        cycleCount={snapshot.cycleCount}
        longBreakInterval={settings.longBreakInterval}
        todayCount={todayCount}
        celebrating={celebrating}
      />

      {themeToast && (
        <div
          key={themeToast.seq}
          className="theme-hud theme-hud-card"
          role="status"
          aria-live="polite"
        >
          <span className="theme-hud-dot" aria-hidden="true" />
          <span>{themeToast.label}</span>
        </div>
      )}

      <SoundscapePopover
        open={soundscapeOpen}
        enabled={Boolean(settings.ambientEnabled)}
        playing={shouldPlayAmbient}
        previewing={ambientPreviewing}
        volume={settings.ambientVolume ?? DEFAULT_SETTINGS.ambientVolume}
        tone={settings.ambientTone ?? 0}
        syncMode={settings.ambientSyncMode === 'always' ? 'always' : 'focusOnly'}
        mix={activeAmbientMix}
        onToggleEnabled={handleToggleAmbientEnabled}
        onToggleLayer={handleToggleAmbientLayer}
        onLayerVolume={handleAmbientLayerVolume}
        onMasterVolume={handleAmbientMasterVolume}
        onToneChange={handleAmbientToneChange}
        onSyncModeChange={(ambientSyncMode) => updateSettings({ ambientSyncMode })}
        onClose={() => setSoundscapeOpen(false)}
      />

      <SettingsDrawer
        open={settingsOpen}
        requestedTab={settingsRequestedTab}
        settings={settings}
        todayCount={todayCount}
        mediaStatus={mediaStatus}
        updateState={updateState}
        hasCustomChime={Boolean(customChimeDataUrl)}
        resolvedCardTheme={cardTheme}
        resolvedPillTheme={pillTheme}
        activePhase={snapshot.phase}
        formattedTime={formattedTime}
        onChange={updateSettings}
        onUpdateThemeLook={updateThemeLook}
        onToggleAmbientEnabled={handleToggleAmbientEnabled}
        onToggleAmbientLayer={handleToggleAmbientLayer}
        onAmbientVolumeChange={handleAmbientMasterVolume}
        onAmbientToneChange={handleAmbientToneChange}
        onRefreshMediaStatus={() => hostBridge.requestMediaStatus(settings.mediaTarget)}
        onPickCustomChime={() => hostBridge.pickCustomChime()}
        onTestSound={(presetOverride?: ChimePreset) => {
          ambientEngineRef.current?.duckForChime(1400);
          playCompletionChime(
            'focus',
            settings.soundVolume,
            presetOverride ?? settings.chimePreset,
            customChimeDataUrl,
          );
        }}
        onResetTodayStats={() => {
          hostBridge.resetTodaySessions();
          engineRef.current?.resetCycle();
        }}
        onCheckUpdates={() => hostBridge.checkForUpdates()}
        onInstallUpdate={() => hostBridge.installUpdate()}
        onOpenReleasePage={() => hostBridge.openReleasePage()}
        onOpenOnboarding={() => {
          setSettingsOpen(false);
          setOnboardingOpen(true);
        }}
        onQuit={handleQuit}
        onClose={() => setSettingsOpen(false)}
      />

      <OnboardingWizard
        open={onboardingOpen}
        settings={settings}
        resolvedTheme={cardTheme}
        mediaStatus={mediaStatus}
        onChange={updateSettings}
        onUpdateThemeLook={updateThemeLook}
        onRefreshMediaStatus={() => hostBridge.requestMediaStatus(settings.mediaTarget)}
        onFinish={() => {
          updateSettings({ onboardingCompleted: true });
          setOnboardingOpen(false);
        }}
      />
      </main>
    </div>
  );
};
