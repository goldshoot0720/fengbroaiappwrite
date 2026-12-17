using Avalonia;
using CodeStats;

App.Project = new LocalProject(Path.Combine(
    Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Documents", "fengbroaiappwrite"));
AppBuilder.Configure<App>()
    .UsePlatformDetect()
    .StartWithClassicDesktopLifetime(args);
