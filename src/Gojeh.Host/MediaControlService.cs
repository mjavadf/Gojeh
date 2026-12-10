using System.IO;
using Windows.Media.Control;
using Windows.Storage.Streams;

namespace Gojeh.Host;

internal sealed class MediaControlService : IDisposable
{
    private readonly SemaphoreSlim _syncLock = new(1, 1);
    private GlobalSystemMediaTransportControlsSessionManager? _manager;
    private GlobalSystemMediaTransportControlsSession? _watchedSession;
    private string _watchTarget = "spotify";
    private string? _lastTrackKey;
    private string? _cachedThumbDataUrl;
    private string? _cachedCoverRgb;
    private bool _disposed;

    public event Action<MediaStatusResponse>? StatusChanged;

    public async Task StartWatchingAsync(string target)
    {
        _watchTarget = string.IsNullOrWhiteSpace(target) ? "spotify" : target;

        try
        {
            if (_manager is null)
            {
                _manager = await GlobalSystemMediaTransportControlsSessionManager.RequestAsync();
                if (_manager is not null)
                {
                    _manager.SessionsChanged += OnManagerChanged;
                    _manager.CurrentSessionChanged += OnManagerChanged;
                }
            }

            await RefreshWatchedSessionAndEmitAsync(forceReloadThumbnail: false);
        }
        catch
        {
            // GSMTC unavailable on older or restricted systems
        }
    }

    public async Task SetWatchTargetAsync(string target)
    {
        var normalized = string.IsNullOrWhiteSpace(target) ? "spotify" : target;
        if (_watchTarget.Equals(normalized, StringComparison.OrdinalIgnoreCase) && _manager is not null)
        {
            return;
        }

        _watchTarget = normalized;
        _lastTrackKey = null;
        await StartWatchingAsync(_watchTarget);
    }

    public async Task<bool> SetPlaybackAsync(bool play, string target = "spotify")
    {
        try
        {
            var manager = _manager ?? await GlobalSystemMediaTransportControlsSessionManager.RequestAsync();
            if (manager is null) return false;

            var session = FindSession(manager, target);
            if (session is null) return false;

            var status = session.GetPlaybackInfo()?.PlaybackStatus;
            if (play)
            {
                if (status == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing)
                {
                    return true;
                }
                return await session.TryPlayAsync();
            }
            else
            {
                if (status != GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing)
                {
                    return true;
                }
                return await session.TryPauseAsync();
            }
        }
        catch
        {
            return false;
        }
    }

    public async Task<bool> SkipTrackAsync(bool next, string target = "spotify")
    {
        try
        {
            var manager = _manager ?? await GlobalSystemMediaTransportControlsSessionManager.RequestAsync();
            if (manager is null) return false;

            var session = FindSession(manager, target);
            if (session is null) return false;

            return next ? await session.TrySkipNextAsync() : await session.TrySkipPreviousAsync();
        }
        catch
        {
            return false;
        }
    }

    public async Task<MediaStatusResponse> GetStatusAsync(string target = "spotify", bool forceReloadThumbnail = false)
    {
        await _syncLock.WaitAsync();
        try
        {
            var manager = _manager ?? await GlobalSystemMediaTransportControlsSessionManager.RequestAsync();
            if (manager is null)
            {
                return new MediaStatusResponse { Detected = false };
            }

            var session = FindSession(manager, target);
            if (session is null)
            {
                _lastTrackKey = null;
                _cachedThumbDataUrl = null;
                _cachedCoverRgb = null;
                return new MediaStatusResponse { Detected = false };
            }

            string? track = null;
            string? title = null;
            string? artist = null;
            IRandomAccessStreamReference? thumbRef = null;

            try
            {
                var props = await session.TryGetMediaPropertiesAsync();
                title = props?.Title?.Trim();
                artist = props?.Artist?.Trim();
                thumbRef = props?.Thumbnail;
                if (!string.IsNullOrWhiteSpace(title))
                {
                    track = string.IsNullOrWhiteSpace(artist) ? title : $"{title} — {artist}";
                }
            }
            catch
            {
                // Some players do not expose track metadata immediately
            }

            var trackKey = $"{session.SourceAppUserModelId}|{title}|{artist}";
            bool trackChanged = !string.Equals(trackKey, _lastTrackKey, StringComparison.Ordinal);

            if (trackChanged || forceReloadThumbnail || (_cachedThumbDataUrl is null && thumbRef is not null))
            {
                _lastTrackKey = trackKey;
                var (dataUrl, rgb) = await ReadThumbnailAndColorAsync(thumbRef);
                _cachedThumbDataUrl = dataUrl;
                _cachedCoverRgb = rgb;
            }

            var playback = session.GetPlaybackInfo()?.PlaybackStatus;
            return new MediaStatusResponse
            {
                Detected = true,
                AppName = FormatAppName(session.SourceAppUserModelId),
                Track = track,
                IsPlaying = playback == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing,
                ThumbnailDataUrl = _cachedThumbDataUrl,
                CoverRgb = _cachedCoverRgb,
            };
        }
        catch
        {
            return new MediaStatusResponse { Detected = false };
        }
        finally
        {
            _syncLock.Release();
        }
    }

    private void OnManagerChanged(GlobalSystemMediaTransportControlsSessionManager sender, object args)
    {
        if (_disposed) return;
        _ = RefreshWatchedSessionAndEmitAsync(forceReloadThumbnail: false);
    }

    private void OnSessionMediaChanged(GlobalSystemMediaTransportControlsSession sender, MediaPropertiesChangedEventArgs args)
    {
        if (_disposed) return;
        _ = RefreshWatchedSessionAndEmitAsync(forceReloadThumbnail: true);
    }

    private void OnSessionPlaybackChanged(GlobalSystemMediaTransportControlsSession sender, PlaybackInfoChangedEventArgs args)
    {
        if (_disposed) return;
        _ = RefreshWatchedSessionAndEmitAsync(forceReloadThumbnail: false);
    }

    private async Task RefreshWatchedSessionAndEmitAsync(bool forceReloadThumbnail)
    {
        if (_disposed || _manager is null) return;

        try
        {
            var nextSession = FindSession(_manager, _watchTarget);
            RebindWatchedSession(nextSession);

            var status = await GetStatusAsync(_watchTarget, forceReloadThumbnail);
            if (!_disposed)
            {
                StatusChanged?.Invoke(status);
            }
        }
        catch
        {
            // Ignore transient WinRT race conditions during app exit or session switches
        }
    }

    private void RebindWatchedSession(GlobalSystemMediaTransportControlsSession? nextSession)
    {
        if (ReferenceEquals(_watchedSession, nextSession)) return;

        if (_watchedSession is not null)
        {
            try
            {
                _watchedSession.MediaPropertiesChanged -= OnSessionMediaChanged;
                _watchedSession.PlaybackInfoChanged -= OnSessionPlaybackChanged;
            }
            catch
            {
                // Old session may already be closed
            }
        }

        _watchedSession = nextSession;

        if (_watchedSession is not null)
        {
            try
            {
                _watchedSession.MediaPropertiesChanged += OnSessionMediaChanged;
                _watchedSession.PlaybackInfoChanged += OnSessionPlaybackChanged;
            }
            catch
            {
                _watchedSession = null;
            }
        }
    }

    private static async Task<(string? DataUrl, string? CoverRgb)> ReadThumbnailAndColorAsync(
        IRandomAccessStreamReference? thumbnailRef)
    {
        if (thumbnailRef is null) return (null, null);

        try
        {
            using var stream = await thumbnailRef.OpenReadAsync();
            if (stream is null || stream.Size == 0) return (null, null);

            uint byteCount = (uint)Math.Min(stream.Size, 2 * 1024 * 1024);
            using var reader = new DataReader(stream.GetInputStreamAt(0));
            uint loaded = await reader.LoadAsync(byteCount);
            if (loaded == 0) return (null, null);

            var bytes = new byte[loaded];
            reader.ReadBytes(bytes);

            string mime = string.IsNullOrWhiteSpace(stream.ContentType) ? "image/jpeg" : stream.ContentType;
            string dataUrl = $"data:{mime};base64,{Convert.ToBase64String(bytes)}";
            string? rgb = ExtractDominantVibrantRgb(bytes);

            return (dataUrl, rgb);
        }
        catch
        {
            return (null, null);
        }
    }

    /// <summary>
    /// Samples a tiny 24x24 version of the album cover to pick a vibrant, dark-UI-friendly RGB triplet.
    /// </summary>
    private static string? ExtractDominantVibrantRgb(byte[] imageBytes)
    {
        try
        {
            using var ms = new MemoryStream(imageBytes);
            using var original = new Bitmap(ms);
            using var sample = new Bitmap(24, 24);
            using (var g = Graphics.FromImage(sample))
            {
                g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.Bilinear;
                g.DrawImage(original, 0, 0, 24, 24);
            }

            double weightedR = 0, weightedG = 0, weightedB = 0, totalWeight = 0;
            double fallbackR = 0, fallbackG = 0, fallbackB = 0;
            int count = 0;

            for (int y = 0; y < 24; y++)
            {
                for (int x = 0; x < 24; x++)
                {
                    var c = sample.GetPixel(x, y);
                    if (c.A < 128) continue;

                    fallbackR += c.R;
                    fallbackG += c.G;
                    fallbackB += c.B;
                    count++;

                    float sat = c.GetSaturation();
                    float bri = c.GetBrightness();

                    // Favor colorful, mid-brightness pixels; avoid near-black/near-white/muddy gray
                    if (bri < 0.14f || bri > 0.90f) continue;

                    double lumFactor = 1.0 - Math.Abs(bri - 0.52) * 1.6;
                    double weight = Math.Pow(sat, 1.8) * Math.Max(0.15, lumFactor);
                    if (weight <= 0.02) continue;

                    weightedR += c.R * weight;
                    weightedG += c.G * weight;
                    weightedB += c.B * weight;
                    totalWeight += weight;
                }
            }

            int r, gCol, b;
            if (totalWeight > 0.5)
            {
                r = (int)Math.Round(weightedR / totalWeight);
                gCol = (int)Math.Round(weightedG / totalWeight);
                b = (int)Math.Round(weightedB / totalWeight);
            }
            else if (count > 0)
            {
                r = (int)Math.Round(fallbackR / count);
                gCol = (int)Math.Round(fallbackG / count);
                b = (int)Math.Round(fallbackB / count);
            }
            else
            {
                return null;
            }

            // Gently lift overly dark colors so the ambient hue stays readable on dark glass
            int maxChannel = Math.Max(r, Math.Max(gCol, b));
            if (maxChannel > 0 && maxChannel < 150)
            {
                double lift = 165.0 / maxChannel;
                r = Math.Min(255, (int)Math.Round(r * lift));
                gCol = Math.Min(255, (int)Math.Round(gCol * lift));
                b = Math.Min(255, (int)Math.Round(b * lift));
            }

            return $"{r}, {gCol}, {b}";
        }
        catch
        {
            return null;
        }
    }

    private static GlobalSystemMediaTransportControlsSession? FindSession(
        GlobalSystemMediaTransportControlsSessionManager manager,
        string target)
    {
        var sessions = manager.GetSessions();
        if (target.Equals("spotify", StringComparison.OrdinalIgnoreCase))
        {
            return sessions.FirstOrDefault(s =>
                !string.IsNullOrEmpty(s.SourceAppUserModelId) &&
                s.SourceAppUserModelId.Contains("spotify", StringComparison.OrdinalIgnoreCase));
        }

        return manager.GetCurrentSession() ?? sessions.FirstOrDefault();
    }

    private static string FormatAppName(string? appId)
    {
        if (string.IsNullOrWhiteSpace(appId)) return "Media Player";
        if (appId.Contains("spotify", StringComparison.OrdinalIgnoreCase)) return "Spotify";

        var cleaned = Path.GetFileNameWithoutExtension(appId);
        int bang = cleaned.IndexOf('!');
        if (bang >= 0 && bang + 1 < cleaned.Length)
        {
            cleaned = cleaned[(bang + 1)..];
        }
        return string.IsNullOrWhiteSpace(cleaned) ? "Media Player" : cleaned;
    }

    public void Dispose()
    {
        _disposed = true;
        RebindWatchedSession(null);
        if (_manager is not null)
        {
            try
            {
                _manager.SessionsChanged -= OnManagerChanged;
                _manager.CurrentSessionChanged -= OnManagerChanged;
            }
            catch
            {
                // Ignore cleanup races
            }
        }
        _syncLock.Dispose();
    }
}
