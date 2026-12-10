using System.Diagnostics;
using System.Net.Http;
using System.Reflection;
using System.Text.Json;
using Velopack;
using Velopack.Sources;

namespace Gojeh.Host;

internal sealed class UpdateService : IDisposable
{
    public const string RepoUrl = "https://github.com/mjavadf/Gojeh";
    public const string ReleasesUrl = "https://github.com/mjavadf/Gojeh/releases/latest";
    private const string LatestApiUrl = "https://api.github.com/repos/mjavadf/Gojeh/releases/latest";

    private static readonly HttpClient Http = CreateHttpClient();

    private readonly UpdateManager _manager;
    private readonly SemaphoreSlim _opLock = new(1, 1);
    private UpdateInfo? _pendingUpdate;
    private UpdateStatePayload _lastState;

    public event Action<UpdateStatePayload>? StateChanged;

    public UpdateService()
    {
        var source = new GithubSource(RepoUrl, accessToken: null, prerelease: false);
        _manager = new UpdateManager(source);

        _lastState = new UpdateStatePayload
        {
            Status = "idle",
            CurrentVersion = ResolveCurrentVersion(),
            CanAutoInstall = _manager.IsInstalled,
            ReleaseUrl = ReleasesUrl,
        };
    }

    public UpdateStatePayload CurrentState => _lastState;

    public async Task CheckForUpdatesAsync(bool isBackgroundAutoCheck = false)
    {
        if (!await _opLock.WaitAsync(0)) return;
        try
        {
            var currentVer = ResolveCurrentVersion();
            if (!isBackgroundAutoCheck)
            {
                Publish(new UpdateStatePayload
                {
                    Status = "checking",
                    CurrentVersion = currentVer,
                    CanAutoInstall = _manager.IsInstalled,
                    ReleaseUrl = ReleasesUrl,
                });
            }

            if (_manager.IsInstalled)
            {
                var info = await _manager.CheckForUpdatesAsync();
                if (info is null)
                {
                    _pendingUpdate = null;
                    Publish(new UpdateStatePayload
                    {
                        Status = isBackgroundAutoCheck ? "idle" : "upToDate",
                        CurrentVersion = currentVer,
                        CanAutoInstall = true,
                        ReleaseUrl = ReleasesUrl,
                    });
                    return;
                }

                _pendingUpdate = info;
                Publish(new UpdateStatePayload
                {
                    Status = "available",
                    CurrentVersion = currentVer,
                    AvailableVersion = info.TargetFullRelease.Version.ToString(),
                    CanAutoInstall = true,
                    ReleaseUrl = ReleasesUrl,
                });
            }
            else
            {
                // Portable / dev build fallback: read-only check against GitHub latest release tag
                var latest = await FetchLatestGitHubTagAsync();
                if (latest is not null && IsNewerVersion(latest.Value.Version, currentVer))
                {
                    Publish(new UpdateStatePayload
                    {
                        Status = "available",
                        CurrentVersion = currentVer,
                        AvailableVersion = latest.Value.Version,
                        CanAutoInstall = false,
                        ReleaseUrl = latest.Value.HtmlUrl,
                    });
                }
                else
                {
                    Publish(new UpdateStatePayload
                    {
                        Status = isBackgroundAutoCheck ? "idle" : "upToDate",
                        CurrentVersion = currentVer,
                        CanAutoInstall = false,
                        ReleaseUrl = ReleasesUrl,
                    });
                }
            }
        }
        catch (Exception ex)
        {
            if (isBackgroundAutoCheck)
            {
                // Stay silent on background startup check failures (e.g. offline or no release published yet)
                Publish(new UpdateStatePayload
                {
                    Status = "idle",
                    CurrentVersion = ResolveCurrentVersion(),
                    CanAutoInstall = _manager.IsInstalled,
                    ReleaseUrl = ReleasesUrl,
                });
            }
            else
            {
                Publish(new UpdateStatePayload
                {
                    Status = "error",
                    CurrentVersion = ResolveCurrentVersion(),
                    CanAutoInstall = _manager.IsInstalled,
                    ReleaseUrl = ReleasesUrl,
                    Message = SummarizeError(ex),
                });
            }
        }
        finally
        {
            _opLock.Release();
        }
    }

    public async Task DownloadAndInstallAsync()
    {
        if (!_manager.IsInstalled || _pendingUpdate is null)
        {
            OpenReleasePage(_lastState.ReleaseUrl);
            return;
        }

        if (!await _opLock.WaitAsync(0)) return;
        try
        {
            var currentVer = ResolveCurrentVersion();
            var targetVer = _pendingUpdate.TargetFullRelease.Version.ToString();

            Publish(new UpdateStatePayload
            {
                Status = "downloading",
                CurrentVersion = currentVer,
                AvailableVersion = targetVer,
                CanAutoInstall = true,
                Progress = 0,
                ReleaseUrl = ReleasesUrl,
            });

            int lastReported = -1;
            await _manager.DownloadUpdatesAsync(_pendingUpdate, progress =>
            {
                if (progress == lastReported) return;
                lastReported = progress;
                Publish(new UpdateStatePayload
                {
                    Status = "downloading",
                    CurrentVersion = currentVer,
                    AvailableVersion = targetVer,
                    CanAutoInstall = true,
                    Progress = progress,
                    ReleaseUrl = ReleasesUrl,
                });
            });

            Publish(new UpdateStatePayload
            {
                Status = "restarting",
                CurrentVersion = currentVer,
                AvailableVersion = targetVer,
                CanAutoInstall = true,
                Progress = 100,
                ReleaseUrl = ReleasesUrl,
            });

            _manager.ApplyUpdatesAndRestart(_pendingUpdate);
        }
        catch (Exception ex)
        {
            Publish(new UpdateStatePayload
            {
                Status = "error",
                CurrentVersion = ResolveCurrentVersion(),
                AvailableVersion = _pendingUpdate?.TargetFullRelease.Version.ToString(),
                CanAutoInstall = _manager.IsInstalled,
                ReleaseUrl = ReleasesUrl,
                Message = SummarizeError(ex),
            });
        }
        finally
        {
            _opLock.Release();
        }
    }

    public static void OpenReleasePage(string? url = null)
    {
        var target = string.IsNullOrWhiteSpace(url) ? ReleasesUrl : url;
        if (!target.StartsWith("https://github.com/mjavadf/Gojeh", StringComparison.OrdinalIgnoreCase))
        {
            target = ReleasesUrl;
        }
        try
        {
            Process.Start(new ProcessStartInfo(target) { UseShellExecute = true });
        }
        catch
        {
            // Ignore browser launch errors
        }
    }

    private string ResolveCurrentVersion()
    {
        if (_manager.CurrentVersion is not null)
        {
            return _manager.CurrentVersion.ToString();
        }
        var asmVer = Assembly.GetExecutingAssembly().GetName().Version;
        return asmVer is not null ? $"{asmVer.Major}.{asmVer.Minor}.{asmVer.Build}" : "1.0.0";
    }

    private void Publish(UpdateStatePayload state)
    {
        _lastState = state;
        StateChanged?.Invoke(state);
    }

    private static async Task<(string Version, string HtmlUrl)?> FetchLatestGitHubTagAsync()
    {
        using var resp = await Http.GetAsync(LatestApiUrl);
        if (!resp.IsSuccessStatusCode) return null;

        await using var stream = await resp.Content.ReadAsStreamAsync();
        using var doc = await JsonDocument.ParseAsync(stream);
        var root = doc.RootElement;

        if (!root.TryGetProperty("tag_name", out var tagProp)) return null;
        var rawTag = tagProp.GetString()?.Trim();
        if (string.IsNullOrWhiteSpace(rawTag)) return null;

        var version = rawTag.TrimStart('v', 'V');
        var htmlUrl = root.TryGetProperty("html_url", out var urlProp)
            ? urlProp.GetString() ?? ReleasesUrl
            : ReleasesUrl;

        return (version, htmlUrl);
    }

    private static bool IsNewerVersion(string candidate, string current)
    {
        var cleanCandidate = candidate.Split('-')[0];
        var cleanCurrent = current.Split('-')[0];
        if (Version.TryParse(cleanCandidate, out var candVer) &&
            Version.TryParse(cleanCurrent, out var currVer))
        {
            return candVer > currVer;
        }
        return false;
    }

    private static string SummarizeError(Exception ex)
    {
        if (ex is HttpRequestException)
        {
            return "Could not reach GitHub Releases.";
        }
        return "Update check failed.";
    }

    private static HttpClient CreateHttpClient()
    {
        var client = new HttpClient { Timeout = TimeSpan.FromSeconds(10) };
        client.DefaultRequestHeaders.UserAgent.ParseAdd("Gojeh-Updater/1.0");
        client.DefaultRequestHeaders.Accept.ParseAdd("application/vnd.github+json");
        return client;
    }

    public void Dispose()
    {
        _opLock.Dispose();
    }
}
