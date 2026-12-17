# Arena’ya soru · Gönderime hazır

Kullanıcı 17 Aralık 2026’da göndermeyi onayladı. Asistanın e-posta veya Yardım Merkezi
formuna erişimi yok; gönderimi kullanıcı kendi hesabından yapar. Aşağıdaki metin
kopyalanıp yapıştırılacak biçimde hazır.

## Nereye gönderilir

1. **Yardım Merkezi (önerilen):** <https://help.arena.ai/> → sağ alttaki mesaj/iletişim
   düğmesi → yeni konuşma → konu **Other** → metni yapıştır → kendi e-posta adresinle
   gönder. Yanıt aynı sohbete ve e-postaya düşer.
2. **E-posta (yedek):** Kullanım koşulları §16.4’te genel sorular için verilen
   `privacy@arena.ai`. Bağlantı başvurularını aldığı doğrulanmadı; konu satırına
   “Custom MCP server in Agent Mode” yaz ve metni aynen gönder.
3. **Ürün içi geri bildirim:** Agent Mode’da bir yanıtın altındaki geri bildirim
   düğmesi. Kısa soru için uygun, ayrıntılı yanıt için değil.

Depo bağlantısı, anahtar, ekran görüntüsü veya günlük **ekleme**; soru bunlar olmadan
anlaşılır. Herkese açık bir geliştirici başvuru kanalı bulunamadı (17 Aralık 2026).

## Konu

```text
Custom MCP server support in Agent Mode
```

## Gönderilecek metin

```text
Hi Arena team,

I'm building a small Windows desktop app that exposes a few read-only local MCP
tools. It only makes outbound connections, never opens a port, and needs a click
in its own window before any single tool call. Each result is bound to one
operation and one session; nothing is stored on a server.

Question: can an active Agent Mode chat on the Arena website call a user-hosted
MCP server? If connectors need approval, is there a developer application or a
waitlist I can join?

I'd also like to know:
- how a tool result is returned to the same open chat, and
- how a user revokes access, and what the agent sees after revocation.

No access to anyone's account is needed for a first test; I would start with
synthetic data on my own machine.

Thanks!
```

## Yanıtta ne arıyoruz

- **Web Agent:** Kendi MCP sunucunu ekleme yöntemi veya onaylı bağlantı için resmî
  başvuru yolu. Ayrı bir API istemcisi aynı sohbet değil.
- **İzin:** Bilgisayarda dışarıya port açmadan doğru cihazı ve hesabı eşleştirme,
  işlemi sınırlandırma ve izni geri alma yöntemi.
- **Dönüş:** Sonucun kopyalanmadan isteği yapan açık sohbete ulaşacağı desteklenen
  arayüz.

Başvuru yolunun bulunması erişim verildiği anlamına gelmez. Cihazlar arasındaki ilk
sentetik deneme için ayrıca izin gerekir.

## Bizde hazır olan

[Köprü prototipi](../../desktop/bridge/README.md) sorunun bilgisayar tarafını sınıyor:
dışarı doğru uzun yoklama, HTTPS, oturumluk jeton, köprüye açık rota listesi, aynı anda
tek iş, sonucun 32 karakterlik iş kimliğiyle bir kez dönmesi, yerel dinleyici yok.
Prototip hiçbir yere bağlanmıyor ve kurulum paketine girmiyor; jeton kimlik
doğrulaması değil. Tasarım gerekçeleri: [karar kaydı](../../desktop/bridge/KARAR.md).
