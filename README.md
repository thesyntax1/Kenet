# Kenet · Faz 0 — İzinli bağlantı testi

**v0.2.0 · Türkçe · Node.js 22.17+ · stdio MCP**

Tek bir izinle, bir MCP istemcisi açık tarayıcı sekmesinden yeni bir test kodu isteyip cevabı kopyala-yapıştır olmadan alabilir mi? Kenet sadece bu soruyu sınar. Kod sekiz rastgele rakamdan oluşur. **Bir hesabın giriş kodu değildir.**

```text
MCP istemcisi → stdio aracı → geçici istek → izinli tarayıcı sekmesi
      ↑                           SQLite             ↓ yeni kod
      └──────── doğrulanmış araç yanıtı ←────────────┘
```

Web sunucusu, MCP istemcisi ve stdio aracı **aynı geliştirme makinesinde** çalışır. Tarayıcı başka bir cihazda olabilir. Bu bir masaüstü uygulaması, resmî Arena araç kaydı veya bilgisayara uzaktan erişim sistemi değildir. Sohbeti arka planda başlatmaz. Hesap, tünel, ücretli API veya haricî veri tabanı gerektirmez.

## Önizlemede deneme

1. **15 dakika izin ver** düğmesine bir kez bas. İzin verilmesi tek başına kod üretmez. Ekranda **İzin açık** ve **0 / 20 istek** görünür.
2. Sekmeyi açık bırak. Aktif sohbet turunda aynı geliştirme ortamında komut çalıştırabilen asistan `npm run request` ile MCP aracını çağırabilir. Her seferinde “hazır” yazmana, tekrar tıklamana veya kod göndermene gerek yok. İzin vermek bitmiş bir sohbet turunu yeniden başlatmaz.
3. **Kod eşleşti** yazısını ve istek sayısını kontrol et. Yalnızca son test kodu gösterilir. **Test günlüğü** bu sekmedeki adımları kodu kaydetmeden gösterir.
4. Dilediğinde **İzni kaldır**. Otomatik yanıtlar hemen durur. İptal sunucuya ulaştığında bekleyen istek de kapatılır. Önceden teslim edilmiş bir sonuç geri alınamaz.

**Sınırlar:** Bir açık izin, bir eşzamanlı istek, izin başına en çok 20 deneme ve 15 dakika. Süre yoklamayla uzamaz. Bir istek 10 saniyede tamamlanmazsa başarısız olur. Sekme kapanır, yenilenir veya uykuya geçerse izin saklanmaz; son bağlantıdan itibaren 12 saniye yoklama gelmezse sunucu da izni düşürür. İzin veya bağlantı hatasında eski bir kod başarı diye döndürülmez.

## Bilgisayarda bağımsız deneme

Node.js 22.17 veya daha yenisi ve npm gerekir. Kaynak klasöründeki ilk terminalde:

```sh
npm ci --ignore-scripts --no-fund --no-audit
npm test
npm start
```

İlk komut paketleri indirir. Sonraki çalıştırmalar çevrimdışı yapılabilir. Aynı bilgisayarda `http://127.0.0.1:4318` adresini aç, izin ver ve aynı klasördeki ikinci terminalde iki kez çalıştır:

```sh
npm run request
npm run request
```

Her başarılı çalıştırma `tool: kenet_test_kodu_iste`, sıralı `sequence` ve sekiz basamaklı `code` içeren JSON verir. İzni kaldırıp bir daha dene. Başarıda çıkış kodu `0`, kapalı izin (`closed`), sınır (`limit`), çakışma (`busy`) veya doğrulanamayan istekte `2`, beklenmedik istemci hatasında `1` olur. Sunucuyu Ctrl+C ile durdur.

Yerel kurulum bu önizlemeye veya sohbete bağlanmaz. Varsayılan sunucu yalnızca geri döngü adresini dinler. `node server.mjs --preview` yalnızca yalıtılmış, tek kullanıcılı geliştirme önizlemesinde kullanılmalıdır. Denemeyi genel internete açma. `PORT` dinleme portunu, `KENET_DATA` özel veri klasörünü seçer; sunucu ve istemci aynı klasörü kullanmalıdır.

### Tek seferlik mod (v0.1 akışı)

**Tek seferlik test** bağlantısı veya `/tek` adresi eski deneyi açar. Bu kez **Testi başlat** dendiğinde kodu önce tarayıcı üretir. İkinci terminalde `npm run read` ile `kenet_test_kodunu_oku` bir kez okur. **Sohbetsiz dene** dersen o tek okumayı sunucudaki yerel test istemcisi kullanır. Bu mod diğer sekmeye otomatik istek gönderemez. Tek seferlik testin yenileme bilgisi en çok 15 dakika o sekmenin `sessionStorage` alanında tutulabilir; **izinli mod bunu kullanmaz**.

## Doğrulama ve güven sınırı

- `site/link.js` sadece düğmeye basılınca bellekte 192 bitlik bir bilet oluşturur. Biletin özeti ve sabit bitiş zamanı sunucuda tutulur. Aynı süre içinde eski izin isteğinin tekrarı iptal edilen izni açmaz. Yeniden başlatılan sunucu önceki izni devralmaz.
- `src/link.mjs` her stdio çağrısına yeni bir 128 bitlik istek kimliği verir. Sekme bu kimliği görünce Web Crypto ile yeni bir sayı üretir. Araç kodu en fazla bir kez alır ve SQLite’daki açık değeri siler. Sekme bağımsız hesapladığı `SHA-256(kenet:2:<bilet özeti>:<istek kimliği>:<kod>)` ile doğrulamaya katılır.
- `src/client.mjs` araç listesini, çıktı biçimini ve istekle ilişkisini kontrol eder. Ancak **istemcinin fiilen aldığı koddan** doğrulanan alındı kaydıyla `matched` durumuna geçilir. Yalnızca tarayıcı onayı yeterli değildir. Zaman aşımı, uyuşmazlık veya iptal başarı üretmez.
- `src/reader.mjs` her çalıştırmada yalnızca bir parametresiz araç sunar. `npm run mcp:request` ve `npm run mcp` düşük seviyeli stdio sunucularıdır; tek başlarına istemci alındısı yazmazlar. Tam deney için `request` veya `read` kullan.
- `src/http.mjs` izinli modda yalnızca `allow`, `poll`, `answer`, `confirm`, `revoke` POST eylemlerini kabul eder. Kodu HTTP ile geri okuma, isteği web üzerinden başlatma, komut, URL, dosya yolu veya serbest metin gönderme yolu yoktur. Tarayıcıdaki günlük rakamları tutmaz; CLI çıktısı ise deney gereği kodu içerir.
- Varsayılan veri dosyası `.kenet/trial.sqlite`. Kod geçici olarak açık test verisidir. Geçersiz kayıtlar işlem sırasında ve sunucu açıkken 5 saniye aralıkla temizlenir. Tekrarı önleyen bilet özetleri izin süresinin sonuna kadar kalabilir. İşlemler kapalıyken dosya diskte kalabilir. Yerel temizleme için tüm süreçleri kapattıktan sonra yalnızca bu deneye ait veri klasörünü kaldırabilirsin.
- Bu bilet ve özetler **kullanıcı kimlik doğrulaması değildir**. Deney sunucusuna erişebilen başka biri kendi test sekmesini açabilir; aynı ortamda komut çalıştırabilen biri deneme verisine erişebilir. Gerçek hesap, parola, erişim anahtarı, doğrulama kodu veya hassas veri kullanma.

## Testler ve kaynak paketi

`npm test` geçici klasörlerde HTTP, SQLite ve gerçek stdio MCP işlemlerini sınar. `test/link.test.mjs` izinli modu, `test/probe.test.mjs` tek okumayı kapsar. Zaman sınırları ayrıca denetimli saatle denenir. Tarayıcıda kontrol için iki ayrı sekme aç: ilkine izin verince diğeri devralamamalı, iki istek aynı izinle sonuçlanmalı ve iptalden sonra yeni istek reddedilmelidir.

İsteğe bağlı `python3 scripts/pack.py` (Python 3.8+) sabit dosya listesinden `kenet-faz0.zip` üretir. Sunucu başlarken bu dosya varsa **Kaynak kodu** düğmesi görünür. Arşiv çalışma verilerini, bağımlılık klasörünü ve ortam ayarlarını içermez. Arayüzdeki yerel Manrope, Space Grotesk ve IBM Plex Mono fontlarının lisansları `site/fonts/` içindedir.

**Sonraki karar:** Bu kanıt mevcut Arena Agent’a haricî MCP eklenebildiğini göstermez. Gerçek hesaplardan önce, kullanıcıya ait bir MCP sunucusunun veya masaüstü istemcisinin resmî olarak nasıl kaydedilip yetkilendirilebildiği doğrulanmalıdır.
