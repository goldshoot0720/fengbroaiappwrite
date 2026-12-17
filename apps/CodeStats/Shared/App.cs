using Avalonia;
using Avalonia.Controls;
using Avalonia.Controls.ApplicationLifetimes;
using Avalonia.Styling;
using Avalonia.Themes.Fluent;

namespace CodeStats;

public class App : Application
{
    public static IProject Project { get; set; } = new GitHubProject();

    public override void Initialize()
    {
        Name = "鋒兄程式碼統計";
        RequestedThemeVariant = ThemeVariant.Light;
        Styles.Add(new FluentTheme());
    }

    public override void OnFrameworkInitializationCompleted()
    {
        if (ApplicationLifetime is IClassicDesktopStyleApplicationLifetime desktop)
        {
            desktop.ShutdownMode = ShutdownMode.OnMainWindowClose;
            desktop.MainWindow = new Window
            {
                Title = "鋒兄程式碼統計",
                Width = 650, Height = 680, MinWidth = 360, MinHeight = 480,
                WindowStartupLocation = WindowStartupLocation.CenterScreen,
                Content = new StatsView()
            };
        }
        else if (ApplicationLifetime is ISingleViewApplicationLifetime mobile)
        {
            mobile.MainView = new StatsView();
        }
        base.OnFrameworkInitializationCompleted();
    }
}
