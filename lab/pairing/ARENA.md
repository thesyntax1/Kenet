# Arena’ya soru · Gönderilmedi

**Ne soruyoruz?** Bu sohbet, bilgisayarında tek seferlik izin verdiğin bir işlemi başlatıp sonucunu sen kopyalamadan alabilir mi?

[Arena kullanım koşulları §16.4](https://help.arena.ai/articles/5629909088-terms-of-use) genel sorular için `privacy@arena.ai` adresini veriyor. Bu adresin bağlantı başvurularını aldığı doğrulanmadı. Metin doğru ekibe yönlendirme de istiyor. Depo, hesap, anahtar, ekran görüntüsü veya günlük eklemeye gerek yok.

[İzin provası panelinde](README.md) **Taslağı gör** ile metni inceleyebilir, **E-postada aç** ile bir ileti oluşturabilirsin. E-posta uygulaman açılmazsa **Metni kopyala** ile gövdeyi al. Panel iletiyi göndermez; gönderip göndermemek sana kalmış.

**Subject:** Custom MCP connectors for Agent Mode on the Arena website

```text
Hi Arena team,

Can an active chat in Agent Mode on the Arena website call a user-hosted,
authenticated MCP server? If connectors need approval, how can a developer
apply?

I'd like to test one user-approved read of synthetic data from a desktop
app that only makes outbound connections. The result should return to the
same chat without automating the UI, accessing browser cookies or using a
separate model API.

Is this supported? Could you share the docs for pairing, setting and
revoking permissions, and returning results, or point me to the right team?

Thanks!
```

## İstemci yarısı hazır

[Köprü prototipi](../../desktop/bridge/README.md) aynı sorunun bilgisayar tarafını sınıyor: dışarı doğru uzun yoklama, HTTPS, oturumluk jeton, aynı anda tek iş, sonucun 32 karakterlik iş kimliğiyle bir kez dönmesi, yerel dinleyici yok. Yani Arena tarafında onaylı bir uç nokta ve kayıt akışı açılırsa, bu istemci o akışa bağlanabilir. Prototip hiçbir yere bağlanmıyor ve kurulum paketine girmiyor; jeton kimlik doğrulaması değil.

## Yanıtta ne arıyoruz?

- **Web Agent:** Kendi MCP sunucunu ekleme yöntemi veya onaylı bağlantı için resmî başvuru yolu. Ayrı bir API istemcisi aynı sohbet değil.
- **İzin:** Bilgisayarda dışarıya port açmadan doğru cihazı ve hesabı eşleştirme, işlemi sınırlandırma ve izni geri alma yöntemi.
- **Dönüş:** Sonucun kopyalanmadan isteği yapan açık sohbete ulaşacağı desteklenen arayüz.

Başvuru yolunun bulunması, erişim verildiği anlamına gelmez. [Yerel provadan](README.md) farklı olarak cihazlar arasındaki ilk sentetik deneme için ayrıca izin gerekir.
