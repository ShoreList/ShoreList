import SwiftUI

extension Color {
    static let shoreNavy = Color(red: ShoreStyle.navy.r, green: ShoreStyle.navy.g, blue: ShoreStyle.navy.b)
    static let shoreSail = Color(red: ShoreStyle.sail.r, green: ShoreStyle.sail.g, blue: ShoreStyle.sail.b)
    static let shoreSand = Color(red: ShoreStyle.sand.r, green: ShoreStyle.sand.g, blue: ShoreStyle.sand.b)
    static let shoreGlass = Color(red: ShoreStyle.glass.r, green: ShoreStyle.glass.g, blue: ShoreStyle.glass.b)
}

extension Font {
    /// Serif display face. Uses the system serif so widgets and the watch need no bundled font.
    static func shoreDisplay(_ size: CGFloat) -> Font { .system(size: size, weight: .regular, design: .serif) }
}

/// Sunset line used on the widget, the watch and in Siri answers.
struct SunsetLabel: View {
    let feed: ShoreFeed
    var body: some View {
        if let sun = feed.sun {
            Label(ShoreAPI.time(sun.sunset, in: feed.timeZone), systemImage: "sunset.fill")
        }
    }
}
