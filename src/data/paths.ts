export type PathIcon = 'compass' | 'flame' | 'wind' | 'sprout' | 'palette' | 'heart';

export interface PathDay {
  title: string;
  /** Günün neden bu adımı istediğini anlatan kısa editör notu. */
  prompt: string;
  /** Bugünün adımına eşlik eden somut görev. */
  taskId: string;
  /** Akşam 2 dakikada cevaplanacak tek soru. */
  reflection: string;
  minutes: number;
}

export interface PathDef {
  id: string;
  name: string;
  tagline: string;
  description: string;
  icon: PathIcon;
  accent: string;
  days: PathDay[];
}

const d = (title: string, prompt: string, taskId: string, reflection: string, minutes = 5): PathDay => ({
  title,
  prompt,
  taskId,
  reflection,
  minutes,
});

/**
 * Yollar, tek bir görevden fazlasını isteyenler için yedi ya da on dört günlük
 * küçük programlar. Her gün bir görev + iki dakikalık bir yansıma var. Sıra
 * zorunlu değil: kullanıcı bir günü atlarsa kaldığı adımdan devam eder.
 */
export const PATHS: PathDef[] = [
  {
    id: 'ilk-yedi-gun',
    name: 'İlk Yedi Gün',
    tagline: 'Kutucuğa alışmanın en yumuşak yolu.',
    description:
      'Yedi gün boyunca altı farklı alandan birer küçük adım. Amaç performans değil, kendi ritmini tanımak. Her gün tek bir görev ve iki dakikalık bir not yeter.',
    icon: 'compass',
    accent: '#e9b76b',
    days: [
      d('Başla', 'İlk adım her zaman en küçük olan. Bugün sadece bedenini hareket ettir; sonucu ölçme.', 'beden-01', 'Bugün kendime ne kadar izin verdim?', 10),
      d('Bir sayfa', 'Zihnin sakinleşmesi için büyük bir plan gerekmiyor; üç sayfa kitap yeter.', 'zihin-01', 'Okurken aklıma takılan tek cümle neydi?'),
      d('Bir teşekkür', 'Bugün birine içten bir teşekkür gönder. Cevap beklemek zorunda değilsin.', 'sosyal-04', 'Teşekkür etmek bende ne bıraktı?'),
      d('Bir detay', 'Gözünün önünden geçen güzel bir detayı fotoğrafla. Mükemmel olmak zorunda değil.', 'yaraticilik-01', 'Bugün neyi fark ettim?', 3),
      d('Bir ses', 'Bir aile üyesini ara. Konuşacak büyük bir şey bulmak zorunda değilsin.', 'iliski-01', 'Sesini duyduğumda içimde ne değişti?'),
      d('Başka bir yol', 'Her zamanki rotandan farklı bir yoldan eve dön. Küçük bir keşif yeter.', 'gizem-01', 'Bu küçük değişiklik bana ne hatırlattı?', 15),
      d('Kapanış', 'Son gün büyük bir şey yapmıyoruz: iki bardak su iç ve bugünü fark et.', 'beden-05', 'Bu yedi günden yanıma aldığım tek şey ne?', 2),
    ],
  },
  {
    id: 'cesaret-odasi',
    name: 'Cesaret Odası',
    tagline: 'On dört günde biraz daha görünür ol.',
    description:
      'Sosyal cesaret bir performans değil, küçük dozlarda genişleme. Bu yol her gün bir mikro temas öneriyor; reddedilmek de programın bir parçası.',
    icon: 'flame',
    accent: '#d98d57',
    days: [
      d('Küçük bir merhaba', 'Bugün sadece bir yabancıya merhaba de. Cümle kısa olabilir.', 'sosyal-41', 'Merhaba demeden önce ve sonra bedenimde ne fark vardı?', 2),
      d('Göz teması', 'On saniye göz teması, bir sohbetten daha zor gelebilir. Bugün bunu dene.', 'sosyal-12', 'Göz teması kurunca ne hissettim?', 2),
      d('Bir not', 'Birine kısa bir not bırak. Anonim olması gerekmiyor; küçük bir iz yeter.', 'sosyal-09', 'İz bırakmak bana nasıl geldi?'),
      d('Komşu', 'Yakınındaki birine selam ver. Mahalle, sosyal cesaretin en yumuşak salonu.', 'sosyal-11', 'Tanıdık bir yüz bana ne hissettirdi?', 2),
      d('Soru sor', 'Bir toplantıda ya da derste bir soru sor. Soru “doğru” olmak zorunda değil.', 'sosyal-14', 'Soru sormak beni nerede zorladı?'),
      d('Öneri iste', 'Birinden kitap, dizi ya da müzik önerisi iste. Sohbeti o başlatsın.', 'sosyal-18', 'Birinden bir şey istemek nasıl bir duygu bıraktı?', 3),
      d('Kapıyı tut', 'Arkandan gelen birine kapıyı tut ve göz teması kur.', 'sosyal-20', 'Küçük bir nezaket günümü nasıl değiştirdi?', 2),
      d('İsmiyle teşekkür', 'Bir hizmet çalışanına ismiyle teşekkür et. Görünür kılmak, cesaretin sessiz hali.', 'sosyal-25', 'Birini görünür kılmak bana ne öğretti?', 3),
      d('Yardım teklif et', 'Birine yardım edebilir miyim diye sor. Hayır cevabı da kabul.', 'sosyal-28', 'Yardım teklif etmek beni neden zorladı?', 3),
      d('Bir şarkı öner', 'Birine bir şarkı öner ve neden sevdiğini söyle. Zevkini paylaşmak da bir cesaret.', 'sosyal-31', 'Zevkimi paylaşmak nasıl geldi?', 3),
      d('Net konuş', 'Sipariş verirken göz teması kur ve net konuş.', 'sosyal-33', 'Net olmak bana ne kazandırdı?', 2),
      d('Nazikçe hayır', 'İstemediğin bir şeyi nazikçe reddet. Sınır, ilişkinin sonu değil.', 'sosyal-34', 'Hayır dedikten sonra ne hissettim?', 3),
      d('Grup içinde', 'Bir grup sohbetinde bir cümle de sen söyle. Sözü bitirmek zorunda değilsin.', 'sosyal-32', 'Grupta görünmek nasıl bir deneyimdi?'),
      d('Kapanış', 'Son gün bir tanıdığınla iki dakika telefonda konuş. Bu yolun en büyük adımı bu olabilir.', 'sosyal-48', 'On dört gün önceki bana ne söylemek isterdim?', 5),
    ],
  },
  {
    id: 'sakin-zihin',
    name: 'Sakin Zihin',
    tagline: 'Dikkatini geri almak için on dört küçük deneme.',
    description:
      'Zihin dağılmak için değil, geri dönmek için tasarlanmış. Bu yol her gün tek bir dikkat egzersizi ve o günün kısa bir notunu istiyor.',
    icon: 'wind',
    accent: '#a8cfb2',
    days: [
      d('Üç sayfa', 'Bugün sadece üç sayfa oku. Dikkat, kısa bir mesafeyle başlar.', 'zihin-01', 'Dikkatim ne zaman dağıldı?'),
      d('Tek cümle', 'Bugünü tek bir cümleyle yaz. Uzun anlatmak zorunda değilsin.', 'zihin-02', 'Tek cümleye sığdırmak neyi değiştirdi?', 3),
      d('Beş dakika', 'Beş dakika hiçbir şey yapmadan otur. Telefon başka odada olabilir.', 'zihin-03', 'Hiçbir şey yapmamak bende ne uyandırdı?', 5),
      d('Yeni bir kelime', 'Yeni bir kelime öğren ve bugün bir cümlede kullan.', 'zihin-04', 'Yeni bir kelime dünyamı nasıl genişletti?'),
      d('Merak', 'Bugün bir şeyi merak et ve beş dakika araştır. Sonucu ödev yapma.', 'zihin-05', 'Merak ettiğim şey beni nereye götürdü?', 5),
      d('On dakika', 'Telefonu on dakika başka odada bırak. Erişememek, yokluk değil.', 'zihin-06', 'Telefonsuz on dakika nasıl geçti?', 10),
      d('Minnet', 'Bugün üç şey için minnettarlığını yaz. Büyük şeyler olmak zorunda değil.', 'zihin-08', 'Minnettarlık listemde en çok neye şaşırdım?', 3),
      d('Tek konu', 'On dakika boyunca tek bir konuya odaklan. Bildirimleri kapat.', 'zihin-14', 'Odağımı ne bozdu?', 10),
      d('Anlat', 'İyi bildiğin bir konuyu birine anlat. Anlatmak, anlamanın başka bir yolu.', 'zihin-15', 'Anlatırken neyi fark ettim?', 10),
      d('Nefes', 'Üç dakika nefesini say. Sayıyı tutturmak değil, geri dönmek önemli.', 'zihin-18', 'Nefesim bana ne anlattı?', 3),
      d('Tersinden', 'Bir sorunu tersinden düşün. Cevabı bulmak zorunda değilsin.', 'zihin-21', 'Tersinden bakmak neyi açtı?', 5),
      d('Tek iş', 'Yirmi beş dakika molasız tek iş yap. Bitirmek şart değil.', 'zihin-22', 'Tek işe odaklanmak nasıl geldi?'),
      d('Sessizlik', 'Beş dakika sadece sesleri dinle. Bir şey yapmadan.', 'zihin-30', 'En çok hangi sesi duydum?', 5),
      d('Kapanış', 'Son gün bir dakika boyunca tek bir noktaya bak.', 'zihin-49', 'On dört gün sonra zihnimde ne değişti?', 2),
    ],
  },
  {
    id: 'bedenle-baris',
    name: 'Bedenle Barış',
    tagline: 'Bedenini düzeltmek değil, duymak için.',
    description:
      'Beden bir proje değil, ev. Bu yolda her gün kısa bir hareket, bir dinlenme ya da bir farkındalık var; hiçbiri ceza değil.',
    icon: 'sprout',
    accent: '#c2d6b5',
    days: [
      d('Yürü', 'On dakika yürü. Hızı bedenin seçsin.', 'beden-01', 'Yürürken bedenimde ne fark ettim?'),
      d('Merdiven', 'Bugün asansör yerine merdiveni kullan.', 'beden-03', 'Küçük bir hareket günüme ne ekledi?', 3),
      d('Su', 'İki bardak su iç ve bunu fark et. Susuzluğu bekleme.', 'beden-05', 'Bedenimin ihtiyacını duymak nasıl bir şey?', 2),
      d('Nefes', 'On derin nefes al, sayarak. Nefes, bedenin en erişilebilir kapısı.', 'beden-09', 'Nefesim derinleşince ne değişti?', 2),
      d('Duruş', 'Bir dakika durup duruşunu düzelt. Kendini zorlamadan.', 'beden-10', 'Duruşumu değiştirmek bana ne hatırlattı?', 2),
      d('Denge', 'Otuz saniye tek ayak üstünde dur. Düşmek de deneyin parçası.', 'beden-13', 'Denge ararken nerede zorlandım?', 2),
      d('Dans', 'Beş dakika dans et. Kimse izlemiyor.', 'beden-14', 'Hareket ederken ne hissettim?', 5),
      d('Sessiz yürüyüş', 'On dakika sessiz yürüyüş yap. Kulaklık yok.', 'beden-15', 'Sessizlikte bedenim bana ne söyledi?', 10),
      d('Esne', 'Beş dakika esne. En gergin yerini fark et.', 'beden-04', 'Bedenimde en çok neresi gergindi?', 5),
      d('Durak', 'Bir durak önce in ve kalan yolu yürü.', 'beden-23', 'Rotamı değiştirmek bana ne kattı?', 10),
      d('Yoga', 'Beş dakika temel yoga duruşları dene. Mükemmel duruş yok.', 'beden-27', 'Bedenimle yavaşça temas etmek nasıl geldi?', 5),
      d('Müzik', 'On dakika müzikle hareket et. Ritmi bedenin seçsin.', 'beden-34', 'Müzik bedenimi nasıl açtı?', 10),
      d('Uyku', 'Yatmadan önce telefonunu uzağa koy. Uyku da bir bakım.', 'beden-36', 'Telefonu bırakmak uykuya geçişimi değiştirdi mi?', 3),
      d('Kapanış', 'Bugün bir meyve ye ve tadını fark et.', 'beden-40', 'On dört gün sonra bedenimle ilişkim nasıl?', 3),
    ],
  },
  {
    id: 'kucuk-atolye',
    name: 'Küçük Atölye',
    tagline: 'Mükemmel olmayan bir şey üretmek için on dört gün.',
    description:
      'Yaratıcılık ilham beklemek değil, küçük bir alışkanlık. Her gün on dakikalık bir üretim; sonucu kimseye göstermek zorunda değilsin.',
    icon: 'palette',
    accent: '#e4a49a',
    days: [
      d('Bir detay', 'Seni gülümseten bir detayın fotoğrafını çek.', 'yaraticilik-01', 'Neyi çekmeye karar verdim ve neden?', 3),
      d('Kötü çizim', 'Bir şeyin kötü resmini çiz. “Kötü” başlamanın izni.', 'yaraticilik-02', 'Mükemmel olmadan üretmek nasıl geldi?', 5),
      d('Ses', 'Bir dakikalık ses kaydı al: bugün nasıldı?', 'yaraticilik-03', 'Sesimi duymak ne hissettirdi?', 2),
      d('Kelime', 'Bir kelime uydur ve bugün kullan.', 'yaraticilik-04', 'Uydurduğum kelime neyi anlatıyor?', 2),
      d('Düzen', 'Bugün bir şeyi yeniden düzenle. Büyük bir değişiklik değil.', 'yaraticilik-07', 'Düzen değişikliği zihnimi nasıl etkiledi?', 5),
      d('Siyah-beyaz', 'Bir fotoğrafı siyah-beyaz çek. Renk gidince ne kalıyor?', 'yaraticilik-08', 'Renksiz bakmak neyi görünür kıldı?', 3),
      d('Farklı amaç', 'Bir objeyi farklı bir amaçla kullan. Yanlış kullanım serbest.', 'yaraticilik-10', 'Bir eşyaya yeniden bakmak neyi açtı?', 5),
      d('Üç nesne', 'Üç nesneyle bir hikâye yaz. Kısa olabilir.', 'yaraticilik-15', 'Hikâyemde hangi nesne baskın çıktı?', 5),
      d('Bir kutu', 'Bir kutu tasarla. Kâğıt, kalem ve hayal yeter.', 'yaraticilik-22', 'Tasarlarken hangi duygu beni yönlendirdi?', 10),
      d('Üç renk', 'Sadece üç renk kullanarak bir şey çiz.', 'yaraticilik-30', 'Sınır koymak yaratıcılığımı nasıl etkiledi?', 5),
      d('Ritim', 'Masaya vurarak bir ritim yarat.', 'yaraticilik-29', 'Bedenimle ritim kurmak nasıl geldi?', 2),
      d('Dize', 'Bir dize şiir yaz. Tek satır yeter.', 'yaraticilik-43', 'Yazdığım dize bana ne söyledi?', 3),
      d('Çerçeve', 'Bir fotoğrafını yeniden çerçevele.', 'yaraticilik-49', 'Aynı kareye başka türlü bakmak neyi değiştirdi?', 3),
      d('Kapanış', 'Bugün bir kelimeyi süsleyerek yaz. Son gün de üretmek yeter.', 'yaraticilik-36', 'On dört gün sonra üretmekle ilişkim nasıl?', 5),
    ],
  },
  {
    id: 'yakinlik',
    name: 'Yakınlık',
    tagline: 'Aklına gelen birine doğru küçük bir adım.',
    description:
      'İlişkiler kendiliğinden ayakta kalmaz; küçük temaslarla tazelenir. Bu yol on dört gün boyunca birine doğru bir adım atmayı öneriyor.',
    icon: 'heart',
    accent: '#e8b6b8',
    days: [
      d('Bir aile üyesi', 'Bir aile üyesini ara. Gündem olmak zorunda değil.', 'iliski-01', 'Sesini duyduğumda ne hissettim?', 5),
      d('Eski dost', 'Eski bir arkadaşa “aklıma geldin” yaz.', 'iliski-02', 'Eski bir bağı tazelemek nasıl geldi?', 3),
      d('Görünmeyen iltifat', 'Birine görünüşü dışında bir iltifat et.', 'iliski-03', 'İltifat ederken neye dikkat ettim?', 2),
      d('Kolaylaştır', 'Birinin işini kolaylaştır. Küçük bir yardım yeter.', 'iliski-04', 'Yardım etmek bende ne bıraktı?', 5),
      d('Önemsediğini söyle', 'Bir arkadaşına onu önemsediğini söyle. Dolaylı olmak zorunda değil.', 'iliski-06', 'Duyguyu söylemek beni nerede zorladı?', 3),
      d('Yer ver', 'Bugün birine yer ver. Otobüste, kuyrukta, sohbette.', 'iliski-10', 'Yer açmak nasıl bir histi?', 2),
      d('Somut teşekkür', 'Birine somut bir nedenle teşekkür et. “İyi insansın” demek yerine ne yaptığını söyle.', 'iliski-13', 'Somut teşekkür, teşekkürü nasıl değiştirdi?', 3),
      d('Ortak plan', 'Bir arkadaşınla ortak bir plan yap. Tarih koymak zorunda değilsin.', 'iliski-15', 'Plan yapmak bağı nasıl tazeledi?', 5),
      d('Dinle', 'Bir arkadaşını dinle, tavsiye verme. Sadece dinlemek de bir armağan.', 'iliski-20', 'Tavsiye vermeden dinlemek nasıl geldi?', 10),
      d('Başarıyı kutla', 'Birinin başarısını kutla. Kıskançlık da olabilir; kutlama yine de gerçek olsun.', 'iliski-21', 'Birinin sevincine ortak olmak bana ne kattı?', 3),
      d('Telefonsuz sofra', 'Aile yemeğine telefon götürme.', 'iliski-22', 'Sofrada telefon olmayınca ne fark ettim?', 10),
      d('Söz ver', 'Birine bir söz ver ve tut. Küçük bir söz bile güveni büyütür.', 'iliski-28', 'Sözünü tutmak bana ne öğretti?', 5),
      d('Sarıl', 'İzin isteyip birine sarıl. İzin, yakınlığın ilk cümlesi.', 'iliski-41', 'Sınır ve yakınlık aynı anda nasıl var oldu?', 2),
      d('Kapanış', 'Son gün birine onun için burada olduğunu söyle.', 'iliski-42', 'On dört gün sonra yakınlık benim için ne demek?', 3),
    ],
  },
];

export const PATH_BY_ID: Record<string, PathDef> = Object.fromEntries(PATHS.map((path) => [path.id, path]));

export function pathProgress(completed: number, total: number): number {
  return total > 0 ? Math.min(1, completed / total) : 0;
}

export function nextPathDay(path: PathDef, completed: number): PathDay | null {
  return path.days[completed] ?? null;
}
