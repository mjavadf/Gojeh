using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Gojeh.Host;

internal sealed class MainForm : Form
{
    private const int CardLogicalWidth = 340;
    private const int CardLogicalHeight = 520;
    private const int CardMinLogicalWidth = 276;
    private const int CardMinLogicalHeight = 410;
    private const int CardMaxLogicalWidth = 720;
    private const int CardMaxLogicalHeight = 880;

    private const int MiniLogicalWidth = 196;
    private const int MiniLogicalHeight = 46;
    private const int MiniMinLogicalWidth = 168;
    private const int MiniMinLogicalHeight = 36;
    private const int MiniMaxLogicalWidth = 380;
    private const int MiniMaxLogicalHeight = 92;

    private const int HotkeyToggleTimer = 1001;
    private const int HotkeyToggleWindow = 1002;

    private readonly StorageService _storage = new();
    private readonly TrayManager _tray = new();
    private readonly MediaControlService _media = new();
    private readonly UpdateService _updater = new();
    private readonly TaskbarProgress _taskbarProgress = new();
    private readonly NotificationService _notifications;
    private readonly System.Windows.Forms.Timer _miniTopmostTimer = new();
    private readonly WebView2 _webView = new();

    private GojehSettings _settings;
    private WindowLayout _layout;
    private string _mode = "card";
    private bool _isLightTheme;
    private bool _isQuitting;
    private bool _isInitialized;
    private bool _isApplyingLayout;

    public MainForm()
    {
        _notifications = new NotificationService(BringToFrontFromExternal);
        _settings = _storage.LoadSettings();
        _settings.LaunchAtStartup = StartupManager.IsEnabled();
        _layout = _storage.LoadWindowLayout();

        _isLightTheme = ResolveInitialLightTheme(_settings.Theme);
        var initialBg = _isLightTheme ? Color.FromArgb(247, 247, 250) : Color.FromArgb(15, 16, 21);

        Text = "Gojeh";
        Icon = _tray.CreateAppWindowIcon();
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        BackColor = initialBg;
        ShowInTaskbar = true;
        TopMost = _settings.AlwaysOnTop;

        ApplyModeBounds("card");

        _webView.Dock = DockStyle.Fill;
        _webView.DefaultBackgroundColor = initialBg;
        Controls.Add(_webView);

        WireTrayEvents();
        _tray.SetTheme(_isLightTheme);
        _media.StatusChanged += OnMediaStatusChanged;
        _updater.StateChanged += OnUpdateStateChanged;

        Load += async (_, _) => await InitializeWebViewAsync();
        Move += (_, _) => PersistCurrentBounds();
        ResizeEnd += (_, _) => PersistCurrentBounds();
        SizeChanged += (_, _) => ApplyWindowCornerRadius();
        Deactivate += (_, _) => EnsureMiniAboveTaskbar();
        VisibleChanged += (_, _) =>
        {
            UpdateWebViewMemoryTarget();
            UpdateMiniTopmostTimer();
        };
        FormClosing += OnFormClosing;

        _miniTopmostTimer.Interval = 450;
        _miniTopmostTimer.Tick += (_, _) => EnsureMiniAboveTaskbar();
    }

    protected override CreateParams CreateParams
    {
        get
        {
            var cp = base.CreateParams;
            // Enable native OS borderless resizing while WM_NCCALCSIZE strips the frame
            cp.Style |= NativeMethods.WS_THICKFRAME | NativeMethods.WS_MINIMIZEBOX;
            // Subtle drop shadow on Windows 10 where DWM rounded border may not apply
            cp.ClassStyle |= 0x00020000; // CS_DROPSHADOW
            return cp;
        }
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        ApplyWindowCornerRadius();

        // Global hotkeys: Ctrl+Alt+P (Start/Pause), Ctrl+Alt+G (Show/Hide)
        NativeMethods.RegisterHotKey(
            Handle,
            HotkeyToggleTimer,
            NativeMethods.MOD_CONTROL | NativeMethods.MOD_ALT | NativeMethods.MOD_NOREPEAT,
            (uint)Keys.P);

        NativeMethods.RegisterHotKey(
            Handle,
            HotkeyToggleWindow,
            NativeMethods.MOD_CONTROL | NativeMethods.MOD_ALT | NativeMethods.MOD_NOREPEAT,
            (uint)Keys.G);
    }

    protected override void OnHandleDestroyed(EventArgs e)
    {
        NativeMethods.UnregisterHotKey(Handle, HotkeyToggleTimer);
        NativeMethods.UnregisterHotKey(Handle, HotkeyToggleWindow);
        base.OnHandleDestroyed(e);
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == NativeMethods.WM_NCCALCSIZE && m.WParam != IntPtr.Zero)
        {
            m.Result = IntPtr.Zero;
            return;
        }

        if (m.Msg == NativeMethods.WM_HOTKEY)
        {
            int id = m.WParam.ToInt32();
            if (id == HotkeyToggleTimer)
            {
                SendToUi("command:toggleTimer");
            }
            else if (id == HotkeyToggleWindow)
            {
                ToggleVisibility();
            }
            return;
        }

        base.WndProc(ref m);
    }

    public void BringToFrontFromExternal()
    {
        if (InvokeRequired)
        {
            BeginInvoke(BringToFrontFromExternal);
            return;
        }

        Show();
        WindowState = FormWindowState.Normal;
        Activate();
    }

    private void WireTrayEvents()
    {
        _tray.UpdateChecks(isMiniMode: false, isAlwaysOnTop: _settings.AlwaysOnTop);

        _tray.WindowIconChanged += nextIcon =>
        {
            if (IsDisposed)
            {
                nextIcon.Dispose();
                return;
            }
            var oldIcon = Icon;
            Icon = nextIcon;
            if (IsHandleCreated)
            {
                NativeMethods.SendMessage(Handle, NativeMethods.WM_SETICON, (IntPtr)NativeMethods.ICON_BIG, nextIcon.Handle);
                NativeMethods.SendMessage(Handle, NativeMethods.WM_SETICON, (IntPtr)NativeMethods.ICON_SMALL, nextIcon.Handle);
            }
            oldIcon?.Dispose();
        };

        _tray.ToggleWindowRequested += ToggleVisibility;
        _tray.ToggleTimerRequested += () => SendToUi("command:toggleTimer");
        _tray.SkipPhaseRequested += () => SendToUi("command:skipPhase");
        _tray.ToggleMiniModeRequested += () =>
        {
            var next = _mode == "mini" ? "card" : "mini";
            ApplyMode(next);
            SendToUi("command:setMode", new { mode = next });
            if (!Visible) BringToFrontFromExternal();
        };
        _tray.ToggleAlwaysOnTopRequested += () =>
        {
            var next = !_settings.AlwaysOnTop;
            _settings.AlwaysOnTop = next;
            _storage.SaveSettings(_settings);
            TopMost = _mode == "mini" || next;
            _tray.UpdateChecks(_mode == "mini", next);
            SendToUi("command:setAlwaysOnTop", new { enabled = next });
        };
        _tray.QuitRequested += () =>
        {
            _isQuitting = true;
            Close();
        };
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
                    MessageBox.Show(
                        $"UI bundle not found at:\n{wwwroot}\n\nRun build.ps1 first.",
                        "Gojeh",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error);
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
            MessageBox.Show(
                $"Failed to initialize WebView2 runtime:\n{ex.Message}",
                "Gojeh",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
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
                    NativeMethods.ReleaseCapture();
                    NativeMethods.SendMessage(
                        Handle,
                        NativeMethods.WM_NCLBUTTONDOWN,
                        (IntPtr)NativeMethods.HTCAPTION,
                        IntPtr.Zero);
                    break;

                case "window:resize":
                {
                    var payload = envelope.Payload.Deserialize<ResizePayload>(BridgeJson.Options);
                    int hitTest = payload?.Edge switch
                    {
                        "left" => NativeMethods.HTLEFT,
                        "right" => NativeMethods.HTRIGHT,
                        "top" => NativeMethods.HTTOP,
                        "bottom" => NativeMethods.HTBOTTOM,
                        "topLeft" => NativeMethods.HTTOPLEFT,
                        "topRight" => NativeMethods.HTTOPRIGHT,
                        "bottomLeft" => NativeMethods.HTBOTTOMLEFT,
                        "bottomRight" => NativeMethods.HTBOTTOMRIGHT,
                        _ => 0,
                    };
                    if (hitTest != 0)
                    {
                        NativeMethods.ReleaseCapture();
                        NativeMethods.SendMessage(
                            Handle,
                            NativeMethods.WM_NCLBUTTONDOWN,
                            (IntPtr)hitTest,
                            IntPtr.Zero);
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
                        TopMost = _mode == "mini" || payload.Enabled;
                        _tray.UpdateChecks(_mode == "mini", payload.Enabled);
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
                        TopMost = _mode == "mini" || _settings.AlwaysOnTop;
                        _tray.UpdateChecks(_mode == "mini", _settings.AlwaysOnTop);
                        ApplyWindowCornerRadius();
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
                    var remaining = _storage.ClearTodaySessions();
                    SendToUi("sessions:updated", remaining);
                    break;
                }

                case "sound:pickCustom":
                {
                    PickCustomChimeFile();
                    break;
                }

                case "tray:update":
                {
                    var update = envelope.Payload.Deserialize<TrayUpdatePayload>(BridgeJson.Options);
                    if (update is not null)
                    {
                        _tray.UpdateState(update);
                        if (IsHandleCreated)
                        {
                            _taskbarProgress.Update(Handle, update.Phase, update.Status, update.Progress);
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

    private void OnMediaStatusChanged(MediaStatusResponse status)
    {
        if (!IsDisposed && IsHandleCreated)
        {
            BeginInvoke(() => SendToUi("media:status", status));
        }
    }

    private void OnUpdateStateChanged(UpdateStatePayload state)
    {
        if (!IsDisposed && IsHandleCreated)
        {
            BeginInvoke(() => SendToUi("update:state", state));
        }
    }

    private async Task SendMediaStatusAsync(string target)
    {
        var status = await _media.GetStatusAsync(target, forceReloadThumbnail: true);
        if (!IsDisposed && IsHandleCreated)
        {
            BeginInvoke(() => SendToUi("media:status", status));
        }
    }

    private void PickCustomChimeFile()
    {
        using var dialog = new OpenFileDialog
        {
            Title = "Choose Custom Chime Sound",
            Filter = "Audio Files (*.mp3;*.wav;*.ogg;*.m4a;*.flac)|*.mp3;*.wav;*.ogg;*.m4a;*.flac|All Files (*.*)|*.*",
            CheckFileExists = true,
            Multiselect = false,
        };

        if (dialog.ShowDialog(this) != DialogResult.OK) return;

        var saved = _storage.SaveCustomChime(dialog.FileName);
        if (saved is null)
        {
            MessageBox.Show(
                this,
                "Could not load that audio file (max size is 10 MB).",
                "Gojeh",
                MessageBoxButtons.OK,
                MessageBoxIcon.Warning);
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

    private bool _captureStarted;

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

            // Wait for live Spotify cover & layout to settle
            await _media.StartWatchingAsync(_settings.MediaTarget);
            await Task.Delay(1400);

            // Start timer briefly so screenshots show active running state + ring progress
            SendToUi("command:toggleTimer");
            await Task.Delay(2500);

            // 1. Focus Card with Blurred Spotify Cover + Now Playing
            await CaptureWebViewPngAsync(Path.Combine(outDir, "focus-cover.png"));

            // 2. Settings Drawer
            SendToUi("command:setSettingsOpen", new { open = true });
            await Task.Delay(450);
            await CaptureWebViewPngAsync(Path.Combine(outDir, "settings.png"));
            SendToUi("command:setSettingsOpen", new { open = false });
            await Task.Delay(250);

            // 3. Mini Pill Mode
            ApplyMode("mini");
            SendToUi("command:setMode", new { mode = "mini" });
            await Task.Delay(600);
            await CaptureWebViewPngAsync(Path.Combine(outDir, "mini-pill.png"));

            // 4. Switch back to Card + Phase Glow (no cover)
            ApplyMode("card");
            SendToUi("command:setMode", new { mode = "card" });
            var phaseSettings = _storage.LoadSettings();
            phaseSettings.BackgroundMode = "phase";
            SendToUi("state:loaded", new PersistedState
            {
                Settings = phaseSettings,
                Sessions = _storage.LoadSessions(),
            });
            await Task.Delay(650);
            await CaptureWebViewPngAsync(Path.Combine(outDir, "focus-phase.png"));

            // Pause timer cleanly before exiting
            SendToUi("command:toggleTimer");
            await Task.Delay(250);
        }
        finally
        {
            _isQuitting = true;
            BeginInvoke(Close);
        }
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
        var state = new PersistedState
        {
            Settings = _settings,
            Sessions = _storage.LoadSessions(),
            CustomChimeDataUrl = _storage.LoadCustomChimeDataUrl(),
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

        TopMost = _mode == "mini" || _settings.AlwaysOnTop;
        ApplyModeBounds(_mode);
        ApplyWindowCornerRadius();
        _tray.UpdateChecks(_mode == "mini", _settings.AlwaysOnTop);
        UpdateMiniTopmostTimer();
        EnsureMiniAboveTaskbar();
    }

    private void ApplyWindowCornerRadius()
    {
        if (!IsHandleCreated || IsDisposed || Width <= 0 || Height <= 0) return;

        int logicalRadius = _mode == "mini"
            ? Math.Clamp(_settings.PillBorderRadius, 0, 28)
            : Math.Clamp(_settings.CardBorderRadius, 0, 28);

        if (logicalRadius <= 9)
        {
            // Use native Windows 11 DWM anti-aliased rounding & shadow for 0 / small / standard radii
            if (Region is not null)
            {
                var old = Region;
                Region = null;
                old.Dispose();
            }

            int pref = logicalRadius == 0
                ? NativeMethods.DWMWCP_DONOTROUND
                : logicalRadius <= 5
                    ? NativeMethods.DWMWCP_ROUNDSMALL
                    : NativeMethods.DWMWCP_ROUND;

            NativeMethods.ApplyModernWindowChrome(Handle, _isLightTheme, pref);
            return;
        }

        // Custom larger radius (10..28 logical px, including full capsule pill)
        NativeMethods.ApplyModernWindowChrome(Handle, _isLightTheme, NativeMethods.DWMWCP_DONOTROUND);

        float scale = DeviceDpi / 96f;
        float maxR = Math.Min(Width, Height) / 2f;
        float r = Math.Min(logicalRadius * scale, maxR);
        float d = r * 2f;

        using var path = new System.Drawing.Drawing2D.GraphicsPath();
        path.AddArc(0, 0, d, d, 180, 90);
        path.AddArc(Width - d, 0, d, d, 270, 90);
        path.AddArc(Width - d, Height - d, d, d, 0, 90);
        path.AddArc(0, Height - d, d, d, 90, 90);
        path.CloseFigure();

        var prev = Region;
        Region = new Region(path);
        prev?.Dispose();
    }

    private void UpdateMiniTopmostTimer()
    {
        bool shouldRun = _mode == "mini" && Visible && !IsDisposed;
        if (shouldRun && !_miniTopmostTimer.Enabled)
        {
            _miniTopmostTimer.Start();
        }
        else if (!shouldRun && _miniTopmostTimer.Enabled)
        {
            _miniTopmostTimer.Stop();
        }
    }

    private void EnsureMiniAboveTaskbar()
    {
        if (_mode != "mini" || !Visible || IsDisposed || !IsHandleCreated) return;
        if (NativeMethods.IsTaskbarAboveWindow(Handle))
        {
            NativeMethods.SetWindowPos(
                Handle,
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

        var bg = isLight ? Color.FromArgb(247, 247, 250) : Color.FromArgb(15, 16, 21);
        BackColor = bg;
        _webView.DefaultBackgroundColor = bg;
        if (IsHandleCreated)
        {
            ApplyWindowCornerRadius();
        }
        _tray.SetTheme(isLight);
    }

    private static bool ResolveInitialLightTheme(string? themeSetting)
    {
        if (string.Equals(themeSetting, "light", StringComparison.OrdinalIgnoreCase)) return true;
        if (string.Equals(themeSetting, "dark", StringComparison.OrdinalIgnoreCase)) return false;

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
            float scale = DeviceDpi / 96f;
            if (mode == "mini")
            {
                MinimumSize = new Size(
                    (int)Math.Round(MiniMinLogicalWidth * scale),
                    (int)Math.Round(MiniMinLogicalHeight * scale));
                MaximumSize = new Size(
                    (int)Math.Round(MiniMaxLogicalWidth * scale),
                    (int)Math.Round(MiniMaxLogicalHeight * scale));

                int w = _layout.MiniWidth ?? (int)Math.Round(MiniLogicalWidth * scale);
                int h = _layout.MiniHeight ?? (int)Math.Round(MiniLogicalHeight * scale);
                Size = new Size(
                    Math.Clamp(w, MinimumSize.Width, MaximumSize.Width),
                    Math.Clamp(h, MinimumSize.Height, MaximumSize.Height));
            }
            else
            {
                MinimumSize = new Size(
                    (int)Math.Round(CardMinLogicalWidth * scale),
                    (int)Math.Round(CardMinLogicalHeight * scale));
                MaximumSize = new Size(
                    (int)Math.Round(CardMaxLogicalWidth * scale),
                    (int)Math.Round(CardMaxLogicalHeight * scale));

                int w = _layout.CardWidth ?? (int)Math.Round(CardLogicalWidth * scale);
                int h = _layout.CardHeight ?? (int)Math.Round(CardLogicalHeight * scale);
                Size = new Size(
                    Math.Clamp(w, MinimumSize.Width, MaximumSize.Width),
                    Math.Clamp(h, MinimumSize.Height, MaximumSize.Height));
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
        var area = Screen.PrimaryScreen?.WorkingArea ?? new Rectangle(0, 0, 1920, 1080);

        int? savedX = mode == "mini" ? _layout.MiniX : _layout.CardX;
        int? savedY = mode == "mini" ? _layout.MiniY : _layout.CardY;

        Point target;
        if (savedX.HasValue && savedY.HasValue)
        {
            target = new Point(savedX.Value, savedY.Value);
        }
        else if (mode == "mini")
        {
            // Default mini pill to neat top-right corner with breathing room
            int margin = (int)Math.Round(20 * (DeviceDpi / 96f));
            target = new Point(area.Right - Width - margin, area.Top + margin);
        }
        else
        {
            // Center card on primary monitor
            target = new Point(
                area.Left + (area.Width - Width) / 2,
                area.Top + (area.Height - Height) / 2);
        }

        // Clamp onto a visible screen area (Mini Pill allows docking over the taskbar via Bounds)
        var screen = Screen.FromPoint(target);
        var bounds = mode == "mini" ? screen.Bounds : screen.WorkingArea;
        int clampedX = Math.Clamp(target.X, bounds.Left, Math.Max(bounds.Left, bounds.Right - Width));
        int clampedY = Math.Clamp(target.Y, bounds.Top, Math.Max(bounds.Top, bounds.Bottom - Height));
        Location = new Point(clampedX, clampedY);
    }

    private void PersistCurrentBounds()
    {
        if (_isApplyingLayout || !Visible || WindowState != FormWindowState.Normal) return;

        if (_mode == "mini")
        {
            _layout.MiniX = Location.X;
            _layout.MiniY = Location.Y;
            _layout.MiniWidth = Width;
            _layout.MiniHeight = Height;
        }
        else
        {
            _layout.CardX = Location.X;
            _layout.CardY = Location.Y;
            _layout.CardWidth = Width;
            _layout.CardHeight = Height;
        }

        _storage.SaveWindowLayout(_layout);
    }

    private void UpdateWebViewMemoryTarget()
    {
        if (!_isInitialized || _webView.CoreWebView2 is null) return;
        try
        {
            _webView.CoreWebView2.MemoryUsageTargetLevel = Visible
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
        if (Visible)
        {
            Hide();
        }
        else
        {
            BringToFrontFromExternal();
        }
    }

    private void OnFormClosing(object? sender, FormClosingEventArgs e)
    {
        if (!_isQuitting && e.CloseReason == CloseReason.UserClosing)
        {
            e.Cancel = true;
            Hide();
            return;
        }

        PersistCurrentBounds();
        _miniTopmostTimer.Stop();
        _miniTopmostTimer.Dispose();
        _media.StatusChanged -= OnMediaStatusChanged;
        _media.Dispose();
        _updater.StateChanged -= OnUpdateStateChanged;
        _updater.Dispose();
        _taskbarProgress.Dispose();
        _tray.Dispose();
    }
}
