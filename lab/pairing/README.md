# Kenet · İmzalı tek okuma provası

**Soru:** İstemci, gelen sayının beklediği yardımcı tarafından ve yalnızca kendi isteği için imzalandığını anlayabiliyor mu?

Evet, **aynı makinedeki iki ayrı süreç** için. Başlangıçta hangi açık anahtarın hangi sürece ait olduğunu güvenilir bir yerel program belirliyor. Bu program Arena değil; deney bilgisayarını sohbete bağlamaz. [Windows kurulum testinden](../../PROJECT_MEMORY.md) bağımsızdır ve masaüstü paketinin parçası değildir.

## Deneme

Depo kökünde Node.js **24.2+** kullan. İlk iki komut yalnızca bağımlılıklar yoksa gerekir. Kurulumdan sonra prova internet, web sunucusu, kişisel hesap veya API anahtarı kullanmaz.

```sh
npm ci --ignore-scripts --no-fund --no-audit
npm ci --prefix lab/memory --ignore-scripts --no-fund --no-audit
node lab/pairing/demo.mjs
```

- İlk satıra tam olarak `OKU` yazıp Enter’a bas. Yalnız `atlas__open_nodes` için bir onay verirsin. Başarıda `status: verified`, rota, proje ve `openTasks` döner. Her provada **1–99 arasında yeni bir sentetik tam sayı** üretilir. Çıkış kodu `0`.
- Boş satır veya başka bir yanıt okumayı başlatmaz (`declined`, çıkış `2`). Ek komut argümanı kabul edilmez. `Ctrl+C` ile durdurabilirsin. Süre aşımı, iptal veya doğrulama hatasında sayı yayımlanmaz (çıkış `1`).
- İmzalı istek, üretildiği andan itibaren **60 saniye** geçerlidir. Onay bekleme, keşif, çağrı ve yanıtın kabulü aynı süreye dahildir. Kaybolan veya geç gelen sonucu almak için araç otomatik olarak tekrar çağrılmaz. Komutu tekrar çalıştırırsan bu yeni bir denemedir.

## Tek bir onay neleri kapsıyor?

1. [Yerel başlatıcı](trial.mjs) istemci ve yardımcı için ayrı [süreçler](peer.mjs) ile geçici dizinler açar. İkisi de kendi Ed25519 anahtar çiftini üretir. Başlatıcı yalnız açık anahtarları özel süreç kanallarından karşı tarafa iletir. İmzalı veri girişi (`stdin`, en çok 384 bayt, tek mesaj) yeni eş kaydedemez veya onay veremez.
2. [İstemci](protocol.mjs) yalnız tam rotayı, rastgele 128 bit işlem kimliğini ve başlangıç zamanını içeren bir okuma imzalar. İki yöndeki imza da protokol sürümünü ve iki açık anahtarı rol sırasıyla kapsar. Yardımcı biçimi, hedefi, imzayı ve süreyi doğrulamadan onay istemez. Başka proje, yazma, serbest argüman ve ek alan kabul edilmez.
3. Yardımcı, bu isteğe özel bir onay bileti üretir. Yalnız yerel başlatıcı bunu geri verebilir. İlk onay girişimi, hatalı olsa bile bileti tüketir. Bilet istemciye gönderilmez. Onaydan önce MCP taraması veya araç çağrısı yoktur.
4. [Atlas okuması](atlas.mjs) yalnızca sentetik Atlas profiliyle yeni bir [Core](../../core/README.md) açar. İlk taramanın ardından Core çağrı yapılacak bağlantıda listeyi yeniden doğrular: iki `tools/list`, **tek** `tools/call` → `open_nodes({names: ["Atlas"]})`. Çağrı öncesinde süre ve izin tekrar kontrol edilir. [Memory](../memory/README.md) kaydı doğrulanır ve Core izni kapanır.
5. Yardımcı, doğrulanmış rapordan yalnız proje adını ve sayıyı alır. Bunları **imzalı isteğin tamamının SHA-256 özetiyle** birlikte imzalar. İstemci yalnız ilk yanıtı sınar. Eşin imzası, bekleyen isteğin özeti, içerik veya süre uyuşmazsa sonuç yoktur. Komut, başarıyı ancak iki süreç de normal çıkıp geçici dosyalar temizlenince bildirir.

## İptal ve güven sınırı

- Gönderilmeden iptal edilen çağrı yapılmaz. Gönderilmiş bir okumayı geri almak mümkün değildir. Yardımcı iptalden sonra sonuç imzalamaz; istemci de iptal ettiği isteğin yanıtını kabul etmez. Daha önce teslim edilmiş veri geri çekilemez.
- Her çalıştırmada iki anahtar da yenilenir. Eski mesajlar yeni çiftte geçmez. Bu, tek denemede **en çok bir** okuma ve bir kabul sağlar; makineler arasında kalıcı işlem kaydı veya kesin teslim garantisi değildir.
- İmza, içeriği **şifrelemez** ve doğru özel anahtarı kullanan programın dürüst olduğunu kanıtlamaz. Başlatıcı açık anahtarları ve sonucu görür. Bu yerel testte `OKU` programla da verilebilir; kullanıcı kimliğinin veya fiziksel onayın kanıtı değildir. İşletim sistemi, saat, başlatıcı ve kurulu kod güvenilir varsayılır.
- Gerçek cihaz eşleştirmesi, güvenli ilk anahtar doğrulaması, ağ üzerinden şifreli iletişim, kalıcı anahtar yönetimi ve Arena’daki sohbetin kimliği bu kapsamın dışında. [Arena’ya soru taslağı](ARENA.md) gönderilmedi. Resmî yöntem ve ayrı kullanıcı onayı olmadan cihazlar arası deneme yapılmamalı.

## Sınamalar

```sh
node --test lab/pairing/checks.mjs
```

[Denetimler](checks.mjs) farklı anahtarları, geçerli imzalı ama kapsam dışı mesajları, değiştirilmiş sayıyı, yanlış istek özetini, eski çerçeveleri, eşzamanlı çift onayı, iptali ve zaman sınırını sınar. Gerçek stdio trafiği ayrıca gözlenir. İki süreçli komut ve onay girdisi de test edilir. Eski Node sürümünde veya Memory kurulmadığında entegrasyon testleri atlanır; bu tam doğrulama değildir.
