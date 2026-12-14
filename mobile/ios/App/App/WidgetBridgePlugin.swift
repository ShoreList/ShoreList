import Foundation
import Capacitor
import WidgetKit

/// Lets the web layer share the chosen city and town with the widgets and
/// pick up a question asked through Siri.
@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetBridgePlugin"
    public let jsName = "WidgetBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setPlace", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takePendingAsk", returnType: CAPPluginReturnPromise),
    ]

    @objc func setPlace(_ call: CAPPluginCall) {
        let market = call.getString("market") ?? "wilmington-nc"
        let town = call.getString("town") ?? ""
        let valid = market.range(of: "^[a-z0-9-]{1,60}$", options: .regularExpression) != nil
            && (town.isEmpty || town.range(of: "^[a-z0-9-]{1,60}$", options: .regularExpression) != nil)
        guard valid else { return call.reject("Invalid place") }
        ShoreSettings.market = market
        ShoreSettings.town = town
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    @objc func takePendingAsk(_ call: CAPPluginCall) {
        call.resolve(["question": ShoreSettings.takePendingAsk() ?? ""])
    }
}

/// The bridge view controller, with ShoreList's own plugin registered.
class ShoreBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(WidgetBridgePlugin())
        bridge?.registerPluginInstance(ShoreAuthPlugin())
        bridge?.registerPluginInstance(ShoreNavPlugin())
        bridge?.registerPluginInstance(ShoreCalendarPlugin())
        // capacitor.config has one background color; follow light and dark instead.
        if let web = webView {
            web.isOpaque = false
            web.backgroundColor = .shoreGround
            web.scrollView.backgroundColor = .shoreGround
            web.underPageBackgroundColor = .shoreGround
        }
    }
}
