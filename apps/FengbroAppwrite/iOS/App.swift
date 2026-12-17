import UIKit
import WebKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: nil, sessionRole: session.role)
        config.delegateClass = SceneDelegate.self
        return config
    }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
               options connectionOptions: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        let controller = UIViewController()
        controller.view.backgroundColor = .systemBackground
        window.rootViewController = controller
        self.window = window
        window.makeKeyAndVisible()

        let site = Site()
        site.translatesAutoresizingMaskIntoConstraints = false
        controller.view.addSubview(site)
        let guide = controller.view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            site.topAnchor.constraint(equalTo: guide.topAnchor),
            site.bottomAnchor.constraint(equalTo: guide.bottomAnchor),
            site.leadingAnchor.constraint(equalTo: guide.leadingAnchor),
            site.trailingAnchor.constraint(equalTo: guide.trailingAnchor)
        ])
    }
}

extension Site {
    func openLink(_ url: URL) {
        UIApplication.shared.open(url)
    }

    func dialog(_ message: String, prompt: String?, canCancel: Bool,
                answer: @escaping (String?) -> Void) {
        guard let controller = window?.rootViewController else { answer(nil); return }
        let alert = UIAlertController(title: "鋒兄AI Appwrite", message: message, preferredStyle: .alert)
        if let prompt { alert.addTextField { $0.text = prompt } }
        if canCancel {
            alert.addAction(UIAlertAction(title: "取消", style: .cancel) { _ in answer(nil) })
        }
        alert.addAction(UIAlertAction(title: "確定", style: .default) { [weak alert] _ in
            answer(alert?.textFields?.first?.text ?? "")
        })
        controller.present(alert, animated: true)
    }

    func save(_ file: URL) {
        let share = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        share.popoverPresentationController?.sourceView = self
        share.popoverPresentationController?.sourceRect = CGRect(x: bounds.midX, y: bounds.midY, width: 1, height: 1)
        share.completionWithItemsHandler = { _, _, _, _ in
            try? FileManager.default.removeItem(at: file.deletingLastPathComponent())
        }
        window?.rootViewController?.present(share, animated: true)
    }
}
