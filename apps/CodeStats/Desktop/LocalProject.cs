using System.Diagnostics;

namespace CodeStats;

public sealed class LocalProject(string root) : IProject
{
    private string SnapshotPath => Path.Combine(root, Report.FileName);

    public async Task<Report> ScanAsync()
    {
        if (!File.Exists(SnapshotPath))
            throw new DirectoryNotFoundException($"找不到統計檔，請確認專案位置與讀取權限。\n{root}");
        var counter = new Counter();
        foreach (var name in Counter.Directories) Walk(name);
        return counter.Finish(await File.ReadAllTextAsync(SnapshotPath), await Git("rev-parse", "HEAD"));

        void Walk(string relative)
        {
            foreach (var item in new DirectoryInfo(Path.Combine(root, relative)).EnumerateFileSystemInfos())
            {
                if (item.Attributes.HasFlag(FileAttributes.ReparsePoint)) continue;
                string path = relative + "/" + item.Name;
                if (item is DirectoryInfo)
                {
                    if (!Counter.SkipFolder(item.Name)) Walk(path);
                }
                else counter.Count(path, () => File.OpenRead(item.FullName));
            }
        }
    }

    public async Task<string> PublishAsync(Report report, string token)
    {
        const string remote = "https://github.com/" + Report.Repository;
        var url = await Git("remote", "get-url", "--push", "--all", "origin");
        if ((url != remote && url != remote + ".git") || await Git("branch", "--show-current") != "main")
            throw new InvalidOperationException("請確認 origin 指向指定的 GitHub 專案，且目前分支為 main。");

        string remoteHash = await RemoteHead();
        string head = await Git("rev-parse", "HEAD");
        if (head != report.Revision) throw new InvalidOperationException("專案版本已變更，請重新統計。");
        if (remoteHash != head)
        {
            // Permit a retry after a successful commit followed by a failed push.
            if (await Git("rev-parse", "HEAD^") != remoteHash ||
                await Git("diff", "--name-only", "HEAD^", "HEAD") != Report.FileName ||
                !(await Git("log", "-1", "--format=%s")).StartsWith("chore(stats):", StringComparison.Ordinal))
                throw new InvalidOperationException("本機與 GitHub 的提交不同，請先同步 main 分支。");
        }
        if (report.Changed)
        {
            if (await Git("diff", "--cached", "--name-only", "--", Report.FileName) != "")
                throw new InvalidOperationException("統計檔已有暫存變更，請先處理該檔案。");
            if (await File.ReadAllTextAsync(SnapshotPath) != report.Previous)
                throw new InvalidOperationException("統計檔已變更，請重新統計。");
            string temp = SnapshotPath + "." + Guid.NewGuid().ToString("N");
            try
            {
                await File.WriteAllTextAsync(temp, report.Json);
                File.Move(temp, SnapshotPath, overwrite: true);
            }
            finally { File.Delete(temp); }
        }

        // --only leaves other staged work out of this commit.
        if (await Git("diff", "--name-only", "HEAD", "--", Report.FileName) != "")
        {
            if (await Git("diff", "--cached", "--name-only", "--", Report.FileName) != "")
                throw new InvalidOperationException("統計檔已有暫存變更。");
            await Git("commit", "--only", "-m", report.Message, "--", Report.FileName);
            head = await Git("rev-parse", "HEAD");
        }
        if (remoteHash == head) return $"統計已同步，無須提交（{head[..7]}）。";
        await Git("push", "origin", $"{head}:refs/heads/main");
        if (await RemoteHead() != head)
            throw new InvalidOperationException("遠端版本已變更，請重新統計。");
        return $"已推送至 GitHub main（{head[..7]}）。";
    }

    private async Task<string> RemoteHead()
    {
        var output = await Git("ls-remote", "--exit-code", "origin", "refs/heads/main");
        return output.Split('\t')[0];
    }

    private async Task<string> Git(params string[] args)
    {
        var info = new ProcessStartInfo("git")
        {
            WorkingDirectory = root, UseShellExecute = false, CreateNoWindow = true,
            RedirectStandardOutput = true, RedirectStandardError = true, RedirectStandardInput = true
        };
        info.Environment["GIT_TERMINAL_PROMPT"] = "0";
        info.Environment["GCM_INTERACTIVE"] = "never";
        foreach (var arg in args) info.ArgumentList.Add(arg);
        using var process = Process.Start(info) ?? throw new IOException("無法啟動 Git。");
        process.StandardInput.Close();
        var output = process.StandardOutput.ReadToEndAsync();
        var error = process.StandardError.ReadToEndAsync();
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(60));
        try { await process.WaitForExitAsync(timeout.Token); }
        catch (OperationCanceledException)
        {
            if (!process.HasExited) process.Kill(entireProcessTree: true);
            throw new TimeoutException("Git 連線逾時，請確認網路後重試。");
        }
        if (process.ExitCode != 0)
            throw new InvalidOperationException($"Git {args[0]} 失敗。{(await error).Trim()}");
        return (await output).Trim();
    }
}
