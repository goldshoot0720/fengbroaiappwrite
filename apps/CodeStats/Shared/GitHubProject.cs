using System.IO.Compression;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json.Nodes;

namespace CodeStats;

public sealed class GitHubProject : IProject
{
    private static readonly HttpClient Client = new() { Timeout = TimeSpan.FromSeconds(90) };

    public async Task<Report> ScanAsync()
    {
        // The ZIP comment identifies the exact revision that was counted.
        using var stream = await Client.GetStreamAsync($"https://codeload.github.com/{Report.Repository}/zip/refs/heads/main");
        using var zip = new ZipArchive(stream, ZipArchiveMode.Read);
        var counter = new Counter();
        string? previous = null;
        var found = new HashSet<string>();
        foreach (var entry in zip.Entries)
        {
            var path = entry.FullName[(entry.FullName.IndexOf('/') + 1)..];
            if (path == Report.FileName)
            {
                using var reader = new StreamReader(entry.Open());
                previous = reader.ReadToEnd();
            }
            var parts = path.Split('/');
            if (parts.Length < 2 || !Counter.Directories.Contains(parts[0])) continue;
            if (parts.SkipLast(1).Any(Counter.SkipFolder)) continue;
            found.Add(parts[0]);
            counter.Count(path, entry.Open);
        }
        if (previous is null || !found.SetEquals(Counter.Directories) || zip.Comment.Length != 40)
            throw new InvalidDataException("下載的專案不完整，請重新統計。");
        return counter.Finish(previous, zip.Comment);
    }

    public async Task<string> PublishAsync(Report report, string token)
    {
        if (!report.Changed) return "GitHub 統計已是最新版本。";
        if (string.IsNullOrWhiteSpace(token)) throw new InvalidOperationException("請輸入有此專案內容寫入權限的 GitHub 權杖。");

        // GitHub checks expectedHeadOid atomically before creating the commit.
        var input = new JsonObject
        {
            ["branch"] = new JsonObject { ["repositoryNameWithOwner"] = Report.Repository, ["branchName"] = "main" },
            ["expectedHeadOid"] = report.Revision,
            ["message"] = new JsonObject { ["headline"] = report.Message },
            ["fileChanges"] = new JsonObject
            {
                ["additions"] = new JsonArray(new JsonObject
                {
                    ["path"] = Report.FileName,
                    ["contents"] = Convert.ToBase64String(Encoding.UTF8.GetBytes(report.Json))
                })
            }
        };
        var payload = new JsonObject
        {
            ["query"] = "mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid } } }",
            ["variables"] = new JsonObject { ["input"] = input }
        };
        using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.github.com/graphql");
        request.Headers.UserAgent.ParseAdd("FengbroStats/1.0");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token.Trim());
        request.Content = new StringContent(payload.ToJsonString(), Encoding.UTF8, "application/json");
        using var response = await Client.SendAsync(request);
        if (!response.IsSuccessStatusCode)
            throw new HttpRequestException($"GitHub 回應 {(int)response.StatusCode}，請檢查網路與權杖權限。");
        var result = JsonNode.Parse(await response.Content.ReadAsStringAsync());
        string? hash = result?["data"]?["createCommitOnBranch"]?["commit"]?["oid"]?.GetValue<string>();
        if (hash is null)
            throw new InvalidOperationException("提交失敗，請重新統計並確認權杖有寫入權限。");
        return $"已推送至 GitHub main（{hash[..7]}）。";
    }
}
