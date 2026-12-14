import UIKit
import EventKit
import EventKitUI
import Capacitor

/// Add to Calendar: shows the system's own New Event sheet, filled in.
/// The sheet runs out of process, so the app never asks for calendar access
/// and never reads the person's calendar.
@objc(ShoreCalendarPlugin)
public class ShoreCalendarPlugin: CAPPlugin, CAPBridgedPlugin, EKEventEditViewDelegate {
    public let identifier = "ShoreCalendarPlugin"
    public let jsName = "ShoreCalendar"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "add", returnType: CAPPluginReturnPromise),
    ]

    private let store = EKEventStore()
    private var pending: CAPPluginCall?

    @objc func add(_ call: CAPPluginCall) {
        guard let title = call.getString("title"),
              let start = call.getDouble("start"),
              let end = call.getDouble("end"), end > start else {
            return call.reject("A title, start and end are needed")
        }
        DispatchQueue.main.async {
            let event = EKEvent(eventStore: self.store)
            event.title = title
            event.startDate = Date(timeIntervalSince1970: start / 1000)
            event.endDate = Date(timeIntervalSince1970: end / 1000)
            event.timeZone = TimeZone(identifier: "America/New_York")
            event.location = call.getString("location")
            event.notes = call.getString("notes")
            let sheet = EKEventEditViewController()
            sheet.eventStore = self.store
            sheet.event = event
            sheet.editViewDelegate = self
            self.pending = call
            self.bridge?.viewController?.present(sheet, animated: true)
        }
    }

    public func eventEditViewController(_ controller: EKEventEditViewController, didCompleteWith action: EKEventEditViewAction) {
        controller.dismiss(animated: true)
        pending?.resolve(["added": action == .saved])
        pending = nil
    }
}
