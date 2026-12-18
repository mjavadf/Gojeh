import {
  DEFAULT_SETTINGS,
  getLogicalDayKey,
  GojehSettings,
  MediaStatus,
  MediaTarget,
  PersistedState,
  PersistedTimerState,
  Phase,
  SessionRecord,
  UpdateState,
  WindowMode,
} from '../engine/types';

export type ResizeEdge =
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'
  | 'topLeft'
  | 'topRight'
  | 'bottomLeft'
  | 'bottomRight';

export type HostInboundMessage =
  | { type: 'state:loaded'; payload: PersistedState }
  | { type: 'sessions:updated'; payload: SessionRecord[] }
  | { type: 'sound:customLoaded'; payload: { fileName: string; dataUrl: string } }
  | { type: 'media:status'; payload: MediaStatus }
  | { type: 'update:state'; payload: UpdateState }
  | { type: 'command:toggleTimer' }
  | { type: 'command:skipPhase' }
  | { type: 'command:resetTimer' }
  | { type: 'command:setMode'; payload: { mode: WindowMode } }
  | { type: 'command:setSettingsOpen'; payload: { open: boolean; tab?: 'timer' | 'look' | 'music' | 'system' } }
  | { type: 'command:setSoundscapeOpen'; payload: { open: boolean } }
  | {
      type: 'command:setDemoTimer';
      payload: {
        remainingSeconds: number;
        totalSeconds: number;
        cycleCount: number;
        status: 'idle' | 'running' | 'paused';
      };
    }
  | { type: 'command:openOnboarding' }
  | { type: 'command:setAlwaysOnTop'; payload: { enabled: boolean } }
  | { type: 'command:setAmbientEnabled'; payload: { enabled: boolean } };

interface WebViewWindow extends Window {
  chrome?: {
    webview?: {
      postMessage: (message: unknown) => void;
      addEventListener: (
        event: 'message',
        handler: (ev: { data: HostInboundMessage | string }) => void,
      ) => void;
      removeEventListener: (
        event: 'message',
        handler: (ev: { data: HostInboundMessage | string }) => void,
      ) => void;
    };
  };
}

const LOCAL_STORAGE_KEY = 'gojeh.state.v1';

class HostBridge {
  private listeners = new Set<(msg: HostInboundMessage) => void>();
  private initialized = false;

  public get isNativeHost(): boolean {
    return Boolean((window as WebViewWindow).chrome?.webview);
  }

  public init(): void {
    if (this.initialized) return;
    this.initialized = true;

    const webview = (window as WebViewWindow).chrome?.webview;
    if (webview) {
      webview.addEventListener('message', (event) => {
        const msg =
          typeof event.data === 'string'
            ? (JSON.parse(event.data) as HostInboundMessage)
            : event.data;
        this.listeners.forEach((fn) => fn(msg));
      });
    }
  }

  public subscribe(listener: (msg: HostInboundMessage) => void): () => void {
    this.init();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public requestInitialState(): void {
    if (this.isNativeHost) {
      this.post('app:ready', {});
    } else {
      const state = this.loadFallbackState();
      queueMicrotask(() => {
        this.listeners.forEach((fn) => fn({ type: 'state:loaded', payload: state }));
      });
    }
  }

  public startWindowDrag(): void {
    this.post('window:drag', {});
  }

  public startWindowResize(edge: ResizeEdge): void {
    this.post('window:resize', { edge });
  }

  public setWindowMode(mode: WindowMode): void {
    this.post('window:mode', { mode });
  }

  public setAlwaysOnTop(enabled: boolean): void {
    this.post('window:alwaysOnTop', { enabled });
  }

  public hideToTray(): void {
    this.post('window:hide', {});
  }

  public quitApp(): void {
    this.post('window:quit', {});
  }

  public saveSettings(settings: GojehSettings): void {
    if (this.isNativeHost) {
      this.post('settings:save', settings);
    } else {
      const current = this.loadFallbackState();
      this.saveFallbackState({ ...current, settings });
    }
  }

  public logSession(record: SessionRecord): void {
    if (this.isNativeHost) {
      this.post('session:log', record);
    } else {
      const current = this.loadFallbackState();
      this.saveFallbackState({ ...current, sessions: [...current.sessions, record] });
    }
  }

  public saveTimerState(timerState: PersistedTimerState): void {
    if (this.isNativeHost) {
      this.post('timer:save', timerState);
    } else {
      const current = this.loadFallbackState();
      this.saveFallbackState({ ...current, timerState });
    }
  }

  public resetTodaySessions(): void {
    if (this.isNativeHost) {
      this.post('sessions:resetToday', {});
    } else {
      const current = this.loadFallbackState();
      const resetHour = current.settings.dayResetHour;
      const today = getLogicalDayKey(new Date(), resetHour);
      const remaining = current.sessions.filter(
        (s) => getLogicalDayKey(new Date(s.completedAt), resetHour) !== today,
      );
      this.saveFallbackState({ ...current, sessions: remaining });
      queueMicrotask(() => {
        this.listeners.forEach((fn) => fn({ type: 'sessions:updated', payload: remaining }));
      });
    }
  }

  public pickCustomChime(): void {
    this.post('sound:pickCustom', {});
  }

  public syncTrayState(payload: {
    phase: Phase;
    status: 'idle' | 'running' | 'paused';
    formattedTime: string;
    todayCount: number;
    progress: number;
    accentHex?: string;
  }): void {
    this.post('tray:update', payload);
  }

  public notify(title: string, body: string, phase: Phase = 'focus', silent = true): void {
    if (this.isNativeHost) {
      this.post('notify:show', { title, body, phase, silent });
    } else if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  }

  public controlMedia(
    action: 'play' | 'pause' | 'next' | 'previous',
    target: MediaTarget,
  ): void {
    this.post('media:control', { action, target });
  }

  public requestMediaStatus(target: MediaTarget): void {
    if (this.isNativeHost) {
      this.post('media:status', { target });
    }
  }

  public checkForUpdates(): void {
    this.post('update:check', {});
  }

  public installUpdate(): void {
    this.post('update:install', {});
  }

  public openReleasePage(): void {
    this.post('update:openRelease', {});
  }

  public syncResolvedTheme(isLight: boolean): void {
    this.post('theme:resolved', { isLight });
  }

  private post(type: string, payload: unknown): void {
    const webview = (window as WebViewWindow).chrome?.webview;
    if (!webview) return;
    webview.postMessage({ type, payload });
  }

  private loadFallbackState(): PersistedState {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) {
        return { settings: { ...DEFAULT_SETTINGS }, sessions: [] };
      }
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        timerState: parsed.timerState ?? null,
      };
    } catch {
      return { settings: { ...DEFAULT_SETTINGS }, sessions: [] };
    }
  }

  private saveFallbackState(state: PersistedState): void {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors in fallback mode
    }
  }
}

export const hostBridge = new HostBridge();
