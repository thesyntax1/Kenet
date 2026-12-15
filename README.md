# Kenet · Faz 0 — İzinli araç keşfi

**v0.3.0 · Türkçe · Node.js 22.17+ · stdio MCP**

Kenet üç küçük deneme aracını tarayıcı sekmesinde çalıştırır. Kullanıcı hangilerine izin vereceğini seçer. MCP istemcisi önce canlı listeyi alır, sonra yalnızca o listedeki bir aracı çağırabilir. Kullanıcının sonucu kopyalaması gerekmez.

| Deneme aracı | MCP adı | Kısa seçim | Sekmenin ürettiği sonuç |
| --- | --- | --- | --- |
| Test kodu | `kenet_test_kodu_iste` | `kod` | Baştaki sıfırları koruyan 8 rakamlı metin |
| Rastgele renk | `kenet_renk_uret` | `renk` | `#RRGGBB` biçiminde HEX renk |
| Zar at | `kenet_zar_at` | `zar` | 1–6 arası tam sayı |

Tüm sonuçlar sentetiktir. Hesap, ekran, pano, dosya veya giriş kodu okunmaz. Bu bir masaüstü uygulaması veya Arena’ya kalıcı MCP kaydı değildir. Tarayıcı farklı bir cihazda olabilir; HTTP sunucusu, SQLite, stdio sunucusu ve istemci **aynı geliştirme makinesindedir**. Dış servis, model API’si veya tünel gerekmez.

## Önizlemede deneme

1. **Araç keşfi** ekranında istediğin kartları işaretle. En az bir araç seç. İşaretler tek başına izin vermez.
2. **15 dakika izin ver** düğmesine bir kez bas ve sekmeyi açık bırak. Bu adım bir sonuç üretmez. Ekran kapalı araçları **İzin yok** diye gösterir.
3. Aktif sohbet turunda aynı ortamda komut çalıştırabilen asistan `npm run tools` ile listeyi alabilir. İstemci listeyi doğruladığında sekmedeki bağlantı çizgisi tamamlanır. Listeleme ve arama istek hakkı kullanmaz.
4. Asistan seçili bir aracı çağırdığında sekme yeni bir sonuç üretir. Karttaki **yeşil onay**, istemcinin aynı sonucu aldığını gösterir. Her kartın yalnızca son sonucu gösterilir. Rakamları veya renk değerini sohbete taşıman gerekmez.
5. **İzni kaldır** sonuçları kartlardan temizler. Başka araçlara izin vermek için yeni bir seçim yapıp tekrar onayla. Önceden teslim edilmiş bir sonuç geri alınamaz.

İzin, sohbeti kendiliğinden başlatmaz. Web sayfasında aracı çalıştıran veya sonucu geri okuyan bir HTTP uç noktası yoktur. MCP isteğini ayrı bir istemcinin başlatması gerekir.

## Bilgisayarda bağımsız deneme

Node.js 22.17 veya daha yenisi ve npm gerekir. Kaynak klasöründe:

```sh
npm ci --ignore-scripts --no-fund --no-audit
npm test
npm start
```

İlk komut bağımlılıkları indirir. Sonraki çalıştırmalar çevrimdışı yapılabilir. `http://127.0.0.1:4318` adresini aynı bilgisayarda aç. Örnek olarak yalnızca **Test kodu** ve **Rastgele renk** seçili kalsın. İzin verdikten sonra aynı klasörde ikinci bir terminalde:

```sh
npm run tools                       # İki izinli aracı listele
npm run tools -- renk               # Sadece ara, çalıştırma
npm run request -- renk             # HEX renk üret
npm run request -- kod              # Yeni test kodu iste
npm run request -- zar              # forbidden: seçimde yok, hak kullanılmaz
npm run request -- kenet_renk_uret  # Tam MCP adı da kabul edilir
```

`npm run tools -- --watch` tek bir stdio bağlantısını açık tutar. İzni kaldırıp yalnızca **Zar at** için yeni izin ver. MCP liste değişikliği bildirimleriyle önce boş, ardından yalnızca zar aracının olduğu liste görünür. İzleyici kendiliğinden araç çağırmaz. Ctrl+C ile kapatılır.

- Argümansız `npm run request` v0.2 uyumluluğu için **sadece test kodunu** ister. İzni yoksa başka bir aracı seçmez.
- `tools` kısmi arama yapabilir. `request` yalnızca tam ad, başlık veya tanımlı kısa ifadeleri kabul eder. Örneğin `renk üret` ve `zar at` geçerlidir. Belirsiz veya tanımsız bir ifade işlem başlatmaz. Bu bir serbest metin yapay zekâ sınıflandırıcısı değildir.
- Başarılı çağrı JSON olarak `tool`, `sequence` ve tek bir sonuç alanı (`code`, `color` veya `dice`) döndürür. Çıkış kodu başarıda `0`, reddedilen/başarısız istekte `2`, beklenmedik istemci hatasında `1` olur. Örnek nedenler: `closed`, `forbidden`, `changed`, `busy`, `limit`, `timeout`, `mismatch`.
- `npm run mcp:request` yalnızca düşük seviyeli katalog sunucusudur. Tek başına istemci alındılarını yazmaz. Tam deney için `tools` ve `request` kullan.

Yerel kurulum sohbete bağlanmaz. Varsayılan sunucu yalnızca geri döngü adresini dinler. `node server.mjs --preview` yalnızca yalıtılmış, tek kullanıcılı geliştirme önizlemesi içindir. Genel internete açma. `PORT` dinleme portunu, `KENET_DATA` özel veri klasörünü seçer. Sunucu ve istemci aynı klasörü kullanmalıdır.

### Tek seferlik mod (v0.1)

**Tek seferlik test** bağlantısı veya `/tek` eski akışı açar. **Testi başlat** ile örneği bu kez önce tarayıcı üretir. `npm run read`, `kenet_test_kodunu_oku` ile tek okuma hakkını kullanır. **Sohbetsiz dene** de bu hakkı tüketir. Bu ayrı süreç izinli katalogdan araç çağıramaz. Bu modun yenileme bilgisi 15 dakikaya kadar `sessionStorage` alanında tutulabilir; **izinli katalog bunu kullanmaz**.

## Doğrulama ve güven sınırı

```text
Tarayıcı  ── seçili araçlar + sekme bileti ──>  HTTP / SQLite
                                                       ↕ kapsam kontrolü
İstemci   ── tools/list → tam eşleşme → tools/call ──> stdio MCP
Tarayıcı  <── yoklama: yalnızca araç kimliği + istek kimliği
Tarayıcı  ── yeni örnek → doğrulama özeti ──> MCP ──> istemci alındısı
```

- Bir izin, bir eşzamanlı istek, en fazla **15 dakika** ve **toplam 20 deneme**. İstek süresi 10 saniye. Son sekme bağlantısından 12 saniye sonra izin düşer. Yoklama izin süresini uzatmaz; listeleme sekmeyi canlı tutmaz. Sayfa ve sunucu yeniden başlatıldığında yeni izin gerekir.
- `src/reader.mjs` SDK’nın `tools/list` yanıtını güncel izinle filtreler. Stdio bağlantısı açıkken izin değişirse `notifications/tools/list_changed` gönderir. `src/client.mjs` önbelleğe güvenmeden listeyi yeniden alır. Liste alındısı sonuç alındısından ayrıdır.
- `src/link.mjs` isteği başlatırken iznin sürümünü, seçili aracı, çakışmayı ve kotayı aynı SQLite işlemi içinde tekrar kontrol eder. Önceki izne ait bir seçim yeni sekmeye taşınamaz. Sekme 192 bitlik bilet, her istek 128 bitlik benzersiz bir kimlik kullanır. Sunucuda biletin özeti tutulur.
- `site/choices.js` sadece izinli bir istekte Web Crypto ile örnek üretir. `site/samples.js` üç izinli türü ve SHA-256 özet girdisini tanımlar. Başka bir araca ait alan veya yanlış tür kabul edilmez. Sunucu örneği bir kez alıp açık değeri siler. `matched` için sekmenin özeti ve **gerçekte teslim edilen MCP çıktısından** doğrulanan istemci alındısı gerekir.
- HTTP tarafında izinli mod için yalnızca `allow`, `poll`, `answer`, `confirm`, `revoke` POST eylemleri vardır. Genel komut, ağ adresi, dosya yolu, eklenti veya serbest metin girdisi yoktur. Eski istemcide araç listesi verilmezse izin yalnızca test koduyla sınırlıdır.
- Varsayılan veri dosyası `.kenet/trial.sqlite`. Deneme verisi geçici olarak açık biçimde saklanır. Geçersiz kayıtlar işlemlerde ve sunucu açıkken 5 saniye aralıkla temizlenir. Tekrarı önleyen bilet özetleri izin süresinin sonuna kadar kalabilir. İşlemler kapalıyken dosya diskte kalabilir. Tüm süreçleri durdurduktan sonra yalnızca deneye ait veri klasörünü kaldırabilirsin.
- Bu kontroller **kullanıcı kimlik doğrulaması değildir**. Deneme sunucusuna erişebilen biri kendi sekmesini açabilir. Aynı makinede komut çalıştırabilen biri test verisine erişebilir. Kart günlüğü sonuçları saklamaz; CLI çıktısı ise sonucu içerir. Gerçek sırlar, kimlik bilgileri veya kişisel verilerle kullanma.

## Test ve kaynak paketi

`npm test` geçici klasörlerde gerçek HTTP, SQLite ve stdio MCP işlemleriyle çalışır. `test/catalog.test.mjs` izinli keşfi, araç seçimini, canlı liste değişimini ve eski sürümden geçişi; `test/link.test.mjs` tek iznin yaşam döngüsünü; `test/probe.test.mjs` tek okumayı kapsar.

İsteğe bağlı `python3 scripts/pack.py` (Python 3.8+) sabit bir kaynak listesinden `kenet-faz0.zip` üretir. Sunucu başlarken bu dosya varsa **Kaynak kodu** düğmesi görünür. Arşiv çalışma verilerini, yüklü bağımlılıkları ve ortam ayarlarını içermez. Yerel fontların lisansları `site/fonts/` içindedir.

**Sonraki karar:** Bu deney mevcut Arena Agent’a haricî MCP kaydı yapılabildiğini göstermez. Gerçek hesaplardan önce kullanıcıya ait bir sunucunun resmî olarak kaydedilip yetkilendirilebildiği doğrulanmalıdır.
