import ActivityKit
import Capacitor
import Foundation

/// Capacitor köprüsü. Android'deki `KutucukFocusPlugin.kt` ile aynı JS API'sini
/// (`KutucukFocus`) sunar; web tarafı iki platformda da aynı kalır.
@objc(KutucukFocusPlugin)
public class KutucukFocusPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "KutucukFocusPlugin"
    public let jsName = "KutucukFocus"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pause", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "resume", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "state", returnType: CAPPluginReturnPromise)
    ]

    @objc func start(_ call: CAPPluginCall) {
        let seconds = min(7_200, max(1, call.getInt("seconds") ?? 600))
        let total = min(7_200, max(seconds, call.getInt("totalSeconds") ?? seconds))
        let task = String((call.getString("task") ?? "Küçük bir odak").prefix(140))
        guard #available(iOS 16.2, *) else {
            call.resolve(["shown": false, "reason": "ios-too-old"])
            return
        }
        guard ActivityAuthorizationInfo().areActivitiesEnabled else {
            call.resolve(["shown": false, "reason": "activities-disabled"])
            return
        }
        Task { @MainActor in
            for activity in Activity<KutucukFocusAttributes>.activities {
                await activity.end(nil, dismissalPolicy: .immediate)
            }
            let endAt = Date().addingTimeInterval(Double(seconds))
            let state = KutucukFocusAttributes.ContentState(
                task: task,
                endAt: endAt,
                totalSeconds: total,
                pausedRemaining: nil
            )
            do {
                _ = try Activity.request(
                    attributes: KutucukFocusAttributes(startedAt: Date()),
                    content: ActivityContent(state: state, staleDate: endAt),
                    pushType: nil
                )
                KutucukFocusShared.save(
                    active: true,
                    running: true,
                    endAt: endAt,
                    remaining: seconds,
                    total: total,
                    task: task
                )
                call.resolve(["shown": true, "endAt": endAt.timeIntervalSince1970 * 1000])
            } catch {
                call.resolve(["shown": false, "reason": "request-failed"])
            }
        }
    }

    @objc func pause(_ call: CAPPluginCall) {
        let remaining = min(7_200, max(0, call.getInt("remaining") ?? 0))
        let task = String((call.getString("task") ?? "Küçük bir odak").prefix(140))
        guard remaining > 0, #available(iOS 16.2, *) else {
            stop(call)
            return
        }
        let total = KutucukFocusShared.snapshot().total
        KutucukFocusShared.save(active: true, running: false, endAt: nil, remaining: remaining, total: total, task: task)
        Task { @MainActor in
            for activity in Activity<KutucukFocusAttributes>.activities {
                let state = KutucukFocusAttributes.ContentState(
                    task: task,
                    endAt: Date().addingTimeInterval(Double(remaining)),
                    totalSeconds: total,
                    pausedRemaining: remaining
                )
                await activity.update(ActivityContent(state: state, staleDate: nil))
            }
            call.resolve(["active": true, "remaining": remaining])
        }
    }

    @objc func resume(_ call: CAPPluginCall) {
        start(call)
    }

    @objc func stop(_ call: CAPPluginCall) {
        KutucukFocusShared.clear()
        guard #available(iOS 16.2, *) else {
            call.resolve()
            return
        }
        Task { @MainActor in
            for activity in Activity<KutucukFocusAttributes>.activities {
                await activity.end(nil, dismissalPolicy: .immediate)
            }
            call.resolve()
        }
    }

    @objc func state(_ call: CAPPluginCall) {
        let snapshot = KutucukFocusShared.snapshot()
        call.resolve([
            "active": snapshot.active,
            "running": snapshot.running,
            "remaining": snapshot.remaining,
            "totalSeconds": snapshot.total,
            "task": snapshot.task,
            "endAt": (snapshot.endAt?.timeIntervalSince1970 ?? 0) * 1000
        ])
    }
}
