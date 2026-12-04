import Capacitor
import Foundation
import WidgetKit

/// Android'deki `KutucukWidgetPlugin.kt` ile aynı JS API'sini sunar. iOS'ta
/// App Group'a yazar; kilit ekranı ve ana ekran widget'ı buradan okur.
@objc(KutucukWidgetPlugin)
public class KutucukWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "KutucukWidgetPlugin"
    public let jsName = "KutucukWidget"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise)
    ]

    @objc func update(_ call: CAPPluginCall) {
        let task = call.getString("task") ?? "Bugünün kutusu seni bekliyor."
        let done = call.getBool("done") ?? false
        let streak = call.getInt("streak") ?? 0
        let sparks = call.getInt("sparks") ?? 0
        KutucukDayShared.save(task: task, done: done, streak: streak, sparks: sparks)
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    @objc func clear(_ call: CAPPluginCall) {
        KutucukDayShared.clear()
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}
