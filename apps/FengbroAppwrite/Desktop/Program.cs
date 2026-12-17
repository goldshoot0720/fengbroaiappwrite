using System.Runtime.InteropServices;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Controls.ApplicationLifetimes;
using Avalonia.Platform;
using Avalonia.Themes.Fluent;

AppBuilder.Configure<FengbroApp>().UsePlatformDetect().StartWithClassicDesktopLifetime(args);

public class FengbroApp : Application
{
    public override void Initialize()
    {
        Name = "鋒兄AI Appwrite";
        Styles.Add(new FluentTheme());
    }

    public override void OnFrameworkInitializationCompleted()
    {
        if (ApplicationLifetime is IClassicDesktopStyleApplicationLifetime desktop)
        {
            desktop.ShutdownMode = ShutdownMode.OnMainWindowClose;
            desktop.MainWindow = new Window
            {
                Title = Name,
                Width = 1240, Height = 820, MinWidth = 390, MinHeight = 480,
                WindowStartupLocation = WindowStartupLocation.CenterScreen,
                Content = new SiteHost()
            };
        }
        base.OnFrameworkInitializationCompleted();
    }
}

// Avalonia manages the window. The WebKit view owns its dialogs and downloads.
sealed class SiteHost : NativeControlHost
{
    [DllImport("FengbroWebKit")]
    private static extern IntPtr CreateSite();

    [DllImport("FengbroWebKit")]
    private static extern void ReleaseSite(IntPtr view);

    protected override IPlatformHandle CreateNativeControlCore(IPlatformHandle parent) =>
        new PlatformHandle(CreateSite(), "NSView");

    protected override void DestroyNativeControlCore(IPlatformHandle control) =>
        ReleaseSite(control.Handle);
}
