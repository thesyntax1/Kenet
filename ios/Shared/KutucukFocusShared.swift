import Foundation

/// App Group üzerinden uygulama, Live Activity ve watch komplikasyonunun
/// okuduğu son odak durumu. Saniye saniye yazılmaz; yalnızca başlat/duraklat/bitir.
enum KutucukFocusShared {
    static let appGroup = "group.com.kutucuk.app"
    private static let activeKey = "focus_active"
    private static let runningKey = "focus_running"
    private static let endAtKey = "focus_end_at"
    private static let remainingKey = "focus_remaining"
    private static let totalKey = "focus_total"
    private static let taskKey = "focus_task"

    struct Snapshot {
        let active: Bool
        let running: Bool
        let endAt: Date?
        let remaining: Int
        let total: Int
        let task: String
    }

    private static var defaults: UserDefaults? {
        UserDefaults(suiteName: appGroup)
    }

    static func save(active: Bool, running: Bool, endAt: Date?, remaining: Int, total: Int, task: String) {
        guard let defaults else { return }
        defaults.set(active, forKey: activeKey)
        defaults.set(running, forKey: runningKey)
        defaults.set(endAt?.timeIntervalSince1970 ?? 0, forKey: endAtKey)
        defaults.set(max(0, remaining), forKey: remainingKey)
        defaults.set(max(1, total), forKey: totalKey)
        defaults.set(String(task.prefix(140)), forKey: taskKey)
    }

    static func clear() {
        guard let defaults else { return }
        [activeKey, runningKey, endAtKey, remainingKey, totalKey, taskKey].forEach {
            defaults.removeObject(forKey: $0)
        }
    }

    static func snapshot(now: Date = Date()) -> Snapshot {
        guard let defaults else {
            return Snapshot(active: false, running: false, endAt: nil, remaining: 0, total: 0, task: "")
        }
        let active = defaults.bool(forKey: activeKey)
        let running = defaults.bool(forKey: runningKey)
        let endAtValue = defaults.double(forKey: endAtKey)
        let endAt = endAtValue > 0 ? Date(timeIntervalSince1970: endAtValue) : nil
        let stored = defaults.integer(forKey: remainingKey)
        let remaining: Int
        if active && running, let endAt {
            remaining = max(0, Int(ceil(endAt.timeIntervalSince(now))))
        } else {
            remaining = max(0, stored)
        }
        return Snapshot(
            active: active,
            running: active && running && remaining > 0,
            endAt: endAt,
            remaining: remaining,
            total: max(1, defaults.integer(forKey: totalKey)),
            task: defaults.string(forKey: taskKey) ?? "Küçük bir odak"
        )
    }
}
