import SwiftUI

@main
struct ShoreListWatchApp: App {
    var body: some Scene {
        WindowGroup { TodayView() }
    }
}

@MainActor
final class TodayModel: ObservableObject {
    @Published var feed: ShoreFeed?
    @Published var loading = true
    func refresh() async {
        loading = true
        feed = await ShoreAPI.load()
        loading = false
    }
}

struct TodayView: View {
    @StateObject private var model = TodayModel()

    var body: some View {
        NavigationStack {
            List {
                if let f = model.feed {
                    if let sun = f.sun {
                        Section {
                            HStack {
                                Label(ShoreAPI.time(sun.sunrise, in: f.timeZone), systemImage: "sunrise.fill")
                                Spacer()
                                Label(ShoreAPI.time(sun.sunset, in: f.timeZone), systemImage: "sunset.fill")
                            }
                            .font(.footnote)
                            .foregroundStyle(Color.shoreMutedOnNavy)
                        }
                    }
                    Section("Today") {
                        if f.today.events.isEmpty { Text("Nothing listed yet").foregroundStyle(.secondary) }
                        ForEach(f.today.events) { EventRow(event: $0) }
                    }
                    if !f.thisWeek.events.isEmpty {
                        Section("This week") { ForEach(f.thisWeek.events.prefix(5)) { EventRow(event: $0) } }
                    }
                } else if model.loading {
                    ProgressView()
                } else {
                    Text("Couldn't reach ShoreList. Pull to try again.").foregroundStyle(.secondary)
                }
            }
            .navigationTitle(model.feed?.townName ?? "ShoreList")
            .refreshable { await model.refresh() }
        }
        .tint(Color.shoreAqua)
        .task { await model.refresh() }
    }
}

struct EventRow: View {
    let event: ShoreFeed.Event
    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(event.title).font(.shoreDisplay(16)).lineLimit(3)
            if let p = event.place { Text(p).font(.caption2).foregroundStyle(Color.shoreMutedOnNavy) }
            if let s = event.schedule { Text(s).font(.caption2).foregroundStyle(.secondary) }
        }
    }
}
