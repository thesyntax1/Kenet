# Kenet Masaüstü · Windows x64

**0.1.0-alpha.1 · İlk kurulum hedefi: Windows 10/11, 64 bit (x64).**

Bu, [Kenet Core](../core/README.md) için Türkçe bir masaüstü penceresi. Bilgisayarında model çalıştırmaz. Windows paketi Node.js’i ve araçları yanında taşır. Kullanmak için Git, Node.js, Rust, derleyici veya ayrı bir terminal gerekmez. Pencere Windows’un **Microsoft Edge WebView2** bileşenini kullanır. Eksikse kurulum sırasında indirme için internet gerekebilir.

> Bu alfa bir **yerel MCP araç yöneticisi**. Arena Agent oturumu açmaz, Arena’ya araç veya hesap eklemez, bu sohbetle bilgisayarını eşleştirmez. Kurulumun çalışması bu bağlantının mümkün olduğunu kanıtlamaz. [Bağlantı araştırması](../lab/memory/README.md) ve [proje hafızası](../PROJECT_MEMORY.md).

## Kurulum dosyasını alma

1. Depoya erişimi olan GitHub hesabınla **Actions → Kenet Windows x64** sayfasına git. Doğru dal ve commit için **başarılı** çalıştırmayı aç. [Bu alfanın ilk başarılı derlemesi](https://github.com/thesyntax1/Kenet/actions/runs/49589192925) `c71bc33` kodunu kullanır. Arşiv süresi dolduysa daha yeni başarılı bir çalıştırma veya yeni bir derleme gerekir.
2. **Artifacts → Kenet-Windows-x64** arşivini indir ve aç. İçinde `Kenet_…_x64-setup.exe` ve `SHA256SUMS.txt` bulunur. Bunlar yedi gün saklanır. `kenet-faz0.zip` eski tarayıcı deneyinin kaynaklarıdır, Windows kurulumu değildir.
3. İstersen dosyanın bulunduğu klasörde PowerShell ile `Get-FileHash .\*_x64-setup.exe -Algorithm SHA256` çalıştır. Değeri aynı çalıştırmanın GitHub özetindeki SHA-256 ile karşılaştır. Farklıysa çalıştırma.
4. Yalnızca güvendiğin derlemenin kurulumunu aç. Hedef geçerli kullanıcıdır; Kenet’i Başlat menüsünden açabilirsin. Kaldırmak için Windows’un **Ayarlar → Uygulamalar** bölümünü kullan.

Bu sürümde **yayıncı imzası yok**. SHA-256 bir dosya bütünlüğü kontrolüdür, imza veya güvenlik denetimi değildir. Bir güvenlik uyarısını atlatma. Windows 7/8, 32 bit ve ARM64 bu paketin hedefi değil. Gerçek bilgisayardaki performans ve uyumluluk ayrıca denenmeli.

## İlk kontrol

- İlk taramada üç bağlantı ve beş izin anahtarı beklenir. Tümü kapalı başlar. **21 araç kaydı** beş onaylı hedef olduğu gerçeğini değiştirmez. Diğer 16 kayda erişim verilmez.
- **Kenet Studio → Arayüz boyutu** anahtarını aç. **Çalıştır** ile pakete konan Kenet Faz 0 örneğinin 16 arayüz dosyasını ölç. Diğer iki kontrol, modülleri ve bağımlılık kilidini inceler. Kendi diskinden proje seçemezsin.
- **Atlas** ve **Pusula** aynı Memory MCP yazılımını kullanan ayrı örnek projelerdir. Gerçek hesap içermezler. Yalnızca seçtiğin örneğin açık görev sayısı okunabilir.
- **Tüm izinleri kaldır** ile çağrıları durdur. Pencereyi kapatıp yeniden açtığında izinler boş olmalı. Bir oturum en fazla 15 dakika ve toplam 20 denemedir. Pencereyle temas 60 saniye kesilirse yetki düşer. İptal, gönderilmiş okumayı geri alamaz; geç yanıtı engeller.

## İçeride ne çalışır?

```text
Gömülü arayüz → Tauri / Rust → özel stdin ve stdout → Kenet Core
                                                      ├─ Studio (stdio MCP)
                                                      ├─ Atlas  (stdio MCP)
                                                      └─ Pusula (stdio MCP)
```

- [Tauri yapılandırması](src-tauri/tauri.conf.json) yalnızca yerel ana pencereye `panel` komutunu verir. Dış sayfalara gezinme ve yeni pencere açma kapalıdır. `https://ipc.localhost` WebView2 içindeki Tauri protokolüdür; bilgisayarda dinleyen bir HTTP sunucusu değildir.
- [Rust köprüsü](src-tauri/src/bridge.rs) yalnızca paketlenmiş Node’u sabit giriş dosyasıyla çalıştırır. Ortamı temizleyerek başlatır. [Yardımcı süreç](worker.mjs) sabit şemalarla yalnızca oturum, tarama, izin, iptal ve tek okuma isteklerini kabul eder. URL, dosya yolu, komut veya serbest araç argümanı almaz. Bekleyen okuma iptali engellemez. Pencere kapanırken kanal kapanır ve Core durur.
- [İzin ve kota mantığı](../core/panel.mjs) web paneliyle ortaktır, **oturumları ayrı**. Masaüstü paketinde `core/serve.mjs`, Unix soketi veya dış istemci geçidi yoktur. `core/run.mjs` Linux geliştirme ortamına aittir; bu pencereye bağlanmaz.
- Boşta her bağlantı için ayrı sunucu çalışmaz. Tarama aynı anda en çok iki, tek okuma bir MCP süreci kullanır. Örnek grafik dosyaları geçici dizinde oluşturulur ve işlem bitiminde kaldırılır. İzinler ve işlem günlüğü bellektedir. WebView2 kendi sistem önbelleğini oluşturabilir. Bu tasarım kötü amaçlı yerel yazılıma karşı bir güvenlik sınırı değildir.

## Derleme ve doğrulama

**GitHub Actions:** [İş akışı](../.github/workflows/kenet-windows.yml) kendi dosyasını veya `desktop/` altındaki kodu değiştiren dal gönderimlerinde otomatik çalışır. İş akışı varsayılan dala girdikten sonra **Run workflow** ile dal seçerek elle de başlatılabilir. Özel depoda Windows çalıştırmaları Actions kotası tüketebilir. İş akışı yalnızca depoyu okur; GitHub Release yayımlamaz ve kullanıcı bilgisayarında hiçbir şey çalıştırmaz.

Windows işçisi paketi hazırlar, gerçek MCP süreçlerini ve Rust köprüsünü sınar, kilitli bağımlılıklarla Türkçe NSIS kurulumunu derler. [Windows denetimi](verify-windows.ps1) geçici GitHub makinesinde kurulumu yapar, **kurulan** kaynaklardan testleri tekrarlar, uygulamayı başlatır ve Core durumunun yüklendiğini pencere başlığından kontrol eder. Kapanışı ve yardımcı sürecin sonlandığını kontrol etmeden arşivi yüklemez. Bu adımlar `c71bc33` için GitHub’ın `windows-2025` makinesinde geçti. Bu sonuç Windows 10/11’de her donanımda sorunsuz çalışacağı anlamına gelmez.

**Sadece geliştirme için:** Windows x64 üzerinde resmî Node.js **24.24.0** dağıtımı (`LICENSE` dahil), npm, Rust MSVC, Visual Studio C++ Build Tools, Windows SDK ve WebView2 gerekir. İş akışındaki sürümler referanstır. Depo kökünden:

```powershell
cd desktop
npm ci --ignore-scripts --no-fund --no-audit
npm run build
```

Çıktı: `src-tauri/target/release/bundle/nsis/`. Yalnızca `kenet.exe` dosyasını kopyalamak yeterli değildir; `runtime/` yanında olmalıdır. `npm run build` önce `npm run stage` ve `npm test`, sonra `npm run bundle` çalıştırır. [Hazırlama](stage.mjs) üretilen `frontend/` ve `src-tauri/runtime/` klasörlerini sıfırlar; bu klasörlere kendi dosyalarını koyma. Depo kökü ve `lab/memory` bağımlılıkları kilit dosyalarıyla doğrudan paket dizinlerine kurulur. Mevcut `node_modules`, `.kenet`, `.env`, tarayıcı oturumu ve çalışma dizinindeki diğer dosyalar kopyalanmaz.

Linux x64’te aynı Node dağıtımıyla `npm run stage` ve `npm test` yardımcı süreci sınar. `desktop/src-tauri` içinde `rustc --edition 2021 --test src/bridge.rs -o /tmp/kenet-bridge-check` ardından `/tmp/kenet-bridge-check` özel kanalı sınar. Bu testler Tauri penceresini veya Windows kurulumunu doğrulamaz.
