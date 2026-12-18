# Kenet · v0.5 fizibilitesi

**Soru:** Bu sohbette, hazır bağlantılar arasında bulunmayan bir MCP aracını kullanıp sonucu kullanıcıya kopyalatmadan alabilir miyiz?

**Aynı bulut çalışma alanında evet. Kullanıcının bilgisayarında henüz doğrulanmadı.** Asistan, bu depodaki Kenet komutunu çalıştırdı. Kenet, MCP projesinin yayımladığı Memory sunucusunu ayrı bir süreçte açtı. Dokuz araç keşfetti ve yalnızca `open_nodes` ile örnek **Kuzey** projesinin açık görev sayısını okudu. Sonuç komut çıktısıyla asistana döndü. Sunucu gerçek, kayıtlar sentetikti.

Bu çalışma ayrı bir deneydir (`0.5.0-lab.1`). [Tarayıcı prototipi](../../README.md), kurulum gereksinimleri ve indirme paketi v0.4.0 olarak kaldı.

## Nerede çalıştı?

```text
Etkin sohbet → kod çalıştırma aracı → Kenet deney istemcisi
                                    ↕ stdio: tools/list → tools/call
                                    Memory MCP → yalnız Kuzey.jsonl
```

- **v0.4** açık tarayıcı sekmesinden kullanıcı izniyle sentetik sonuç döndüğünü gösterdi. Tarayıcı bir masaüstü MCP sunucusu değildi.
- **v0.5** farklı bir geliştiricinin MCP sunucusundan tarayıcı, ortak SQLite ve Kenet’e özel sunucu kodu olmadan sonuç aldı. İstemciyle sunucu **farklı süreçlerde, aynı makinedeydi**. Asistan komutu başlattı; araç kendiliğinden sohbete eklenmedi.
- **Eksik kanıt:** Başka bir cihazdaki belirli bir araç ile **bu sohbet** arasında desteklenen, kimliği doğrulanmış, iptal edilebilir bağlantı. İki deney bu bağlantıyı birlikte de kanıtlamaz. Kalıcı erişim, sohbeti dışarıdan uyandırma, hizmet hesabı veya ağ üzerinden çalışma denenmedi.

## Ölçümler

Linux x64, Node.js 24.24.0, `@modelcontextprotocol/client@2.5.0` ve `@modelcontextprotocol/server-memory@2.2.3`. İkinci kurulum, kök projenin kodu ve bağımlılıkları olmadan ayrı bir klasörde kilit dosyasıyla yapıldı.

| Kurulum | Test | Doğrulanmış okuma | Kapsam dışı istekte ret | Okuma süresi: en az / ort. / en çok |
| --- | ---: | ---: | ---: | ---: |
| Depoda | 8/8 | 20/20 | 8/8 | 420 / 495 / 610 ms |
| Temiz kurulum | 8/8 | 20/20 | 8/8 | 449 / 518 / 587 ms |

Her seride 28 ayrı komut süreci açıldı. Her izinli okumada sunucu ve veri yeniden oluşturuldu. Süre, süreç açma ve temizliği içerir. Bunlar **aynı makinede yapılan denemelerdir**; farklı sohbetleri, hesapları veya cihazları temsil etmez. Kök projenin Node.js 22.22.3 üzerindeki 60/60 testi de geçti.

## Deneyi tekrarlama

Yalnızca bu alt klasör için **Node.js 24.2+** ve npm gerekir. Mevcut sohbetin sonucunu almak için kullanıcının bunları kurması gerekmez.

```sh
cd lab/memory
npm ci --ignore-scripts --no-fund --no-audit
npm test
npm run demo -- open_nodes Kuzey    # doğrulanmış, rastgele bir deneme sayısı
npm run demo -- open_nodes Güney    # beklenen: forbidden, çıkış 2
```

Çıkış `0` yalnızca `verified` için, `2` ret veya geçersiz yanıt, `1` beklenmeyen hata içindir. Başarıda `openTasks` 1–99 arasında bir tam sayıdır. Her komut yeni deneydir. Deney komutu hesap, dosya yolu, çalıştırılacak program veya URL seçeneği sunmaz.

### Ne denetleniyor?

1. [demo.mjs](demo.mjs) yalnızca tam `open_nodes Kuzey` isteğini kabul eder. Başka hedef, eksik veya ek argüman, genel okuma, arama ve yazma **sunucuyu başlatmadan** reddedilir. Bu sabit bir test kuralıdır; kullanıcı kimlik doğrulaması değildir.
2. Kenet her denemede geçici bir klasör açar. [Örnek kayıt ve kısıtlı süreç tanımı](fixture.mjs) Core ile paylaşılır; bu deney komutunun tek hedefi hâlâ Kuzey’dir. İki örnek projeyi **ayrı JSONL dosyalarına** yazar. Memory 2.2.3, `open_nodes` için bile dosyadaki tüm kayıtları yükler ve istenmeyen kayıtlarla ilişkileri de döndürebilir. Bu nedenle yalnızca isimle filtrelemeye güvenilmez. Sunucu kodu değiştirilmedi. [1](https://github.com/modelcontextprotocol/servers/tree/main/src/memory)
3. Alt sürece deneyin bağımlılıkları ve yalnızca `Kuzey.jsonl` için Node dosya okuma izni verilir. Üst sürecin `MEMORY_FILE_PATH` ve `KENET_DATA` ayarları kullanılmaz; ortam değişkenleri topluca aktarılmaz. Yazma ve yeni süreç izni verilmez. Node izinleri hatalara karşı önlemdir; kötü niyetli kodu yalıtan bir işletim sistemi veya ağ sınırı değildir. [1](https://nodejs.org/docs/latest-v24.x/api/permissions.html)
4. [client.mjs](client.mjs) sunucunun bildirdiği ad ve sürümü, güncel listedeki tek eşleşmeyi, okuma ipuçlarını ve şema alanlarını kontrol eder. Sunucunun kendi beyanı yetki vermez. Tek çağrı `open_nodes({names: ["Kuzey"]})` olur. Adım başına 5 saniye, işlem için 10 saniyelik iptal sinyali vardır; araç çağrısı tekrarlanmaz.
5. İstemci yalnızca tek kayıt, doğru tür ve boş ilişki listesi kabul eder. Rastgele 128 bitlik deney kimliği ile sayının SHA-256 özeti hazırlıkta hesaplanır. Okuma işlevi dosya yolu veya beklenen sayı yerine bu özeti alır. Yapısal sonuç ve metindeki JSON da eşleşmelidir. Ham metin, deney kimliği ve diğer kayıtlar çıktıya taşınmaz. Özet bu testin doğruluk kontrolüdür, uzaktaki bir cihazın kimliğini kanıtlamaz.
6. [checks.mjs](checks.mjs) gerçek süreçte bir `tools/list` ve tek `tools/call` gözler. Aynı Node izinleriyle ikinci dosyayı okumanın ve ilk dosyaya yazmanın engellendiğini ayrıca sınar. Yanlış sunucu, değişen liste, ek ilişki, eski yanıt, sayı değişikliği, hatalı tip, iptal, geç ve kayıp yanıt için kontrollü hatalar kullanır. Normal çıkışta süreç kapatılır ve iki deneme dosyası silinir.

## Arena tarafındaki karar · 12 Aralık 2026

- Arena, bağlı depoda komut çalıştırmayı ve bulut ortamında önizlemeyi belgeliyor. Bu, kişisel bilgisayarın dosyalarına erişim yetkisi değildir. [2](https://arena.ai/blog/coding-in-agent-mode) [3](https://help.arena.ai/articles/5432423882-how-to-use-agent-mode)
- Bağlantı duyurusu ve yardım belgesi hazır uygulama seçimini, onayı ve açıp kapatmayı anlatıyor. Kullanıcı da kendi menüsünde yalnızca hazır seçenekler gördü. İncelenen belgelerde Web Agent’a kullanıcı tanımlı MCP sunucusu kaydı doğrulanamadı. Bu, tüm hesaplarda imkânsız olduğu anlamına gelmez. [1](https://arena.ai/blog/connectors-in-agent-mode) [2](https://help.arena.ai/articles/6934758149-connect-your-apps-to-arena)
- MCP bağlantısını onu kullanacak uygulama başlatır. Bir sunucu çalıştırmak, o sunucuyu başka bir uygulamanın araçları arasına kaydetmez. [1](https://modelcontextprotocol.io/docs/2026-07-28/learn/architecture)
- Arena API ayrı bir anahtar ve kullanıma göre ücretlendirilen bir istemci yolu sunar; bu deneyde kullanılmadı. Web oturumunu otomatikleştirme, çerez aktarma, sayfayı gömme veya belgelenmemiş uçlara bağlanma da çözüm olarak seçilmedi. [5](https://platform.arena.ai/docs/api) [1](https://help.arena.ai/articles/5629909088-terms-of-use)

## Daha sonraki Windows deneyi neyi değiştirdi?

[Kurulu Kenet’teki Atlas deneyi](https://github.com/thesyntax1/Kenet/actions/runs/49615297062) başka bir bulut makinesinde çalıştı. Etkin sohbetten yapılan dal gönderimi GitHub Actions işini başlattı; asistan doğrulanmış sentetik sayıyı GitHub denetiminden okudu. Kullanıcı sonuç taşımadı. [Bu yol](../../desktop/README.md) bir yazılım testi; Kenet’i Arena’nın araç menüsüne kaydetmiyor, kapalı sohbeti uyandırmıyor ve kullanıcının bilgisayarını eşleştirmiyor. Arena’nın [deneysel tarayıcısı](https://help.arena.ai/articles/5347723454-arena-experiments-browser-use-in-agent-arena) da kullanıcının masaüstünde değil, ajanın çalışma ortamında açılıyor.

**Öneri:** Gerçek hesap bağlantısını beklet. Önce Arena’dan desteklenen yöntemi doğrula. Ardından yalnızca ayrı onayla, başka cihazda tek zararsız okuma, yanlış cihaz ve kapsam reddi, iptal ve sonucun aynı sohbete dönüşünü sına. Önizlemeyi kalıcı bir hizmet veya hesap taşıyıcısı kabul etme.

## İmzalı yerel deneme ve açık soru

[İki süreçli prova](../pairing/README.md), bir sentetik Atlas yanıtının beklenen anahtarla ve tam o istek için imzalandığını denetliyor. Anahtarları tanıştıran program da aynı makinede. Bu, başka bir bilgisayarı veya Arena hesabını doğrulamıyor.

[Arena’ya sorulabilecek kısa İngilizce soru ve yanıtı değerlendirme ölçütleri](../pairing/ARENA.md) hazırlandı, **gönderilmedi**. Genel iletişim adresi ile onaylı bağlantı başvuru kanalı aynı şey değil.
