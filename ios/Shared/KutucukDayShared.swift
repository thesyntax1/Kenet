import Foundation

/// Bugünün kutusu: App Group üzerinden iOS kilit ekranı widget'ı ve watch
/// komplikasyonu tarafından okunur. Görev metni hassas olabilir; kullanıcı
/// widget'ı eklemeyi seçmedikçe hiçbir yerde görünmez.
enum KutucukDayShared {
    static let appGroup = "group.com.kutucuk.app"
    private static let taskKey = "day_task"
    private static let doneKey = "day_done"
    private static let streakKey = "day_streak"
    private static let sparksKey = "day_sparks"
    private static let updatedKey = "day_updated"

    struct Snapshot {
        let task: String
        let done: Bool
        let streak: Int
        let sparks: Int
        let updatedAt: Date?
    }

    private static var defaults: UserDefaults? {
        UserDefaults(suiteName: appGroup)
    }

    static func save(task: String, done: Bool, streak: Int, sparks: Int) {
        guard let defaults else { return }
        defaults.set(String(task.prefix(180)), forKey: taskKey)
        defaults.set(done, forKey: doneKey)
        defaults.set(max(0, streak), forKey: streakKey)
        defaults.set(max(0, sparks), forKey: sparksKey)
        defaults.set(Date().timeIntervalSince1970, forKey: updatedKey)
    }

    static func clear() {
        guard let defaults else { return }
        [taskKey, doneKey, streakKey, sparksKey, updatedKey].forEach {
            defaults.removeObject(forKey: $0)
        }
    }

    static func snapshot() -> Snapshot {
        guard let defaults else {
            return Snapshot(task: "Kutunu aç, bugünün küçük davetini gör.", done: false, streak: 0, sparks: 0, updatedAt: nil)
        }
        let updated = defaults.double(forKey: updatedKey)
        return Snapshot(
            task: defaults.string(forKey: taskKey) ?? "Kutunu aç, bugünün küçük davetini gör.",
            done: defaults.bool(forKey: doneKey),
            streak: defaults.integer(forKey: streakKey),
            sparks: defaults.integer(forKey: sparksKey),
            updatedAt: updated > 0 ? Date(timeIntervalSince1970: updated) : nil
        )
    }
}
