using System.Drawing.Imaging;
using System.IO;
using System.Security;
using Microsoft.Win32;
using Windows.Data.Xml.Dom;
using Windows.UI.Notifications;

namespace Gojeh.Host;

/// <summary>
/// Registers Gojeh's clean AppUserModelID ("Gojeh") in HKCU and displays native
/// Windows 10/11 Toast notifications featuring a phase-colored Gojeh icon.
/// </summary>
internal sealed class NotificationService
{
    public const string AppId = "Gojeh";
    private const string AumidKeyPath = @"Software\Classes\AppUserModelId\" + AppId;

    private readonly string _iconDir;
    private readonly Action _onActivated;

    public NotificationService(Action onActivated)
    {
        _onActivated = onActivated;
        var localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        _iconDir = Path.Combine(localAppData, "Gojeh", "icons");
        EnsureIconsAndRegistration();
    }

    public static void UnregisterAppId()
    {
        try
        {
            Registry.CurrentUser.DeleteSubKeyTree(AumidKeyPath, throwOnMissingSubKey: false);
        }
        catch
        {
            // Ignore cleanup errors
        }
    }

    public bool TryShowToast(string title, string body, string phase, bool silent)
    {
        try
        {
            EnsureIconsAndRegistration();

            var iconPath = GetPhaseIconPath(phase);
            var iconUri = new Uri(iconPath).AbsoluteUri;
            var safeTitle = SecurityElement.Escape(title) ?? "Gojeh";
            var safeBody = SecurityElement.Escape(body) ?? string.Empty;
            var audioTag = silent ? "<audio silent=\"true\" />" : string.Empty;

            var xmlString =
                $"<toast>" +
                $"<visual>" +
                $"<binding template=\"ToastGeneric\">" +
                $"<text>{safeTitle}</text>" +
                $"<text>{safeBody}</text>" +
                $"<image placement=\"appLogoOverride\" hint-crop=\"none\" src=\"{iconUri}\" />" +
                $"</binding>" +
                $"</visual>" +
                $"{audioTag}" +
                $"</toast>";

            var doc = new XmlDocument();
            doc.LoadXml(xmlString);

            var toast = new ToastNotification(doc)
            {
                Tag = "phase",
                Group = "gojeh",
            };
            toast.Activated += (_, _) => _onActivated();

            var notifier = ToastNotificationManager.CreateToastNotifier(AppId);
            notifier.Show(toast);
            return true;
        }
        catch
        {
            return false;
        }
    }

    private void EnsureIconsAndRegistration()
    {
        try
        {
            Directory.CreateDirectory(_iconDir);
            EnsurePhaseIcon("focus");
            EnsurePhaseIcon("shortBreak");
            EnsurePhaseIcon("longBreak");

            var appIconPath = GetPhaseIconPath("focus");
            using var key = Registry.CurrentUser.CreateSubKey(AumidKeyPath);
            key.SetValue("DisplayName", "Gojeh");
            key.SetValue("IconUri", appIconPath);
            key.SetValue("IconBackgroundColor", "FF12131A");
        }
        catch
        {
            // Non-fatal if registry/disk is restricted
        }
    }

    private string GetPhaseIconPath(string phase)
    {
        var name = phase switch
        {
            "shortBreak" => "phase-shortBreak.png",
            "longBreak" => "phase-longBreak.png",
            _ => "phase-focus.png",
        };
        return Path.Combine(_iconDir, name);
    }

    private void EnsurePhaseIcon(string phase)
    {
        var path = GetPhaseIconPath(phase);
        if (File.Exists(path)) return;

        var (accent, leaf) = TrayManager.GetPhaseColors(phase);
        using var bmp = TrayManager.RenderSquircleBitmap(
            accent,
            leaf,
            remainingFraction: 0.78f,
            isPaused: false,
            size: 128);
        bmp.Save(path, ImageFormat.Png);
    }
}
