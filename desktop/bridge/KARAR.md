# Karar kaydı · uzak bağlayıcı nasıl çalışacak

**Soru:** Arena sohbeti, kullanıcının bilgisayarındaki Kenet araçlarını sonucu elle
kopyalamadan kullanabilsin. Bunun için hangi taşıma ve hangi izin modeli?

**Durum:** yalnız istemci yarısı uygulandı. Arena tarafında onaylı uç nokta, kayıt ve
iptal akışı yok. Bu dosya, o onay gelirse neyin nereye bağlanacağını sabitler.

## Değerlendirilen taşımalar

| Seçenek | Neden elendi |
| --- | --- |
| Bilgisayarda genel port açmak | Kişisel ağda herkese açık yüzey; yönlendirici, güvenlik duvarı ve zayıf kimlik demek. Kullanıcı isteğiyle de olsa bu ürün yoluna girmez. |
| Tünel / ters proxy hizmeti | Üçüncü taraf hesabı, kalıcı adres ve sızıntı yüzeyi ekler; ayrıca Arena’nın onayı olmadan yine işe yaramaz. |
| Yalnız geri döngüde dinleyici | Yerel istemciler için yararlı, uzak ajan için erişilemez. İleride *yerel* MCP istemcileri için düşünülebilir; bu turda uygulanmadı. |
| **Dışa bağlanan uzun yoklama (seçilen)** | Bilgisayar yalnız dışarı konuşur, port açmaz, adres saklamaz. Sunucu tarafındaki uç noktayı Arena (veya kullanıcı) sağlar. |

## Seçilen model

1. Bilgisayar, verilen HTTPS adresine `GET /isler?bekle=…` ile bağlanır; iş yoksa `204`.
2. İş `{id, route}` biçimindedir. Kimlik 32 onaltılık; aynı kimlik ikinci kez gelirse
   **çalıştırılmaz** (kaybolan yanıt ikinci okumaya dönüşmez).
3. Sonuç `POST /yanit` ile bir kez döner. Hata olarak yalnız yerel kod
   (`forbidden`, `changed`, `cancelled`, …) çıkar.
4. Jeton 32–128 karakter, yönlendirme izlenmez. `401/403` kalıcı hatadır.

## İki katmanlı izin

- **Katman 1 — oturum izni:** Pencerede açılan 15 dakika / 20 çağrı, tek kullanımlık
  makbuz. Köprü bunu aşamaz; `Core` her çağrıda sürümü ve izni yeniden denetler.
- **Katman 2 — köprüye açık rotalar:** Anahtar açılırken seçilen açık liste. Oturum izni
  olsa bile listede olmayan rota dışarıdan okunamaz. İki katman bağımsız: biri
  kaldırıldığında çağrı durur.

Ayrı bir "uzak izin" türü yok; böylece yetki tek yerde kalır ve kullanıcı iki ayrı
ekranda izin yönetmez.

## Bilinen sınırlar

- Jeton **kimlik doğrulaması değildir**: yalnız yanlış köprüye veri gitmesini engeller.
  Cihaz–hesap eşleştirmesi ve iptal, Arena tarafında onaylı bir akış gerektirir.
- Sonuç, isteği yapan oturuma döner; çok kullanıcılı bir röle için ayrı tasarım gerekir.
- Köprü kodu kurulum paketine girmez. Kurulu uygulama hâlâ yalnız özel borudan konuşur;
  uygulamaya görünür bir anahtar eklemek ayrı bir adım ve ayrı Windows denetimi ister.
- Windows’ta yerel MCP istemcileri (ör. masaüstü asistanları) için yüzey yok. Gerekirse
  adlandırılmış boru + kullanıcıya görünür aç/kapa düğmesiyle, yalnız o zaman açılacak.

## Sıradaki sıra

1. Arena’dan onaylı uç nokta/kayıt yanıtı.
2. Uygulamada görünür "Köprü" anahtarı: adres + kod, köprüye açık rotaların seçimi,
   kapatınca jetonun silinmesi.
3. Ayrı onayla, iki cihaz arasında tek sentetik okuma; ardından iptal ve kayıp yanıt.
4. Ancak sonrasında gerçek hesap için salt okunur tek araç.

Bugünkü prova: `node desktop/bridge/simulate.mjs` gerçek `Core` ile bir okuma yapar,
günlükte tek `verified` olay bırakır, izin kaldırılınca aynı işi `forbidden` ile reddeder.
