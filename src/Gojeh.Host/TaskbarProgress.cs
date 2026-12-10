using System.Runtime.InteropServices;

namespace Gojeh.Host;

internal enum TaskbarProgressState
{
    NoProgress = 0,
    Indeterminate = 1,
    Normal = 2,   // Green (Short/Long Break)
    Error = 4,    // Red (Focus)
    Paused = 8,   // Amber (Paused)
}

/// <summary>
/// Thin wrapper around Windows' ITaskbarList3 COM interface to render a live
/// phase-colored progress bar directly on the taskbar button.
/// </summary>
internal sealed class TaskbarProgress : IDisposable
{
    private ITaskbarList3? _taskbar;

    public TaskbarProgress()
    {
        try
        {
            var type = Type.GetTypeFromCLSID(new Guid("56FDF344-FD6D-11d0-958A-006097C9A090"));
            if (type is not null)
            {
                _taskbar = Activator.CreateInstance(type) as ITaskbarList3;
                _taskbar?.HrInit();
            }
        }
        catch
        {
            _taskbar = null;
        }
    }

    public void Update(IntPtr hwnd, string phase, string status, double progress)
    {
        if (_taskbar is null || hwnd == IntPtr.Zero) return;

        try
        {
            if (status == "idle")
            {
                _taskbar.SetProgressState(hwnd, TaskbarProgressState.NoProgress);
                return;
            }

            var state = status == "paused"
                ? TaskbarProgressState.Paused
                : phase == "focus"
                    ? TaskbarProgressState.Error
                    : TaskbarProgressState.Normal;

            ulong completed = (ulong)Math.Clamp(Math.Round(progress * 1000.0), 1, 1000);
            _taskbar.SetProgressState(hwnd, state);
            _taskbar.SetProgressValue(hwnd, completed, 1000);
        }
        catch
        {
            // Ignore transient Shell / Explorer restart errors
        }
    }

    public void Dispose()
    {
        if (_taskbar is not null && Marshal.IsComObject(_taskbar))
        {
            try { Marshal.ReleaseComObject(_taskbar); } catch { /* ignore */ }
        }
        _taskbar = null;
    }

    [ComImport]
    [Guid("EA1AFB91-9E28-4B86-90E9-9E9F8A5EEFAF")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface ITaskbarList3
    {
        // ITaskbarList
        [PreserveSig] int HrInit();
        [PreserveSig] int AddTab(IntPtr hwnd);
        [PreserveSig] int DeleteTab(IntPtr hwnd);
        [PreserveSig] int ActivateTab(IntPtr hwnd);
        [PreserveSig] int SetActiveAlt(IntPtr hwnd);

        // ITaskbarList2
        [PreserveSig] int MarkFullscreenWindow(IntPtr hwnd, [MarshalAs(UnmanagedType.Bool)] bool fFullscreen);

        // ITaskbarList3
        [PreserveSig] int SetProgressValue(IntPtr hwnd, ulong ullCompleted, ulong ullTotal);
        [PreserveSig] int SetProgressState(IntPtr hwnd, TaskbarProgressState tbpFlags);
    }
}
