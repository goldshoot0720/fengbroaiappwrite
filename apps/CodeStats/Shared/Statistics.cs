using System.Text.Json;
using System.Text.Json.Serialization;

namespace CodeStats;

public record Language(string Label, int Files, long Lines);

public record Snapshot(string SnapshotDate, int TotalFiles, long TotalLines, string Scope,
    string[] SourceDirs, Language[] Breakdown);

[JsonSourceGenerationOptions(WriteIndented = true, PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(Snapshot))]
internal partial class StatsJson : JsonSerializerContext { }

public record Report(Snapshot Stats, long TestLines, string Previous, string Revision)
{
    public const string FileName = "config/codebase-stats.json";
    public const string Repository = "goldshoot0720/fengbroaiappwrite";
    public string Json => JsonSerializer.Serialize(Stats, StatsJson.Default.Snapshot) + "\n";
    public bool Changed => Previous.ReplaceLineEndings("\n") != Json;
    public string Message => $"chore(stats): 更新 {Stats.SnapshotDate} 程式碼統計（{Stats.TotalLines} 行）";
}

public interface IProject
{
    Task<Report> ScanAsync();
    Task<string> PublishAsync(Report report, string token);
}

// Match scripts/generate-stats.js, including the blank line after a trailing LF.
public sealed class Counter
{
    private readonly Dictionary<string, Language> languages = new()
    {
        [".tsx"] = new("TSX", 0, 0),
        [".ts"] = new("TypeScript", 0, 0),
        [".js"] = new("JavaScript", 0, 0),
        [".mjs"] = new("ES Module", 0, 0),
        [".css"] = new("CSS", 0, 0)
    };
    private readonly char[] buffer = new char[16384];
    private long testLines;

    public static readonly string[] Directories = ["app", "components", "hooks", "lib", "types", "scripts", "tests"];

    public static bool SkipFolder(string name) => name.StartsWith('.') ||
        name is "node_modules" or "dist" or "build" or "coverage" or "out" or "public" or "test-results";

    public void Count(string path, Func<Stream> open)
    {
        string extension = Path.GetExtension(path).ToLowerInvariant();
        if (!languages.TryGetValue(extension, out var group)) return;

        using var reader = new StreamReader(open(), System.Text.Encoding.UTF8, detectEncodingFromByteOrderMarks: false);
        long lines = 0;
        int size;
        while ((size = reader.Read(buffer)) > 0)
        {
            if (lines == 0) lines = 1;
            lines += buffer.AsSpan(0, size).Count('\n');
        }
        languages[extension] = group with { Files = group.Files + 1, Lines = group.Lines + lines };
        if (path.StartsWith("tests/", StringComparison.Ordinal)) testLines += lines;
    }

    public Report Finish(string previous, string revision)
    {
        var groups = languages.Values.Where(item => item.Files > 0).OrderByDescending(item => item.Lines).ToArray();
        if (groups.Length == 0) throw new InvalidDataException("找不到專案原始碼，請確認來源。");
        var stats = new Snapshot(DateTime.Today.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture),
            groups.Sum(item => item.Files), groups.Sum(item => item.Lines), "core-source", Directories, groups);
        return new Report(stats, testLines, previous, revision);
    }
}
