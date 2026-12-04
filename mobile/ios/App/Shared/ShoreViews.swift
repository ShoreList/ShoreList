import SwiftUI

extension Color {
    private static func shore(_ c: (r: Double, g: Double, b: Double)) -> Color { Color(red: c.r, green: c.g, blue: c.b) }
    static let shoreNavy = shore(ShoreStyle.navy)
    static let shoreSail = shore(ShoreStyle.sail)
    static let shoreSand = shore(ShoreStyle.sand)
    static let shoreAqua = shore(ShoreStyle.aqua)
    static let shoreAquaInk = shore(ShoreStyle.aquaInk)
    static let shoreSignal = shore(ShoreStyle.signal)
    /// Secondary text on a navy ground (widgets, the watch, dark mode).
    static let shoreMutedOnNavy = shore(ShoreStyle.mutedOnNavy)
    static let shoreMutedOnLight = shore(ShoreStyle.mutedOnLight)
    static let shoreRaisedDark = shore(ShoreStyle.raisedDark)
}

/// Brand type (spec section 1). The fonts ship in Shared/Fonts and are listed under
/// UIAppFonts in every target; each style scales with Dynamic Type from its text style.
extension Font {
    /// Libre Caslon Display for titles and heroes.
    static func shoreDisplay(_ size: CGFloat, relativeTo style: Font.TextStyle = .title2) -> Font {
        .custom("LibreCaslonDisplay-Regular", size: size, relativeTo: style)
    }
    /// DM Sans for interface text.
    static func shoreText(_ size: CGFloat, medium: Bool = false, relativeTo style: Font.TextStyle = .body) -> Font {
        .custom(medium ? "DMSans-Medium" : "DMSans-Regular", size: size, relativeTo: style)
    }
    /// DM Mono 500 for eyebrows and data; pair with .textCase(.uppercase) and tracking.
    static func shoreEyebrow(_ size: CGFloat = 12) -> Font {
        .custom("DMMono-Medium", size: size, relativeTo: .caption2)
    }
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
