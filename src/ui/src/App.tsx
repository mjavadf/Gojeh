import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { hostBridge } from './bridge/hostBridge';
import { Controls } from './components/Controls';
import { DailyDots } from './components/DailyDots';
import { MiniPill } from './components/MiniPill';
import { NowPlayingBar } from './components/NowPlayingBar';
import { OnboardingWizard } from './components/OnboardingWizard';
import { PhaseTabs } from './components/PhaseTabs';
import { ResizeHandles } from './components/ResizeHandles';
import { SettingsDrawer } from './components/SettingsDrawer';
import { TimerRing } from './components/TimerRing';
import { TitleBar } from './components/TitleBar';
import { playCompletionChime, playSoftClick } from './engine/soundEngine';
import { TimerEngine } from './engine/timerEngine';
import {
  ChimePreset,
  countTodayFocusSessions,
  DEFAULT_SETTINGS,
  formatTime,
  GojehSettings,
  MediaStatus,
  Phase,
  PHASE_META,
  SessionRecord,
  TimerSnapshot,
  UpdateState,
  WindowMode,
} from './engine/types';

export const App: React.FC = () => {
  const [settings, setSettings] = useState<GojehSettings>(DEFAULT_SETTINGS);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [mode, setMode] = useState<WindowMode>('card');
  const [settingsOpen, setSettingsOpen] = useState(false);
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

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const customChimeRef = useRef(customChimeDataUrl);
  customChimeRef.current = customChimeDataUrl;
  const wasFocusRunningRef = useRef(false);

  const engineRef = useRef<TimerEngine | null>(null);
  const [snapshot, setSnapshot] = useState<TimerSnapshot>(() => ({
    phase: 'focus',
    status: 'idle',
    remainingMs: DEFAULT_SETTINGS.focusMinutes * 60 * 1000,
    totalMs: DEFAULT_SETTINGS.focusMinutes * 60 * 1000,
    progress: 0,
    cycleCount: 0,
  }));

  const handlePhaseComplete = useCallback(
    (completedPhase: Phase, nextPhase: Phase, record: SessionRecord) => {
      const currentSettings = settingsRef.current;

      setSessions((prev) => [...prev, record]);
      hostBridge.logSession(record);

      if (currentSettings.soundEnabled) {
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

  // Initialize TimerEngine once
  useEffect(() => {
    const engine = new TimerEngine(settingsRef.current, {
      onChange: (next) => setSnapshot(next),
      onPhaseComplete: handlePhaseComplete,
    });
    engineRef.current = engine;
    setSnapshot(engine.getSnapshot());

    return () => {
      engine.destroy();
      engineRef.current = null;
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

  const switchMode = useCallback((nextMode: WindowMode) => {
    setMode(nextMode);
    if (nextMode === 'mini') {
      setSettingsOpen(false);
    }
    hostBridge.setWindowMode(nextMode);
  }, []);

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
          const merged = { ...DEFAULT_SETTINGS, ...msg.payload.settings };
          setSettings(merged);
          setSessions(msg.payload.sessions ?? []);
          setCustomChimeDataUrl(msg.payload.customChimeDataUrl ?? null);
          engineRef.current?.updateSettings(merged);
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
          if (msg.payload.mode === 'mini') setSettingsOpen(false);
          break;
        case 'command:setSettingsOpen':
          setSettingsOpen(Boolean(msg.payload.open));
          break;
        case 'command:openOnboarding':
          setSettingsOpen(false);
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
      }
    });

    hostBridge.requestInitialState();
    return unsub;
  }, [toggleTimer]);

  const todayCount = useMemo(() => countTodayFocusSessions(sessions), [sessions]);

  // Keep Windows tray + taskbar icon & tooltip synced cleanly
  const formattedTime = formatTime(snapshot.remainingMs);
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
    });
  }, [snapshot.phase, snapshot.status, progressStep, formattedTime, todayCount]);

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
        settings.backgroundMode !== 'phase' ||
        settings.showNowPlaying)
    ) {
      hostBridge.requestMediaStatus(settings.mediaTarget);
    }
  }, [
    settingsOpen,
    onboardingOpen,
    settings.mediaAutoControl,
    settings.backgroundMode,
    settings.showNowPlaying,
    settings.mediaTarget,
  ]);

  const cardIsLight =
    settings.theme === 'light' || (settings.theme === 'system' && systemPrefersLight);
  const pillIsLight =
    settings.pillTheme === 'match'
      ? cardIsLight
      : settings.pillTheme === 'system'
        ? systemPrefersLight
        : settings.pillTheme === 'light';
  const isLightTheme = mode === 'mini' ? pillIsLight : cardIsLight;

  // Follow Windows OS Light/Dark preference when theme is set to 'system'
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = (ev: MediaQueryListEvent) => setSystemPrefersLight(ev.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Sync resolved theme to document root + native Windows DWM chrome & tray menu
  useEffect(() => {
    document.documentElement.dataset.theme = isLightTheme ? 'light' : 'dark';
    hostBridge.syncResolvedTheme(isLightTheme);
  }, [isLightTheme]);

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
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        if (mode === 'mini') {
          updateSettings({ pillTheme: isLightTheme ? 'dark' : 'light' });
        } else {
          updateSettings({ theme: isLightTheme ? 'dark' : 'light' });
        }
      } else if (e.key === ',') {
        e.preventDefault();
        if (mode === 'card') {
          setSettingsOpen((v) => !v);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (settingsOpen) {
          setSettingsOpen(false);
        } else {
          hostBridge.hideToTray();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLightTheme, mode, onboardingOpen, settingsOpen, switchMode, toggleTimer, updateSettings]);

  const phaseMeta = PHASE_META[snapshot.phase];
  const isRunning = snapshot.status === 'running';

  const activeBackgroundMode =
    mode === 'mini'
      ? settings.pillBackgroundMode === 'match'
        ? settings.backgroundMode
        : settings.pillBackgroundMode
      : settings.backgroundMode;

  const hasCoverThumb = Boolean(mediaStatus?.detected && mediaStatus.thumbnailDataUrl);
  const useBlurredCover = activeBackgroundMode === 'blurredCover' && hasCoverThumb;
  const useCoverColor =
    activeBackgroundMode === 'coverColor' &&
    Boolean(mediaStatus?.detected && mediaStatus.coverRgb);

  const activeRadius =
    mode === 'mini'
      ? Math.max(0, Math.min(28, settings.pillBorderRadius ?? 16))
      : Math.max(0, Math.min(28, settings.cardBorderRadius ?? 8));

  const coverRgb = mediaStatus?.coverRgb;
  const rootStyle = {
    '--win-radius': `${activeRadius}px`,
    '--accent': isLightTheme ? phaseMeta.lightAccent : phaseMeta.accent,
    '--accent-glow':
      useCoverColor && coverRgb
        ? `rgba(${coverRgb}, ${isLightTheme ? 0.28 : 0.42})`
        : isLightTheme
          ? phaseMeta.lightGlow
          : phaseMeta.glow,
    '--tint-top':
      useCoverColor && coverRgb
        ? `rgba(${coverRgb}, ${isLightTheme ? 0.26 : 0.34})`
        : isLightTheme
          ? phaseMeta.lightTintTop
          : phaseMeta.tintTop,
    '--tint-bottom':
      useCoverColor && coverRgb
        ? `rgba(${coverRgb}, ${isLightTheme ? 0.18 : 0.18})`
        : isLightTheme
          ? phaseMeta.lightTintBottom
          : phaseMeta.tintBottom,
    '--surface':
      useCoverColor && coverRgb
        ? `color-mix(in srgb, rgb(${coverRgb}) ${isLightTheme ? '12%' : '16%'}, ${isLightTheme ? '#f7f7fa' : '#0f1015'})`
        : isLightTheme
          ? phaseMeta.lightSurface
          : phaseMeta.surface,
  } as React.CSSProperties;

  if (mode === 'mini') {
    return (
      <div className="window-shell shell-mini">
        <main
          className={`app-root mode-mini ${useBlurredCover ? 'has-blurred-cover' : ''}`}
          style={rootStyle}
        >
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
            onToggle={toggleTimer}
            onPauseForEdit={() => engineRef.current?.pause()}
            onSetCustomTime={handleSetCustomTime}
            onExpand={() => switchMode('card')}
            onDragStart={() => hostBridge.startWindowDrag()}
          />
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
      <ResizeHandles onResizeStart={(edge) => hostBridge.startWindowResize(edge)} />

      <TitleBar
        alwaysOnTop={settings.alwaysOnTop}
        hasUpdateAvailable={updateState.status === 'available'}
        onDragStart={() => hostBridge.startWindowDrag()}
        onTogglePin={() => updateSettings({ alwaysOnTop: !settings.alwaysOnTop })}
        onEnterMiniMode={() => switchMode('mini')}
        onToggleSettings={() => setSettingsOpen((v) => !v)}
        onHideToTray={() => hostBridge.hideToTray()}
      />

      <section className="card-body">
        <PhaseTabs
          current={snapshot.phase}
          onSelect={(phase) => engineRef.current?.selectPhase(phase)}
        />

        <TimerRing
          snapshot={snapshot}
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
      />

      <SettingsDrawer
        open={settingsOpen}
        settings={settings}
        todayCount={todayCount}
        mediaStatus={mediaStatus}
        updateState={updateState}
        hasCustomChime={Boolean(customChimeDataUrl)}
        onChange={updateSettings}
        onRefreshMediaStatus={() => hostBridge.requestMediaStatus(settings.mediaTarget)}
        onPickCustomChime={() => hostBridge.pickCustomChime()}
        onTestSound={(presetOverride?: ChimePreset) =>
          playCompletionChime(
            'focus',
            settings.soundVolume,
            presetOverride ?? settings.chimePreset,
            customChimeDataUrl,
          )
        }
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
        onQuit={() => hostBridge.quitApp()}
        onClose={() => setSettingsOpen(false)}
      />

      <OnboardingWizard
        open={onboardingOpen}
        settings={settings}
        mediaStatus={mediaStatus}
        onChange={updateSettings}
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
