# Arena’ya soru · Gönderime hazır

Kullanıcı 17 Aralık 2026’da göndermeyi onayladı. Asistanın e-posta veya Yardım Merkezi
formuna erişimi yok; gönderimi kullanıcı kendi hesabından yapar. Aşağıdaki metin
kopyalanıp yapıştırılacak biçimde hazır.

## Nereye gönderilir

17 Aralık 2026 kontrolü: Yardım Merkezi’nde genel soru için görünür bir iletişim düğmesi
ya da form yok. Hata bildirimi için verilen Google Formu yalnız teknik hata kaydı içindir;
genel soru için kullanılmamalı.

1. **E-posta (önerilen):** Kullanım koşulları §16.4’te genel sorular için verilen
   `privacy@arena.ai`. Konu: “Custom MCP server support in Agent Mode”. Metnin sonuna
   “Please route this to the Agent Mode / Connectors team.” satırı eklenir.
2. **Yardım Merkezi düğmesi (varsa):** <https://help.arena.ai/> sayfasında sağ altta
   mesaj düğmesi varsa (reklam engelleyici kapalı, gizli pencere) aynı metin oradan
   gönderilebilir. Görünmüyorsa 1. adım geçerli.
3. **Ürün içi geri bildirim:** Agent Mode’da bir yanıtın altındaki geri bildirim
   düğmesi. Kısa not için uygun, ayrıntılı yanıt için değil.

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

Please route this to the Agent Mode / Connectors team.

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
