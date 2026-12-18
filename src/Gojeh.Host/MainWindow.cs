using System.ComponentModel;
using System.IO;
using System.Text.Json;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Threading;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;
using DrawingColor = System.Drawing.Color;
using DrawingIcon = System.Drawing.Icon;
using DrawingPoint = System.Drawing.Point;
using WinForms = System.Windows.Forms;

namespace Gojeh.Host;

internal sealed class MainWindow : Window
{
    // Visible card/pill dimensions plus asymmetric transparent margin so CSS shadows fade to 0% alpha without clipping
    private const double CardPadX = 20;
    private const double CardPadTop = 14;
    private const double CardPadBottom = 26;
    private const double PillPadX = 14;
    private const double PillPadTop = 10;
    private const double PillPadBottom = 18;

    private const double CardDefaultWidth = 340 + CardPadX * 2;
    private const double CardDefaultHeight = 520 + CardPadTop + CardPadBottom;
    private const double CardMinWidth = 276 + CardPadX * 2;
    private const double CardMinHeight = 410 + CardPadTop + CardPadBottom;
    private const double CardMaxWidth = 720 + CardPadX * 2;
    private const double CardMaxHeight = 880 + CardPadTop + CardPadBottom;

    private const double MiniDefaultWidth = 204 + PillPadX * 2;
    private const double MiniDefaultHeight = 46 + PillPadTop + PillPadBottom;
    private const double MiniMinWidth = 176 + PillPadX * 2;
    private const double MiniMinHeight = 36 + PillPadTop + PillPadBottom;
    private const double MiniMaxWidth = 380 + PillPadX * 2;
    private const double MiniMaxHeight = 92 + PillPadTop + PillPadBottom;

    private const int HotkeyToggleTimer = 1001;
    private const int HotkeyToggleWindow = 1002;

    private readonly StorageService _storage = new();
    private readonly TrayManager _tray = new();
    private readonly MediaControlService _media = new();
    private readonly UpdateService _updater = new();
    private readonly TaskbarProgress _taskbarProgress = new();
    private readonly NotificationService _notifications;
    private readonly WebView2CompositionControl _webView = new();
    private readonly DispatcherTimer _miniTopmostTimer = new();
    private readonly DispatcherTimer _resizeTimer = new();

    private GojehSettings _settings;
    private WindowLayout _layout;
    private PersistedTimerState? _latestTimerState;
    private DrawingIcon? _windowIcon;
    private HwndSource? _hwndSource;
    private IntPtr _hwnd;
    private string _mode = "card";
    private bool _isLightTheme;
    private bool _isQuitting;
    private bool _isInitialized;
    private bool _isApplyingLayout;
    private bool _captureStarted;
    private bool _isDisposed;

    // Active custom resize drag state (needed for AllowsTransparency borderless windows)
    private string? _resizeEdge;
    private NativeMethods.POINT _resizeStartCursor;
    private double _resizeStartLeft;
    private double _resizeStartTop;
    private double _resizeStartWidth;
    private double _resizeStartHeight;

    public MainWindow()
    {
        _notifications = new NotificationService(BringToFrontFromExternal);
        _settings = _storage.LoadSettings();
        _settings.DayResetHour = Math.Clamp(_settings.DayResetHour, 0, 6);
        _settings.LaunchAtStartup = StartupManager.IsEnabled();
        _layout = _storage.LoadWindowLayout();
        _isLightTheme = ResolveInitialLightTheme(_settings.Theme);

        Title = "Gojeh";
        WindowStyle = WindowStyle.None;
        AllowsTransparency = true;
        Background = System.Windows.Media.Brushes.Transparent;
        ResizeMode = ResizeMode.NoResize;
        WindowStartupLocation = WindowStartupLocation.Manual;
        ShowInTaskbar = true;
        Topmost = _settings.AlwaysOnTop;
        UseLayoutRounding = true;
        SnapsToDevicePixels = true;

        // Per-pixel alpha WebView2CompositionControl — zero jagged regions, silky CSS radius & shadows
        _webView.DefaultBackgroundColor = DrawingColor.Transparent;
        Content = _webView;

        ApplyModeBounds("card");

        WireTrayEvents();
        _tray.SetTheme(_isLightTheme);
        _media.StatusChanged += OnMediaStatusChanged;
        _updater.StateChanged += OnUpdateStateChanged;

        SourceInitialized += OnSourceInitialized;
        Loaded += async (_, _) => await InitializeWebViewAsync();
        Deactivated += (_, _) => EnsureMiniAboveTaskbar();
        IsVisibleChanged += (_, _) =>
        {
            UpdateWebViewMemoryTarget();
            UpdateMiniTopmostTimer();
        };
        Closing += OnWindowClosing;

        _miniTopmostTimer.Interval = TimeSpan.FromMilliseconds(450);
        _miniTopmostTimer.Tick += (_, _) => EnsureMiniAboveTaskbar();

        _resizeTimer.Interval = TimeSpan.FromMilliseconds(12);
        _resizeTimer.Tick += OnResizeTimerTick;
    }

    private void OnSourceInitialized(object? sender, EventArgs e)
    {
        _hwnd = new WindowInteropHelper(this).Handle;
        _hwndSource = HwndSource.FromHwnd(_hwnd);
        _hwndSource?.AddHook(WndProcHook);

        ApplyWindowIcon(_tray.CreateAppWindowIcon());

        // Global hotkeys: Ctrl+Alt+P (Start/Pause), Ctrl+Alt+G (Show/Hide)
        NativeMethods.RegisterHotKey(
            _hwnd,
            HotkeyToggleTimer,
            NativeMethods.MOD_CONTROL | NativeMethods.MOD_ALT | NativeMethods.MOD_NOREPEAT,
            (uint)WinForms.Keys.P);

        NativeMethods.RegisterHotKey(
            _hwnd,
            HotkeyToggleWindow,
            NativeMethods.MOD_CONTROL | NativeMethods.MOD_ALT | NativeMethods.MOD_NOREPEAT,
            (uint)WinForms.Keys.G);
    }

    private IntPtr WndProcHook(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
    {
        if (msg == NativeMethods.WM_EXITSIZEMOVE)
        {
            PersistCurrentBounds();
        }
        else if (msg == NativeMethods.WM_HOTKEY)
        {
            int id = wParam.ToInt32();
            if (id == HotkeyToggleTimer)
            {
                SendToUi("command:toggleTimer");
                handled = true;
            }
            else if (id == HotkeyToggleWindow)
            {
                ToggleVisibility();
                handled = true;
            }
        }

        return IntPtr.Zero;
    }

    public void BringToFrontFromExternal()
    {
        if (!Dispatcher.CheckAccess())
        {
            Dispatcher.BeginInvoke(BringToFrontFromExternal);
            return;
        }

        if (_isDisposed) return;
        Show();
        WindowState = WindowState.Normal;
        Activate();
    }

    private void ApplyWindowIcon(DrawingIcon nextIcon)
    {
        if (_isDisposed)
        {
            nextIcon.Dispose();
            return;
        }

        var oldIcon = _windowIcon;
        _windowIcon = nextIcon;
        if (_hwnd != IntPtr.Zero)
        {
            NativeMethods.SendMessage(_hwnd, NativeMethods.WM_SETICON, (IntPtr)NativeMethods.ICON_BIG, nextIcon.Handle);
            NativeMethods.SendMessage(_hwnd, NativeMethods.WM_SETICON, (IntPtr)NativeMethods.ICON_SMALL, nextIcon.Handle);
        }
        oldIcon?.Dispose();
    }

    private void WireTrayEvents()
    {
        _tray.UpdateChecks(isMiniMode: false, isAlwaysOnTop: _settings.AlwaysOnTop, isAmbientEnabled: _settings.AmbientEnabled);
        _tray.WindowIconChanged += nextIcon => Dispatcher.BeginInvoke(() => ApplyWindowIcon(nextIcon));

        _tray.ToggleWindowRequested += () => Dispatcher.BeginInvoke(ToggleVisibility);
        _tray.ToggleTimerRequested += () => Dispatcher.BeginInvoke(() => SendToUi("command:toggleTimer"));
        _tray.SkipPhaseRequested += () => Dispatcher.BeginInvoke(() => SendToUi("command:skipPhase"));
        _tray.ToggleAmbientRequested += () => Dispatcher.BeginInvoke(() =>
        {
            var next = !_settings.AmbientEnabled;
            _settings.AmbientEnabled = next;
            _storage.SaveSettings(_settings);
            _tray.UpdateChecks(_mode == "mini", _settings.AlwaysOnTop, next);
            SendToUi("command:setAmbientEnabled", new { enabled = next });
        });
        _tray.ToggleMiniModeRequested += () => Dispatcher.BeginInvoke(() =>
        {
            var next = _mode == "mini" ? "card" : "mini";
            ApplyMode(next);
            SendToUi("command:setMode", new { mode = next });
            if (!IsVisible) BringToFrontFromExternal();
        });
        _tray.ToggleAlwaysOnTopRequested += () => Dispatcher.BeginInvoke(() =>
        {
            var next = !_settings.AlwaysOnTop;
            _settings.AlwaysOnTop = next;
            _storage.SaveSettings(_settings);
            Topmost = _mode == "mini" || next;
            _tray.UpdateChecks(_mode == "mini", next, _settings.AmbientEnabled);
            SendToUi("command:setAlwaysOnTop", new { enabled = next });
        });
        _tray.QuitRequested += () => Dispatcher.BeginInvoke(() =>
        {
            _isQuitting = true;
            Close();
        });
    }

    private async Task InitializeWebViewAsync()
    {
        try
        {
            var localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            var userDataFolder = Path.Combine(localAppData, "Gojeh", "WebView2");

            // Keep JS timer & audio chime exact even when hidden in the tray
            var options = new CoreWebView2EnvironmentOptions(
                "--disable-background-timer-throttling " +
                "--disable-renderer-backgrounding " +
                "--disable-backgrounding-occluded-windows");

            var env = await CoreWebView2Environment.CreateAsync(null, userDataFolder, options);
            await _webView.EnsureCoreWebView2Async(env);

            var core = _webView.CoreWebView2;
            var devUrl = ResolveDevUrl();
            bool isDev = !string.IsNullOrWhiteSpace(devUrl);

            core.Settings.AreDefaultContextMenusEnabled = isDev;
            core.Settings.AreDevToolsEnabled = isDev;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = isDev;

            core.WebMessageReceived += OnWebMessageReceived;

            if (isDev)
            {
                core.Navigate(devUrl!);
            }
            else
            {
                var wwwroot = Path.Combine(AppContext.BaseDirectory, "wwwroot");
                if (!Directory.Exists(wwwroot))
                {
                    System.Windows.MessageBox.Show(
                        $"UI bundle not found at:\n{wwwroot}\n\nRun build.ps1 first.",
                        "Gojeh",
                        MessageBoxButton.OK,
                        MessageBoxImage.Error);
                    _isQuitting = true;
                    Close();
                    return;
                }

                core.SetVirtualHostNameToFolderMapping(
                    "gojeh.app",
                    wwwroot,
                    CoreWebView2HostResourceAccessKind.Allow);
                core.Navigate("https://gojeh.app/index.html");
            }

            _isInitialized = true;
            UpdateWebViewMemoryTarget();
        }
        catch (Exception ex)
        {
            System.Windows.MessageBox.Show(
                $"Failed to initialize WebView2 runtime:\n{ex.Message}",
                "Gojeh",
                MessageBoxButton.OK,
                MessageBoxImage.Error);
            _isQuitting = true;
            Close();
        }
    }

    private static string? ResolveDevUrl()
    {
        var envUrl = Environment.GetEnvironmentVariable("GOJEH_DEV_URL");
        if (!string.IsNullOrWhiteSpace(envUrl)) return envUrl;

        var args = Environment.GetCommandLineArgs();
        if (args.Any(a => a.Equals("--dev", StringComparison.OrdinalIgnoreCase)))
        {
            return "http://localhost:5173";
        }

        return null;
    }

    private void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        try
        {
            var envelope = JsonSerializer.Deserialize<BridgeEnvelope>(
                e.WebMessageAsJson,
                BridgeJson.Options);
            if (envelope is null) return;

            switch (envelope.Type)
            {
                case "app:ready":
                    SendInitialState();
                    SendToUi("update:state", _updater.CurrentState);
                    _ = _media.StartWatchingAsync(_settings.MediaTarget);
                    MaybeStartScreenshotCapture();
                    if (Environment.GetCommandLineArgs().Any(a => a.Equals("--onboarding", StringComparison.OrdinalIgnoreCase)))
                    {
                        SendToUi("command:openOnboarding");
                    }
                    if (!_captureStarted && _settings.AutoCheckUpdates)
                    {
                        _ = Task.Delay(3500).ContinueWith(_ => _updater.CheckForUpdatesAsync(isBackgroundAutoCheck: true));
                    }
                    break;

                case "window:drag":
                    if (_hwnd != IntPtr.Zero)
                    {
                        NativeMethods.ReleaseCapture();
                        NativeMethods.SendMessage(
                            _hwnd,
                            NativeMethods.WM_NCLBUTTONDOWN,
                            (IntPtr)NativeMethods.HTCAPTION,
                            IntPtr.Zero);
                    }
                    break;

                case "window:resize":
                {
                    var payload = envelope.Payload.Deserialize<ResizePayload>(BridgeJson.Options);
                    if (!string.IsNullOrWhiteSpace(payload?.Edge))
                    {
                        BeginCustomResize(payload.Edge);
                    }
                    break;
                }

                case "window:mode":
                {
                    var payload = envelope.Payload.Deserialize<ModePayload>(BridgeJson.Options);
                    if (payload is not null)
                    {
                        ApplyMode(payload.Mode);
                    }
                    break;
                }

                case "window:alwaysOnTop":
                {
                    var payload = envelope.Payload.Deserialize<AlwaysOnTopPayload>(BridgeJson.Options);
                    if (payload is not null)
                    {
                        _settings.AlwaysOnTop = payload.Enabled;
                        Topmost = _mode == "mini" || payload.Enabled;
                        _tray.UpdateChecks(_mode == "mini", payload.Enabled, _settings.AmbientEnabled);
                    }
                    break;
                }

                case "window:hide":
                    Hide();
                    break;

                case "window:quit":
                    _isQuitting = true;
                    Close();
                    break;

                case "settings:save":
                {
                    var updated = envelope.Payload.Deserialize<GojehSettings>(BridgeJson.Options);
                    if (updated is not null)
                    {
                        bool startupChanged = updated.LaunchAtStartup != _settings.LaunchAtStartup;
                        bool mediaTargetChanged = !string.Equals(
                            updated.MediaTarget,
                            _settings.MediaTarget,
                            StringComparison.OrdinalIgnoreCase);
                        updated.DayResetHour = Math.Clamp(updated.DayResetHour, 0, 6);
                        updated.AmbientVolume = Math.Clamp(updated.AmbientVolume, 0.0, 1.0);
                        updated.AmbientTone = Math.Clamp(updated.AmbientTone, -1.0, 1.0);
                        _settings = updated;
                        _storage.SaveSettings(_settings);
                        if (startupChanged)
                        {
                            StartupManager.SetEnabled(_settings.LaunchAtStartup);
                        }
                        if (mediaTargetChanged)
                        {
                            _ = _media.SetWatchTargetAsync(_settings.MediaTarget);
                        }
                        Topmost = _mode == "mini" || _settings.AlwaysOnTop;
                        _tray.UpdateChecks(_mode == "mini", _settings.AlwaysOnTop, _settings.AmbientEnabled);
                    }
                    break;
                }

                case "session:log":
                {
                    var record = envelope.Payload.Deserialize<SessionRecord>(BridgeJson.Options);
                    if (record is not null)
                    {
                        _storage.AppendSession(record);
                    }
                    break;
                }

                case "sessions:resetToday":
                {
                    var remaining = _storage.ClearTodaySessions(_settings.DayResetHour);
                    SendToUi("sessions:updated", remaining);
                    break;
                }

                case "timer:save":
                {
                    if (_captureStarted) break;
                    var timerState = envelope.Payload.Deserialize<PersistedTimerState>(BridgeJson.Options);
                    if (timerState is not null)
                    {
                        _latestTimerState = timerState;
                        _storage.SaveTimerState(timerState);
                    }
                    break;
                }

                case "sound:pickCustom":
                    PickCustomChimeFile();
                    break;

                case "tray:update":
                {
                    var update = envelope.Payload.Deserialize<TrayUpdatePayload>(BridgeJson.Options);
                    if (update is not null)
                    {
                        _tray.UpdateState(update);
                        if (_hwnd != IntPtr.Zero)
                        {
                            _taskbarProgress.Update(_hwnd, update.Phase, update.Status, update.Progress);
                        }
                    }
                    break;
                }

                case "notify:show":
                {
                    var note = envelope.Payload.Deserialize<NotifyPayload>(BridgeJson.Options);
                    if (note is not null)
                    {
                        bool shown = _notifications.TryShowToast(
                            note.Title,
                            note.Body,
                            note.Phase,
                            note.Silent);
                        if (!shown)
                        {
                            _tray.ShowNotification(note.Title, note.Body);
                        }
                    }
                    break;
                }

                case "media:control":
                {
                    var req = envelope.Payload.Deserialize<MediaControlPayload>(BridgeJson.Options);
                    if (req is not null)
                    {
                        string target = string.IsNullOrWhiteSpace(req.Target) ? "spotify" : req.Target;
                        string action = req.Action.ToLowerInvariant();
                        if (action == "play")
                        {
                            _ = _media.SetPlaybackAsync(true, target);
                        }
                        else if (action == "pause")
                        {
                            _ = _media.SetPlaybackAsync(false, target);
                        }
                        else if (action == "next")
                        {
                            _ = _media.SkipTrackAsync(next: true, target);
                        }
                        else if (action == "previous")
                        {
                            _ = _media.SkipTrackAsync(next: false, target);
                        }
                    }
                    break;
                }

                case "media:status":
                {
                    var req = envelope.Payload.Deserialize<MediaStatusRequestPayload>(BridgeJson.Options);
                    string target = string.IsNullOrWhiteSpace(req?.Target) ? "spotify" : req.Target;
                    _ = SendMediaStatusAsync(target);
                    break;
                }

                case "update:check":
                    _ = _updater.CheckForUpdatesAsync(isBackgroundAutoCheck: false);
                    break;

                case "update:install":
                    _ = _updater.DownloadAndInstallAsync();
                    break;

                case "update:openRelease":
                    UpdateService.OpenReleasePage(_updater.CurrentState.ReleaseUrl);
                    break;

                case "theme:resolved":
                {
                    var payload = envelope.Payload.Deserialize<ThemeResolvedPayload>(BridgeJson.Options);
                    if (payload is not null)
                    {
                        ApplyResolvedTheme(payload.IsLight);
                    }
                    break;
                }
            }
        }
        catch
        {
            // Guard against malformed bridge payloads
        }
    }

    private void BeginCustomResize(string edge)
    {
        if (!NativeMethods.GetCursorPos(out var cursor)) return;
        _resizeEdge = edge;
        _resizeStartCursor = cursor;
        _resizeStartLeft = Left;
        _resizeStartTop = Top;
        _resizeStartWidth = Width;
        _resizeStartHeight = Height;
        _resizeTimer.Start();
    }

    private void OnResizeTimerTick(object? sender, EventArgs e)
    {
        if (_resizeEdge is null || (NativeMethods.GetAsyncKeyState(NativeMethods.VK_LBUTTON) & 0x8000) == 0)
        {
            _resizeTimer.Stop();
            _resizeEdge = null;
            PersistCurrentBounds();
            return;
        }

        if (!NativeMethods.GetCursorPos(out var cur)) return;

        var dpi = VisualTreeHelper.GetDpi(this);
        double scaleX = dpi.DpiScaleX > 0 ? dpi.DpiScaleX : 1.0;
        double scaleY = dpi.DpiScaleY > 0 ? dpi.DpiScaleY : 1.0;

        double dx = (cur.X - _resizeStartCursor.X) / scaleX;
        double dy = (cur.Y - _resizeStartCursor.Y) / scaleY;

        double minW = _mode == "mini" ? MiniMinWidth : CardMinWidth;
        double maxW = _mode == "mini" ? MiniMaxWidth : CardMaxWidth;
        double minH = _mode == "mini" ? MiniMinHeight : CardMinHeight;
        double maxH = _mode == "mini" ? MiniMaxHeight : CardMaxHeight;

        double newLeft = _resizeStartLeft;
        double newTop = _resizeStartTop;
        double newWidth = _resizeStartWidth;
        double newHeight = _resizeStartHeight;

        if (_resizeEdge is "right" or "topRight" or "bottomRight")
        {
            newWidth = Math.Clamp(_resizeStartWidth + dx, minW, maxW);
        }
        else if (_resizeEdge is "left" or "topLeft" or "bottomLeft")
        {
            double clampedW = Math.Clamp(_resizeStartWidth - dx, minW, maxW);
            newLeft = _resizeStartLeft + (_resizeStartWidth - clampedW);
            newWidth = clampedW;
        }

        if (_resizeEdge is "bottom" or "bottomLeft" or "bottomRight")
        {
            newHeight = Math.Clamp(_resizeStartHeight + dy, minH, maxH);
        }
        else if (_resizeEdge is "top" or "topLeft" or "topRight")
        {
            double clampedH = Math.Clamp(_resizeStartHeight - dy, minH, maxH);
            newTop = _resizeStartTop + (_resizeStartHeight - clampedH);
            newHeight = clampedH;
        }

        _isApplyingLayout = true;
        try
        {
            Left = newLeft;
            Top = newTop;
            Width = newWidth;
            Height = newHeight;
        }
        finally
        {
            _isApplyingLayout = false;
        }
    }

    private void OnMediaStatusChanged(MediaStatusResponse status)
    {
        if (!_isDisposed)
        {
            Dispatcher.BeginInvoke(() => SendToUi("media:status", status));
        }
    }

    private void OnUpdateStateChanged(UpdateStatePayload state)
    {
        if (!_isDisposed)
        {
            Dispatcher.BeginInvoke(() => SendToUi("update:state", state));
        }
    }

    private async Task SendMediaStatusAsync(string target)
    {
        var status = await _media.GetStatusAsync(target, forceReloadThumbnail: true);
        if (!_isDisposed)
        {
            _ = Dispatcher.BeginInvoke(() => SendToUi("media:status", status));
        }
    }

    private void PickCustomChimeFile()
    {
        var dialog = new Microsoft.Win32.OpenFileDialog
        {
            Title = "Choose Custom Chime Sound",
            Filter = "Audio Files (*.mp3;*.wav;*.ogg;*.m4a;*.flac)|*.mp3;*.wav;*.ogg;*.m4a;*.flac|All Files (*.*)|*.*",
            CheckFileExists = true,
            Multiselect = false,
        };

        if (dialog.ShowDialog(this) != true) return;

        var saved = _storage.SaveCustomChime(dialog.FileName);
        if (saved is null)
        {
            System.Windows.MessageBox.Show(
                this,
                "Could not load that audio file (max size is 10 MB).",
                "Gojeh",
                MessageBoxButton.OK,
                MessageBoxImage.Warning);
            return;
        }

        _settings.CustomChimeName = saved.Value.FileName;
        _settings.ChimePreset = "custom";
        _storage.SaveSettings(_settings);

        SendToUi("sound:customLoaded", new
        {
            fileName = saved.Value.FileName,
            dataUrl = saved.Value.DataUrl,
        });
    }

    private void MaybeStartScreenshotCapture()
    {
        if (_captureStarted) return;
        var args = Environment.GetCommandLineArgs();
        int idx = Array.FindIndex(args, a => a.Equals("--capture-screenshots", StringComparison.OrdinalIgnoreCase));
        if (idx < 0 || idx + 1 >= args.Length) return;

        _captureStarted = true;
        var outDir = args[idx + 1];
        _ = RunScreenshotCaptureAsync(outDir);
    }

    private async Task RunScreenshotCaptureAsync(string outDir)
    {
        try
        {
            Directory.CreateDirectory(outDir);
            await Task.Delay(700);

            var nowIso = DateTime.UtcNow.ToString("O");
            var demoSessions = new List<SessionRecord>
            {
                new() { Id = "demo-1", Phase = "focus", DurationSeconds = 1500, CompletedAt = nowIso },
                new() { Id = "demo-2", Phase = "focus", DurationSeconds = 1500, CompletedAt = nowIso },
                new() { Id = "demo-3", Phase = "focus", DurationSeconds = 1500, CompletedAt = nowIso },
            };

            var demoCoverUrl = CreateDemoCoverDataUrl();
            var demoMedia = new MediaStatusResponse
            {
                Detected = true,
                AppName = "Spotify",
                Track = "Midnight Study — Lo-Fi Radio",
                IsPlaying = true,
                ThumbnailDataUrl = demoCoverUrl,
                CoverRgb = "238, 120, 96",
            };

            GojehSettings MakeDemoSettings(string theme, string bgMode, bool showNowPlaying, bool ambientOn = false) => new()
            {
                FocusMinutes = 25,
                ShortBreakMinutes = 5,
                LongBreakMinutes = 15,
                LongBreakInterval = 4,
                DayResetHour = 5,
                Theme = theme,
                PillTheme = theme,
                BackgroundMode = bgMode,
                PillBackgroundMode = "phase",
                ShowNowPlaying = showNowPlaying,
                NowPlayingCollapsed = false,
                MediaAutoControl = false,
                SoundEnabled = false,
                AmbientEnabled = ambientOn,
                AmbientVolume = 0.55,
                AmbientTone = 0.0,
                AmbientSyncMode = "focusOnly",
                AmbientMix = new Dictionary<string, double> { ["speech"] = 0.7 },
                OnboardingCompleted = true,
            };

            // 1. Aurora Glass theme
            SendToUi("state:loaded", new PersistedState { Settings = MakeDemoSettings("aurora", "phase", true), Sessions = demoSessions });
            SendToUi("media:status", demoMedia);
            SendToUi("command:setDemoTimer", new { remainingSeconds = 1044, totalSeconds = 1500, cycleCount = 2, status = "running" });
            await Task.Delay(700);
            await CaptureWebViewPngAsync(Path.Combine(outDir, "theme-aurora.png"));

            // 2. Paper Ember theme
            SendToUi("state:loaded", new PersistedState { Settings = MakeDemoSettings("paper", "phase", false), Sessions = demoSessions });
            SendToUi("command:setDemoTimer", new { remainingSeconds = 1044, totalSeconds = 1500, cycleCount = 2, status = "running" });
            await Task.Delay(700);
            await CaptureWebViewPngAsync(Path.Combine(outDir, "theme-paper.png"));

            // 3. Max Focus monochrome theme
            SendToUi("state:loaded", new PersistedState { Settings = MakeDemoSettings("maxFocus", "phase", false), Sessions = demoSessions });
            SendToUi("command:setDemoTimer", new { remainingSeconds = 1044, totalSeconds = 1500, cycleCount = 2, status = "running" });
            await Task.Delay(700);
            await CaptureWebViewPngAsync(Path.Combine(outDir, "theme-maxfocus.png"));

            // 4. Dark Obsidian with Blurred Album Cover
            SendToUi("state:loaded", new PersistedState { Settings = MakeDemoSettings("dark", "blurredCover", true), Sessions = demoSessions });
            SendToUi("media:status", demoMedia);
            SendToUi("command:setDemoTimer", new { remainingSeconds = 1044, totalSeconds = 1500, cycleCount = 2, status = "running" });
            await Task.Delay(700);
            await CaptureWebViewPngAsync(Path.Combine(outDir, "focus-cover.png"));

            // 5. Ambient Soundscape popover (Speech Blocker armed, timer paused so capture stays silent)
            SendToUi("state:loaded", new PersistedState { Settings = MakeDemoSettings("dark", "phase", false, ambientOn: true), Sessions = demoSessions });
            SendToUi("command:setDemoTimer", new { remainingSeconds = 1044, totalSeconds = 1500, cycleCount = 2, status = "paused" });
            SendToUi("command:setSoundscapeOpen", new { open = true });
            await Task.Delay(550);
            await CaptureWebViewPngAsync(Path.Combine(outDir, "soundscape.png"));
            SendToUi("command:setSoundscapeOpen", new { open = false });
            await Task.Delay(250);

            // 6. Settings -> Look tab (3x2 Theme Picker)
            SendToUi("state:loaded", new PersistedState { Settings = MakeDemoSettings("dark", "phase", false), Sessions = demoSessions });
            SendToUi("command:setSettingsOpen", new { open = true, tab = "look" });
            await Task.Delay(550);
            await CaptureWebViewPngAsync(Path.Combine(outDir, "settings.png"));
            SendToUi("command:setSettingsOpen", new { open = false });
            await Task.Delay(250);

            // 7. Collapsible Always-on-Top Mini Pill (Aurora Glass with live circular progress ring)
            SendToUi("state:loaded", new PersistedState { Settings = MakeDemoSettings("aurora", "phase", false), Sessions = demoSessions });
            SendToUi("command:setDemoTimer", new { remainingSeconds = 1044, totalSeconds = 1500, cycleCount = 2, status = "running" });
            ApplyMode("mini");
            SendToUi("command:setMode", new { mode = "mini" });
            await Task.Delay(650);
            await CaptureWebViewPngAsync(Path.Combine(outDir, "mini-pill.png"));
        }
        finally
        {
            _isQuitting = true;
            _ = Dispatcher.BeginInvoke(Close);
        }
    }

    private static string CreateDemoCoverDataUrl()
    {
        using var bmp = new System.Drawing.Bitmap(256, 256);
        using (var g = System.Drawing.Graphics.FromImage(bmp))
        {
            g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
            using var sky = new System.Drawing.Drawing2D.LinearGradientBrush(
                new System.Drawing.Rectangle(0, 0, 256, 256),
                DrawingColor.FromArgb(42, 24, 68),
                DrawingColor.FromArgb(236, 112, 86),
                62f);
            g.FillRectangle(sky, 0, 0, 256, 256);

            using var sun = new System.Drawing.SolidBrush(DrawingColor.FromArgb(225, 255, 206, 148));
            g.FillEllipse(sun, 74, 58, 108, 108);

            using var horizon = new System.Drawing.SolidBrush(DrawingColor.FromArgb(195, 26, 18, 44));
            g.FillPolygon(horizon, new[]
            {
                new DrawingPoint(0, 256),
                new DrawingPoint(0, 178),
                new DrawingPoint(82, 148),
                new DrawingPoint(154, 172),
                new DrawingPoint(256, 140),
                new DrawingPoint(256, 256),
            });
        }

        using var ms = new MemoryStream();
        bmp.Save(ms, System.Drawing.Imaging.ImageFormat.Png);
        return $"data:image/png;base64,{Convert.ToBase64String(ms.ToArray())}";
    }

    private async Task CaptureWebViewPngAsync(string path)
    {
        if (_webView.CoreWebView2 is null) return;
        using var fs = File.Create(path);
        await _webView.CoreWebView2.CapturePreviewAsync(
            CoreWebView2CapturePreviewImageFormat.Png,
            fs);
    }

    private void SendInitialState()
    {
        var timerState = _storage.LoadTimerState();
        _latestTimerState = timerState;
        var state = new PersistedState
        {
            Settings = _settings,
            Sessions = _storage.LoadSessions(),
            CustomChimeDataUrl = _storage.LoadCustomChimeDataUrl(),
            TimerState = timerState,
        };
        SendToUi("state:loaded", state);
    }

    private void SendToUi(string type, object? payload = null)
    {
        if (!_isInitialized || _webView.CoreWebView2 is null) return;

        var json = JsonSerializer.Serialize(
            new { type, payload },
            BridgeJson.Options);
        _webView.CoreWebView2.PostWebMessageAsJson(json);
    }

    private void ApplyMode(string nextMode)
    {
        var normalized = nextMode == "mini" ? "mini" : "card";
        if (_mode == normalized) return;

        PersistCurrentBounds();
        _mode = normalized;

        Topmost = _mode == "mini" || _settings.AlwaysOnTop;
        ApplyModeBounds(_mode);
        _tray.UpdateChecks(_mode == "mini", _settings.AlwaysOnTop, _settings.AmbientEnabled);
        UpdateMiniTopmostTimer();
        EnsureMiniAboveTaskbar();
    }

    private void UpdateMiniTopmostTimer()
    {
        bool shouldRun = _mode == "mini" && IsVisible && !_isDisposed;
        if (shouldRun && !_miniTopmostTimer.IsEnabled)
        {
            _miniTopmostTimer.Start();
        }
        else if (!shouldRun && _miniTopmostTimer.IsEnabled)
        {
            _miniTopmostTimer.Stop();
        }
    }

    private void EnsureMiniAboveTaskbar()
    {
        if (_mode != "mini" || !IsVisible || _isDisposed || _hwnd == IntPtr.Zero) return;
        if (NativeMethods.IsTaskbarAboveWindow(_hwnd))
        {
            NativeMethods.SetWindowPos(
                _hwnd,
                NativeMethods.HWND_TOPMOST,
                0,
                0,
                0,
                0,
                NativeMethods.SWP_NOMOVE | NativeMethods.SWP_NOSIZE | NativeMethods.SWP_NOACTIVATE);
        }
    }

    private void ApplyResolvedTheme(bool isLight)
    {
        if (_isLightTheme == isLight) return;
        _isLightTheme = isLight;
        _tray.SetTheme(isLight);
    }

    private static bool ResolveInitialLightTheme(string? themeSetting)
    {
        if (string.Equals(themeSetting, "light", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(themeSetting, "paper", StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }

        if (string.Equals(themeSetting, "dark", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(themeSetting, "aurora", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(themeSetting, "maxFocus", StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        try
        {
            using var key = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(
                @"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize",
                writable: false);
            if (key?.GetValue("AppsUseLightTheme") is int val)
            {
                return val != 0;
            }
        }
        catch
        {
            // Fallback to dark
        }
        return false;
    }

    private void ApplyModeBounds(string mode)
    {
        _isApplyingLayout = true;
        try
        {
            if (mode == "mini")
            {
                double w = _layout.MiniWidth ?? MiniDefaultWidth;
                double h = _layout.MiniHeight ?? MiniDefaultHeight;
                Width = Math.Clamp(w, MiniMinWidth, MiniMaxWidth);
                Height = Math.Clamp(h, MiniMinHeight, MiniMaxHeight);
            }
            else
            {
                double w = _layout.CardWidth ?? CardDefaultWidth;
                double h = _layout.CardHeight ?? CardDefaultHeight;
                Width = Math.Clamp(w, CardMinWidth, CardMaxWidth);
                Height = Math.Clamp(h, CardMinHeight, CardMaxHeight);
            }

            RestoreWindowLocation(mode);
        }
        finally
        {
            _isApplyingLayout = false;
        }
    }

    private void RestoreWindowLocation(string mode)
    {
        var dpi = VisualTreeHelper.GetDpi(this);
        double scaleX = dpi.DpiScaleX > 0 ? dpi.DpiScaleX : 1.0;
        double scaleY = dpi.DpiScaleY > 0 ? dpi.DpiScaleY : 1.0;

        var primaryWa = WinForms.Screen.PrimaryScreen?.WorkingArea ?? new System.Drawing.Rectangle(0, 0, 1920, 1080);
        double waLeft = primaryWa.Left / scaleX;
        double waTop = primaryWa.Top / scaleY;
        double waWidth = primaryWa.Width / scaleX;
        double waHeight = primaryWa.Height / scaleY;

        int? savedX = mode == "mini" ? _layout.MiniX : _layout.CardX;
        int? savedY = mode == "mini" ? _layout.MiniY : _layout.CardY;

        double targetX;
        double targetY;
        if (savedX.HasValue && savedY.HasValue)
        {
            targetX = savedX.Value;
            targetY = savedY.Value;
        }
        else if (mode == "mini")
        {
            targetX = waLeft + waWidth - Width - 16;
            targetY = waTop + 16;
        }
        else
        {
            targetX = waLeft + (waWidth - Width) / 2.0;
            targetY = waTop + (waHeight - Height) / 2.0;
        }

        // Clamp onto visible screen area (Mini Pill allows docking over the taskbar via Bounds)
        var screen = WinForms.Screen.FromPoint(new DrawingPoint(
            (int)Math.Round(targetX * scaleX),
            (int)Math.Round(targetY * scaleY)));
        var rawRect = mode == "mini" ? screen.Bounds : screen.WorkingArea;

        double bLeft = rawRect.Left / scaleX;
        double bTop = rawRect.Top / scaleY;
        double bRight = rawRect.Right / scaleX;
        double bBottom = rawRect.Bottom / scaleY;

        double padX = mode == "mini" ? PillPadX : CardPadX;
        double padTop = mode == "mini" ? PillPadTop : CardPadTop;
        double padBottom = mode == "mini" ? PillPadBottom : CardPadBottom;

        Left = Math.Clamp(targetX, bLeft - padX, Math.Max(bLeft - padX, bRight - Width + padX));
        Top = Math.Clamp(targetY, bTop - padTop, Math.Max(bTop - padTop, bBottom - Height + padBottom));
    }

    private void PersistCurrentBounds()
    {
        if (_isApplyingLayout || !IsVisible || WindowState != WindowState.Normal) return;

        if (_mode == "mini")
        {
            _layout.MiniX = (int)Math.Round(Left);
            _layout.MiniY = (int)Math.Round(Top);
            _layout.MiniWidth = (int)Math.Round(Width);
            _layout.MiniHeight = (int)Math.Round(Height);
        }
        else
        {
            _layout.CardX = (int)Math.Round(Left);
            _layout.CardY = (int)Math.Round(Top);
            _layout.CardWidth = (int)Math.Round(Width);
            _layout.CardHeight = (int)Math.Round(Height);
        }

        _storage.SaveWindowLayout(_layout);
    }

    private void UpdateWebViewMemoryTarget()
    {
        if (!_isInitialized || _webView.CoreWebView2 is null) return;
        try
        {
            _webView.CoreWebView2.MemoryUsageTargetLevel = IsVisible
                ? CoreWebView2MemoryUsageTargetLevel.Normal
                : CoreWebView2MemoryUsageTargetLevel.Low;
        }
        catch
        {
            // Ignore if WebView2 is mid-teardown
        }
    }

    private void ToggleVisibility()
    {
        if (IsVisible)
        {
            Hide();
        }
        else
        {
            BringToFrontFromExternal();
        }
    }

    public void PrepareForSystemShutdown()
    {
        PersistCurrentBounds();
        if (!_captureStarted && _latestTimerState is not null)
        {
            _storage.SaveTimerState(_latestTimerState);
        }
        _isQuitting = true;
    }

    private void OnWindowClosing(object? sender, CancelEventArgs e)
    {
        if (!_isQuitting)
        {
            e.Cancel = true;
            Hide();
            return;
        }

        _isDisposed = true;
        PersistCurrentBounds();
        if (!_captureStarted && _latestTimerState is not null)
        {
            _storage.SaveTimerState(_latestTimerState);
        }
        _resizeTimer.Stop();
        _miniTopmostTimer.Stop();

        if (_hwnd != IntPtr.Zero)
        {
            NativeMethods.UnregisterHotKey(_hwnd, HotkeyToggleTimer);
            NativeMethods.UnregisterHotKey(_hwnd, HotkeyToggleWindow);
        }
        _hwndSource?.RemoveHook(WndProcHook);

        _media.StatusChanged -= OnMediaStatusChanged;
        _media.Dispose();
        _updater.StateChanged -= OnUpdateStateChanged;
        _updater.Dispose();
        _taskbarProgress.Dispose();
        _tray.Dispose();
        _windowIcon?.Dispose();
        _webView.Dispose();
    }
}
