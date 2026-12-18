using System.IO;
using System.Text.Json;

namespace Gojeh.Host;

internal sealed class StorageService
{
    private readonly string _dataDir;
    private readonly string _settingsPath;
    private readonly string _sessionsPath;
    private readonly string _layoutPath;
    private readonly string _timerStatePath;

    public StorageService()
    {
        var appData = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
        _dataDir = Path.Combine(appData, "Gojeh");
        Directory.CreateDirectory(_dataDir);

        _settingsPath = Path.Combine(_dataDir, "settings.json");
        _sessionsPath = Path.Combine(_dataDir, "sessions.json");
        _layoutPath = Path.Combine(_dataDir, "window.json");
        _timerStatePath = Path.Combine(_dataDir, "timer.json");
    }

    public GojehSettings LoadSettings()
    {
        return ReadJson(_settingsPath, () => new GojehSettings());
    }

    public void SaveSettings(GojehSettings settings)
    {
        WriteJsonAtomic(_settingsPath, settings);
    }

    public List<SessionRecord> LoadSessions()
    {
        return ReadJson(_sessionsPath, () => new List<SessionRecord>());
    }

    public void AppendSession(SessionRecord record)
    {
        var sessions = LoadSessions();
        sessions.Add(record);
        // Keep up to 5,000 recent sessions in JSON; easy to migrate to SQLite later
        if (sessions.Count > 5000)
        {
            sessions = sessions.Skip(sessions.Count - 5000).ToList();
        }
        WriteJsonAtomic(_sessionsPath, sessions);
    }

    public List<SessionRecord> ClearTodaySessions(int dayResetHour = 5)
    {
        var today = GetLogicalDay(DateTime.Now, dayResetHour);
        var remaining = LoadSessions()
            .Where(s =>
                !DateTimeOffset.TryParse(s.CompletedAt, out var dto) ||
                GetLogicalDay(dto.ToLocalTime().DateTime, dayResetHour) != today)
            .ToList();
        WriteJsonAtomic(_sessionsPath, remaining);
        return remaining;
    }

    private static DateOnly GetLogicalDay(DateTime localTime, int dayResetHour)
    {
        int resetHour = Math.Clamp(dayResetHour, 0, 6);
        var date = DateOnly.FromDateTime(localTime);
        return localTime.Hour < resetHour ? date.AddDays(-1) : date;
    }

    public (string FileName, string DataUrl)? SaveCustomChime(string sourcePath)
    {
        try
        {
            var info = new FileInfo(sourcePath);
            if (!info.Exists || info.Length == 0 || info.Length > 10 * 1024 * 1024)
            {
                return null;
            }

            foreach (var old in Directory.GetFiles(_dataDir, "custom-chime.*"))
            {
                try { File.Delete(old); } catch { /* ignore */ }
            }

            var ext = info.Extension.ToLowerInvariant();
            if (string.IsNullOrWhiteSpace(ext)) ext = ".wav";
            var dest = Path.Combine(_dataDir, $"custom-chime{ext}");
            File.Copy(sourcePath, dest, overwrite: true);

            var dataUrl = ReadAudioDataUrl(dest);
            if (dataUrl is null) return null;
            return (info.Name, dataUrl);
        }
        catch
        {
            return null;
        }
    }

    public string? LoadCustomChimeDataUrl()
    {
        try
        {
            var file = Directory.GetFiles(_dataDir, "custom-chime.*").FirstOrDefault();
            return file is null ? null : ReadAudioDataUrl(file);
        }
        catch
        {
            return null;
        }
    }

    private static string? ReadAudioDataUrl(string path)
    {
        var bytes = File.ReadAllBytes(path);
        if (bytes.Length == 0 || bytes.Length > 10 * 1024 * 1024) return null;

        var mime = Path.GetExtension(path).ToLowerInvariant() switch
        {
            ".mp3" => "audio/mpeg",
            ".wav" => "audio/wav",
            ".ogg" => "audio/ogg",
            ".m4a" => "audio/mp4",
            ".flac" => "audio/flac",
            _ => "audio/mpeg",
        };
        return $"data:{mime};base64,{Convert.ToBase64String(bytes)}";
    }

    public WindowLayout LoadWindowLayout()
    {
        return ReadJson(_layoutPath, () => new WindowLayout());
    }

    public void SaveWindowLayout(WindowLayout layout)
    {
        WriteJsonAtomic(_layoutPath, layout);
    }

    public PersistedTimerState? LoadTimerState()
    {
        return ReadJson<PersistedTimerState?>(_timerStatePath, () => null);
    }

    public void SaveTimerState(PersistedTimerState state)
    {
        WriteJsonAtomic(_timerStatePath, state);
    }

    private static T ReadJson<T>(string path, Func<T> fallback)
    {
        try
        {
            if (!File.Exists(path)) return fallback();
            var raw = File.ReadAllText(path);
            return JsonSerializer.Deserialize<T>(raw, BridgeJson.Options) ?? fallback();
        }
        catch
        {
            return fallback();
        }
    }

    private static void WriteJsonAtomic<T>(string path, T data)
    {
        try
        {
            var tmp = path + ".tmp";
            var json = JsonSerializer.Serialize(data, BridgeJson.Options);
            File.WriteAllText(tmp, json);
            File.Move(tmp, path, overwrite: true);
        }
        catch
        {
            // Ignore transient IO failures
        }
    }
}
