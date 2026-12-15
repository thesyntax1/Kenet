# Kenet Masaüstü · Windows x64

**0.1.0-alpha.2 · Windows 10/11, 64 bit (x64) · Yeni: Bağlantılar**

Bu, [Kenet Core](../core/README.md) için Türkçe bir masaüstü penceresi. Bilgisayarında model çalıştırmaz. Windows paketi Node.js’i ve araçları yanında taşır. Kullanmak için Git, Node.js, Rust, derleyici veya ayrı bir terminal gerekmez. Pencere Windows’un **Microsoft Edge WebView2** bileşenini kullanır. Eksikse kurulum sırasında indirme için internet gerekebilir.

> Bu alfa bir **yerel MCP araç yöneticisi**. Arena Agent oturumu açmaz, Arena’ya araç veya hesap eklemez, bu sohbetle bilgisayarını eşleştirmez. Kurulumun çalışması bu bağlantının mümkün olduğunu kanıtlamaz. [Bağlantı araştırması](../lab/memory/README.md) ve [proje hafızası](../PROJECT_MEMORY.md).

## Kurulum dosyasını alma

1. Depoya erişimi olan GitHub hesabınla [Alfa 2 · Windows x64 arşivini indir](https://github.com/thesyntax1/Kenet/actions/runs/49601056637/artifacts/16910036821) veya [başarılı çalıştırmada](https://github.com/thesyntax1/Kenet/actions/runs/49601056637) (`d91cbbe`) **Artifacts → Kenet-Windows-x64** seç. Bu arşivin saklama süresi 22 Aralık 2026, 17:32 UTC’de doluyor. Sonrasında daha yeni başarılı bir derleme gerekir. [Alfa 1](https://github.com/thesyntax1/Kenet/actions/runs/49589192925) bu bağlantı ekranını içermez.
2. ZIP’i aç. İçinde `Kenet_…_x64-setup.exe` ve `SHA256SUMS.txt` bulunur. `kenet-faz0.zip` eski tarayıcı deneyinin kaynaklarıdır, Windows kurulumu değildir.
3. Dosyanın bulunduğu klasörde PowerShell ile `Get-FileHash .\*_x64-setup.exe -Algorithm SHA256` çalıştırabilirsin. Değeri aynı çalıştırmanın GitHub özetindeki SHA-256 ile karşılaştır. Farklıysa çalıştırma. `d91cbbe` derlemesindeki **EXE** için değer `41b81c1f86156873f05c4cfe33851c608f9d0d061bca7609c3e7c76dfeae1c01`.
4. Yalnızca güvendiğin derlemenin kurulumunu aç. Hedef geçerli kullanıcıdır; Kenet’i Başlat menüsünden açabilirsin. Kaldırmak için Windows’un **Ayarlar → Uygulamalar** bölümünü kullan.

Bu sürümde **yayıncı imzası yok**. SHA-256 bir dosya bütünlüğü kontrolüdür, imza veya güvenlik denetimi değildir. Bir güvenlik uyarısını atlatma. Windows 7/8, 32 bit ve ARM64 bu paketin hedefi değil. Gerçek bilgisayardaki performans ve uyumluluk ayrıca denenmeli.

## Bağlantı ekle

**Hemen dene · Dünya saati** — ayrı bir sunucu kurmak gerekmez.

1. **Bağlantı ekle → Dünya saati** yolunu izle. Şehri seç, istersen adı değiştir. Örneğin, **Tokyo** için “Japonya ofisi” yazabilirsin.
2. **Bağlantıyı sına** ile kurulumun içindeki MCP sunucusunu kontrol et. Bu aşamada kayıt oluşmaz ve saat aracı çağrılmaz. Hedef doğruysa iki dakika içinde **Bağlantıyı kaydet** düğmesine bas.
3. **Araç merkezi** yeni bağlantıya göre süzülür. İzin başlangıçta **kapalıdır**. O satırın anahtarını açıp **Çalıştır** ile bilgisayarının saatine göre seçilen şehrin tarihini, saatini ve UTC farkını oku. Sonuç bir ölçümdür, sürekli güncellenmez. **Tüm araçları göster** ile filtreyi kaldır.
4. Pencereyi kapatıp yeniden aç. Kayıt hâlâ bulunmalı, izin **kapalı** olmalı. 29 saat dilimi seçeneğinden en fazla beşini kaydedebilirsin. Her biri ayrı bir izin hedefidir.

**Kendi sunucun · Yerel MCP** — yalnızca araç adlarını incelemek içindir.

- Bilgisayarında zaten çalışan, güvendiğin ve giriş istemeyen bir **Streamable HTTP** MCP sunucusu gerekir. Hiç sunucun yoksa bu bölüm isteğe bağlıdır. Bilgisayarı internete açma.
- **Bağlantılar → Yerel MCP** altında bir ad ve `1024–65535` arasında dinlenen portu gir. Hedef daima `http://127.0.0.1:<port>/mcp`. Bazı portlar ağ kitaplığı tarafından engellenebilir. Serbest URL, farklı yol, uzak hizmet, eski SSE bağlantısı, komut satırı, anahtar veya OAuth girişi alınmaz.
- **Bağlantıyı sına** sunucunun kendi bildirdiği adı, sürümü ve araç adlarını gösterir. Bu bilgiler kimlik doğrulaması değildir. **Bağlantıyı kaydet** yalnızca hedefi saklar. **Bağlantılar → Eklediklerim → bağlantı adı → Araçları listele** ile tekrar kontrol edebilirsin. Açılış ve **Yeniden tara** kayıtlı HTTP portlarına istek göndermez.
- **Yalnız keşif**: Bu araçlar, `readOnlyHint` bildirse bile **Araç merkezi**ne eklenmez, yetkilendirilemez ve çağrılmaz. Sunucunun araç adını veya açıklamasını güvenilir bir talimat sayma. Kenet yalnızca MCP oturumunu ve listelemeyi yönetir; karşı yazılımın davranışını kontrol etmez.

**Kayıtlar ve izinler**

- **Bağlantılar** sayfasında ad, şehir veya port ile ara. `/` arama alanına odaklanır. Kendi kayıtlarından birini açıp **Bağlantıyı kaldır → Kaldır** ile yerel kaydı sil. Bu işlem karşı sunucuyu kaldırmaz veya verisini silmez. Yerleşik üç bağlantı silinemez.
- Bir oturum açıkken sınama, HTTP listelemesi ve değişiklik için önce izinleri kaldırman istenir. **Vazgeç** açık izinleri değiştirmez. Bu sürümdeki **100 kişisel kayıt** sınırı gerçek hizmet veya hesap sayısı değildir. Aynı adı, portu ya da saat dilimini iki kez ekleyemezsin.
- [SQLite](storage.mjs) dosyası `%LOCALAPPDATA%\app.kenet.desktop\catalog\connections.sqlite` altında, kurulum klasöründen ayrıdır. Yalnızca kimlik, ad, tür ve saat dilimi veya port kalıcıdır. Dosya şifreli bir kasa değildir; bağlantı adına sır veya kişisel veri yazma. İzin, oturum kimliği, araç listesi, sonuç ve günlük buraya kaydedilmez. Kaldırma programının kişisel verileri sildiğini varsayma.
- İkinci uygulama örneği, açılamayan dosya veya geçersiz kayıt varsa kişisel katalog kullanıma kapanır. Yerleşik araçlar ayrı kalır. Diğer Kenet pencerelerini kapatıp uygulamayı tekrar aç. Sorun sürerse dosyayı silmeden önce yedekle.

## Yerleşik araçları dene

- Henüz kişisel kayıt yokken ilk taramada üç bağlantı ve beş izin anahtarı beklenir. Tümü kapalı başlar. **21 araç kaydı** beş onaylı hedef olduğu gerçeğini değiştirmez. Diğer 16 kayda erişim verilmez.
- **Kenet Studio → Arayüz boyutu** anahtarını aç. **Çalıştır** ile pakete konan Kenet Faz 0 örneğinin 16 arayüz dosyasını ölç. Diğer iki kontrol, modülleri ve bağımlılık kilidini inceler. Kendi diskinden proje seçemezsin.
- **Atlas** ve **Pusula** aynı Memory MCP yazılımını kullanan ayrı örnek projelerdir. Gerçek hesap içermezler. Yalnızca seçtiğin örneğin açık görev sayısı okunabilir.
- **Tüm izinleri kaldır** ile çağrıları durdur. Pencereyi kapatıp yeniden açtığında izinler boş olmalı. Bir oturum en fazla 15 dakika ve toplam 20 denemedir. Pencereyle temas 60 saniye kesilirse yetki düşer. İptal, gönderilmiş okumayı geri alamaz; geç yanıtı engeller.

## İçeride ne çalışır?

```text
Gömülü arayüz → Tauri / Rust → özel stdin ve stdout → Masaüstü yardımcısı
                                                      ├─ Core → Studio, Atlas, Pusula, saatler (stdio MCP)
                                                      └─ Bağlantılar → SQLite + isteğe bağlı HTTP keşfi
```

- [Tauri yapılandırması](src-tauri/tauri.conf.json) yalnızca yerel ana pencereye `panel` komutunu verir. Dış sayfalara gezinme ve yeni pencere açma kapalıdır. `https://ipc.localhost` WebView2 içindeki Tauri protokolüdür; bilgisayarda dinleyen bir HTTP sunucusu değildir.
- [Rust köprüsü](src-tauri/src/bridge.rs) yalnızca paketlenmiş Node’u sabit giriş dosyasıyla çalıştırır. Ortamı temizler ve kullanıcı veri dizinini Tauri’den alır. [Yardımcı süreç](worker.mjs) oturum, tarama, izin, iptal, tek okuma ve bağlantı işlemleri için kapalı şemalar kullanır. Pencereden URL, dosya yolu, komut veya serbest araç argümanı almaz. Bekleyen okuma iptali engellemez. Pencere kapanırken kanal kapanır ve Core durur.
- [Bağlantı yöneticisi](connections.mjs), sınanan ayarları bir kerelik onaya bağlar. Onay aynı pencere ve kapsam sürümüne aittir. Kalıcı yazım başarılı olmadan katalog değişikliği yayımlanmaz. [Saat profili](clock/profile.mjs) kayıtlı bölgeyi sabitler; Core her okumada izin, sunucu ve şemayı, profil ise işlem kimliği, zaman ve sonuç alanlarını kontrol eder.
- [Yerel keşif istemcisi](discovery.mjs) web arayüzünde değil, yalnızca masaüstü yardımcısındadır. `initialize`, `notifications/initialized` ve tek bir `tools/list` gönderir. Sunucu bir MCP oturum kimliği verdiyse normal çıkışta aynı adres ve kimlikle oturumu sonlandırmayı dener (`DELETE`). `tools/call`, otomatik yeniden deneme, yönlendirme, çerez veya kimlik bilgisi yoktur. Yanıt JSON veya POST üzerinden olay akışı olabilir. Sınırlar: 6 saniye, toplam 256 KiB yanıt gövdesi, tek sayfada 128 benzersiz araç adı (1–128 ASCII harf, rakam, `_`, `-` veya `.`). Saat sınamaları ve yerel keşifler birlikte dakikada 10 ile sınırlıdır.
- [İzin ve kota mantığı](../core/panel.mjs) web paneliyle ortaktır, **oturumları ayrı**. Masaüstü paketinde `core/serve.mjs`, Unix soketi veya dış istemci geçidi yoktur. `core/run.mjs` Linux geliştirme ortamına aittir; bu pencereye bağlanmaz.
- Boşta her bağlantı için ayrı sunucu çalışmaz. Tarama aynı anda en çok iki, tek okuma bir MCP süreci kullanır. Örnek grafik dosyaları geçici dizinde oluşturulur ve işlem bitiminde kaldırılır. İzinler ve işlem günlüğü bellektedir. WebView2 kendi sistem önbelleğini oluşturabilir. Bu tasarım kötü amaçlı yerel yazılıma karşı bir güvenlik sınırı değildir.

## Derleme ve doğrulama

**GitHub Actions:** [İş akışı](../.github/workflows/kenet-windows.yml) kendi dosyasını veya `desktop/` altındaki kodu değiştiren dal gönderimlerinde otomatik çalışır. İş akışı varsayılan dala girdikten sonra **Run workflow** ile dal seçerek elle de başlatılabilir. Özel depoda Windows çalıştırmaları Actions kotası tüketebilir. İş akışı yalnızca depoyu okur; GitHub Release yayımlamaz ve kullanıcı bilgisayarında hiçbir şey çalıştırmaz.

Windows işçisi paketi hazırlar, gerçek MCP süreçlerini ve Rust köprüsünü sınar, kilitli bağımlılıklarla Türkçe NSIS kurulumunu derler. [Windows denetimi](verify-windows.ps1) geçici GitHub makinesinde kurulumu yapar, **kurulan** kaynaklardan testleri tekrarlar, uygulamayı başlatır ve Core durumunun yüklendiğini pencere başlığından kontrol eder. Uygulamanın normal kapandığını, bağlantı dosyasının kullanıcı dizininde oluştuğunu ve yardımcı sürecin sonlandığını kontrol etmeden arşivi yüklemez.

[Alfa 2 · Windows doğrulaması](https://github.com/thesyntax1/Kenet/actions/runs/49601056637/job/152744166243) 11 dakika 59 saniyede geçti: `windows-2025`, kurulum öncesi ve sonrası [13 paket testi](checks.mjs), 2 Rust testi ve kurulu uygulamanın açılış/kapanış denetimi. Bu, kullanıcının bilgisayarında veya Windows 10/11’in her donanımında doğrulama anlamına gelmez.

**Sadece geliştirme için:** Windows x64 üzerinde resmî Node.js **24.24.0** dağıtımı (`LICENSE` dahil), npm, Rust MSVC, Visual Studio C++ Build Tools, Windows SDK ve WebView2 gerekir. İş akışındaki sürümler referanstır. Depo kökünden:

```powershell
cd desktop
npm ci --ignore-scripts --no-fund --no-audit
npm run build
```

Çıktı: `src-tauri/target/release/bundle/nsis/`. Yalnızca `kenet.exe` dosyasını kopyalamak yeterli değildir; `runtime/` yanında olmalıdır. `npm run build` önce `npm run stage` ve `npm test`, sonra `npm run bundle` çalıştırır. [Hazırlama](stage.mjs) üretilen `frontend/` ve `src-tauri/runtime/` klasörlerini sıfırlar; bu klasörlere kendi dosyalarını koyma. Depo kökü ve `lab/memory` bağımlılıkları kilit dosyalarıyla doğrudan paket dizinlerine kurulur. Mevcut `node_modules`, `.kenet`, `.env`, tarayıcı oturumu ve çalışma dizinindeki diğer dosyalar kopyalanmaz.

Linux x64’te aynı Node dağıtımıyla `npm run stage` ve `npm test` yardımcı süreci sınar. `desktop/src-tauri` içinde `rustc --edition 2021 --test src/bridge.rs -o /tmp/kenet-bridge-check` ardından `/tmp/kenet-bridge-check` özel kanalı sınar. Bu testler Tauri penceresini veya Windows kurulumunu doğrulamaz.
