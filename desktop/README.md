# Kenet Masaüstü · Windows x64

**0.1.0-alpha.3 · Windows 10/11, 64 bit (x64) · Yeni: Yerel MCP’de tek seferlik okuma**

Bu, [Kenet Core](../core/README.md) için Türkçe bir masaüstü penceresi. Bilgisayarında model çalıştırmaz. Windows paketi Node.js’i ve araçları yanında taşır. Kullanmak için Git, Node.js, Rust, derleyici veya ayrı bir terminal gerekmez. Pencere Windows’un **Microsoft Edge WebView2** bileşenini kullanır. Eksikse kurulum sırasında indirme için internet gerekebilir.

> Bu alfa bir **yerel MCP araç yöneticisi**. Arena Agent oturumu açmaz, Arena’ya araç veya hesap eklemez, bu sohbetle bilgisayarını eşleştirmez. Kurulumun çalışması bu bağlantının mümkün olduğunu kanıtlamaz. [Bağlantı araştırması](../lab/memory/README.md) ve [proje hafızası](../PROJECT_MEMORY.md).

## Kurulum dosyasını alma

1. Depoya erişimi olan GitHub hesabınla [Alfa 3 · Windows x64 arşivini indir](https://github.com/thesyntax1/Kenet/actions/runs/49837732913/artifacts/17020541857) veya [başarılı çalıştırmada](https://github.com/thesyntax1/Kenet/actions/runs/49837732913) (`e9a59a2`) **Artifacts → Kenet-Windows-x64** seç. GitHub’ın gösterdiği saklama sonu **23 Aralık 2026, 16:01 UTC**. Sonrasında daha yeni başarılı bir derleme gerekir. [Alfa 2](https://github.com/thesyntax1/Kenet/actions/runs/49601056637) yerel HTTP araçlarını yalnızca listeleyebilir.
2. ZIP’i aç. İçinde `Kenet_…_x64-setup.exe` ve `SHA256SUMS.txt` bulunur. `kenet-faz0.zip` eski tarayıcı deneyinin kaynaklarıdır, Windows kurulumu değildir.
3. Dosyanın bulunduğu klasörde PowerShell ile `Get-FileHash .\*_x64-setup.exe -Algorithm SHA256` çalıştırabilirsin. Değeri aynı çalıştırmanın GitHub özetindeki SHA-256 ile karşılaştır. Farklıysa çalıştırma. GitHub’ın `e9a59a2` derlemesindeki **kurulum EXE’si** için bildirdiği değer `565aef6e65fa4202f21a3572385aa55944ce310ade4fe38ceb0825511334b503`.
4. Yalnızca güvendiğin derlemenin kurulumunu aç. Hedef geçerli kullanıcıdır; Kenet’i Başlat menüsünden açabilirsin. Kaldırmak için Windows’un **Ayarlar → Uygulamalar** bölümünü kullan.

Bu sürümde **yayıncı imzası yok**. SHA-256 bir dosya bütünlüğü kontrolüdür, imza veya güvenlik denetimi değildir. Bir güvenlik uyarısını atlatma. Windows 7/8, 32 bit ve ARM64 bu paketin hedefi değil. Gerçek bilgisayardaki performans ve uyumluluk ayrıca denenmeli.

## İlk deneme · Sunucun yoksa

1. Kenet’te **Bağlantılar → Örnekle dene → Örneği başlat** yolunu izle. Bilgisayarında yalnız bu deneme için ayrı bir MCP süreci başlar. Kenet üç aracı listeler, henüz hiçbirini çalıştırmaz.
2. **İki sayıyı topla** seçeneğini aç. Örneğin `17` ve `25` girip **İsteği incele** düğmesine bas. Pencerede hedef adresi, `get-sum` adını ve `{"a":17,"b":25}` değerlerini görmelisin. **Vazgeç** dersen araç çağrılmaz.
3. **Bir kez çalıştır** ile tek isteğe izin ver. Beklenen sonuç **42**. Kenet toplamı kendisi de hesaplayıp sunucunun yanıtıyla karşılaştırır. Aynı yoldan sunucu durumu ve sürümü de ayrı ayrı denenebilir.

[Örnek sunucu](example.mjs) yalnızca `127.0.0.1` üzerinde işletim sisteminin seçtiği bir portu dinler. Uygulamadan başlatıldığında yalnızca yardımcı sürece iletilen geçici bir anahtar ister. Tarayıcı kaynaklı `Origin` içeren istekleri kabul etmez. Sonuç, iptal veya pencerenin kapanmasıyla durur; en geç üç dakika içinde kendiliğinden kapanır. Katalogda kayıt oluşturmaz. Bu deneme internet, terminal veya bir hizmet hesabı gerektirmez.

## Bağlantı ekle

### Dünya saati

1. **Bağlantı ekle → Dünya saati** yolunu izle. Şehri seç, istersen adı değiştir. Örneğin, **Tokyo** için “Japonya ofisi” yazabilirsin.
2. **Bağlantıyı sına** ile kurulumun içindeki MCP sunucusunu kontrol et. Bu aşamada kayıt oluşmaz ve saat aracı çağrılmaz. Hedef doğruysa iki dakika içinde **Bağlantıyı kaydet** düğmesine bas.
3. **Araç merkezi** yeni bağlantıya göre süzülür. İzin başlangıçta **kapalıdır**. O satırın anahtarını açıp **Çalıştır** ile bilgisayarının saatine göre seçilen şehrin tarihini, saatini ve UTC farkını oku. Sonuç bir ölçümdür, sürekli güncellenmez. **Tüm araçları göster** ile filtreyi kaldır.
4. Pencereyi kapatıp yeniden aç. Kayıt hâlâ bulunmalı, izin **kapalı** olmalı. 29 saat dilimi seçeneğinden en fazla beşini kaydedebilirsin. Her biri ayrı bir izin hedefidir.

### Kendi sunucun · Yerel MCP

**Yalnızca tanıdığın ve güvendiğin yazılımları kullan.** Aynı bilgisayarda çalışan bir sunucu da internete çıkabilir veya dosyaları değiştirebilir. Bir port, sunucunun bildirdiği isim ve `readOnlyHint` gerçek kimliği ya da davranışı kanıtlamaz. Kişisel veya gizli veri gönderme, bilgisayarını internete açma.

1. Kendi kurduğun, giriş istemeyen bir **Streamable HTTP** MCP sunucusu zaten çalışıyor olmalı. **Bağlantılar → Yerel MCP** altında bağlantı adını ve portu (`1024–65535`) gir. Hedef daima `http://127.0.0.1:<port>/mcp`. Serbest adres, farklı yol, uzak hizmet, komut satırı, erişim anahtarı veya OAuth girişi alınmaz. Bazı portlar ağ kitaplığı tarafından engellenebilir.
2. **Bağlantıyı sına**, sunucunun bildirdiği kimliği ve araç listesini alır. **Bağlantıyı kaydet** yalnız hedefi kaydeder. Bu adımlarda araç çağrılmaz. Açılış ve **Yeniden tara** kayıtlı HTTP portlarına istek göndermez.
3. **Bağlantılar → Eklediklerim → bağlantı adı → Araçları listele** yolunu izle. Kenet’in desteklediği araçlar üstte seçilebilir. **Yalnızca listelenebilir** altında kalanlar çalıştırılamaz. Sunucunun bütün araçlarının bu grupta olması mümkündür.
4. İki dakika içinde bir araç seç, gerekiyorsa değerlerini gir ve **İsteği incele** düğmesine bas. Bu aşamada `tools/call` gönderilmez. Son ekranda adresi, sunucunun bildirdiği adı ve sürümü, tam araç adını ve gidecek değerleri kontrol et. `{}` giriş değeri olmadığını gösterir.
5. **Bir kez çalıştır** için 60 saniyen var. Kenet göndermeden önce bağlantıyı ve araç listesini yeniden denetler. Değişiklikte çağrıyı durdurur. Sonuç yalnız açık pencerede gösterilir. İkinci çağrı yeni liste ve yeni onay gerektirir. Bu onay, **Araç merkezi** anahtarı veya başka istemciler için izin oluşturmaz.

**Vazgeç** gönderimi önler. Çağrı başladıktan sonra **Durdur** beklemeyi keser, sunucuya ulaşmış bir isteği geri alamaz. Hata, kesinti veya belirsiz sonuçta Kenet otomatik olarak tekrar denemez. **İşlem günlüğü** çağrılmayan bir araçla sonucu doğrulanamamış bir çağrıyı ayırır; giriş ve sonuç değerlerini saklamaz.

### Desteklenen okuma biçimleri

Kenet, [yerel kurallarında](local-tools.mjs) tanımlı şu dört işlemi destekler. Adın eşleşmesi tek başına yeterli değildir.

| İşlem | MCP araç adı | Gönderilen ve denetlenen değerler |
| --- | --- | --- |
| Sunucu durumu | `get_status`, `get_server_status`, `get_health`, `health_check` | Girdi yok. `ok`, `healthy`, `ready`, `up`, `degraded`, `down`, `unhealthy` veya `error`. Sunucunun kendi beyanıdır. |
| Sunucu sürümü | `get_version`, `get_server_version` | Girdi yok. Sürüm, MCP başlangıcında bildirilenle aynı olmalı. |
| İki sayıyı topla | `get-sum`, `get_sum` | `a`, `b`: −999999 ile 999999 arasında iki tam sayı. Yanıt tam toplamla eşleşmeli. |
| Örnek hava durumu | `get-structured-content` | Yalnız `mcp-servers/everything` 2.4.1’in üç **sabit örnek** şehri: New York, Chicago, Los Angeles. Canlı hava verisi değil. |

- Araç, `readOnlyHint: true`, `idempotentHint: true`, `destructiveHint: false`, `openWorldHint: false` birleşimini bildirmeli. Bu **tek başına yeterli değil**. Araç adı, sunucu bilgisi, şema, seçilen değerler ve ayrı onay da denetlenir. Görev başlatma, serbest metin, dosya, URL veya ek argüman verilmez.
- Düz nesne şemaları beklenir. Örneğin toplamda yalnız `a` ve `b` zorunlu ve `number` türündedir. `outputSchema` verilmişse sonuçta yalnız beklenen alanlar (`status`, `version`, `sum` veya örneğin üç alanı) ve aynı nesnenin metin karşılığı kabul edilir. İlk üç türde çıkış şeması yoksa tek kısa metin beklenir. Araç açıklamaları, ham hata metinleri, resimler veya çalıştırılabilir içerik pencereye taşınmaz.

### Kayıtlar ve izinler

- **Alfa 2’den geçiş:** Kayıt biçimi değişmedi. Saat ve port kayıtları geri gelebilir ama eski izinler geri gelmez. Kayıtlı bir portun artık başka bir uygulamaya ait olabileceğini unutma; listelemeden önce hangi sunucunun çalıştığına bak.
- **Bağlantılar** sayfasında ad, şehir veya port ile ara. `/` arama alanına odaklanır. Eklediğin bir bağlantıyı açıp **Bağlantıyı kaldır → Kaldır** ile yerel kaydı sil. Bu işlem karşı sunucuyu kaldırmaz veya verisini silmez. Yerleşik üç bağlantı silinemez.
- Araç merkezinde oturum açıkken sınama, örnek, HTTP listelemesi ve değişiklik için önce izinleri kaldırman istenir. **Vazgeç** açık izinleri değiştirmez. Bu sürümdeki **100 kişisel kayıt** sınırı gerçek hizmet veya hesap sayısı değildir. Aynı adı, portu ya da saat dilimini iki kez ekleyemezsin.
- [SQLite](storage.mjs) dosyası `%LOCALAPPDATA%\app.kenet.desktop\catalog\connections.sqlite` altında, kurulum klasöründen ayrıdır. Yalnızca kimlik, ad, tür ve saat dilimi veya port kalıcıdır. Dosya şifreli bir kasa değildir; bağlantı adına sır veya kişisel veri yazma. İzin, oturum kimliği, araç listesi, sonuç ve günlük buraya kaydedilmez. Kaldırma programının kişisel verileri sildiğini varsayma.
- İkinci uygulama örneği, açılamayan dosya veya geçersiz kayıt varsa kişisel katalog kullanıma kapanır. Yerleşik araçlar ayrı kalır. Diğer Kenet pencerelerini kapatıp uygulamayı tekrar aç. Sorun sürerse dosyayı silmeden önce yedekle.

## Yerleşik araçları dene

- Henüz kişisel kayıt yokken ilk taramada üç bağlantı ve beş izin anahtarı beklenir. Tümü kapalı başlar. Bildirilen **21 araç kaydından** yalnız beşine izin verilebilir.
- **Kenet Studio → Arayüz boyutu** anahtarını aç. **Çalıştır** ile pakete konan Kenet Faz 0 örneğinin 16 arayüz dosyasını ölç. Diğer iki kontrol, modülleri ve bağımlılık kilidini inceler. Kendi diskinden proje seçemezsin.
- **Atlas** ve **Pusula** aynı Memory MCP yazılımını kullanan ayrı örnek projelerdir. Gerçek hesap içermezler. Yalnızca seçtiğin örneğin açık görev sayısı okunabilir.
- **Tüm izinleri kaldır** ile çağrıları durdur. Pencereyi kapatıp yeniden açtığında izinler boş olmalı. Bir oturum en fazla 15 dakika ve toplam 20 denemedir. Pencereyle temas 60 saniye kesilirse yetki düşer. İptal, gönderilmiş okumayı geri alamaz; geç yanıtı engeller.

## İçeride ne çalışır?

```text
Gömülü arayüz → Tauri / Rust → özel stdin ve stdout → Masaüstü yardımcısı
                                                      ├─ Core → Studio, Atlas, Pusula, saatler (stdio MCP)
                                                      └─ Bağlantılar → SQLite + onaylı yerel MCP (HTTP)
```

- [Tauri yapılandırması](src-tauri/tauri.conf.json) yalnızca yerel ana pencereye `panel` komutunu verir. Dış sayfalara gezinme ve yeni pencere açma kapalıdır. `https://ipc.localhost` WebView2 içindeki Tauri protokolüdür; bilgisayarda dinleyen bir HTTP sunucusu değildir.
- [Rust köprüsü](src-tauri/src/bridge.rs) yalnızca paketlenmiş Node’u sabit giriş dosyasıyla çalıştırır. Ortamı temizler ve kullanıcı veri dizinini Tauri’den alır. [Yardımcı süreç](worker.mjs) oturum, tarama, izin, iptal, tek okuma ve bağlantı işlemleri için kapalı şemalar kullanır. Pencereden URL, dosya yolu, komut veya serbest araç argümanı almaz. Yalnızca örnek istendiğinde ek bir sabit MCP süreci başlatılabilir; kayıtlı HTTP sunucularını Kenet başlatmaz. Bekleyen okuma iptali engellemez. Pencere kapanırken kanal kapanır ve Core durur.
- [Bağlantı yöneticisi](connections.mjs), sınanan ayarları bir kerelik onaya bağlar. Onay aynı pencere ve kapsam sürümüne aittir. Kalıcı yazım başarılı olmadan katalog değişikliği yayımlanmaz. [Saat profili](clock/profile.mjs) kayıtlı bölgeyi sabitler; Core her okumada izin, sunucu ve şemayı, profil ise işlem kimliği, zaman ve sonuç alanlarını kontrol eder.
- [Yerel MCP istemcisi](discovery.mjs) yalnız masaüstü yardımcısındadır. `initialize`, `notifications/initialized` ve tek `tools/list` ile başlar. Onaydan sonraki yeni ziyarette sunucu bilgisi, protokol, yetenekler ve SDK’dan alınan liste önceki SHA-256 özetiyle karşılaştırılır. Araç sırasının değişmesi bile işlemi durdurabilir. Bu kontrol kimlik doğrulaması değildir.
- Liste ve çağrı biletleri farklıdır; pencere, kapsam sürümü, bağlantı, hedef ve değerler değiştirilemez. Çağrı bileti ağ işleminden önce tüketilir. İzin, son gönderim noktasında ve sonuç verilmeden önce yeniden kontrol edilir. Uygun istekte aynı taşıma üzerinden **en fazla bir** `tools/call` gönderilir. Sunucu oturum kimliği verdiyse normal çıkışta aynı hedef ve kimlikle oturumu sonlandırmak için `DELETE` denenir; bu bir silme aracı çağrısı değildir.
- Kayıtlı sunuculara kullanıcı kimlik bilgisi veya çerez iletilmez. Adres yönlendirme, ağda `GET` aboneliği ve otomatik tekrar yok. Yanıt JSON veya POST üzerinden olay akışı olabilir. Ziyaret başına 6 saniye ve toplam 256 KiB yanıt gövdesi; tek sayfada en çok 128 benzersiz ad (1–128 ASCII harf, rakam, `_`, `-` veya `.`). Sınama, örnek başlatma ve elle listeleme toplamda dakikada en çok 10 kez yapılabilir. Onaydan sonraki karşılaştırma ayrıca sayılmaz.
- [İzin ve kota mantığı](../core/panel.mjs) web paneliyle ortaktır, **oturumları ayrı**. Masaüstü paketinde `core/serve.mjs`, Unix soketi veya dış istemci geçidi yoktur. `core/run.mjs` Linux geliştirme ortamına aittir; bu pencereye bağlanmaz.
- Boşta her bağlantı için ayrı sunucu çalışmaz. Tarama aynı anda en çok iki, tek okuma bir MCP süreci kullanır. Örnek grafik dosyaları geçici dizinde oluşturulur ve işlem bitiminde kaldırılır. İzinler ve işlem günlüğü bellektedir. WebView2 kendi sistem önbelleğini oluşturabilir. Bu tasarım kötü amaçlı yerel yazılıma karşı bir güvenlik sınırı değildir.

## Derleme ve doğrulama

**GitHub Actions:** [İş akışı](../.github/workflows/kenet-windows.yml) kendi dosyasını veya `desktop/` altındaki kodu değiştiren dal gönderimlerinde otomatik çalışır. İş akışı varsayılan dala girdikten sonra **Run workflow** ile dal seçerek elle de başlatılabilir. Özel depoda Windows çalıştırmaları Actions kotası tüketebilir. İş akışı yalnızca depoyu okur; GitHub Release yayımlamaz ve kullanıcı bilgisayarında hiçbir şey çalıştırmaz.

Windows işçisi paketi hazırlar, gerçek MCP süreçlerini ve Rust köprüsünü sınar, kilitli bağımlılıklarla Türkçe NSIS kurulumunu derler. [Windows denetimi](verify-windows.ps1) geçici GitHub makinesinde kurulumu yapar, **kurulan** kaynaklardan testleri tekrarlar, uygulamayı başlatır ve Core durumunun yüklendiğini pencere başlığından kontrol eder. Uygulamanın normal kapandığını, bağlantı dosyasının kullanıcı dizininde oluştuğunu ve yardımcı sürecin sonlandığını kontrol etmeden arşivi yüklemez.

### Kurulu pencerede otomatik ilk deneme

[Pencere testi](verify-ui.ps1) kurulu `kenet.exe` dosyasını ikinci kez açar. Windows UI Automation ile yalnızca başlattığı pencerenin denetimlerini kullanır. WebView2 için erişilebilirlik etkinleştirilir; hata ayıklama portu açılmaz ve arayüze betik eklenmez. Test betiği kurulum paketine girmez.

- **7 + 15 → Vazgeç:** Gönderilecek değerler kontrol edilir. Örnek süreç durmalı, işlem günlüğünde yalnızca ilk tarama kalmalı.
- **17 + 25 → Bir kez çalıştır:** Yeni bir örnek açılır. Pencerede `17 + 25`, `42` ve örneğin kapatıldığı görülmeli. Günlükte taramaya ek olarak **Kenet örneği** için yalnızca bir başarılı `get-sum` çağrısı görünmeli. Pencere normal kapandıktan sonra paketli yardımcı süreç kalmamalı.

[Paket testleri](checks.mjs) ayrıca yardımcıdan gelen günlük kaydının alanlarını denetler. Vazgeçilen ve daha önce kullanılmış onaylar reddedilmeli; ikinci çağrı kaydı oluşmamalı. Kararları test programı verir. [Kenet Lab’in ayrı Edge deneyi](../lab/pairing/README.md) bu pencereyi kullanmaz.

[Alfa 3 · Windows doğrulaması](https://github.com/thesyntax1/Kenet/actions/runs/49837732913/job/153562638140) (`e9a59a2`, `windows-2025`) derleme dahil **12 dk 4 sn** sürdü. Paket testleri **23/23**, Rust testleri **2/2**, kurulumdan sonraki testler ek Atlas deneyiyle **24/24** geçti. Kurulu pencerede yukarıdaki iki deneme ve normal kapanış doğrulandı. Bu, her Windows 10/11 sisteminde doğrulama anlamına gelmez.

**Kullanıcının kendi bilgisayarında ilk çalıştırma (bildirim):** 16 Aralık 2026 akşamı aynı arşiv kuruldu. Tarama **3/3 bağlantı hazır** ve **21 araç** buldu. `atlas__open_nodes` için izin açıldıktan sonra tek okuma **19 açık görev** döndürdü; işlem günlüğünde taramaya ek yalnız bir çağrı satırı vardı. Bu adımlar senin makinende de aynı sırayla denenebilir; sayı senin örnek projenden gelir, sabit değildir.

### İsteğe bağlı kurulum testi · Atlas

Bu ek test **GitHub’ın geçici Windows makinesinde**, pencere denemesinden ayrı bir oturumda çalışır. Asistan [ilk](https://github.com/thesyntax1/Kenet/actions/runs/49615297062) ve [ikinci](https://github.com/thesyntax1/Kenet/actions/runs/49837732913) sonucu GitHub denetimlerinden okudu. Bu bir kurulum testi, kişisel bilgisayara uzak erişim değil. Kendi bilgisayarında Kenet’i açtığında araç sonuçları GitHub’a veya sohbete gönderilmez.

- [İş akışını](../.github/workflows/kenet-windows.yml) tetikleyen bir dal gönderiminde son commit mesajı `[kenet-atlas]` ve bir boşlukla başlarsa ek test yalnız ilk denemede çalışır. Varsayılan dal, olağan gönderimler, elle başlatma ve yeniden çalıştırma bu testi seçmez. Mesajdan araç veya argüman alınmaz.
- [Test istemcisi](checks.mjs), diğer testlerden ayrı bir oturumda **kurulan** `node.exe` ve Kenet yardımcısıyla özel kanal üzerinden konuşur. Yalnız `atlas__open_nodes` izni verir. Gerçek Memory MCP sunucusu o oturum için rastgele üretilmiş **sentetik** açık görev sayısını okur. Başka pencere kimliğiyle istek, Pusula’ya erişim, aynı işlemin tekrarı ve izin kaldırıldıktan sonra yeni çağrı reddedilmelidir.
- Yardımcı kapandığında testten yalnızca doğrulanmış bir tam sayı (1–99) çıkar. Kurulum ve ayrı pencere denetimi de geçince çalışma özetine ve GitHub denetim bildirimine sayı, commit SHA’sı, çalıştırma ve deneme numarası yazılır. Yalnızca başarılı işte, beklenen kimliklerle eşleşen **tek** bildirimi sonuç kabul et. Rapor depoya erişimi olanlarca görülebilir; gerçek hesap verisi için kullanılmaz.

Yukarıdaki `e9a59a2` kurulumu, geçici Memory klasörünün Windows’ta kısa süre kilitli kalması için eklenen düzeltmeyi (`cb5667d`) içerir. Yalnızca dizin silme işlemi yeniden denenebilir, araç çağrısı değil. [Önceki Alfa 3 derlemeleri](../PROJECT_MEMORY.md) (`c0e64ff`, `8da9b63`) bu düzeltmeyi içermez. Sürüm adı aynı olsa da her derlemenin SHA-256 değeri farklıdır.

### Yerel derleme

**Sadece geliştirme için:** Windows x64 üzerinde resmî Node.js **24.24.0** dağıtımı (`LICENSE` dahil), npm, Rust MSVC, Visual Studio C++ Build Tools, Windows SDK ve WebView2 gerekir. İş akışındaki sürümler referanstır. Depo kökünden:

```powershell
cd desktop
npm ci --ignore-scripts --no-fund --no-audit
npm run build
```

Çıktı: `src-tauri/target/release/bundle/nsis/`. Yalnızca `kenet.exe` dosyasını kopyalamak yeterli değildir; `runtime/` yanında olmalıdır. `npm run build` önce `npm run stage` ve `npm test`, sonra `npm run bundle` çalıştırır. [Hazırlama](stage.mjs) üretilen `frontend/` ve `src-tauri/runtime/` klasörlerini sıfırlar; bu klasörlere kendi dosyalarını koyma. Depo kökü ve `lab/memory` bağımlılıkları kilit dosyalarıyla doğrudan paket dizinlerine kurulur. Mevcut `node_modules`, `.kenet`, `.env`, tarayıcı oturumu ve çalışma dizinindeki diğer dosyalar kopyalanmaz.

Linux x64’te aynı Node dağıtımıyla `npm run stage` ve `npm test` yardımcı süreci sınar. `desktop/src-tauri` içinde `rustc --edition 2021 --test src/bridge.rs -o /tmp/kenet-bridge-check` ardından `/tmp/kenet-bridge-check` özel kanalı sınar. Bu testler Tauri penceresini veya Windows kurulumunu doğrulamaz.

## Köprü prototipi (pakete girmez)

[Bir bulut ajanının bu bilgisayardaki araçları kullanması](../PROJECT_MEMORY.md) için gereken istemci yarısı [bridge](bridge/README.md) klasöründe prototip olarak duruyor. Yalnız dışarı doğru yoklama yapar, dinleyici açmaz; gelen iş yalnız açık oturum iznindeki aracı çağırabilir ve makbuz penceredeki tıklamayla aynı yoldan geçer. Kurulum paketine eklenmez, hiçbir adrese bağlanmaz ve Arena tarafında onaylı bir bağlantı olmadan tek başına işe yaramaz. Sınaması: `node --test bridge/checks.mjs`.
