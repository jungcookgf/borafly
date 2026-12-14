import AppKit
import WebKit

/// Borafly in the menu bar: click the little folder, Borafly opens in a phone-sized panel.
final class AppDelegate: NSObject, NSApplicationDelegate {
    static let siteURL = URL(string: "https://jungcookgf.github.io/borafly/")!

    private var statusItem: NSStatusItem!
    private let popover = NSPopover()
    private var browser: Browser!

    /// Web = the computer layout (like in Chrome), Phone = the narrow phone layout
    enum PanelSize: String { case web, phone }
    private var size: PanelSize {
        get { PanelSize(rawValue: UserDefaults.standard.string(forKey: "panelSize") ?? "") ?? .web }
        set { UserDefaults.standard.set(newValue.rawValue, forKey: "panelSize"); applySize() }
    }

    /// The page is zoomed out a bit in Web size, so the full desktop layout fits in the panel.
    private func applySize() {
        let screen = NSScreen.main?.visibleFrame.size ?? NSSize(width: 1440, height: 900)
        switch size {
        case .web:
            let w = min(1040, screen.width - 80), h = min(760, screen.height - 40)
            popover.contentSize = NSSize(width: w, height: h)
            browser.webView.pageZoom = 0.85
        case .phone:
            popover.contentSize = NSSize(width: 430, height: min(760, screen.height - 40))
            browser.webView.pageZoom = 1
        }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        browser = Browser(url: Self.siteURL)

        let vc = NSViewController()
        vc.view = browser.webView
        popover.contentViewController = vc
        applySize()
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
        let web = NSMenuItem(title: "Web size", action: #selector(webSize), keyEquivalent: "")
        web.state = size == .web ? .on : .off
        let phone = NSMenuItem(title: "Phone size", action: #selector(phoneSize), keyEquivalent: "")
        phone.state = size == .phone ? .on : .off
        let quit = NSMenuItem(title: "Quit", action: #selector(quit), keyEquivalent: "q")
        for item in [reload, open, web, phone, quit] { item.target = self }
        menu.addItem(reload)
        menu.addItem(open)
        menu.addItem(.separator())
        menu.addItem(web)
        menu.addItem(phone)
        menu.addItem(.separator())
        menu.addItem(quit)
        statusItem.menu = menu
        statusItem.button?.performClick(nil)
        statusItem.menu = nil // next left click opens the panel again
    }

    @objc private func reload() { browser.webView.reloadFromOrigin() }
    @objc private func webSize() { size = .web }
    @objc private func phoneSize() { size = .phone }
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
