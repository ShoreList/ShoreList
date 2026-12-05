import WidgetKit
import SwiftUI

struct DayEntry: TimelineEntry {
    let date: Date
    let feed: ShoreFeed?
}

struct DayProvider: TimelineProvider {
    func placeholder(in context: Context) -> DayEntry { DayEntry(date: .now, feed: nil) }

    func getSnapshot(in context: Context, completion: @escaping (DayEntry) -> Void) {
        Task { completion(DayEntry(date: .now, feed: await ShoreAPI.load())) }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<DayEntry>) -> Void) {
        Task {
            let feed = await ShoreAPI.load()
            // The feed changes a few times a day; refresh hourly and just after midnight.
            let next = Calendar.current.date(byAdding: .hour, value: 1, to: .now) ?? .now.addingTimeInterval(3600)
            completion(Timeline(entries: [DayEntry(date: .now, feed: feed)], policy: .after(next)))
        }
    }
}

struct DayWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: DayEntry

    var body: some View {
        Group {
            switch family {
            case .accessoryInline: inline
            case .accessoryCircular: circular
            case .accessoryRectangular: rectangular
            #if os(watchOS)
            case .accessoryCorner: circular
            default: rectangular
            #else
            case .systemMedium, .systemLarge: medium
            default: small
            #endif
            }
        }
        .widgetURL(URL(string: "shorelist://today"))
    }

    private var events: [ShoreFeed.Event] { entry.feed?.today.events ?? [] }

    private var isLarge: Bool {
        #if os(watchOS)
        false
        #else
        family == .systemLarge
        #endif
    }

    private var inline: some View {
        Group {
            if let f = entry.feed, let sun = f.sun { Text("Sunset \(ShoreAPI.time(sun.sunset, in: f.timeZone))") }
            else { Text("ShoreList") }
        }
    }

    private var circular: some View {
        VStack(spacing: 0) {
            Image(systemName: "sunset.fill").font(.caption)
            if let f = entry.feed, let sun = f.sun {
                Text(ShoreAPI.time(sun.sunset, in: f.timeZone).replacingOccurrences(of: " PM", with: "").replacingOccurrences(of: " AM", with: ""))
                    .font(.system(size: 13, weight: .semibold)).minimumScaleFactor(0.6)
            }
        }
        .widgetAccentable()
    }

    private var rectangular: some View {
        VStack(alignment: .leading, spacing: 1) {
            Text("ShoreList").font(.caption2.weight(.semibold)).widgetAccentable()
            if let first = events.first { Text(first.title).font(.caption).lineLimit(2) }
            else { Text("Nothing listed today").font(.caption) }
            if let f = entry.feed { SunsetLabel(feed: f).font(.caption2) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var small: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("Today").font(.shoreEyebrow(11)).textCase(.uppercase).tracking(0.7).foregroundStyle(Color.shoreMutedOnNavy)
            if let first = events.first {
                Text(first.title).font(.shoreDisplay(17)).lineLimit(3).foregroundStyle(Color.shoreSail)
            } else {
                Text("The coast is quiet today").font(.shoreDisplay(17)).foregroundStyle(Color.shoreSail)
            }
            Spacer(minLength: 0)
            if let f = entry.feed { SunsetLabel(feed: f).font(.caption).foregroundStyle(Color.shoreAqua) }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .containerBackground(Color.shoreNavy, for: .widget)
    }

    private var medium: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(entry.feed?.townName ?? entry.feed?.market.name ?? "ShoreList").font(.shoreDisplay(18)).foregroundStyle(Color.shoreSail)
                Spacer()
                if let f = entry.feed { SunsetLabel(feed: f).font(.caption).foregroundStyle(Color.shoreAqua) }
            }
            if events.isEmpty {
                Text("Nothing listed for today yet.").font(.shoreText(15, relativeTo: .subheadline)).foregroundStyle(Color.shoreMutedOnNavy)
            }
            ForEach(events.prefix(isLarge ? 6 : 3)) { e in
                Link(destination: URL(string: e.url) ?? URL(string: "shorelist://today")!) {
                    VStack(alignment: .leading, spacing: 0) {
                        Text(e.title).font(.shoreText(15, medium: true, relativeTo: .subheadline)).lineLimit(1).foregroundStyle(Color.shoreSail)
                        if let p = e.place { Text(p).font(.shoreText(13, relativeTo: .caption)).lineLimit(1).foregroundStyle(Color.shoreMutedOnNavy) }
                    }
                }
            }
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .containerBackground(Color.shoreNavy, for: .widget)
    }
}

struct ShoreListDayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "ShoreListDay", provider: DayProvider()) { entry in
            DayWidgetView(entry: entry)
        }
        .configurationDisplayName("Today on the coast")
        .description("Sunset and what's happening today, from ShoreList.")
        .supportedFamilies(Self.families)
    }

    #if os(watchOS)
    static let families: [WidgetFamily] = [.accessoryCircular, .accessoryRectangular, .accessoryInline, .accessoryCorner]
    #else
    static let families: [WidgetFamily] = [.systemSmall, .systemMedium, .systemLarge, .accessoryInline, .accessoryCircular, .accessoryRectangular]
    #endif
}
