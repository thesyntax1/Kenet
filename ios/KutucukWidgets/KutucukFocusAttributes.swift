import ActivityKit
import Foundation

/// Live Activity'nin değişmeyen kimliği ve değişen içeriği.
struct KutucukFocusAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var task: String
        var endAt: Date
        var totalSeconds: Int
        var pausedRemaining: Int?
    }

    var startedAt: Date
}
