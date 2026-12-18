# Windows'ta deneme listesi

Bu liste, GitHub Actions'ta üretilen paketi kendi bilgisayarında denemek için.
Kod tarafında yapılabilecekler yapıldı: paket gerçek bir Windows makinesinde
derleniyor, içindeki kod denetleniyor, boyutu ve sha256 özeti karşılaştırılıyor.
Kurulumun, girişin ve arayüzün çalışması ise ancak senin makinende görülebilir.
Aşağıdaki adımlardan biri takılırsa hangi adımda takıldığını yaz, oradan devam
ederim.

## 1. Paketi indir

1. https://github.com/thesyntax1/Kenet/actions/workflows/desktop-build.yml
2. En üstteki yeşil çalıştırmayı aç, sayfanın altındaki **Artifacts** bölümünden
   `Arena-Desktop-1.9.5-windows-x64` dosyasını indir.
3. Zip'i bir klasöre çıkar. İçinde üç dosya var:

   - `Arena-Desktop.exe` — uygulamanın kendisi (uygulama içi güncelleyicinin
     indirdiği dosya)
   - `Arena-Desktop-Setup.exe` — küçük kurulum programı
   - `Arena-Desktop.exe.sha256` — özet dosyası

Paketler imzasız. Windows SmartScreen "bilinmeyen yayıncı" uyarısı verir;
"Ek bilgi → Yine de çalıştır" ile geçilir. İmzalama ayrı bir iş
(`docs/RELEASE_SIGNING.md`), bu pakette yok.

## 2. Özeti doğrula (30 saniye)

PowerShell'i zip'in çıkarıldığı klasörde aç:

```powershell
(Get-FileHash .\Arena-Desktop.exe -Algorithm SHA256).Hash.ToLower()
Get-Content .\Arena-Desktop.exe.sha256
```

İki satırdaki ilk değer aynı olmalı. Aynıysa indirme bozulmamış.

## 3. Kur ve aç

1. `Arena-Desktop-Setup.exe` çift tıkla.
2. Kurulum bittiğinde uygulamayı aç.
3. İlk açılışta ne olduğunu not et: pencere açıldı mı, giriş ekranı geldi mi,
   konsol penceresi (siyah kutu) göründü mü? Siyah kutu görünmemesi gerekiyor.

Beklenen: tek bir pencere açılır, Arena hesabıyla giriş istenir. Uygulama kendi
makinesinde `127.0.0.1` üzerinde rastgele bir portta dinler; dışarıya port
açmaz.

## 4. Sırayla dene

Her satırı "çalıştı / çalışmadı" diye işaretle:

- [ ] Arena hesabıyla giriş (kendi hesabın; iki adımlı doğrulama varsa kod ekranı)
- [ ] Model seçip tek mesaj gönderme, yanıtın akarak gelmesi
- [ ] Sohbet listesinde sohbetin görünmesi, uygulamayı kapatıp açınca durması
- [ ] Bir klasörü Workspace olarak seçme, dosya ağacının görünmesi
- [ ] Bir dosyaya tıklayıp önizleme açılması
- [ ] Ayarlar → hesap ekleme ve hesap değiştirme
- [ ] Uzun bir yanıtı durdurma (Stop) düğmesi
- [ ] Uygulamayı kapatma: pencere kapanınca süreç de bitmeli
      (Görev Yöneticisi → Ayrıntılar → `Arena-Desktop.exe` kalmamalı)

## 5. Kaldırma

Ayarlar → Uygulamalar → Arena Desktop → Kaldır. Sonra:

- [ ] Program Files altındaki klasör gitti mi
- [ ] Başlat menüsü kısayolu gitti mi
- [ ] `C:\Users\<kullanıcı>\.arena-personal` duruyor mu

Son madde bilerek: kaldırma hesap bilgilerini silmiyor. Silinmesini istiyorsan o
klasörü elle silmen gerekiyor (içinde çerezler ve sohbetler var).

## 6. Bir şey ters giderse

Şunları bana yaz, yeter:

- Hangi adımda durdu
- Ekranda çıkan hata metni (varsa ekran görüntüsü)
- `C:\Users\<kullanıcı>\.arena-personal\desktop.log` dosyasının son 50 satırı
  (uygulama bu dosyaya yazıyor)

## 7. Hâlâ eksik olanlar

Dürüst liste, sırayla:

1. **İmza yok.** SmartScreen uyarısı, antivirüsün şüphelenmesi normal. Kod
   imzalama sertifikası olmadan "profesyonel kurulum" sayılmaz.
2. **Kurulum/kaldırma artık otomatik test ediliyor.** `desktop-build.yml`
   içindeki "Windows · kurulum duman testi" işi paketi gerçek bir Windows
   makinesinde sessizce kuruyor, kısayolu ve kaydı denetliyor, uygulamayı açıp
   yerel portu dinlediğini görüyor, sonra sessizce kaldırıp iz kalmadığını
   doğruluyor. Yine de senin makinende elle bir tur değerli: kurulum ekranı,
   SmartScreen ve giriş akışı orada görülüyor.
3. **Uzun süreli kullanım denenmedi.** Saatlerce açık kalan uygulamada bellek
   ve akış davranışı ölçülmedi.
4. **Güncelleyici kendi kendine test edilmedi.** Uygulama içi güncelleme, GitHub
   sürümüne bağlı; gerçek bir sürüm yayınlanmadan denenemez.
5. **Ağ tarafı.** Üç indirme yolu artık sabitlenmiş taşıma kullanıyor
   (`arena/pinned_https.py`): adres bir kez çözülüp doğrulanıyor, soket o
   adrese bağlanıyor. Ayrıntı `KNOWN_ISSUES.md` içinde.
6. **Gizlilik metni yok.** Uygulama kendi hesabınla arena.ai'ye bağlanıyor;
   ayrı bir gizlilik/veri metni yazılmadı.
