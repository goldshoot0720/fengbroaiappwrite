using Avalonia.iOS;
using Foundation;
using UIKit;

namespace CodeStats;

[Register("AppDelegate")]
public class AppDelegate : AvaloniaAppDelegate<App>
{
    public static void Main(string[] args) =>
        UIApplication.Main(args, null, typeof(AppDelegate));
}
