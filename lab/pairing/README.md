# Kenet · İmzalı tek okuma provası

**Soru:** İstemci, gelen sayının beklediği yardımcı tarafından ve yalnızca kendi isteği için imzalandığını anlayabiliyor mu?

Evet, **aynı makinedeki iki ayrı süreç** için. Başlangıçta hangi açık anahtarın hangi sürece ait olduğunu güvenilir bir yerel program belirliyor. Bu program Arena değil; deney bilgisayarını sohbete bağlamaz. [Windows kurulum testinden](../../PROJECT_MEMORY.md) bağımsızdır ve masaüstü paketinin parçası değildir.

## Panelde dene

**Kenet Lab · İzin provası** bulut önizlemesi açıksa kurulum gerekmez. İstemci ve yardımcı aynı bulut çalışma alanında çalışır. Tarayıcın yalnızca kararını iletir ve bu provanın durumunu gösterir.

1. **İsteği hazırla** ile tek bir imzalı istek oluştur. Sayfayı açmak istek başlatmaz, hazırlık da Atlas’ı okumaz.
2. **Bir kez izin ver** dersen yalnızca Atlas’ın örnek açık görev sayısı okunur. Reddedersen veya süre dolana kadar yanıt vermezsen okuma yapılmaz. İstek imzalandığı andan itibaren **60 saniye** geçerlidir. Okumanın da bu süre içinde tamamlanması gerekir.
3. Yanıt doğrulandığında ekranda bir sayı, **Teknik ayrıntılar** satırında ise bir istek referansı görünür. **Bulut önizlemesinde sayıyı kopyalaman gerekmez.** Bu sohbete “kontrol et” yazman yeterli. Asistan, önizleme çalışırken sonucu ve referansı terminal çıktısından okuyabilir. Panel sohbeti kendiliğinden uyandırmaz.

Yanıt kaybolursa **Durumu kontrol et** yalnızca aynı isteği sorgular; araç tekrar çağrılmaz. Onay sunucuya ulaşmadıysa panel bekleyen isteği iptal etmeye çalışır. **Yeni prova** yeni bir izin vermez, başlangıç ekranına döndürür.

**Taslağı gör** ile [Arena’ya soruyu](ARENA.md) inceleyebilirsin. **E-postada aç** sabit alıcı, konu ve metni e-posta uygulamana aktarır. Uygulama açılmazsa **Metni kopyala** seçeneği var. Taslakta istek referansı, sonuç veya hesap bilgisi yoktur. Panel e-posta göndermez.

## Kendi kopyanda çalıştır

Depo kökünde Node.js **24.2+** kullan. İlk iki komut yalnızca bağımlılıklar yoksa gerekir.

```sh
npm ci --ignore-scripts --no-fund --no-audit
npm ci --prefix lab/memory --ignore-scripts --no-fund --no-audit
node lab/pairing/serve.mjs
```

[Panel](serve.mjs) varsayılan olarak yalnız `http://127.0.0.1:4324` üzerinde dinler. `Ctrl+C` ile kapat. Kendi makinenin terminal çıktısına asistan erişemez. `--preview` yalnızca bulut önizlemesi içindir; tüm ağ arayüzlerinde dinler. Kişisel bilgisayarında bu seçeneği kullanma.

### Web sunucusu olmadan

Aynı provayı kurulumdan sonra internetsiz, kişisel hesap veya API anahtarı olmadan `node lab/pairing/demo.mjs` ile çalıştırabilirsin.

- İlk satıra tam olarak `OKU` yazıp Enter’a bas. Yalnız `atlas__open_nodes` için bir onay verirsin. Başarıda `status: verified`, rota, proje ve `openTasks` döner. Her provada **1–99 arasında yeni bir sentetik tam sayı** üretilir. Çıkış kodu `0`.
- Boş satır veya başka bir yanıt okumayı başlatmaz (`declined`, çıkış `2`). Ek komut argümanı kabul edilmez. `Ctrl+C` ile durdurabilirsin. Süre aşımı, iptal veya doğrulama hatasında sayı yayımlanmaz (çıkış `1`).
- İmzalı istek, üretildiği andan itibaren **60 saniye** geçerlidir. Onay bekleme, keşif, çağrı ve yanıtın kabulü aynı süreye dahildir. Kaybolan veya geç gelen sonucu almak için araç otomatik olarak tekrar çağrılmaz. Komutu tekrar çalıştırırsan bu yeni bir denemedir.

## Tek bir onay neleri kapsıyor?

1. [Yerel başlatıcı](trial.mjs) istemci ve yardımcı için ayrı [süreçler](peer.mjs) ile geçici dizinler açar. İkisi de kendi Ed25519 anahtar çiftini üretir. Başlatıcı yalnız açık anahtarları özel süreç kanallarından karşı tarafa iletir. İmzalı veri girişi (`stdin`, en çok 384 bayt, tek mesaj) yeni eş kaydedemez veya onay veremez.
2. [İstemci](protocol.mjs) yalnız tam rotayı, rastgele 128 bit işlem kimliğini ve başlangıç zamanını içeren bir okuma imzalar. İki yöndeki imza da protokol sürümünü ve iki açık anahtarı rol sırasıyla kapsar. Yardımcı biçimi, hedefi, imzayı ve süreyi doğrulamadan onay istemez. Başka proje, yazma, serbest argüman ve ek alan kabul edilmez.
3. Yardımcı, bu isteğe özel bir onay bileti üretir. Yalnız yerel başlatıcı bunu geri verebilir. İlk onay girişimi, hatalı olsa bile bileti tüketir. Bilet istemciye gönderilmez. Onaydan önce MCP taraması veya araç çağrısı yoktur.
4. [Atlas okuması](atlas.mjs) yalnızca sentetik Atlas profiliyle yeni bir [Core](../../core/README.md) açar. İlk taramanın ardından Core çağrı yapılacak bağlantıda listeyi yeniden doğrular: iki `tools/list`, **tek** `tools/call` → `open_nodes({names: ["Atlas"]})`. Çağrı öncesinde süre ve izin tekrar kontrol edilir. [Memory](../memory/README.md) kaydı doğrulanır ve Core izni kapanır.
5. Yardımcı, doğrulanmış rapordan yalnız proje adını ve sayıyı alır. Bunları **imzalı isteğin tamamının SHA-256 özetiyle** birlikte imzalar. İstemci yalnız ilk yanıtı sınar. Eşin imzası, bekleyen isteğin özeti, içerik veya süre uyuşmazsa sonuç yoktur. Komut, başarıyı ancak iki süreç de normal çıkıp geçici dosyalar temizlenince bildirir.

## Panelde karar ve kayıtlar

- [Panel sunucusu](http.mjs) yalnızca sabit arayüzü ve beş işlemi sunar: hazırlama, onay, ret, iptal, durum. Hedef, araç argümanı, dosya yolu veya adres almaz. Aynı anda yalnızca bir prova çalışır. Tüm ziyaretçiler toplamda dakikada en çok sekiz prova başlatabilir.
- [Karar denetimi](approvals.mjs) her sayfadaki rastgele pencere kimliğini, işlem kimliğini ve onay ya da ret için üretilen tek kullanımlık değeri eşleştirir. Bu değer yardımcının onay bileti değildir. Görünen sekiz haneli referans imzalı isteğin SHA-256 özetinin başıdır; kimlik veya izin kanıtı değildir. Önizlemeye erişebilen biri kendi sentetik provasını başlatabilir.
- [İşlem geçmişi](web/app.js) sekmenin belleğinde yalnızca son sekiz denemenin saatini, referansını ve durumunu tutar. Yenilemede geçmiş silinir ve süren istek için iptal denenir. Sunucu, kayıp HTTP yanıtını aynı pencere ve işlem için kurtarabilmek üzere biten sonucu **iki dakika** bellekte tutar. Yeniden başlatma bu kayıtları siler.
- Terminale biten işlemin sıra numarası, durumu, onay bilgisi, varsa referansı ve **yalnız doğrulanmışsa** örnek sayı yazılır. Ham MCP yanıtı, anahtarlar ve tek kullanımlık onay kodları yazılmaz. İki dakikalık süre terminal çıktısını silmez. Bu deney gerçek hesap verileri için tasarlanmadı.

## İptal ve güven sınırı

- Gönderilmeden iptal edilen çağrı yapılmaz. Gönderilmiş bir okumayı geri almak mümkün değildir. Yardımcı iptalden sonra sonuç imzalamaz; istemci de iptal ettiği isteğin yanıtını kabul etmez. Daha önce teslim edilmiş veri geri çekilemez.
- Her çalıştırmada iki anahtar da yenilenir. Eski mesajlar yeni çiftte geçmez. Bu, tek denemede **en çok bir** okuma ve bir kabul sağlar; makineler arasında kalıcı işlem kaydı veya kesin teslim garantisi değildir.
- İmza, içeriği **şifrelemez** ve doğru özel anahtarı kullanan programın dürüst olduğunu kanıtlamaz. Başlatıcı açık anahtarları ve sonucu görür. Bu yerel testte `OKU` programla da verilebilir; kullanıcı kimliğinin veya fiziksel onayın kanıtı değildir. İşletim sistemi, saat, başlatıcı ve kurulu kod güvenilir varsayılır.
- Gerçek cihaz eşleştirmesi, güvenli ilk anahtar doğrulaması, ağ üzerinden şifreli iletişim, kalıcı anahtar yönetimi ve Arena’daki sohbetin kimliği bu kapsamın dışında. [Arena’ya soru taslağı](ARENA.md) gönderilmedi. Resmî yöntem ve ayrı kullanıcı onayı olmadan cihazlar arası deneme yapılmamalı.

## Sınamalar

```sh
node --test lab/pairing/checks.mjs lab/pairing/panel-checks.mjs
```

[Denetimler](checks.mjs) farklı anahtarları, geçerli imzalı ama kapsam dışı mesajları, değiştirilmiş sayıyı, yanlış istek özetini, eski çerçeveleri, eşzamanlı çift onayı, iptali ve zaman sınırını sınar. Gerçek stdio trafiği ayrıca gözlenir. İki süreçli komut ve onay girdisi de test edilir.

[Panel testleri](panel-checks.mjs) taslağı, pencerelerin ayrılmasını, mükerrer kararı, iptali, bağlantı kesintisini, süre sonunu ve kayıtların silinmesini denetler. Son test gerçek HTTP istekleriyle önce reddeder, ardından yeni isteğe izin verir; ekrana gidecek veriyle terminale iletilen sonucu karşılaştırır. Eski Node sürümünde veya Memory kurulmadığında entegrasyon testleri atlanır; bu tam doğrulama değildir.

### Gerçek tarayıcıyla otomatik prova

[Tarayıcı testi](browser/check.mjs) kendi panelini geçici bir yerel portta açar. Açık önizlemeye veya kişisel tarayıcı oturumuna bağlanmaz. Kararları otomasyon verir; e-posta uygulaması açılmaz. Yukarıdaki iki bağımlılık kurulumuna ek olarak, depo kökünde:

```sh
npm ci --prefix lab/pairing/browser --include=dev --ignore-scripts --no-fund --no-audit
npm test --prefix lab/pairing/browser
```

Windows’ta kurulu **Microsoft Edge** kullanılır. Linux’ta `KENET_CHROMIUM` ortam değişkenini uyumlu bir Chromium çalıştırılabilir dosyasının tam yoluna ayarla. Test bağımlılığı `playwright-core` tarayıcı indirmez. Yedi ekran görüntüsünü saklamak istersen `KENET_LAB_SCREENSHOTS` için henüz oluşturulmamış bir klasör yolu ver.

| Deneme | Tarayıcıda ve terminalde beklenen |
| --- | --- |
| İptal | Hazırlık yanıtı geç gelse bile istek iptal edilmiş kalır. |
| Ret | İkinci sekme araya giremez. İlk sekme reddeder, sayı dönmez. |
| Süre sonu | Test gerçekten 60 saniyelik izin süresinin dolmasını bekler. Onay gönderilmez. |
| Onay ve yanıt kaybı | Çift tıklama tek onay gönderir. Tamamlanan okumaya ait HTTP yanıtı düşürülür. **Durumu kontrol et** yalnızca sorgu yapar; sayı ve referans ilk yanıtla eşleşir. |

[Windows iş akışı](../../.github/workflows/kenet-lab.yml) atlanan testi kabul etmez. Dört kararın durumu ve referansı terminalle eşleşince son sentetik sayıyı raporlar. [Başarılı Edge çalıştırması](https://github.com/thesyntax1/Kenet/actions/runs/49833163769/job/153546368111) **29/29** test ve yukarıdaki dört denemeyi geçti. **Kenet-Lab-Windows-Edge** arşivinde ekran görüntüleri bulunur, kurulum dosyası değil. Bu sonuç bir kullanıcı onayı veya [kurulu Windows penceresi](../../desktop/README.md) sınaması değildir.
