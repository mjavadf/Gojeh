using System.Windows;
using Velopack;

namespace Gojeh.Host;

internal static class Program
{
    private const string MutexName = "Global\\Gojeh.Pomodoro.SingleInstance";
    private const string WakeEventName = "Global\\Gojeh.Pomodoro.WakeEvent";

    [STAThread]
    private static void Main()
    {
        // Must run first to handle Velopack install / update / uninstall hooks cleanly
        VelopackApp.Build()
            .OnBeforeUninstallFastCallback(_ =>
            {
                StartupManager.SetEnabled(false);
                NotificationService.UnregisterAppId();
            })
            .Run();

        // Decouple running window from Velopack's static shortcut icon so Windows 11 taskbar
        // obeys live WM_SETICON updates AND toast notifications display cleanly as "Gojeh"
        try
        {
            NativeMethods.SetCurrentProcessExplicitAppUserModelID(NotificationService.AppId);
        }
        catch
        {
            // Ignore on restricted environments
        }

        using var mutex = new Mutex(initiallyOwned: true, MutexName, out bool isFirstInstance);
        if (!isFirstInstance)
        {
            try
            {
                using var wake = EventWaitHandle.OpenExisting(WakeEventName);
                wake.Set();
            }
            catch
            {
                // Existing instance may still be starting up
            }
            return;
        }

        using var wakeEvent = new EventWaitHandle(false, EventResetMode.AutoReset, WakeEventName);

        var app = new System.Windows.Application
        {
            ShutdownMode = ShutdownMode.OnMainWindowClose,
        };

        var mainWindow = new MainWindow();
        app.SessionEnding += (_, _) => mainWindow.PrepareForSystemShutdown();

        using var cts = new CancellationTokenSource();
        var wakeListener = Task.Run(() =>
        {
            while (!cts.IsCancellationRequested)
            {
                if (wakeEvent.WaitOne(500))
                {
                    mainWindow.BringToFrontFromExternal();
                }
            }
        });

        app.Run(mainWindow);

        cts.Cancel();
        try { wakeListener.Wait(800); } catch { /* ignore shutdown race */ }
    }
}
