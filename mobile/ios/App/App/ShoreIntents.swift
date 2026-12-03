import AppIntents
import Foundation

/// "Hey Siri, what's on today in ShoreList": answered aloud from today's feed,
/// on iPhone, Apple Watch, CarPlay and AirPods, without opening the app.
struct WhatsOnTodayIntent: AppIntent {
    static var title: LocalizedStringResource = "What's on today"
    static var description = IntentDescription("Hear what's happening today and when the sun sets, from ShoreList.")

    func perform() async throws -> some IntentResult & ProvidesDialog {
        guard let f = await ShoreAPI.load() else {
            return .result(dialog: "I couldn't reach ShoreList just now.")
        }
        var parts: [String] = []
        let names = f.today.events.prefix(3).map(\.title)
        if names.isEmpty {
            parts.append("Nothing is listed for today yet.")
        } else {
            parts.append("Today: " + names.joined(separator: ", ") + ".")
        }
        if let sun = f.sun {
            parts.append("Sunset is at \(ShoreAPI.time(sun.sunset, in: f.timeZone)).")
        }
        return .result(dialog: IntentDialog(stringLiteral: parts.joined(separator: " ")))
    }
}

/// "Ask ShoreList": opens the app on the Ask tab with the question filled in.
struct AskShoreListIntent: AppIntent {
    static var title: LocalizedStringResource = "Ask ShoreList"
    static var description = IntentDescription("Ask ShoreList about things to do, events and beaches.")
    static var openAppWhenRun = true

    @Parameter(title: "Question", requestValueDialog: "What would you like to know?")
    var question: String

    func perform() async throws -> some IntentResult {
        ShoreSettings.setPendingAsk(String(question.prefix(200)))
        return .result()
    }
}

struct ShoreShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: WhatsOnTodayIntent(),
            phrases: ["What's on today in \(.applicationName)", "What's happening on \(.applicationName)"],
            shortTitle: "What's on today",
            systemImageName: "sunset.fill"
        )
        AppShortcut(
            intent: AskShoreListIntent(),
            phrases: ["Ask \(.applicationName)", "Ask \(.applicationName) a question"],
            shortTitle: "Ask ShoreList",
            systemImageName: "bubble.left.and.text.bubble.right"
        )
    }
}
