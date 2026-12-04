import SwiftUI
import WidgetKit

struct KutucukWatchEntry: TimelineEntry {
    let date: Date
    let active: Bool
    let task: String
    let remaining: Int
    let total: Int
    let dayTask: String
    let dayDone: Bool
    let dayStreak: Int
}

struct KutucukWatchProvider: TimelineProvider {
    func placeholder(in context: Context) -> KutucukWatchEntry {
        KutucukWatchEntry(
            date: Date(),
            active: true,
            task: "On dakika yürü",
            remaining: 600,
            total: 600,
            dayTask: "Bugünün küçük daveti",
            dayDone: false,
            dayStreak: 3
        )
    }

    func getSnapshot(in context: Context, completion: @escaping (KutucukWatchEntry) -> Void) {
        completion(entry())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<KutucukWatchEntry>) -> Void) {
        let next = Date().addingTimeInterval(60)
        completion(Timeline(entries: [entry()], policy: .after(next)))
    }

    private func entry() -> KutucukWatchEntry {
        let snapshot = KutucukFocusShared.snapshot()
        let day = KutucukDayShared.snapshot()
        return KutucukWatchEntry(
            date: Date(),
            active: snapshot.active,
            task: snapshot.task,
            remaining: snapshot.remaining,
            total: snapshot.total,
            dayTask: day.task,
            dayDone: day.done,
            dayStreak: day.streak
        )
    }
}

struct KutucukWatchComplication: Widget {
    let kind = "KutucukWatchComplication"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: KutucukWatchProvider()) { entry in
            KutucukWatchView(entry: entry)
        }
        .configurationDisplayName("Kutucuk odağı")
        .description("Odak sayacın çalışırken kalan süreyi gösterir.")
        .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}

@main
struct KutucukWatchWidgets: WidgetBundle {
    @WidgetBundleBuilder
    var body: some Widget {
        KutucukWatchComplication()
    }
}

private struct KutucukWatchView: View {
    let entry: KutucukWatchEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        switch family {
        case .accessoryCircular:
            ZStack {
                AccessoryWidgetBackground()
                VStack(spacing: 1) {
                    Image(systemName: entry.active ? "timer" : entry.dayDone ? "checkmark" : "shippingbox")
                        .font(.caption2)
                    Text(entry.active ? shortTime : "\(entry.dayStreak)")
                        .font(.headline.monospacedDigit())
                }
            }
        case .accessoryRectangular:
            HStack(spacing: 8) {
                Image(systemName: "timer").foregroundStyle(.orange)
                VStack(alignment: .leading, spacing: 2) {
                    Text(entry.active ? "Kutucuk · odak" : "Kutucuk · bugün")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                    Text(entry.active ? shortTime : entry.dayDone ? "Tamam" : "\(entry.dayStreak) gün")
                        .font(.headline.monospacedDigit())
                    Text(entry.active ? entry.task : entry.dayTask)
                        .font(.caption2)
                        .lineLimit(1)
                }
            }
        default:
            Text(entry.active ? "Kutucuk · \(shortTime)" : entry.dayDone ? "Kutucuk · bugün tamam" : "Kutucuk · \(entry.dayTask)")
        }
    }

    private var shortTime: String {
        guard entry.active else { return "—" }
        let minutes = max(1, Int(ceil(Double(entry.remaining) / 60.0)))
        return "\(minutes) dk"
    }
}
