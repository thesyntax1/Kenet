# Kenet · Proje hafızası

**Yapay zekân, araçların, kontrol sende.** Bu dosya kararları ve doğrulama sınırlarını taşır; kullanıcı verisi, test kodu, oturum sırrı veya sohbet dökümü içermez. Kurulum ve protokol ayrıntıları `README.md` içinde.

## Hedef ve sınırlar

- Hedef, mevcut Arena Agent deneyimini kullanan, düşük donanımda çalışabilen Türkçe bir masaüstü araç ve hesap yöneticisi. Model bulutta çalışacak. Kullanıcı, izin verdiği araçların sonuçlarını sohbete tek tek taşımayacak.
- Yerel ve uzak MCP, bir hizmette birden fazla hesap, proje bazlı yetkiler, geri alma ve işlem geçmişi uzun vadeli hedefler. Şu an **yalnızca Faz 0** var; gerçek hizmet veya hesap bağlı değil.
- Supabase üzerinden aktarım, tarayıcı çerezi kopyalama, kişisel bilgisayarda herkese açık port, sınırsız komut çalıştırma, belgelenmemiş oturum erişimi ve ayrı ücretli model API’si bu yolun parçası değil.
- Bir katalogda araç olması onu yetkilendirmez. Bir MCP sunucusunu başlatabilmek de onu Arena’nın araç listesine eklemez. Kimlik, seçili hesap, kapsam, girdiler ve tekrar deneme kuralları yalnızca model kararına bırakılmamalı.

## Doğrulananlar

| Sürüm | Deney | Sınır |
| --- | --- | --- |
| 0.1.0 (`b68ace0`) | Kullanıcı önizlemede tek örnek üretti. Asistan aynı geliştirme ortamında stdio MCP istemcisini çalıştırdı. Kod eşleşti, ikinci okuma reddedildi. | Başlangıç her seferinde tarayıcıdaydı. `/tek` ve `npm run read` ile korunuyor. |
| 0.2.0 (`36214ca`) | Kullanıcının izinli önizleme sekmesinde asistan iki ayrı `kenet_test_kodu_iste` çağrısı yaptı. Aynı izinle 1. ve 2. istek farklı kodlar döndürdü. Arada yeni bir kullanıcı işlemi gerekmedi. | İstemci asistanın başlattığı yerel stdio sürecidir. İzin sinyali tek başına sohbeti uyandırmaz. |
| 0.3.0 (`8f94307`) | İzinli araç keşfi: test kodu, HEX renk ve zar. `npm run tools` gerçek `tools/list` alır; `npm run request -- renk` gibi bir çağrı sonucu doğrular. | Yalnızca üç sabit sentetik araç. Bu, genel bir MCP eklenti sistemi veya serbest dilde model yönlendirmesi değil. |
| 0.4.0 (`2961fc4`) | `npm run listen -- --all` yalnızca bir sonraki izni bekler; kısa kesintide sekme önce aynı isteğin durumunu kontrol eder. `npm run status` bağlantı ve alındı durumunu gösterir. | Dinleyici en fazla dört dakika bekler, tek izinle sınırlıdır. Tekrar koruması aynı işlem kimliği, veri klasörü ve sınırlı süre için geçerlidir. |
| [v0.5 fizibilitesi](lab/memory/README.md) | Bu sohbette asistan, depodaki ayrı deney komutuyla yayımlanmış Memory MCP sunucusunu çalıştırdı. Dokuz araç arasından yalnız `open_nodes` çağrıldı. Kullanıcı sonucu sohbete taşımadı. | Ayrı süreç, aynı bulut makinesi. Masaüstü bağlantısı veya Arena araç menüsüne kayıt değil. Tarayıcı uygulaması ve ZIP hâlâ v0.4.0. |

Canlı v0.2 kontrolü: 2/2 sonuç alındı. Son kayıt `sequence=2`, `stage=matched`; kod, özet ve bekleyen istek süresi alanları boştu. Test değerleri proje hafızasına aktarılmadı. Bu sonuç yalnızca açık tarayıcı sekmesi → önizleme sunucusu → stdio MCP istemcisi yolunu doğrular.

v0.2 mühendislik kontrolü: Node 22.22.3 üzerinde 22/22 test ve kaynak ZIP’inden temiz kurulum geçti. Geçici Chromium 158 tarayıcısı ve ayrı CLI süreçleriyle aynı izinde **20/20** sentetik sonuç eşleşti, 21. istek reddedildi. İkinci sekme, izin kaldırma, sayfa yenileme, kapalı sekme, yanıt vermeyen sekme, hatalı özet ve kayıp alındı senaryoları sınandı. Bu sayılar yerel kontrollü deneydir; gerçek hesap, uzak ağ veya kullanıcı bilgisayarı başarı oranı değildir.

v0.3 mühendislik kontrolü: depoda ve ZIP’ten temiz kurulumda 32/32 test geçti. Aynı stdio bağlantısında `notifications/tools/list_changed` ile boş liste → iki izinli araç → boş liste → farklı tek araç geçişi görüldü. Geçici Chromium sekmesinde kod izni olmadan renk ve zar alındı; kod çağrısı reddedildi. Ayrı izinde üç araç arasında dönüşümlü **20/20** doğrulama, 21. çağrıda ret. Bu sonuçlar sentetik tarayıcı testleridir.

Canlı v0.3 kontrolü: ilk izin sinyali geldi ancak liste sorulduğunda izin kapanmıştı (`closed`, boş liste). Nedeni kesinleşmedi; bu aşamada araç çalışmadı. İkinci denemede geçici, en fazla dört dakika bekleyen bir deney istemcisi önceden açıldı. Yeni izinde MCP liste değişikliği bildirimiyle üç aracı keşfetti. Aynı stdio bağlantısında aynı izin sürümüne bağlı olarak her aracı bir kez çağırdı ve **3/3 doğrulamadan** sonra kapandı. Sekme de üçüncü alındıyı gösterdi. Kullanıcı sonuçları sohbete taşımadı. Bu geçici istemcinin işlevi v0.4’te ayrı `listen` komutuyla ürüne eklendi. `npm run tools -- --watch` hâlâ yalnızca listeyi izler.

v0.4 mühendislik kontrolü: Node 22.22.3 üzerinde depoda ve kaynak ZIP’inin temiz kurulumunda **60/60** test geçti. 43 dosyalık paket kendisinden yeniden oluşturulduğunda aynı baytları verdi. Geçici Chromium 158 ile önizleme modunda **20/20** istek doğrulandı, 21. çağrı reddedildi. ZIP’ten açılan yerel modda iki ve üç araçlı denemeler geçti. İsteğe bağlı kesinti testinde ilk onay yanıtı sekmede yok sayıldı: üç araç birer kez çalıştı, **3/3** doğrulama ve bir toparlanma gözlendi.

Ayrı tarayıcı testinde izin, yanıt ve özet iletimleri farklı noktalarda kesildi. Sunucuya ulaşmayan yanıt/özet aynı verilerle bir kez daha iletildi; işlenmiş olan tekrar gönderilmedi. Kesinti başına tek üretim ve tek hak kullanımı gözlendi. Aynı işlem kimliği, iki dinleyicinin yarışı, kısa çevrimdışı kalma, HTTP 503/403, toparlanma sırasında iptal, alındısız zaman aşımı ve uzun bağlantı kaybı sınandı. Bunlar kontrollü testlerdir, gerçek dış servisler için bir güvenilirlik oranı değildir.

Canlı v0.4 kontrolü: ayrı önizlemede depodaki `listen.mjs --all` yeni izni bekledi. Kullanıcı sekmesinde **Kesinti testi geçti**, üç izinli araç ve **3 / 20** istek görüldü. İlk onay yanıtı sekmede atlanmasına rağmen istemci 1–3 sırasıyla kod, renk ve zar için **3/3** doğrulanmış sonuç aldı; ek çağrı yapmadan çıkış kodu 0 ile kapandı. Kullanıcı sonuçları sohbete taşımadı. Son yerel durum `closed` / `revoked` idi. Bu bir yanıt kaybı deneyidir, kullanıcının gerçek internetinin kesilmesi veya masaüstü eşleştirmesi değildir.

v0.5 mühendislik kontrolü: `lab/memory/` kendi kilit dosyasıyla çalışır. Node 24.24.0, MCP istemcisi 2.5.0 ve değiştirilmemiş `@modelcontextprotocol/server-memory@2.2.3` ile hem depoda hem tek başına temiz kurulumda **8/8** test geçti. Her kurulumda ayrı komut süreçlerinde **20/20** doğrulanmış sentetik okuma, **8/8** kapsam dışı istekte ret. Yalnızca seçili projenin veri dosyasına okuma izni verildi; ek kayıt veya ilişki, eski sonuç, hatalı tip, iptal ve kayıp yanıt sınandı. Akış v0.4 sekmesi, SQLite veya önceki izni kullanmadı. Bu testler farklı cihazlar, hesaplar veya sohbetler üzerinde yapılmadı. Kök projenin 60/60 testi tekrar geçti.

## Mimari kararlar

- İzinli modda yalnızca açık sekme `crypto.getRandomValues` ile yeni örnek üretir. HTTP yüzeyi izin verme, yoklama, yanıt, doğrulama ve iptalle sınırlıdır. İstek başlatma ve alındı işlemleri özel süreçte kalır. İki modun MCP araçları ayrı çalışır.
- SQLite tek makinedeki iki süreci eşgüdümler. Örnek tek kullanımlıktır. `matched` için hem sekmenin hem de çıktıyı gerçekten alan istemcinin özeti eşleşmelidir. Bilet kimlik doğrulaması değildir; bu tasarım gerçek hesaplar için kullanılamaz.
- İzinli liste, kullanıcı arayüzündeki seçimden türetilir. İstemci tam liste için ayrı alındı yazar; bu, araç sonucu değildir. Her çağrıda güncel izin sürümü ve araç SQLite işleminde yeniden denetlenir. Arama geniş, çağrı tam eşleşmelidir. Hatalı seçimde başka araca geçilmez.
- İzin varsayılan olarak kapalı. 15 dakika / 20 deneme üst sınır, tek eşzamanlı istek, 10 saniye istek süresi, 12 saniye bağlantı kaybı sınırı. İzinler yenilemede ve web sunucusu yeniden başlatıldığında taşınmaz.
- `listen` açık izni devralmaz. İzin sırasını ve sürümünü kontrol eder; kaçırılmış iznin yerine sonraki izne geçmez. Bir hata veya iptal kalan çağrıları durdurur. Kısa kesintide yalnızca durum sorguları ve sunucunun hâlâ beklediği aynı veri yeniden iletilebilir; `tools/call` otomatik tekrarlanmaz.
- `request -- --id …` ile verilen işlem kimliği SQLite işlemi içinde ayrılır. İzin kalkınca deneme ayrıntıları silinir; işlem özeti ilk iznin süre sınırına kadar tekrar kullanımını engeller. Kimliksiz her yeni komut ayrı işlemdir. `confirmed` başarı değildir; sadece `matched` istemci alındısını kanıtlar.

## Araştırma ve sonraki eşikler

- [Arena bağlantıları](https://arena.ai/blog/connectors-in-agent-mode) ve [yardım belgesinde](https://help.arena.ai/articles/6934758149-connect-your-apps-to-arena) bu sohbet türü için kullanıcı tanımlı MCP kaydını doğrulamadık. Bu, desteğin imkânsız olduğunun kanıtı değil. Ayrı API istemcisi aynı ürün yolu sayılmaz.
- [PlayzAe v1.9.5](https://github.com/PlayzAe/arena.ai-desktop/releases/tag/v1.9.5) yalnızca mimari referans. Yerel araçlar ile bulut ajanına geçit iki ayrı konu. Kod incelemesi, oturum açılmış uçtan uca çalışma veya resmî destek kanıtı değil. Uygulamanın kimlik bilgisi yöntemleri benimsenmedi.
- [Composio](https://docs.composio.dev/docs/how-composio-works) ve [Pipedream Connect](https://pipedream.com/docs/connect/mcp) ileride yetkilendirme ve araç keşfi için değerlendirilebilir; birini seçmek Arena bağlantısını çözmez. Hiçbir sağlayıcı kurulmadı.
- **v0.5 kararı:** Kullanıcının açık oturumundaki menüde yalnızca hazır bağlantılar var. Bağımsız MCP’yi geliştirme ortamında komutla çalıştırmak mümkün. Ancak bu, bir masaüstü eşleştirmesi ya da Arena’nın özel bir MCP’yi doğrudan çağırması değil. [Araştırma, doğrulama adımları ve gönderilmemiş destek sorusu](lab/memory/README.md) kaydedildi.
- **Gerçek hesap öncesi durma noktası:** Bu Web Agent ile kullanıcıya ait bir sunucu veya masaüstü yardımcısı arasında resmen desteklenen, kimliği doğrulanmış bir yol henüz doğrulanmadı. Önce bu soruyu netleştir; olumsuzsa kullanıcıyla yönü yeniden değerlendir. Destek varsa ayrı onayla iki cihaz arasında tek zararsız okuma, yetki iptali ve sonucun kopyalanmadan aynı sohbete dönüşünü doğrula. Ancak sonrasında yeni bir onayla tek salt okunur test hesabı düşünülebilir. Yanlış hesap, mükerrer işlem, izinsiz çağrı ve sahte başarı için sıfır tolerans.
