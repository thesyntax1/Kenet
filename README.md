# Kenet · Faz 0 — Tek kullanımlık bağlantı deneyi

Sürüm 0.1.0 · Türkçe · Node.js 22.17+ · Yerel stdio MCP

**Soru:** Bir tarayıcıda oluşturulan rastgele sekiz rakam, kopyala-yapıştır yapmadan, aynı test ortamındaki bir MCP istemcisi tarafından bir kez okunabilir mi?

Bu bir masaüstü uygulaması, resmî Arena bağlantısı veya bir bilgisayara uzaktan erişim sistemi değildir. Sadece bir deney sayfası ve tek bir MCP aracı içerir. Kullanıcı hesaplarını bağlamaz. Web sunucusu ile MCP işlemi **aynı makinede** çalışır. Tarayıcı başka bir cihazda olabilir.

## Kullanım

### Arena geliştirme önizlemesinde

1. **Testi başlat** düğmesine bas. Tarayıcı kendi rastgele kodunu üretir. Kimse senden bir giriş kodu veya parola istemez.
2. Kodunu paylaşmadan aynı sohbete **hazır** yaz. Bu sayfa asistanı kendiliğinden uyandırmaz. Asistan aynı geçici geliştirme ortamında `npm run read` komutuyla aracı çağırabiliyorsa sonuçta kodu görür.
3. Asistanın söylediği rakamlar ile ekrandakileri karşılaştır. Sayfa ayrıca MCP istemcisinin aldığı sonuçla kendi kodunun özetlerini karşılaştırır.

**Sohbetsiz dene** alternatif bir yoldur. Onu seçtiğinde tek okumayı önizleme sunucusundaki test istemcisi kullanır; asistan aynı kodu okuyamaz. Yeniden denemek için **Yeni test** gerekir.

Bu ZIP yalnızca kaynak kodunu içerir; önceki oturum, hiçbir test kodu, tarayıcı kurulumu veya kişisel bilgi taşınmaz. Başka bir ortamda çalıştırılan uygulama burada açık olan sohbetle bağlantılı değildir.

### Bilgisayarında bağımsız deneme (isteğe bağlı)

Node.js 22.17 veya daha yeni bir sürüm ve npm gerekir. Önce kaynak dosyalarını incele. Paketin açıldığı klasörde bir terminalden:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm start
```

İlk komut paketleri npm kayıt defterinden indirir. Tekrar kurulum gerekmeden sonraki çalıştırmalar çevrimdışı yapılabilir. `npm start` varsayılan olarak sadece bu bilgisayardaki `http://127.0.0.1:4318` adresini dinler. O adresi aynı bilgisayarda aç, **Testi başlat**'a bas ve aynı klasördeki ikinci terminalde çalıştır:

```sh
npm run read
```

Beklenen çıktı bir araç adı ve tarayıcının ürettiği sekiz rakamdır. İkinci çağrı `Bekleyen geçerli test yok` yanıtı ve `2` çıkış kodu verir. Sunucuyu kapatmak için ilk terminalde Ctrl+C kullan. `--preview` yalnızca bu denemenin tek kullanıcılı geliştirme önizlemesi içindir; kişisel bilgisayarında açman gerekmez. Denemeyi genel internete açma.

## Veri akışı

```text
Tarayıcı                           Deney sunucusu (tek makine)
crypto.getRandomValues  ── POST ──> /api/submit ──> geçici SQLite kaydı
                                                       ↓ bir kez oku, kodu sil
                                   stdio MCP: kenet_test_kodunu_oku
                                                       ↓ tools/call sonucu
                                   Kenet istemcisi (terminal veya yerel deneme)
                                                       ↓ SHA-256 özeti
Tarayıcı karşılaştırır  <─ durum ── /api/status <── alındı kaydı
```

- Her test sekmeye özel 192 bitlik rastgele bir bilet taşır. Oturum bilgisi yenileme için, tarayıcı izin verirse, o sekmenin `sessionStorage` alanında tutularak süre sonunda temizlenir. Sunucuda biletin özeti tutulur. Bilet kimlik doğrulama yerine geçmez.
- Yalnızca sekiz ondalık basamak ve sabit biçimli test bileti kabul edilir. HTTP arayüzünde araç komutu, URL, dosya yolu veya serbest metin girişi yoktur. Önizleme üzerinden kodu geri veren bir okuma API'si bulunmaz.
- Bekleyen tek bir örnek olabilir. Başlatma eylemi otomatik olarak başka bir örneğin üzerine yazmaz. İptal edilmiş veya tüketilmiş bir test, aynı geçerli biletle yeniden açılamaz. Süre en fazla 15 dakikadır.
- Kod sunucuya açık test verisi olarak ulaşır, `.kenet/trial.sqlite` dosyasında geçici olarak saklanır. İlk tüketimde veya iptalde kod alanı silinir. Süresi dolan kayıtlara anında erişim kapanır; çalışmakta olan sunucu 30 saniye aralıkla temizlik yapar. Kapanan bir sunucuda bu dosya kalabilir. Yerel temizleme için tüm işlemleri kapattıktan sonra yalnızca bu deneye ait `.kenet` klasörünü kaldırabilirsin.
- MCP istemcisi araç listesini kontrol eder, tek aracı çağırır, yanıt şemasını doğrular ve **aldığı cevaptan** özet üretir. 30 saniye içinde alındı teyit edilmezse başarı gösterilmez. Tüketilmiş bir değere tekrar erişilmez. Çakışma ve hata durumunda ikinci bir yazma yapılmaz.
- Bu özet bir tutarlılık kontrolüdür, kriptografik kimlik doğrulama veya bir yapay zekânın kimliğinin kanıtı değildir. `npm run mcp` düşük seviyeli stdio sunucusudur, tek başına arayüzdeki teyit adımını yapmaz. Tam deney için `npm run read` kullanılır.
- Bu test tek kullanıcı içindir. Aynı ortamda komut çalıştırabilen biri test verisine erişebilir. Giriş kodları, hesaplar, erişim anahtarları veya hassas verilerle kullanma. Yerel kullanıcı yetkileri, ticari hizmetler ve kalıcı oturumlar bu deney kapsamında değildir.

## Sonraki karar

Bu test geçse bile PC'deki bir MCP sunucusunu mevcut Arena Agent'a kaydetme veya uzaktaki bir servise erişme izni kanıtlanmış olmaz. Bulut hesaplarına geçmeden önce ürün desteğinden bu sorunun cevabı doğrulanmalı:

> GitHub bağlı arena.ai/agent sohbetlerinde, kullanıcıya ait kimlik doğrulamalı bir uzak MCP sunucusunu veya masaüstü istemcisini resmî olarak kaydetme ve araç çağrılarını o sohbetten yapma imkânı var mı? Varsa desteklenen kayıt ve yetkilendirme yöntemleri neler?

Bu yanıt netleşmeden gerçek hesap, tünel, özel oturum bilgileri veya ücretli servis kullanılması önerilmez.

## Paket

- `server.mjs` ve `src/http.mjs`: kısıtlı deney HTTP sunucusu.
- `site/`: arayüz, SVG çizimleri ve yerel fontlar.
- `src/store.mjs`: tek kullanımlık örnek ve zaman sınırları.
- `src/reader.mjs` / `src/client.mjs` / `read.mjs`: gerçek MCP SDK, stdio aracı ve yerel istemci.
- `test/probe.test.mjs`: Node ile çalışan 10 bütünleşme ve durum testi.
- `site/fonts/`: Manrope, IBM Plex Mono ve Space Grotesk dosyaları ve SIL Open Font License metinleri.
