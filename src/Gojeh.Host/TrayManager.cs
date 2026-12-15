using System.Drawing.Drawing2D;
using System.Reflection;

namespace Gojeh.Host;

internal sealed class TrayManager : IDisposable
{
    private readonly NotifyIcon _notifyIcon;
    private readonly ContextMenuStrip _menu;
    private readonly ToolStripMenuItem _statusItem;
    private readonly ToolStripMenuItem _toggleTimerItem;
    private readonly ToolStripMenuItem _ambientItem;
    private readonly ToolStripMenuItem _miniModeItem;
    private readonly ToolStripMenuItem _pinItem;
    private readonly Icon? _embeddedAppIcon;
    private Icon? _currentIcon;
    private string _currentIconKey = string.Empty;

    public event Action? ToggleWindowRequested;
    public event Action? ToggleTimerRequested;
    public event Action? SkipPhaseRequested;
    public event Action? ToggleAmbientRequested;
    public event Action? ToggleMiniModeRequested;
    public event Action? ToggleAlwaysOnTopRequested;
    public event Action? QuitRequested;
    public event Action<Icon>? WindowIconChanged;

    public TrayManager()
    {
        _menu = new ContextMenuStrip
        {
            ShowImageMargin = false,
            Renderer = new DarkMenuRenderer(),
            BackColor = Color.FromArgb(24, 25, 32),
            ForeColor = Color.FromArgb(242, 242, 246),
            Font = new Font("Segoe UI", 9.5f, FontStyle.Regular),
        };

        _statusItem = new ToolStripMenuItem("Gojeh · Ready")
        {
            Enabled = false,
            ForeColor = Color.FromArgb(156, 158, 174),
        };

        _toggleTimerItem = new ToolStripMenuItem("Start / Pause", null, (_, _) => ToggleTimerRequested?.Invoke());
        var skipItem = new ToolStripMenuItem("Skip Phase", null, (_, _) => SkipPhaseRequested?.Invoke());
        _ambientItem = new ToolStripMenuItem("Ambient Sound", null, (_, _) => ToggleAmbientRequested?.Invoke());
        _miniModeItem = new ToolStripMenuItem("Mini Pill Mode", null, (_, _) => ToggleMiniModeRequested?.Invoke());
        _pinItem = new ToolStripMenuItem("Always on Top", null, (_, _) => ToggleAlwaysOnTopRequested?.Invoke());
        var showHideItem = new ToolStripMenuItem("Show / Hide", null, (_, _) => ToggleWindowRequested?.Invoke());
        var quitItem = new ToolStripMenuItem("Quit Gojeh", null, (_, _) => QuitRequested?.Invoke());

        _menu.Items.AddRange([
            _statusItem,
            new ToolStripSeparator(),
            _toggleTimerItem,
            skipItem,
            new ToolStripSeparator(),
            _ambientItem,
            _miniModeItem,
            _pinItem,
            showHideItem,
            new ToolStripSeparator(),
            quitItem,
        ]);

        _embeddedAppIcon = LoadEmbeddedIcon();
        _currentIcon = _embeddedAppIcon is not null
            ? (Icon)_embeddedAppIcon.Clone()
            : CreateDynamicSquircleIcon(
                Color.FromArgb(255, 93, 71),
                Color.FromArgb(52, 211, 153),
                remainingFraction: 0.75f,
                isPaused: false,
                size: 32);
        _currentIconKey = "focus:idle:-1";

        _notifyIcon = new NotifyIcon
        {
            Icon = _currentIcon,
            Text = "Gojeh",
            Visible = true,
            ContextMenuStrip = _menu,
        };

        _notifyIcon.MouseClick += (_, e) =>
        {
            if (e.Button == MouseButtons.Left)
            {
                ToggleWindowRequested?.Invoke();
            }
        };
    }

    public Icon CreateAppWindowIcon()
    {
        if (_embeddedAppIcon is not null)
        {
            return (Icon)_embeddedAppIcon.Clone();
        }
        return CreateDynamicSquircleIcon(
            Color.FromArgb(255, 93, 71),
            Color.FromArgb(52, 211, 153),
            remainingFraction: 0.75f,
            isPaused: false,
            size: 64);
    }

    private static Icon? LoadEmbeddedIcon()
    {
        try
        {
            using var stream = Assembly.GetExecutingAssembly()
                .GetManifestResourceStream("Gojeh.Host.gojeh.ico");
            if (stream is null) return null;
            return new Icon(stream);
        }
        catch
        {
            return null;
        }
    }

    public void UpdateState(TrayUpdatePayload state)
    {
        var phaseLabel = state.Phase switch
        {
            "shortBreak" => "Break",
            "longBreak" => "Rest",
            _ => "Focus",
        };

        bool running = state.Status == "running";
        bool paused = state.Status == "paused";
        bool idle = state.Status == "idle";

        var summary = running
            ? $"{phaseLabel} · {state.FormattedTime}"
            : paused
                ? $"Paused · {state.FormattedTime}"
                : $"Ready · {state.TodayCount} today";

        _statusItem.Text = $"Gojeh  ·  {summary}";
        _toggleTimerItem.Text = running ? "Pause" : "Start";

        // NotifyIcon.Text max length is 63 chars on Windows
        var tooltip = $"Gojeh · {summary}";
        if (tooltip.Length > 63) tooltip = tooltip[..63];
        _notifyIcon.Text = tooltip;

        // Elapsed fraction (0.0 -> 1.0, filling clockwise from 12 o'clock just like the in-app ring)
        float elapsed = (float)Math.Clamp(state.Progress, 0.0, 1.0);
        int step = idle ? -1 : (int)Math.Round(elapsed * 48f);
        var normalizedHex = NormalizeHex(state.AccentHex);

        var iconKey = $"{state.Phase}:{state.Status}:{step}:{normalizedHex}";
        if (iconKey == _currentIconKey) return;
        _currentIconKey = iconKey;

        Icon nextTrayIcon;
        Icon nextWindowIcon;

        bool isDefaultFocusHex = string.IsNullOrEmpty(normalizedHex) || normalizedHex == "#ff5d47";
        if (idle && state.Phase == "focus" && isDefaultFocusHex && _embeddedAppIcon is not null)
        {
            nextTrayIcon = (Icon)_embeddedAppIcon.Clone();
            nextWindowIcon = (Icon)_embeddedAppIcon.Clone();
        }
        else
        {
            var (defaultAccent, leafColor) = GetPhaseColors(state.Phase);
            var accent = TryParseHexColor(normalizedHex, out var parsed) ? parsed : defaultAccent;
            bool isNeutralGrey = Math.Abs(accent.R - accent.G) <= 6 && Math.Abs(accent.G - accent.B) <= 6;
            if (isNeutralGrey)
            {
                // Keep Max Focus 100% achromatic monochrome in taskbar & tray too
                leafColor = Color.FromArgb(148, 148, 148);
            }
            else if (accent.G > accent.R + 30)
            {
                // Keep leaf crisp against green/mint accents (e.g. Matcha or Short Break)
                leafColor = Color.FromArgb(187, 247, 208);
            }

            // When idle on Break/Rest or custom theme/accent, show the signature 75% arc; when active, fill 0% -> 100%
            float arcFraction = idle ? 0.75f : step / 48f;

            nextTrayIcon = CreateDynamicSquircleIcon(accent, leafColor, arcFraction, paused, size: 32);
            nextWindowIcon = CreateDynamicSquircleIcon(accent, leafColor, arcFraction, paused, size: 64);
        }

        var oldTrayIcon = _currentIcon;
        _notifyIcon.Icon = nextTrayIcon;
        _currentIcon = nextTrayIcon;
        oldTrayIcon?.Dispose();

        WindowIconChanged?.Invoke(nextWindowIcon);
    }

    public void UpdateChecks(bool isMiniMode, bool isAlwaysOnTop, bool isAmbientEnabled = false)
    {
        _miniModeItem.Checked = isMiniMode;
        _pinItem.Checked = isAlwaysOnTop;
        _ambientItem.Checked = isAmbientEnabled;
    }

    public void SetTheme(bool isLight)
    {
        if (isLight)
        {
            _menu.Renderer = new LightMenuRenderer();
            _menu.BackColor = Color.FromArgb(249, 249, 252);
            _menu.ForeColor = Color.FromArgb(24, 25, 34);
            _statusItem.ForeColor = Color.FromArgb(100, 104, 122);
        }
        else
        {
            _menu.Renderer = new DarkMenuRenderer();
            _menu.BackColor = Color.FromArgb(24, 25, 32);
            _menu.ForeColor = Color.FromArgb(242, 242, 246);
            _statusItem.ForeColor = Color.FromArgb(156, 158, 174);
        }
    }

    public void ShowNotification(string title, string body)
    {
        _notifyIcon.BalloonTipTitle = title;
        _notifyIcon.BalloonTipText = body;
        _notifyIcon.BalloonTipIcon = ToolTipIcon.None;
        _notifyIcon.ShowBalloonTip(4000);
    }

    private static Icon CreateDynamicSquircleIcon(
        Color accentColor,
        Color leafColor,
        float remainingFraction,
        bool isPaused,
        int size)
    {
        using var bmp = RenderSquircleBitmap(accentColor, leafColor, remainingFraction, isPaused, size);
        var hIcon = bmp.GetHicon();
        try
        {
            using var temp = Icon.FromHandle(hIcon);
            return (Icon)temp.Clone();
        }
        finally
        {
            NativeMethods.DestroyIcon(hIcon);
        }
    }

    internal static (Color Accent, Color Leaf) GetPhaseColors(string phase) => phase switch
    {
        "shortBreak" => (Color.FromArgb(52, 211, 153), Color.FromArgb(187, 247, 208)),
        "longBreak" => (Color.FromArgb(129, 140, 248), Color.FromArgb(52, 211, 153)),
        _ => (Color.FromArgb(255, 93, 71), Color.FromArgb(52, 211, 153)),
    };

    private static string NormalizeHex(string? hex)
    {
        if (string.IsNullOrWhiteSpace(hex)) return string.Empty;
        var s = hex.Trim().ToLowerInvariant();
        if (!s.StartsWith('#')) s = "#" + s;
        return s.Length == 7 ? s : string.Empty;
    }

    private static bool TryParseHexColor(string? hex, out Color color)
    {
        color = default;
        if (string.IsNullOrEmpty(hex) || hex.Length != 7 || hex[0] != '#') return false;
        if (byte.TryParse(hex.AsSpan(1, 2), System.Globalization.NumberStyles.HexNumber, null, out byte r) &&
            byte.TryParse(hex.AsSpan(3, 2), System.Globalization.NumberStyles.HexNumber, null, out byte g) &&
            byte.TryParse(hex.AsSpan(5, 2), System.Globalization.NumberStyles.HexNumber, null, out byte b))
        {
            color = Color.FromArgb(255, r, g, b);
            return true;
        }
        return false;
    }

    /// <summary>
    /// Renders Gojeh's flat 2D squircle + tomato + live progress arc matching gojeh.ico.
    /// Shared by Taskbar/Tray icons and Windows Toast notification icons.
    /// </summary>
    internal static Bitmap RenderSquircleBitmap(
        Color accentColor,
        Color leafColor,
        float remainingFraction,
        bool isPaused,
        int size)
    {
        var bmp = new Bitmap(size, size);
        using var g = Graphics.FromImage(bmp);
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.PixelOffsetMode = PixelOffsetMode.HighQuality;
        g.Clear(Color.Transparent);

        float pad = size * 0.03f;
        float w = size - pad * 2f;
        float radius = w * 0.23f;

        // 1. Dark obsidian rounded squircle backdrop
        using var squirclePath = CreateRoundedRectPath(pad, pad, w, w, radius);
        using (var bgBrush = new SolidBrush(Color.FromArgb(18, 19, 26)))
        {
            g.FillPath(bgBrush, squirclePath);
        }

        // 2. Soft radial phase aura behind the tomato
        using (var auraPath = new GraphicsPath())
        {
            float auraPad = size * 0.14f;
            auraPath.AddEllipse(auraPad, auraPad, size - auraPad * 2f, size - auraPad * 2f);
            using var auraBrush = new PathGradientBrush(auraPath)
            {
                CenterColor = Color.FromArgb(isPaused ? 40 : 72, accentColor),
                SurroundColors = [Color.FromArgb(0, accentColor)],
            };
            g.FillEllipse(auraBrush, auraPad, auraPad, size - auraPad * 2f, size - auraPad * 2f);
        }

        // 3. Circular progress track + remaining-time arc
        float ringInset = size * 0.145f;
        float ringD = size - ringInset * 2f;
        float strokeWidth = Math.Max(2.2f, size * 0.068f);

        using (var trackPen = new Pen(Color.FromArgb(38, 255, 255, 255), strokeWidth))
        {
            g.DrawEllipse(trackPen, ringInset, ringInset, ringD, ringD);
        }

        float sweep = Math.Clamp(remainingFraction, 0f, 1f) * 360f;
        if (sweep > 1f)
        {
            var arcColor = isPaused
                ? Color.FromArgb(145, accentColor)
                : accentColor;
            using var arcPen = new Pen(arcColor, strokeWidth)
            {
                StartCap = LineCap.Round,
                EndCap = LineCap.Round,
            };
            if (sweep >= 359f)
            {
                g.DrawEllipse(arcPen, ringInset, ringInset, ringD, ringD);
            }
            else
            {
                g.DrawArc(arcPen, ringInset, ringInset, ringD, ringD, -90f, sweep);
            }
        }

        // 4. Flat 2D wide tomato silhouette (matching gojeh.ico geometry)
        float cx = size * 0.50f;
        float tomatoW = size * 0.44f;
        float tomatoH = size * 0.34f;
        float tomatoX = cx - tomatoW * 0.5f;
        float tomatoY = size * 0.41f;

        var bodyColor = isPaused ? Color.FromArgb(190, accentColor) : accentColor;
        using (var bodyBrush = new SolidBrush(bodyColor))
        {
            g.FillEllipse(bodyBrush, tomatoX, tomatoY, tomatoW, tomatoH);
        }

        // 5. Two crisp emerald leaves + short tilted stem
        using (var leafBrush = new SolidBrush(isPaused ? Color.FromArgb(190, leafColor) : leafColor))
        {
            // Left leaf
            var leftLeaf = new PointF[]
            {
                new(cx, tomatoY + size * 0.025f),
                new(cx - size * 0.13f, tomatoY - size * 0.015f),
                new(cx - size * 0.11f, tomatoY - size * 0.085f),
                new(cx - size * 0.015f, tomatoY - size * 0.045f),
            };
            g.FillClosedCurve(leafBrush, leftLeaf, FillMode.Winding, 0.35f);

            // Right leaf
            var rightLeaf = new PointF[]
            {
                new(cx, tomatoY + size * 0.025f),
                new(cx + size * 0.015f, tomatoY - size * 0.045f),
                new(cx + size * 0.11f, tomatoY - size * 0.085f),
                new(cx + size * 0.13f, tomatoY - size * 0.015f),
            };
            g.FillClosedCurve(leafBrush, rightLeaf, FillMode.Winding, 0.35f);
        }

        using (var stemPen = new Pen(isPaused ? Color.FromArgb(190, leafColor) : leafColor, Math.Max(1.6f, size * 0.042f)))
        {
            stemPen.StartCap = LineCap.Round;
            stemPen.EndCap = LineCap.Round;
            g.DrawLine(stemPen, cx, tomatoY + size * 0.01f, cx + size * 0.028f, tomatoY - size * 0.095f);
        }

        // Subtle crisp inner squircle edge highlight
        using (var borderPen = new Pen(Color.FromArgb(24, 255, 255, 255), Math.Max(1f, size * 0.016f)))
        {
            g.DrawPath(borderPen, squirclePath);
        }

        return bmp;
    }

    private static GraphicsPath CreateRoundedRectPath(float x, float y, float w, float h, float r)
    {
        float d = r * 2f;
        var path = new GraphicsPath();
        path.AddArc(x, y, d, d, 180, 90);
        path.AddArc(x + w - d, y, d, d, 270, 90);
        path.AddArc(x + w - d, y + h - d, d, d, 0, 90);
        path.AddArc(x, y + h - d, d, d, 90, 90);
        path.CloseFigure();
        return path;
    }

    public void Dispose()
    {
        _notifyIcon.Visible = false;
        _notifyIcon.Dispose();
        _menu.Dispose();
        _currentIcon?.Dispose();
        _embeddedAppIcon?.Dispose();
    }

    private sealed class DarkMenuRenderer : ToolStripProfessionalRenderer
    {
        public DarkMenuRenderer() : base(new DarkColorTable()) { }

        protected override void OnRenderItemText(ToolStripItemTextRenderEventArgs e)
        {
            e.TextColor = e.Item.Enabled
                ? Color.FromArgb(242, 242, 246)
                : Color.FromArgb(148, 150, 168);
            base.OnRenderItemText(e);
        }
    }

    private sealed class DarkColorTable : ProfessionalColorTable
    {
        public override Color MenuBorder => Color.FromArgb(52, 54, 66);
        public override Color MenuItemBorder => Color.Transparent;
        public override Color MenuItemSelected => Color.FromArgb(46, 48, 60);
        public override Color ToolStripDropDownBackground => Color.FromArgb(24, 25, 32);
        public override Color SeparatorDark => Color.FromArgb(44, 46, 56);
        public override Color SeparatorLight => Color.FromArgb(44, 46, 56);
        public override Color ImageMarginGradientBegin => Color.FromArgb(24, 25, 32);
        public override Color ImageMarginGradientMiddle => Color.FromArgb(24, 25, 32);
        public override Color ImageMarginGradientEnd => Color.FromArgb(24, 25, 32);
    }

    private sealed class LightMenuRenderer : ToolStripProfessionalRenderer
    {
        public LightMenuRenderer() : base(new LightColorTable()) { }

        protected override void OnRenderItemText(ToolStripItemTextRenderEventArgs e)
        {
            e.TextColor = e.Item.Enabled
                ? Color.FromArgb(24, 25, 34)
                : Color.FromArgb(110, 114, 132);
            base.OnRenderItemText(e);
        }
    }

    private sealed class LightColorTable : ProfessionalColorTable
    {
        public override Color MenuBorder => Color.FromArgb(218, 220, 228);
        public override Color MenuItemBorder => Color.Transparent;
        public override Color MenuItemSelected => Color.FromArgb(236, 238, 245);
        public override Color ToolStripDropDownBackground => Color.FromArgb(249, 249, 252);
        public override Color SeparatorDark => Color.FromArgb(228, 230, 238);
        public override Color SeparatorLight => Color.FromArgb(228, 230, 238);
        public override Color ImageMarginGradientBegin => Color.FromArgb(249, 249, 252);
        public override Color ImageMarginGradientMiddle => Color.FromArgb(249, 249, 252);
        public override Color ImageMarginGradientEnd => Color.FromArgb(249, 249, 252);
    }
}
