import SwiftUI
import WidgetKit

struct KutucukTodayEntry: TimelineEntry {
    let date: Date
    let task: String
    let done: Bool
    let streak: Int
    let sparks: Int
}

struct KutucukTodayProvider: TimelineProvider {
    func placeholder(in context: Context) -> KutucukTodayEntry {
        KutucukTodayEntry(date: Date(), task: "Kutunu aç, bugünün küçük davetini gör.", done: false, streak: 3, sparks: 120)
    }

    func getSnapshot(in context: Context, completion: @escaping (KutucukTodayEntry) -> Void) {
        completion(entry())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<KutucukTodayEntry>) -> Void) {
        completion(Timeline(entries: [entry()], policy: .after(Date().addingTimeInterval(1800))))
    }

    private func entry() -> KutucukTodayEntry {
        let day = KutucukDayShared.snapshot()
        return KutucukTodayEntry(date: Date(), task: day.task, done: day.done, streak: day.streak, sparks: day.sparks)
    }
}

struct KutucukTodayWidget: Widget {
    let kind = "KutucukTodayWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: KutucukTodayProvider()) { entry in
            KutucukTodayView(entry: entry)
                .widgetURL(URL(string: "kutucuk://bugun"))
        }
        .configurationDisplayName("Kutucuk · bugünün kutusu")
        .description("Bugünün görevini ve serini açmadan gösterir.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryCircular, .accessoryInline])
    }
}

private struct KutucukTodayView: View {
    let entry: KutucukTodayEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        switch family {
        case .accessoryInline:
            Text(entry.done ? "Kutucuk · bugün tamam" : "Kutucuk · \(entry.task)")
        case .accessoryCircular:
            ZStack {
                AccessoryWidgetBackground()
                VStack(spacing: 1) {
                    Image(systemName: entry.done ? "checkmark" : "shippingbox")
                        .font(.caption2)
                    Text("\(entry.streak)")
                        .font(.headline.monospacedDigit())
                }
            }
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 2) {
                Text("KUTUCUK").font(.caption2).foregroundStyle(.secondary)
                Text(entry.done ? "Bugün tamam" : entry.task)
                    .font(.caption.weight(.semibold))
                    .lineLimit(2)
                Text("\(entry.streak) gün · \(entry.sparks) kıvılcım")
                    .font(.caption2)
                    .foregroundStyle(.secondary)
            }
        default:
            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    Image(systemName: "shippingbox").foregroundStyle(.orange)
                    Text("KUTUCUK").font(.caption2.weight(.bold)).foregroundStyle(.orange)
                    Spacer()
                    Text(entry.done ? "tamam" : "dokun → aç").font(.caption2).foregroundStyle(.secondary)
                }
                Text(entry.done ? "Bugünün kutusu tamamlandı." : entry.task)
                    .font(.subheadline.weight(.semibold))
                    .lineLimit(3)
                Spacer(minLength: 0)
                Text("\(entry.streak) gün · \(entry.sparks) kıvılcım")
                    .font(.caption2)
                    .foregroundStyle(.secondary)
            }
        }
    }
}
