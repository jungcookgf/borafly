import AppKit
import WebKit

/// Borafly in the menu bar: click the little folder, Borafly opens in a phone-sized panel.
final class AppDelegate: NSObject, NSApplicationDelegate {
    static let siteURL = URL(string: "https://jungcookgf.github.io/borafly/")!

    private var statusItem: NSStatusItem!
    private let popover = NSPopover()
    private var browser: Browser!

    func applicationDidFinishLaunching(_ notification: Notification) {
        browser = Browser(url: Self.siteURL)

        let vc = NSViewController()
        vc.view = browser.webView
        vc.preferredContentSize = NSSize(width: 430, height: 760)
        popover.contentViewController = vc
        popover.behavior = .transient // closes when you click somewhere else
        popover.animates = true

        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        if let button = statusItem.button {
            button.image = Self.folderIcon()
            button.toolTip = "Borafly"
            button.action = #selector(clicked(_:))
            button.target = self
            button.sendAction(on: [.leftMouseUp, .rightMouseUp])
        }
    }

    @objc private func clicked(_ sender: NSStatusBarButton) {
        if NSApp.currentEvent?.type == .rightMouseUp {
            showMenu()
        } else {
            togglePopover()
        }
    }

    private func togglePopover() {
        if popover.isShown {
            popover.performClose(nil)
        } else if let button = statusItem.button {
            NSApp.activate(ignoringOtherApps: true) // so you can type in it
            popover.show(relativeTo: button.bounds, of: button, preferredEdge: .minY)
            popover.contentViewController?.view.window?.makeKey()
        }
    }

    /// right-click menu
    private func showMenu() {
        let menu = NSMenu()
        let reload = NSMenuItem(title: "Reload Borafly", action: #selector(reload), keyEquivalent: "r")
        let open = NSMenuItem(title: "Open in browser", action: #selector(openInBrowser), keyEquivalent: "")
        let quit = NSMenuItem(title: "Quit", action: #selector(quit), keyEquivalent: "q")
        for item in [reload, open, quit] { item.target = self }
        menu.addItem(reload)
        menu.addItem(open)
        menu.addItem(.separator())
        menu.addItem(quit)
        statusItem.menu = menu
        statusItem.button?.performClick(nil)
        statusItem.menu = nil // next left click opens the panel again
    }

    @objc private func reload() { browser.webView.reloadFromOrigin() }
    @objc private func openInBrowser() { NSWorkspace.shared.open(Self.siteURL) }
    @objc private func quit() { NSApp.terminate(nil) }

    /// little folder with a smile, drawn in pixels (template = follows light/dark menu bar)
    static func folderIcon() -> NSImage {
        let art = [
            "####.....",
            "#..#####.",
            "########.",
            "#.......#",
            "#.#...#.#",
            "#..###..#",
            "#.......#",
            "#########",
        ]
        let px: CGFloat = 2
        let img = NSImage(size: NSSize(width: 20, height: 18), flipped: true) { _ in
            NSColor.black.setFill()
            for (y, row) in art.enumerated() {
                for (x, ch) in row.enumerated() where ch == "#" {
                    NSRect(x: 1 + CGFloat(x) * px, y: 1 + CGFloat(y) * px, width: px, height: px).fill()
                }
            }
            return true
        }
        img.isTemplate = true
        return img
    }
}
