# iOS hedefi — Kilit ekranı Live Activity ve Apple Watch komplikasyonu

> **Durum:** Kaynak iskeleti. Bu depoda henüz Capacitor iOS Xcode projesi yok; bu
> klasördeki Swift dosyaları bu ortamda (Linux, Xcode yok) **derlenmedi**. Android
> tarafı çalışır durumda ve CI'da derleniyor. iOS için macOS + Xcode + imzalama
> gerekir.

## Ne var?

- `App/App/KutucukFocusPlugin.swift` — Capacitor köprüsü (`KutucukFocus`):
  `start`, `pause`, `resume`, `stop`, `state`.
- `KutucukWidgets/KutucukFocusAttributes.swift` — Live Activity veri modeli.
- `KutucukWidgets/KutucukTodayWidget.swift` — kilit ekranı + ana ekran widget'ı; bugünün görevini açmadan gösterir.
- `KutucukWidgets/KutucukLiveActivity.swift` — kilit ekranı + Dynamic Island canlı sayaç.
- `KutucukWatch/KutucukWatchComplication.swift` — watchOS 9+ accessory circular/rectangular/inline komplikasyon.
- `Shared/KutucukFocusShared.swift` — odak sayacının App Group durumu.
- `Shared/KutucukDayShared.swift` — bugünün kutusunun App Group durumu.
- `App/App/KutucukWidgetPlugin.swift` — JS `KutucukWidget` köprüsü; günün görevini App Group'a yazar.

## Xcode'a ekleme

1. macOS'ta `npx cap add ios` ve `npx cap sync ios` çalıştır.
2. **App Group** ekle: `group.com.kutucuk.app`. App, iOS widget ve watch extension
   hedeflerinin üçünde de aynı grup olmalı.
3. `Shared/KutucukFocusShared.swift`, `Shared/KutucukDayShared.swift`,
   `KutucukFocusAttributes.swift`, `KutucukFocusPlugin.swift` ve `KutucukWidgetPlugin.swift`
   dosyalarını **App** target'ına ekle. Attributes ve Shared dosyalarını **Widget**
   target'ına da ekle (target membership).
4. **Widget Extension** hedefi oluştur (`KutucukWidgets`, iOS 16.2+).
   `KutucukLiveActivity.swift`, `KutucukTodayWidget.swift`, `KutucukFocusAttributes.swift`
   ve `KutucukDayShared.swift` bu hedefte olmalı. `Info.plist` içine:
   ```xml
   <key>NSSupportsLiveActivities</key><true/>
   ```
   App'in `Info.plist` dosyasına da aynı anahtarı ekle.
5. watchOS **Widget Extension** hedefi oluştur (`KutucukWatch`, watchOS 9+).
   `KutucukWatchComplication.swift`, `KutucukFocusShared.swift` ve `KutucukDayShared.swift`
   bu hedefte olmalı.
   Bir watch app hedefi gerekiyorsa boş bir `KutucukWatchApp` ekleyip widget'ı ona göm.
6. `ActivityKit` ve `WidgetKit` framework'lerini ilgili hedeflere bağla. App Group
   entitlement'ı olmadan widget ve saat ortak durumu okuyamaz. `KutucukWidgetPlugin.swift`
   dosyasını da App hedefine ekle; JS `KutucukWidget.update` çağrısı günün görevini yazar.
7. Xcode'da App + widget + watch hedeflerini imzala; gerçek cihazda Live Activity
   iznini ve kilit ekranı görünürlüğünü kontrol et.

## Davranış

- Live Activity **yalnızca kullanıcı odak sayacını başlatınca** açılır; günlük
  hatırlatma üretmez, ses çıkarmaz. Süre bitince sistem sayacı durdurur.
- Uygulama kapalıyken Live Activity'nin yaşam süresi iOS'un ActivityKit sınırlarına
  bağlıdır; uygulama yeniden açıldığında `state` ile kalan süre senkronlanır.
- Apple Watch komplikasyonu kalan süreyi **dakika** çözünürlüğünde gösterir ve
  dakikada bir timeline yeniler; saniye saniye uyanık kalmaz (pil dostu).
- Android'de modern sürümlerde üçüncü taraf kilit ekranı widget'ı yoktur. Orada
  aynı işlevi sessiz, sürekli (ongoing) bildirim ve ana ekran widget'ı sağlar.
