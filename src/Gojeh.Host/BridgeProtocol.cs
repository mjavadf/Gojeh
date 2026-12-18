using System.Text.Json;
using System.Text.Json.Serialization;

namespace Gojeh.Host;

internal static class BridgeJson
{
    public static readonly JsonSerializerOptions Options = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
        WriteIndented = true,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };
}

internal sealed class BridgeEnvelope
{
    public string Type { get; set; } = string.Empty;
    public JsonElement Payload { get; set; }
}

internal sealed class GojehSettings
{
    public int FocusMinutes { get; set; } = 25;
    public int ShortBreakMinutes { get; set; } = 5;
    public int LongBreakMinutes { get; set; } = 15;
    public int? FocusDurationSeconds { get; set; }
    public int? ShortBreakDurationSeconds { get; set; }
    public int? LongBreakDurationSeconds { get; set; }
    public int LongBreakInterval { get; set; } = 4;
    public int DayResetHour { get; set; } = 5; // 0..6 local hour when a new logical day starts
    public bool ResetTimerOnNewDay { get; set; } = true;
    public bool AutoStartBreaks { get; set; } = false;
    public bool AutoStartFocus { get; set; } = false;
    public bool SoundEnabled { get; set; } = true;
    public double SoundVolume { get; set; } = 0.65;
    public string ChimePreset { get; set; } = "triad"; // "triad" | "bell" | "marimba" | "minimal" | "custom"
    public string? CustomChimeName { get; set; }
    public bool NotificationsEnabled { get; set; } = true;
    public bool AlwaysOnTop { get; set; } = false;
    public bool LaunchAtStartup { get; set; } = false;
    public bool MediaAutoControl { get; set; } = true;
    public string MediaTarget { get; set; } = "spotify";
    public bool AmbientEnabled { get; set; } = false;
    public double AmbientVolume { get; set; } = 0.5; // 0..1
    public double AmbientTone { get; set; } = 0.0; // -1..1 (Warm <-> Bright)
    public string AmbientSyncMode { get; set; } = "focusOnly"; // "focusOnly" | "always"
    public Dictionary<string, double>? AmbientMix { get; set; }
    public string BackgroundMode { get; set; } = "phase"; // "phase" | "blurredCover" | "coverColor"
    public string Theme { get; set; } = "dark"; // "dark" | "light" | "system" | "aurora" | "paper" | "maxFocus"
    public string PillTheme { get; set; } = "match"; // "match" | "dark" | "light" | "system" | "aurora" | "paper" | "maxFocus"
    public string PillBackgroundMode { get; set; } = "match"; // "match" | "phase" | "blurredCover" | "coverColor"
    public int CardBorderRadius { get; set; } = 8; // 0..28 logical px
    public int PillBorderRadius { get; set; } = 16; // 0..28 logical px (full capsule at ~23+)
    public int CardOpacity { get; set; } = 100; // 55..100 percent
    public int PillOpacity { get; set; } = 100; // 55..100 percent
    public bool PillAutoHideControls { get; set; } = false;
    public string AccentPreset { get; set; } = "theme";
    public string TimerFont { get; set; } = "sans"; // "sans" | "rounded" | "mono"
    public Dictionary<string, ThemeLookProfile>? ThemeProfiles { get; set; }
    public bool ShowNowPlaying { get; set; } = true;
    public bool NowPlayingCollapsed { get; set; } = false;
    public bool AutoCheckUpdates { get; set; } = true;
    public bool OnboardingCompleted { get; set; } = false;
}

internal sealed class ThemeLookProfile
{
    public string? BackgroundMode { get; set; }
    public string? PillBackgroundMode { get; set; }
    public string? AccentPreset { get; set; }
    public string? TimerFont { get; set; }
    public int? CardBorderRadius { get; set; }
    public int? PillBorderRadius { get; set; }
    public int? CardOpacity { get; set; }
    public int? PillOpacity { get; set; }
}

internal sealed class SessionRecord
{
    public string Id { get; set; } = string.Empty;
    public string Phase { get; set; } = "focus";
    public int DurationSeconds { get; set; }
    public string CompletedAt { get; set; } = string.Empty;
    public string? Label { get; set; }
}

internal sealed class PersistedTimerState
{
    public string Phase { get; set; } = "focus";
    public string Status { get; set; } = "idle";
    public long RemainingMs { get; set; }
    public long TotalMs { get; set; }
    public int CycleCount { get; set; }
    public string SavedAt { get; set; } = string.Empty;
}

internal sealed class PersistedState
{
    public GojehSettings Settings { get; set; } = new();
    public List<SessionRecord> Sessions { get; set; } = [];
    public string? CustomChimeDataUrl { get; set; }
    public PersistedTimerState? TimerState { get; set; }
}

internal sealed class WindowLayout
{
    public int? CardX { get; set; }
    public int? CardY { get; set; }
    public int? CardWidth { get; set; }
    public int? CardHeight { get; set; }
    public int? MiniX { get; set; }
    public int? MiniY { get; set; }
    public int? MiniWidth { get; set; }
    public int? MiniHeight { get; set; }
}

internal sealed class ResizePayload
{
    public string Edge { get; set; } = string.Empty;
}

internal sealed class TrayUpdatePayload
{
    public string Phase { get; set; } = "focus";
    public string Status { get; set; } = "idle";
    public string FormattedTime { get; set; } = "25:00";
    public int TodayCount { get; set; }
    public double Progress { get; set; }
    public string? AccentHex { get; set; }
}

internal sealed class NotifyPayload
{
    public string Title { get; set; } = "Gojeh";
    public string Body { get; set; } = string.Empty;
    public string Phase { get; set; } = "focus";
    public bool Silent { get; set; } = true;
}

internal sealed class ModePayload
{
    public string Mode { get; set; } = "card";
}

internal sealed class AlwaysOnTopPayload
{
    public bool Enabled { get; set; }
}

internal sealed class ThemeResolvedPayload
{
    public bool IsLight { get; set; }
}

internal sealed class MediaControlPayload
{
    public string Action { get; set; } = "pause"; // "play" | "pause"
    public string Target { get; set; } = "spotify"; // "spotify" | "any"
}

internal sealed class MediaStatusRequestPayload
{
    public string Target { get; set; } = "spotify";
}

internal sealed class MediaStatusResponse
{
    public bool Detected { get; set; }
    public string? AppName { get; set; }
    public string? Track { get; set; }
    public bool IsPlaying { get; set; }
    public string? ThumbnailDataUrl { get; set; }
    public string? CoverRgb { get; set; }
}

internal sealed class UpdateStatePayload
{
    public string Status { get; set; } = "idle"; // idle | checking | upToDate | available | downloading | restarting | error
    public string CurrentVersion { get; set; } = "1.0.0";
    public string? AvailableVersion { get; set; }
    public bool CanAutoInstall { get; set; }
    public int? Progress { get; set; }
    public string? ReleaseUrl { get; set; }
    public string? Message { get; set; }
}
