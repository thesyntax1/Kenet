import ActivityKit
import Foundation
import SwiftUI
import WidgetKit

@main
struct KutucukWidgets: WidgetBundle {
    @WidgetBundleBuilder
    var body: some Widget {
        KutucukTodayWidget()
        KutucukFocusLiveActivity()
    }
}

@available(iOS 16.2, *)
struct KutucukFocusLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: KutucukFocusAttributes.self) { context in
            HStack(spacing: 12) {
                Image(systemName: "timer")
                    .font(.title3)
                    .foregroundStyle(.orange)
                VStack(alignment: .leading, spacing: 2) {
                    Text("Kutucuk · odak")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                    Text(context.state.task)
                        .font(.subheadline.weight(.semibold))
                        .lineLimit(1)
                }
                Spacer(minLength: 8)
                KutucukTimerText(state: context.state)
                    .font(.title3.monospacedDigit().weight(.semibold))
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .activityBackgroundTint(Color(red: 0.031, green: 0.024, blue: 0.047))
            .activitySystemActionForegroundColor(.orange)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label("Odak", systemImage: "timer")
                        .font(.caption)
                        .foregroundStyle(.orange)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    KutucukTimerText(state: context.state)
                        .font(.title3.monospacedDigit())
                }
                DynamicIslandExpandedRegion(.bottom) {
                    Text(context.state.task)
                        .font(.caption)
                        .lineLimit(1)
                }
            } compactLeading: {
                Image(systemName: "timer").foregroundStyle(.orange)
            } compactTrailing: {
                KutucukTimerText(state: context.state)
                    .font(.caption.monospacedDigit())
            } minimal: {
                Image(systemName: "timer").foregroundStyle(.orange)
            }
            .keylineTint(.orange)
        }
    }
}

@available(iOS 16.2, *)
private struct KutucukTimerText: View {
    let state: KutucukFocusAttributes.ContentState

    var body: some View {
        if let paused = state.pausedRemaining {
            Text(clock(paused))
        } else if state.endAt > Date() {
            Text(timerInterval: Date()...state.endAt, countsDown: true)
        } else {
            Text("00:00")
        }
    }

    private func clock(_ seconds: Int) -> String {
        let safe = max(0, seconds)
        return String(format: "%02d:%02d", safe / 60, safe % 60)
    }
}
