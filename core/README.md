# Kenet Core · Araç merkezi

**Faz 1 · İlk salt okunur yönetici (`kenet-core` 0.1.0-alpha.1)**

Core birden fazla MCP bağlantısının araçlarını keşfeder. Panelden seçilenleri aynı çalışma alanındaki yerel MCP istemcilerine **tek bir listede** sunar. Tüm anahtarlar kapalı başlar. İzin vermek araç çalıştırmaz; bir araç çağrısı için ayrıca panelde **Çalıştır** düğmesine basılması veya istemciden istek gelmesi gerekir.

| Bağlantı | Gerçek sunucu | Bildirilen kayıt | Kullanıcıya açılabilen araçlar |
| --- | --- | ---: | --- |
| Kenet Studio | `kenet-studio` 0.5.0-tools.1 | 3 | Arayüz boyutu, modül haritası, bağımlılık kilidi |
| Atlas | `memory-server` 2.2.3 | 9 | Sadece Atlas örnek projesinin açık görev sayısı |
| Pusula | `memory-server` 2.2.3 | 9 | Sadece Pusula örnek projesinin açık görev sayısı |

**21 kayıt, 21 benzersiz araç değil.** İki proje aynı dokuz yöntemi sunar. Core beş bağlantı–araç çiftine izin verebilir. Memory’nin yazma, silme, genel okuma ve arama dahil diğer 16 kaydı geçide alınmaz. [Studio](../lab/studio/README.md) gerçek Kenet kaynaklarını ölçer. [Memory](../lab/memory/README.md) sunucusu yayımlanmış npm paketidir, ancak iki projenin içeriği sentetiktir. Her projenin örnek sayısı Core çalışırken sabit kalır.

> Tablo geliştirme panelindeki sabit profilleri gösterir. [Masaüstü Alfa 3](../desktop/README.md) ayrı bir kayıt listesi kullanır. Eklenen saat profilleri o pencerenin Core araç listesine girer. **Yerel HTTP araçları bu listeye girmez.** Desteklenen bir HTTP okuması ancak masaüstünde, hedefi ve değerleri gösterilen tek çağrı için onaylanabilir. Masaüstünün kayıtları ve izinleri bu web panelinde veya Unix geçidinde görünmez.

## Kullanım

1. **Yeniden tara** ile bağlantıları kontrol et. Karttaki **Hazır** son `ping` ve `tools/list` kontrolünü ifade eder; sürekli açık bir süreç veya aktif izin değildir. Kartı seçerek sürümü ve kapsamı görebilirsin.
2. **Açık görevler** satırlarından yalnız **Atlas** için anahtarı aç. İstemci artık `atlas__open_nodes` görebilir, `pusula__open_nodes` göremez. Araç adına basınca tam adı ve erişim sınırı gösterilir.
3. **Çalıştır** panelden bir okuma başlatır. Asistanın kendisinin okuması isteniyorsa bu düğmeye gerek yoktur; sekme açıkken çalışma alanındaki istemci ayrı bir çağrı başlatabilir. Sonuç isteği yapana döner. **İşlem günlüğü** çağrının panelden mi yoksa MCP istemcisinden mi geldiğini gösterir, sonuç değerlerini saklamaz.
4. Anahtarı kapat veya **Tüm izinleri kaldır**. Eski liste artık kullanılamaz. İlk izinden itibaren en fazla **15 dakika / toplam 20 deneme** vardır. Araç eklemek süreyi uzatmaz. Sayfadan ayrılırken kapatma isteği gönderilir. Bu istek kaybolursa en geç 60 saniye sekme teması olmadan izin düşer. Arka plana alınan sekmelerde de temas kesilebilir.

## Geliştirme ortamında çalıştırma

Aşağıdaki geliştirme sunucusu ve CLI **Linux, Node.js 24.2+ ve npm** ile sınandı. Özel geçit Unix soketi kullanır. [Windows masaüstü alfası](../desktop/README.md) aynı yöneticiyi ayrı bir pencere ve özel süreç kanalıyla kullanır; bu Unix geçidini başlatmaz. Komutları depo kökünde çalıştır. Bulut önizlemesini kullanmak için kendi bilgisayarına kurulum yapmana gerek yok.

```sh
npm ci --ignore-scripts --no-fund --no-audit
npm ci --prefix lab/memory --ignore-scripts --no-fund --no-audit
node core/serve.mjs
```

Yerel panel `http://127.0.0.1:4323` adresinde açılır. `Ctrl+C` ile kapanır. Kök bağımlılıklarıyla Node 22.17+ üzerinde **yalnız Studio** kullanılabilir. Eksik Memory paketi veya eski Node sürümü varsa ilgili profil devre dışı görünür; başka sunucuya yönlendirme yapılmaz. Ayrı Studio ya da Faz 0 web sunucusunu başlatma zorunluluğu yoktur.

Panel çalışırken aynı kullanıcıyla ikinci bir terminalde:

```sh
node core/run.mjs liste                         # izin yoksa {"tools":[]}
node core/run.mjs ara 'açık görev'              # yalnız izinli listede arama
node core/run.mjs cagir atlas__open_nodes       # sadece Atlas izniyle
node core/run.mjs cagir pusula__open_nodes      # Atlas izni bunun için yetmez
node core/run.mjs cagir open_nodes              # ambiguous: bağlantı adı eksik
node core/run.mjs cagir studio__kenet_modul_haritasi
```

Diğer iki Studio adı `studio__kenet_arayuz_boyutu` ve `studio__kenet_kilit_kontrolu`. Arama kısmi ve Türkçe karakterlere toleranslıdır. Çalıştırma yalnızca **tam** `bağlantı__araç` adıyla olur. CLI çıkış kodu: `0` normal sonuç, `1` işlem tamamlanamadı veya doğrulanamadı, `2` hatalı seçim veya izin yok, `3` doğrulanmış ölçümde inceleme gereken bulgu. Her `cagir` komutu **yeni** istektir. Yanıt kaybolduğunda aynı komutu otomatik tekrarlama.

## Nasıl bağlanıyor?

```text
Panel → izin, iptal veya tek okuma ─────┐
                                        ▼
İstemci → stdio → mcp.mjs → özel soket → Core
                                         ├─ Studio → 18 sabit proje girdisi
                                         ├─ Memory → yalnız Atlas örneği
                                         └─ Memory → yalnız Pusula örneği
```

- [Geçit](gateway.mjs) her yerel istemci için ayrı MCP oturumu kurar. `node core/mcp.mjs` düşük seviyeli stdio girişidir; kendi başına bir komut arayüzü değildir. İstemci ilk olarak `tools/list` almalı, `notifications/tools/list_changed` gelince yenilemelidir. Dışarıya verilen araçlar argüman kabul etmez. İstemciye izin açan bir MCP aracı yoktur.
- [Yerel profiller](profiles.mjs) çalıştırılacak programı, dosya kapsamını, beklenen kimlik ve sürümü, izin verilebilir araçları, sabit argümanları ve sonuç biçimlerini tanımlar. Sunucunun serbest metni talimat olarak kullanılmaz. Yeni bir bağlantı için gözden geçirilmiş profil gerekir. Panel komut, dosya, URL, kullanıcı hesabı veya eklenti almaz.
- [Çalıştırıcı](executor.mjs) taramada en fazla iki, tek okumada bir alt süreç kullanır. Her okumada seçilen sunucu açılır, kimliği, ping yanıtı, güncel araç listesi, şemalar ve okuma bildirimleri denetlenir. **Aynı bağlantıda** tek bir `tools/call` yapılır. İş bitince alt süreç kapatılır. Boşta her profil için ayrı sunucu çalışmaz. Karttaki süre yalnız ping süresidir; rapordaki `ms` süreç hazırlığı, keşif, çağrı ve temizliği kapsar.
- Memory’nin genel `names` argümanı dışarıdan alınmaz. Core her okuma için ayrı geçici dizin ve tek örnek kayıt oluşturur. Mevcut bir hafıza dosyası okunmaz. Doğru proje, beklenen kayıt özeti, boş ilişki listesi ve metin–JSON eşleşmesi gerekir. Studio işlem etiketini geri vermelidir; ölçüm toplamları istemcide hesaplanır. Geçide yalnızca doğrulanmış özet döner.
- [Yönetici](manager.mjs) izin sürümünü işlem başında, çağrıdan hemen önce ve sonuç dönmeden önce kontrol eder. Panel ile MCP aynı kota ve tek işlem kilidini paylaşır. İptal kuyruğa girmez; gönderilmiş okumayı geri alamaz ama geç gelen sonucu yayımlamaz. Doğrulanamayan sunucunun izinleri kalkar; diğer sunucuların izinleri korunur. Yeniden tarama eski izni geri vermez.
- İşlem kimliğinin özeti ilk iznin süre sınırına kadar bellekte tutulur. Aynı kimlikle gelen ikinci çağrı engellenir. İstemci kimlik vermezse her çağrı yeni işlem sayılır. Otomatik araç tekrarı, sonuç önbelleği veya yeniden başlatma sonrası tekrar garantisi yoktur. Günlükteki **doğrulandı** Core’un doğrulamasıdır, bir sohbetin yanıtı kesin olarak aldığına dair alındı değildir.

## Güven sınırı

- Paneldeki geçici anahtar yalnızca aynı anda iki sekmenin bir izni yönetmesini engeller. Gerçek kullanıcı kimlik doğrulaması değildir. Önizleme erişimi olan biri oturum boşken kendi örnek iznini açabilir. Son 24 olayın özeti sunucu belleğinde kalır. Gerçek hesap, özel proje, sır veya kişisel veri kullanma.
- MCP, panelin HTTP portuna açılmaz. Varsayılan soket `.kenet/core/mcp.sock` (`0600`, dizin `0700`). Aynı işletim sistemi kullanıcısı altında o sokete erişen istemciler **aynı izinli listeyi** kullanabilir; belirli bir asistana kimlik doğrulaması yapılmaz. `KENET_CORE_DIR` verilirse iki süreçte de aynı özel dizin olmalıdır. `PORT` yalnızca paneli değiştirir. `--preview` yalıtılmış geliştirme önizlemesi içindir, kişisel bilgisayarında internete açma.
- Bu deneme ayrı çalıştırılan Studio veya başka programları sistem genelinde kısıtlamaz. Node izinleri kötü niyetli kod için güvenli bir sanal makine veya ağ duvarı değildir. Yerel geçit **Arena’nın web menüsüne özel bir MCP kaydı değildir**, kullanıcı bilgisayarına bağlanmaz, sohbeti uyandırmaz. [Fizibilite sınırı](../lab/memory/README.md) geçerlidir.

## Testler

```sh
node --test core/checks.mjs core/integration.mjs
node --test core/scale.mjs   # isteğe bağlı, 100 ayrı örnek profili gerçekten tarar
```

[Politika testleri](checks.mjs) saat ve çağrı sınırlarını, beklerken iptali, tekrarları ve bozuk sonuçları sınar. [Entegrasyon](integration.mjs) gerçek HTTP, soket, stdio, CLI ve beş rotada 20 karışık okumayı denetler. Memory gerektiren test eski Node sürümünde veya paket yoksa atlanır. [Ölçek deneyi](scale.mjs) 100 farklı hizmet ya da gerçek hesap değil, **aynı yayımlanmış MCP’nin 100 ayrı örnek projesi** ile çalışır. Ölçümler [proje hafızasında](../PROJECT_MEMORY.md).
