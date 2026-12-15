# Kenet Studio · Proje kontrolü

Studio, [Kenet Faz 0](../../README.md) kaynakları için **üç gerçek, salt okunur MCP aracı** sunar. Aynı araçları hem Türkçe panel hem de komut satırı çağırabilir. Sabit örnek sonuç gösterilmez. İncelenen proje, Studio’nun kendisi veya kullanıcının bilgisayarı değil, bu çalışma alanındaki Faz 0 sürümüdür.

## Panelde

- **Arayüz boyutu** grafiği 16 dosyanın dağılımını gösterir. **Ayrıntılar** ile dosyaları boyuta göre gör.
- **Modül haritası** üzerinde bir dosyaya tıkla veya klavyeyle seç. İlgili çizgiler vurgulanır. Dar ekranda tablo, **Ayrıntılar** bölümünde hedefler ve bulgular görünür.
- **Bağımlılık kilidi** üç ana paketin istenen ve kilitlenen sürümlerini karşılaştırır. **Erişimi incele** tüm kontrollerin izinli 18 proje girdisini gösterir.
- **Yenile** yalnızca seçili aracı, **Tümünü çalıştır** üç aracı sırayla çağırır. Araçlar arasında gezinmek yeni ölçüm başlatmaz. **Raporu indir** son sonuçları ve en fazla 12 doğrulanmış çağrının zamanını, süresini ve bulgu durumunu JSON olarak verir.

**Tamamlandı** ölçümün doğrulandığı, **Bulgu var** geçerli bir sonuçta inceleme gerektiği anlamına gelir. İstek doğrulanamazsa yeni sonuç yayımlanmaz. Son doğrulanan sonuç ekranda kaldığında uyarı gösterilir. Tek tek yenilenen araçların zamanları farklı olabilir; üç ölçüm aynı dosya sistemi anının garantisi değildir.

## Aynı projede çalıştırma

Node.js 22.17+ ve kök projenin bağımlılıkları yeterli. Ayrı model, hesap, Python, tarayıcı sürücüsü veya `lab/memory` kurulumu gerekmez. Depo kökünden:

```sh
npm ci --ignore-scripts --no-fund --no-audit  # yalnızca bağımlılıklar yoksa
node lab/studio/serve.mjs                     # yerel panel: http://127.0.0.1:4322
```

Sunucu açılırken tek bir stdio MCP oturumu başlatıp üç aracı ölçer. Paneli yeniden açmak veya `/api/rapor` okumak kayıtlı son raporu verir. Aynı sunucuya yapılan diğer çağrılar, tarayıcıda yeniden veri alındığında görünür. `Ctrl+C` ile kapatılır. `PORT` dinleme portunu seçer. `--preview` yalnızca yalıtılmış geliştirme önizlemesi içindir; kişisel bilgisayarda internete açma.

Panel olmadan da her komut kendi bağımsız stdio oturumunu açıp kapatır. Bu sonuçlar panelin günlüğüne yazılmaz.

```sh
node lab/studio/run.mjs liste   # tools/list, ölçüm yok
node lab/studio/run.mjs boyut   # kenet_arayuz_boyutu
node lab/studio/run.mjs modul   # kenet_modul_haritasi
node lab/studio/run.mjs kilit   # kenet_kilit_kontrolu
node lab/studio/run.mjs hepsi
```

Çıkış kodu `0` normal, `1` doğrulanamayan işlem, `2` geçersiz seçim, `3` doğrulanmış sonuçta bulgu. `ms` yalnızca ilgili MCP çağrısı ve istemci doğrulamasının süresi; süreç açma, ağ veya bir sohbetin yanıt süresi değildir.

## Kapsam ve yorumlama

| Kontrol | Ölçtüğü | Ölçmediği |
| --- | --- | --- |
| Boyut | `site/` içindeki sabit HTML, SVG, CSS, 7 JS ve 6 WOFF2 dosyası. Her biri için ham ve gzip boyutundan küçük olanın toplamı sıkıştırma tahminidir. 1 KiB = 1024 bayt. | Gerçek bir sayfanın aktardığı veri, yükleme hızı veya tüm deponun boyutu. İki ayrı ekranın dosyaları da sayılır. |
| Modül | Node `SourceTextModule` ile ayrıştırma; `./dosya.js` ve `/dosya.js` biçimindeki bilinen statik hedefler, döngüler, `link.js` ve `once.js` üzerinden ulaşılamayan modüller. | Kod çalıştırma, dinamik içe aktarımlar, tam derleme, tarayıcı uyumluluğu. Bilinmeyen hedeflerin yalnızca sayısı bildirilir, hedef açılmaz. |
| Kilit | Kök paket ve v3 kilit kaydı, tam `x.y.z` sürümleri, npm kayıt adresi ve SHA-512 alanı biçimi. | Paket indirme, içerik özetini yeniden hesaplama, güvenlik taraması veya yüklü paketleri doğrulama. |

[İzin listesi](catalog.mjs) sabit. İstekler yol, URL, komut, hesap veya ek argüman alamaz. [Ölçüm kodu](measure.mjs) boş, okunamayan, bağlantılı veya 512 KiB üzerindeki dosyaları geçerli ölçüm saymaz. [İstemci](client.mjs) alt sürece deney kodu, bağımlılıkları ve bilinen girdiler için Node okuma izni verir. Yazma ve yeni süreç başlatma yetkisi vermez. Bu izinler kötü niyetli kod için tam yalıtım değildir.

Her seçimde `tools/list` yenilenir. Sunucu kimliği, araç kümesi, salt okunur bildirimler, giriş ve çıkış biçimi denetlenir. Her çağrının rastgele işlem etiketi, metin ve yapısal çıktı eşleşmesi, katı şema ve toplamları doğrulanır. Bu bir kimlik doğrulama sistemi değildir. Hata ve sürenin aşılması halinde otomatik araç tekrarı yoktur.

Panelde yalnızca dört sabit kontrol eylemi vardır. Tek eşzamanlı işlem, sunucu başına dakikada en fazla 60 başlatma, gövdesiz POST ve aynı kaynak için özel başlık kullanılır. Önizlemeye erişebilenler aynı özetleri görüp bu kontrolleri çalıştırabilir. Kişisel veri, sır veya özel proje için tasarlanmamıştır. Genel bir MCP geçidi, Arena bağlantı kaydı ya da masaüstü eşleştirmesi değildir. [Önceki fizibilite](../memory/README.md) sınırları geçerlidir.

## Test

```sh
node --experimental-vm-modules --disable-warning=ExperimentalWarning --test lab/studio/checks.mjs
npm test  # bağımsız v0.4 tarayıcı prototipi
```

[Kontroller](checks.mjs) gerçek stdio ve HTTP akışını, okuma kapsamını, 20 ardışık çağrıyı, hatalı girdileri, tutarsız sonuçları, iptali, işlem çakışmasını ve günlük sınırını sınar. Son uygulama ölçümleri [proje hafızasında](../../PROJECT_MEMORY.md).
