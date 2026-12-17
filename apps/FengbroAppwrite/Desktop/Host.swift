import AppKit
import WebKit

@MainActor
@_cdecl("CreateSite")
public func createSite() -> UnsafeMutableRawPointer {
    Unmanaged.passRetained(Site()).toOpaque()
}

@MainActor
@_cdecl("ReleaseSite")
public func releaseSite(_ pointer: UnsafeMutableRawPointer) {
    let view = Unmanaged<Site>.fromOpaque(pointer).takeRetainedValue()
    view.stopLoading()
    view.removeFromSuperview()
}

extension Site {
    func openLink(_ url: URL) {
        NSWorkspace.shared.open(url)
    }

    func dialog(_ message: String, prompt: String?, canCancel: Bool,
                answer: @escaping (String?) -> Void) {
        let alert = NSAlert()
        alert.messageText = "鋒兄AI Appwrite"
        alert.informativeText = message
        let field = NSTextField(frame: CGRect(x: 0, y: 0, width: 300, height: 26))
        if let prompt {
            field.stringValue = prompt
            alert.accessoryView = field
            alert.window.initialFirstResponder = field
        }
        alert.addButton(withTitle: "確定")
        if canCancel { alert.addButton(withTitle: "取消") }
        guard let window else { answer(nil); return }
        alert.beginSheetModal(for: window) { response in
            answer(response == .alertFirstButtonReturn ? field.stringValue : nil)
        }
    }

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        guard let window else { completionHandler(nil); return }
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = parameters.allowsDirectories
        panel.beginSheetModal(for: window) { completionHandler($0 == .OK ? panel.urls : nil) }
    }

    func save(_ file: URL) {
        guard let window else { return }
        let panel = NSSavePanel()
        panel.nameFieldStringValue = file.lastPathComponent
        panel.beginSheetModal(for: window) { result in
            defer { try? FileManager.default.removeItem(at: file.deletingLastPathComponent()) }
            guard result == .OK, let destination = panel.url else { return }
            do {
                if FileManager.default.fileExists(atPath: destination.path) {
                    _ = try FileManager.default.replaceItemAt(destination, withItemAt: file)
                } else {
                    try FileManager.default.moveItem(at: file, to: destination)
                }
            } catch { self.showError("儲存失敗，請確認目的地的寫入權限。") }
        }
    }
}
