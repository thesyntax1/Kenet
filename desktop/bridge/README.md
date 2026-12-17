# Köprü prototipi · dışa bağlanan istemci

Bu klasör, "Arena sohbeti bu bilgisayardaki Kenet araçlarını kullanabilsin" hedefinin
**istemci yarısıdır**. Uygulama paketine girmez; kurulum, `desktop/stage.mjs` içindeki
açık dosya listesinde yer almadığı için köprü kodu içermez.

**Durum:** prototip ve sınama. Arena tarafında onaylı bir bağlayıcı, kayıt veya uç nokta
yok. Bu kod hiçbir yere bağlanmaz, hiçbir adresi kaydetmez ve kullanıcı çalıştırmadıkça
çalışmaz.

## Ne yapar

- Bilgisayardan **dışarı** doğru uzun yoklamalı (`GET /isler?bekle=…`) istek açar.
- Hiçbir port dinlemez. Kişisel bilgisayarda açılan bir dinleyici, genel adres veya
  tünel yoktur; sınama bunu `/proc/net/tcp` ile ayrıca doğrular.
- Gelen iş yalnızca **açık oturum iznindeki** ve ayrıca **köprüye açık diye seçilmiş**
  bir rotayı adlandırabilir. Yetki
  köprüde değil, çalışan `Core`'dadır: `scope()` ve `fromPanel()` kullanılır, yani
  penceredeki tıklamayla aynı tek kullanımlık makbuz yolu işler.
- Sonuç, isteği veren köprüye `POST /yanit` ile bir kez döner. Günlük, sonuç değeri
  veya argüman saklanmaz; köprü yalnız sayaç tutar.

## Sözleşme

| Uç | Yön | İçerik |
| --- | --- | --- |
| `GET /isler?bekle=<ms>` | bilgisayar → köprü | `204` veya `{id, route}` |
| `POST /yanit` | bilgisayar → köprü | `{id, report}` ya da `{id, error}` |

- Taşıma HTTPS olmalı. Düz HTTP yalnız `127.0.0.1` / `localhost` sınama rölesi için
  kabul edilir; başka bir adres `relay_origin` ile reddedilir.
- `createBridge` çağrısı bir `routes` listesi ister (1–32 benzersiz rota). Oturum izni
  olsa bile listede olmayan rota dışarıdan okunamaz.
- Her iki istek de `Authorization: Bearer <jeton>` taşır. Jeton 32–128 karakter,
  yalnız `A-Z a-z 0-9 _ -`. Yönlendirme izlenmez (`redirect: 'error'`), böylece jeton
  başka bir kaynağa taşınmaz.
- İş kimliği 32 onaltılık karakterdir. Aynı kimlik yeniden gelirse **çalıştırılmaz**;
  yanıtı kaybolan bir çağrı ikinci okumaya dönüşmez.
- Hata kodları yalnız yerel kodlardır (`forbidden`, `changed`, `cancelled`, …).
  İstisna metni, sunucu tanımı veya yukarı akış içeriği köprüye geçmez.
- `401` / `403` kalıcı hatadır: köprü durur, yeniden denemez. Ağ hatasında 250 ms'den
  4 s'ye kadar geri çekilir; kayıp yanıt MCP çağrısı olarak tekrarlanmaz.

## Sınırlar

- Bu bir **kimlik doğrulama** değildir: jeton, köprüyü çağıranın kim olduğunu kanıtlamaz,
  yalnız yanlış köprüye veri gitmesini engeller. Arena bağlantısı, kullanıcı onayı ve
  iptal, Arena tarafında onaylı bir akış gerektirir.
- Köprü, penceredeki oturum iznini **paylaşır**. Ayrı bir "uzak izin" yoktur; 15 dakika,
  20 çağrı ve tek kullanımlık işlem kuralları aynen geçerlidir.
- Komut çalıştırma, dosya yazma veya keyfî argüman yoktur. Araçlar boş şema ile çağrılır.
- Windows uygulamasına bağlanmadı. Kurulu `kenet.exe` şu an yalnız özel boru üzerinden
  konuşur ve dış yüzey açmaz; bağlamak ayrı, kullanıcıya görünür bir adımdır.

## Sınama

```bash
node --test desktop/bridge/checks.mjs
```

On sınama: adres/jeton/rota doğrulaması, onaylı rota, köprüye adı verilmemiş rota,
onaysız rota, yeniden gönderilen iş, iznin kaldırılması, yanlış jeton, dinleyici
açılmaması ve gerçek `Core` ile uçtan uca makbuz. Röle yalnız `127.0.0.1` üzerinde, rastgele portta ve süreç içi açılır.

Bu dosya `node:crypto` ve `node:http` dışında bir şey yüklemez. `Core` sınaması depo
bağımlılıkları (zod) varsa çalışır; masaüstü CI işi bunları kurmadığı için orada
atlanır. `/proc/net/tcp` denetimi de yalnız Linux'ta çalışır. Böylece Linux'ta
bağımlılıklarla **10/10**, Windows işçisinde **8/8 + 2 atlanan** görünür.

## Kendi elinle prova

```bash
node desktop/bridge/simulate.mjs
```

Gerçek `Core`, gerçek örnek profiller ve yalnız `127.0.0.1` üzerindeki sentetik röle ile
tek okuma yapar: tarama, izin, iş, sonuç, günlükte tek `verified` olay, izin kaldırılınca
`forbidden`. Arena değildir; hiçbir adrese bağlanmaz. Tasarım gerekçeleri:
[karar kaydı](KARAR.md).
