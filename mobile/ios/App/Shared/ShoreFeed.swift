import Foundation

/// The ShoreList day feed (GET /.netlify/functions/app-today), shared by the
/// app, the home and lock screen widgets, the Watch app and its complications.
public struct ShoreFeed: Codable, Sendable {
    public struct Market: Codable, Sendable { public let id: String; public let name: String; public let timeZone: String }
    public struct Place: Codable, Sendable, Identifiable { public let id: String; public let name: String }
    public struct Sun: Codable, Sendable { public let town: String?; public let sunrise: Date; public let sunset: Date }
    public struct Event: Codable, Sendable, Identifiable {
        let rawID: String?
        public let title: String
        public let venue: String?
        public let area: String?
        public let schedule: String?
        public let url: String
        public var id: String { rawID ?? url }
        public var place: String? { venue ?? area }
        enum CodingKeys: String, CodingKey { case rawID = "id", title, venue, area, schedule, url }
    }
    public struct EventList: Codable, Sendable { public let count: Int; public let events: [Event] }

    public let market: Market
    public let towns: [Place]
    public let date: String
    public let sun: Sun?
    public let today: EventList
    public let thisWeek: EventList

    public var timeZone: TimeZone { TimeZone(identifier: market.timeZone) ?? .current }
    public var townName: String? { towns.first { $0.id == sun?.town }?.name }
}

public enum ShoreSettings {
    /// Shared with the widget and watch through the App Group.
    public static let appGroup = "group.net.shorelist.app"
    static var defaults: UserDefaults { UserDefaults(suiteName: appGroup) ?? .standard }

    public static var market: String {
        get { defaults.string(forKey: "market") ?? "wilmington-nc" }
        set { defaults.set(newValue, forKey: "market") }
    }
    public static var town: String {
        get { defaults.string(forKey: "town") ?? "" }
        set { defaults.set(newValue, forKey: "town") }
    }
    /// A question asked through Siri, waiting for the app to open.
    public static func setPendingAsk(_ q: String) { defaults.set(q, forKey: "pendingAsk") }
    public static func takePendingAsk() -> String? {
        let q = defaults.string(forKey: "pendingAsk")
        defaults.removeObject(forKey: "pendingAsk")
        return q
    }
    static var cached: Data? {
        get { defaults.data(forKey: "feed") }
        set { defaults.set(newValue, forKey: "feed") }
    }
}

public enum ShoreAPI {
    public static let base = URL(string: "https://shorelist.net/.netlify/functions/app-today")!

    static let decoder: JSONDecoder = {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .iso8601
        return d
    }()

    public static func url(market: String = ShoreSettings.market, town: String = ShoreSettings.town) -> URL {
        var c = URLComponents(url: base, resolvingAgainstBaseURL: false)!
        c.queryItems = [URLQueryItem(name: "market", value: market)] + (town.isEmpty ? [] : [URLQueryItem(name: "town", value: town)])
        return c.url!
    }

    /// Fetches today's feed, falling back to the last good copy when offline.
    public static func load() async -> ShoreFeed? {
        do {
            var req = URLRequest(url: url(), timeoutInterval: 15)
            req.setValue("application/json", forHTTPHeaderField: "Accept")
            let (data, resp) = try await URLSession.shared.data(for: req)
            guard (resp as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
            let feed = try decoder.decode(ShoreFeed.self, from: data)
            ShoreSettings.cached = data
            return feed
        } catch {
            guard let data = ShoreSettings.cached else { return nil }
            return try? decoder.decode(ShoreFeed.self, from: data)
        }
    }

    public static func time(_ date: Date, in tz: TimeZone) -> String {
        let f = DateFormatter()
        f.timeZone = tz
        f.dateFormat = "h:mm a"
        return f.string(from: date)
    }
}

public enum ShoreStyle {
    // Harbor Navy, Sailcloth, Dune Sand, Sea Glass
    public static let navy = (r: 14.0 / 255, g: 31.0 / 255, b: 51.0 / 255)
    public static let sail = (r: 244.0 / 255, g: 241.0 / 255, b: 234.0 / 255)
    public static let sand = (r: 217.0 / 255, g: 199.0 / 255, b: 163.0 / 255)
    public static let glass = (r: 159.0 / 255, g: 195.0 / 255, b: 184.0 / 255)
}
