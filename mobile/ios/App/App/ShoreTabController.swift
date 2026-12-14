import UIKit
import Capacitor

/// The system tab bar: Today, Explore, The List, Trips, and the trailing
/// search tab for Search or ask. iOS draws the bar, its Liquid Glass and the
/// scroll edge effect. There is one web view; it moves into whichever tab is
/// shown, and the page swaps its own panes when told which tab that is.
final class ShoreTabController: UITabBarController, UITabBarControllerDelegate {
    struct Item {
        let id: String
        let title: String
        let symbol: String
    }

    static let items: [Item] = [
        Item(id: "today", title: "Today", symbol: "sun.horizon"),
        Item(id: "explore", title: "Explore", symbol: "safari"),
        Item(id: "list", title: "The List", symbol: "list.number"),
        Item(id: "trips", title: "Trips", symbol: "suitcase"),
    ]
    static let searchID = "search"
    static let ids = items.map(\.id) + [searchID]

    /// The one tab controller the app has, for the ShoreNav plugin.
    static weak var shared: ShoreTabController?

    let web = ShoreBridgeViewController()
    private var panes: [String: TabPane] = [:]
    private(set) var current = "today"

    override func viewDidLoad() {
        super.viewDidLoad()
        Self.shared = self
        delegate = self
        // Monochrome bar over colorful content, as the HIG prefers.
        tabBar.tintColor = .label
        for id in Self.ids { panes[id] = TabPane(id: id, host: self) }

        if #available(iOS 18.0, *) {
            var tabs: [UITab] = Self.items.map { item in
                let pane = panes[item.id]!
                return UITab(title: item.title, image: UIImage(systemName: item.symbol), identifier: item.id) { _ in pane }
            }
            let searchPane = panes[Self.searchID]!
            let search = UISearchTab { _ in searchPane }
            search.title = "Search or ask"
            tabs.append(search)
            self.tabs = tabs
        } else {
            viewControllers = Self.ids.map { id in
                let pane = panes[id]!
                if let item = Self.items.first(where: { $0.id == id }) {
                    pane.tabBarItem = UITabBarItem(title: item.title, image: UIImage(systemName: item.symbol), tag: 0)
                } else {
                    pane.tabBarItem = UITabBarItem(tabBarSystemItem: .search, tag: 0)
                    pane.tabBarItem.title = "Search or ask"
                }
                return pane
            }
        }
        #if compiler(>=6.2)
        if #available(iOS 26.0, *) { tabBarMinimizeBehavior = .onScrollDown }
        #endif
        // Screenshots and UI tests open a tab directly: launch with -ShoreTab list.
        if let start = UserDefaults.standard.string(forKey: "ShoreTab") { show(tab: start) }
    }

    /// Called by the page (ShoreNav.select) when it moves to a tab itself,
    /// for example from a deep link or the search field on Today.
    func show(tab id: String) {
        guard Self.ids.contains(id), id != current else { return }
        if #available(iOS 18.0, *) {
            let wanted: UITab?
            if id == Self.searchID {
                wanted = tabs.first(where: { $0 is UISearchTab })
            } else {
                wanted = tabs.first(where: { $0.identifier == id })
            }
            if let wanted { selectedTab = wanted }
        } else if let index = Self.ids.firstIndex(of: id) {
            selectedIndex = index
        }
        current = id
    }

    /// A pane is about to be shown: move the web view into it and tell the page.
    fileprivate func paneWillAppear(_ pane: TabPane) {
        if web.parent !== pane {
            web.willMove(toParent: nil)
            web.view.removeFromSuperview()
            web.removeFromParent()
            pane.addChild(web)
            web.view.frame = pane.view.bounds
            web.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            pane.view.addSubview(web.view)
            web.didMove(toParent: pane)
            // Lets the bar fold on scroll and draw its edge effect over the page.
            pane.setContentScrollView(web.webView?.scrollView, for: .bottom)
        }
        if pane.id != current || !announced {
            current = pane.id
            announced = true
            web.bridge?.triggerWindowJSEvent(eventName: "shoreTab", data: "{\"tab\":\"\(pane.id)\"}")
        }
    }

    private var announced = false
}

/// An empty tab that borrows the shared web view while it is on screen.
final class TabPane: UIViewController {
    let id: String
    private weak var host: ShoreTabController?

    init(id: String, host: ShoreTabController) {
        self.id = id
        self.host = host
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) { fatalError("not used") }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .shoreGround
    }

    override func viewWillAppear(_ animated: Bool) {
        super.viewWillAppear(animated)
        host?.paneWillAppear(self)
    }
}

/// Lets the page drive the system tab bar and learn that it exists.
@objc(ShoreNavPlugin)
public class ShoreNavPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ShoreNavPlugin"
    public let jsName = "ShoreNav"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "ready", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "select", returnType: CAPPluginReturnPromise),
    ]

    private var tabs: ShoreTabController? { ShoreTabController.shared }

    @objc func ready(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let tabs = self.tabs else { return call.reject("No system tab bar") }
            var result: [String: Any] = ["tab": tabs.current]
            // Screenshots and UI tests open a screen directly: launch with
            // -ShoreOpen shorelist://place?id=... (no "Open in" prompt).
            if let open = UserDefaults.standard.string(forKey: "ShoreOpen"), open.hasPrefix("shorelist://") {
                result["open"] = open
            }
            call.resolve(result)
        }
    }

    @objc func select(_ call: CAPPluginCall) {
        let tab = call.getString("tab") ?? ""
        guard ShoreTabController.ids.contains(tab) else { return call.reject("Unknown tab") }
        DispatchQueue.main.async {
            self.tabs?.show(tab: tab)
            call.resolve()
        }
    }
}

extension UIColor {
    /// Sailcloth by day, navy at night: behind the page, so nothing flashes
    /// the wrong color and the bar's edge effect samples the right ground.
    static let shoreGround = UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(red: 14 / 255, green: 31 / 255, blue: 51 / 255, alpha: 1)
            : UIColor(red: 244 / 255, green: 241 / 255, blue: 234 / 255, alpha: 1)
    }
}
