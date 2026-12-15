# Kenet · Faz 0 — İzinli araçlar ve kesinti testi

**v0.4.0 · Türkçe · Node.js 22.17+ · stdio MCP**

Kenet üç küçük deneme aracını izin verdiğin tarayıcı sekmesinde çalıştırır. MCP istemcisi seçtiğin araçları keşfeder, çağırır ve sonuçları doğrular. Sonuçları kopyalaman gerekmez. v0.4’te kısa bir kesinti olduğunda sekme **aracı yeniden çalıştırmadan önceki isteğin durumunu kontrol eder**.

| Deneme aracı | MCP adı | Kısa seçim | Sekmede üretilen sonuç |
| --- | --- | --- | --- |
| Test kodu | `kenet_test_kodu_iste` | `kod` | Baştaki sıfırları koruyan 8 rakamlı metin |
| Rastgele renk | `kenet_renk_uret` | `renk` | `#RRGGBB` biçiminde HEX renk |
| Zar at | `kenet_zar_at` | `zar` | 1–6 arası tam sayı |

Sonuçlar sentetiktir. Hesap, ekran, pano, dosya veya giriş kodu okunmaz. Bu bir masaüstü uygulaması veya Arena’ya kalıcı MCP kaydı değildir. Tarayıcı farklı bir cihazda olabilir; HTTP sunucusu, SQLite, stdio sunucusu ve istemci **aynı geliştirme makinesindedir**. Dış servis, model API’si veya tünel gerekmez.

## Önizlemede kesinti deneyi

1. Asistanın aynı geliştirme ortamında **tek seferlik dinleyiciyi** açmasını bekle. Dinleyici yalnızca bir sonraki yeni izni bekler. Açık bir izne kendiliğinden bağlanmaz.
2. **Araç keşfi** ekranında en az bir kart seç. **Kesinti testi** anahtarını aç. Bu seçenek varsayılan olarak kapalıdır.
3. **15 dakika izin ver** düğmesine bir kez bas. Sekmeyi açık tut. Dinleyici `--all` ile başlatıldıysa yalnızca izin verdiğin araçları sırayla birer kez çağırır.
4. İlk onay sunucuya ulaştığında sekme gelen HTTP yanıtını bilerek yok sayar. İnterneti kapatman gerekmez. Turuncu **Kontrol ediliyor** aşamasından sonra sekme aynı isteğin durumunu sunucudan öğrenir. **Yeşil kart** için MCP istemcisinin de o sonucu alıp doğrulaması gerekir.
5. **Test günlüğü** son bağlantıyı, kaç isteğin doğrulandığını ve kaç kez yeniden bağlantı kurulduğunu gösterir. Örneğin iki araçta beklenen sonuç `2 / 20 istek`, `2 / 2` doğrulama ve `1` toparlanmadır. Başka bir işlem gerekmediğinde **İzni kaldır**. Kartlardaki sonuçlar silinir; önceden teslim edilmiş bir sonuç geri alınamaz.

İzin tek başına bir işlem başlatmaz, sohbeti uyandırmaz veya arka plan servisi kurmaz. Dinleyici ya da ayrı bir MCP istemcisi çalışmıyorsa sekme yalnızca istek bekler.

## Bilgisayarda bağımsız deneme

Node.js 22.17 veya daha yenisi ve npm gerekir. Kaynak klasöründe ilk terminalde:

```sh
npm ci --ignore-scripts --no-fund --no-audit
npm test
npm start
```

İlk komut bağımlılıkları indirir. Sonraki çalıştırmalar çevrimdışı yapılabilir. `http://127.0.0.1:4318` adresini aynı bilgisayarda aç. **İzin henüz kapalıyken** ikinci terminalde aynı klasörden çalıştır:

```sh
npm run listen -- --all
```

“Yeni izin bekleniyor” mesajından sonra yukarıdaki adımları izle. Tek bir araç için bunun yerine `npm run listen -- renk` kullanabilirsin. İzinli listede renk yoksa deneme `forbidden` ile biter, başka bir araç seçilmez. Bekleme süresi en fazla **4 dakika**. Dinleyici ilk hata, iptal, izin değişimi veya işin tamamlanmasıyla kapanır. `Ctrl+C` ile durdurulabilir. Dinleyicinin kapanması sekmenin iznini kaldırmaz.

### İzin açıkken tek tek çağırma

Örnek: yalnızca **Test kodu** ve **Rastgele renk** seçiliyken izin ver.

```sh
npm run tools                       # İki izinli aracı listele
npm run tools -- renk               # Ara, çalıştırma
npm run request -- renk             # Yeni HEX renk üret
npm run request -- kod              # Yeni test kodu iste
npm run request -- zar              # forbidden: seçimde yok, hak kullanılmaz
npm run request -- kenet_renk_uret  # Tam MCP adı da geçerli
npm run status                      # Yerel bağlantı ve son işlemin durumu
```

- `npm run tools -- --watch` tek stdio bağlantısında liste değişimlerini izler; araç çağırmaz. İzni kaldırıp yalnızca **Zar at** için izin verdiğinde önce boş, sonra tek araçlı liste görünür.
- `tools` kısmi arama yapabilir. `request` ile `listen` yalnızca tam ad, başlık veya tanımlı kısa ifadeleri kabul eder. `renk üret` ve `zar at` geçerlidir. Bu bir serbest metin yapay zekâ sınıflandırıcısı değildir. Argümansız `npm run request`, v0.2 uyumluluğu için sadece test kodunu ister.
- Başarılı istek JSON olarak `tool`, `sequence` ve tek bir sonuç alanı (`code`, `color` veya `dice`) döndürür. `listen` sonuçları `results` dizisinde verir; hata olursa yalnızca o ana kadar doğrulanan sonuçlar korunur. Çıkış kodları: başarı `0`, beklenen ret veya başarısız işlem `2`, beklenmedik hata `1`.
- Yerel kurulum bu sohbete bağlanmaz. Varsayılan sunucu yalnızca geri döngü adresini dinler. `node server.mjs --preview` sadece yalıtılmış, tek kullanıcılı geliştirme önizlemesi içindir. Genel internete açma. `PORT` dinleme portunu, `KENET_DATA` özel veri klasörünü seçer. Tüm süreçler aynı klasörü kullanmalıdır.

### Belirsiz sonucu sorgulama ve tekrar koruması

Her normal `request` komutu **yeni bir işlem** demektir. Bağlantı koptuysa komutu körlemesine yeniden çalıştırma. İsteği bir betikten yönetiyorsan her yeni işlem için rastgele bir kimlik seç (`0–9`, `a–f`, 32 karakter). Aşağıdaki sabit kimlik yalnızca örnektir:

```sh
npm run request -- --id 0123456789abcdef0123456789abcdef renk
npm run status -- 0123456789abcdef0123456789abcdef
npm run request -- --id 0123456789abcdef0123456789abcdef renk  # duplicate: tekrar çalışmaz
```

`status` bir MCP çağrısı veya sekme yoklaması yapmaz, izni uzatmaz ve değer döndürmez. `heartbeatMs` sunucunun son geçerli sekme temasından bu yana geçen süredir. `used`, `verified` ve `failed` etkin izin toplamlarıdır. `attempt` kimlik verilirse o isteği, verilmezse son isteği gösterir. `null` o izin için kayıt bulunmadığını söyler; işlemin hiç çalışmadığının kanıtı değildir.

| `attempt.stage` | Anlamı |
| --- | --- |
| `requested` → `posted` | Sekmeden yanıt bekleniyor → sekme yanıtı ulaştı |
| `checking` → `confirmed` | Özet kontrolü → sekmenin özeti eşleşti; **istemci alındısı henüz yok** |
| `matched` | Çıktıyı alan istemci de doğruladı. Değer tekrar okunamaz. |
| `failed` | Süre doldu, istemci iptal etti veya özet eşleşmedi. Başarı kaydedilmedi. |

Kapalı bağlantıda `reason` en son bilinen kapanma durumudur: `revoked` (kapatma isteği, sayfadan ayrılma dahil), `heartbeat` (12 saniye temas yok), `expired` (izin süresi), `shutdown` veya `restart`. Bu bilgi bağlantının neden koptuğunu kesin olarak teşhis etmez. `null` kayıt yok demektir.

### Tek seferlik mod (v0.1)

**Tek seferlik test** bağlantısı veya `/tek` eski akışı açar. **Testi başlat** ile örneği bu kez önce tarayıcı üretir. `npm run read`, `kenet_test_kodunu_oku` ile tek okuma hakkını kullanır. **Sohbetsiz dene** de bu hakkı tüketir. Bu ayrı süreç izinli katalogdan araç çağıramaz. Yenileme bilgisi en fazla 15 dakika `sessionStorage` alanında tutulabilir; **izinli mod bunu kullanmaz**.

## Güvenilirlik ve güven sınırı

```text
Tarayıcı ── seçili araçlar + sekme bileti ──> HTTP / SQLite
                                                      ↕ izin ve işlem denetimi
İstemci  ── tools/list → tam eşleşme → tools/call ──> stdio MCP
Tarayıcı ── yeni örnek → doğrulama özeti ──> MCP ──> istemci alındısı
Kesinti  ── aynı biletle durum sorgusu ──> aynı istek veya dur
```

- Tek izin, tek eşzamanlı istek, en fazla **15 dakika / toplam 20 deneme**. İstek süresi **10 saniye**. Son sekme bağlantısından **12 saniye** sonra izin düşer. İzin kaldırılırsa, sayfa yenilenirse veya sunucu yeniden başlatılırsa yeni izin gerekir.
- `site/session.js` geçici ağ hatasında artan aralıklarla en fazla altı durum sorgusu yapar. İzni tekrar açmaz. Sunucu hâlâ aynı araç, sıra ve istek kimliği için yanıt veya özet bekliyorsa **aynı veriyi** bir kez daha iletebilir. Yeni örnek üretmez; 10 saniyelik süreyi uzatmaz. Geçersiz cevap ve erişim reddinde durur. Kesinti testi tek bir yanıt kaybını canlandırır, sürekli ağ bağlantısı garantisi vermez.
- `src/reader.mjs` gerçek `tools/list` yanıtını güncel izinle filtreler ve `notifications/tools/list_changed` gönderir. `src/client.mjs` önbelleği yeniler; dinleyici arada kaçırılmış bir iznin yerine başka bir izni kullanmaz. Liste alındısı, sonuç alındısı değildir. `npm run mcp:request` düşük seviyeli sunucudur; tek başına istemci alındısı yazmaz.
- `src/link.mjs` iznin sürümünü, aracı, çakışmayı, kotayı ve işlem kimliğini aynı SQLite işlemi içinde denetler. `src/journal.mjs` her denemenin durumunu kaydeder, sonucu saklamaz. İki dinleyici aynı izindeki aynı araç için ortak bir işlem kimliği kullanır. Kullanılmış kimliklerin özetleri ilk iznin bitiş süresine kadar yeni izinlerde de engellenir. Bu, sınırlı süreli tekrar korumasıdır; farklı kimlikler, farklı veri klasörleri veya gerçek dış servisler için tek çalıştırma garantisi değildir.
- HTTP tarafında izinli mod için yalnızca `allow`, `poll`, `answer`, `confirm`, `revoke` POST eylemleri vardır. İstek başlatma, sonuç okuma, alındı yazma ve işlem defterini sorgulama HTTP’ye açık değildir. Serbest komut, hedef URL, dosya yolu veya eklenti girdisi yoktur.
- Sekme 192 bitlik bilet, sunucu her istek için 128 bitlik ayrı bir kimlik kullanır. Örnekler `site/choices.js` içinde Web Crypto ile üretilir. `site/samples.js` geçerli türleri ve SHA-256 özet girdisini tanımlar. Örnek SQLite’ta geçici olarak açık biçimde tutulur, MCP sunucusunca tek seferde alınırken silinir. `matched` için hem sekme özeti hem gerçekte teslim edilen çıktıdan doğrulanan istemci alındısı gerekir.
- Varsayılan dosya `.kenet/trial.sqlite`. İzin kapanınca denemelerin araç ve aşama bilgileri silinir. Bilet ve işlem özeti ile sınırlı kapanma bilgisi geçici olarak kalabilir. Süresi geçen kayıtlar işlemlerde ve sunucu açıkken beş saniye aralıkla temizlenir. Süreçler kapalıyken dosya diskte kalabilir. Tüm süreçleri durdurduktan sonra yalnızca deneye ait klasörü kaldırabilirsin.
- Bu kontroller **kullanıcı kimlik doğrulaması değildir**. Deneme sunucusuna erişebilen biri kendi sekmesini açabilir. Aynı makinede komut çalıştırabilen biri test verisine erişebilir. Kart günlüğü sonuçları saklamaz, CLI çıktısı sonucu içerir. Gerçek sırlar, kimlik bilgileri veya kişisel verilerle kullanma.

## Test ve kaynak paketi

`npm test` geçici klasörlerde HTTP, SQLite ve gerçek stdio MCP süreçlerini çalıştırır. `test/recovery.test.mjs` tarayıcı akışını yazma öncesi ve sonrası kesintilerle; `test/listener.test.mjs` tek seferlik dinleyiciyi, işlem kimliklerini ve alındıları sınar. Diğer testler izinli keşfi, izin ömrünü ve eski tek okumayı kapsar.

İsteğe bağlı `python3 scripts/pack.py` (Python 3.8+) sabit bir kaynak listesinden `kenet-faz0.zip` üretir. Sunucu başlarken dosya varsa **Kaynak kodu** düğmesi görünür. Arşiv çalışma verilerini, yüklü bağımlılıkları ve ortam ayarlarını içermez. Yerel fontların lisansları `site/fonts/` içindedir.

**Sonraki karar:** Gerçek hesaplardan önce mevcut Arena Agent’ın kullanıcıya ait bir araç sunucusuna resmî ve yetkilendirilmiş bağlantı yolu olup olmadığı doğrulanmalıdır. Bu deney böyle bir kaydın yapılabildiğini göstermez.
