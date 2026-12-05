import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import App from '../App';
import { dayKey, weekStartKey } from '../lib/date';
import { rerollRights, useGame } from '../store/useGame';
import { TASKS, TASK_BY_ID } from '../data/tasks';
import { VictoryCard } from '../components/VictoryCard';
import { activeSeason } from '../data/seasons';
import { isMicroTask } from '../data/tasks';
import type { Completion } from '../types';

function resetStore() {
  useGame.setState(useGame.getInitialState(), true);
}

describe('uygulama açılışı', () => {
  beforeEach(() => {
    resetStore();
    window.history.replaceState({}, '', '/');
  });

  it('ilk açılışta onboarding karşılaması gösterir', async () => {
    render(<App />);
    expect(await screen.findByText('Her gün küçük bir kutu.')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Devam/ })).toBeTruthy();
  });

  it('web sitesi en üstte APK indirme bağlantısı gösterir', async () => {
    render(<App />);
    expect(await screen.findByText('Android uygulaması')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Android APK indir/ })).toBeTruthy();
  });

  it('onboarding tamamlanınca ana kutu ekranı açılır', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
    }));
    render(<App />);
    expect((await screen.findAllByText(/Bugünün görevi kutunun içinde|Bugün küçük bir şey yeter/)).length).toBeGreaterThan(0);
  });

  it('takvim ekranı ay ızgarasını gösterir', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
    }));
    window.history.replaceState({}, '', '/takvim');
    render(<App />);
    expect(await screen.findByText('Her hücre bir gün')).toBeTruthy();
    expect(await screen.findByLabelText('Önceki ay')).toBeTruthy();
  });

  it('yollar ekranı rehberli programları listeler', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
    }));
    window.history.replaceState({}, '', '/yollar');
    render(<App />);
    expect(await screen.findByText('Tek bir görevden fazlası')).toBeTruthy();
    expect(await screen.findByText('İlk Yedi Gün')).toBeTruthy();
    expect(await screen.findByText('Sakin Zihin')).toBeTruthy();
  });

  it('yol detayında adım ve görev görünür, adım kaydedilir', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
    }));
    window.history.replaceState({}, '', '/yol/ilk-yedi-gun');
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Bu yola başla/ }));
    expect(await screen.findByText('Bugünün adımı')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Adımı tamamla/ }));
    expect(useGame.getState().paths.active?.completed).toHaveLength(1);
  });

  it('hafta kapanışı üç soruyu ve haftanın grafiğini gösterir', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
    }));
    window.history.replaceState({}, '', '/haftalik');
    render(<App />);
    expect(await screen.findByText('Yedi günün ritmi')).toBeTruthy();
    expect(await screen.findByText('Bu hafta seni en çok ne iyi getirdi?')).toBeTruthy();
    expect(await screen.findByRole('button', { name: /Haftayı kaydet/ })).toBeTruthy();
  });

  it('odak geçmişi boş durumda yönlendirir', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
    }));
    window.history.replaceState({}, '', '/odak');
    render(<App />);
    expect(await screen.findByText('Henüz bir odak oturumu yok.')).toBeTruthy();
  });

  it('küçük kartlar ekranı günün kartını çeker', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
    }));
    window.history.replaceState({}, '', '/kartlar');
    render(<App />);
    expect(await screen.findByText('Günde bir kart; kehanet değil, küçük bir bakış')).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: /Kartı çek/ }));
    expect(await screen.findByText('Koleksiyona ekle')).toBeTruthy();
    expect(Object.keys(useGame.getState().dailyCards)).toHaveLength(1);
  });

  it('zaman kapsülü yazılır ve mühürlenir', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
    }));
    window.history.replaceState({}, '', '/kapsul');
    render(<App />);
    expect(await screen.findByText('Bugünden geleceğe küçük bir mektup')).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: /Yeni kapsül yaz/ }));
    fireEvent.change(screen.getByLabelText('Mektup'), { target: { value: 'Bir ay sonraki bana: bugün küçük bir adım attım.' } });
    fireEvent.click(screen.getByRole('button', { name: /Kapsülü mühürle/ }));
    expect(useGame.getState().capsules).toHaveLength(1);
    expect(await screen.findByText('Mühürlü kapsüller')).toBeTruthy();
  });

  it('küçük bahçe bitkileri ve boş durumu gösterir', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
    }));
    window.history.replaceState({}, '', '/bahce');
    render(<App />);
    expect(await screen.findByText('Bahçe bir yarış değil.')).toBeTruthy();
    expect(await screen.findByText('Sosyal Cesaret')).toBeTruthy();
    expect(await screen.findByText('Yaratıcılık')).toBeTruthy();
  });

  it('haftalık bingo tahtası ve merkez hediye görünür', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
    }));
    window.history.replaceState({}, '', '/bingo');
    render(<App />);
    expect(await screen.findByText('Dokuz küçük kutu.')).toBeTruthy();
    expect(await screen.findByText('Nefes al')).toBeTruthy();
    expect(await screen.findByText('Henüz çizgi yok')).toBeTruthy();
  });

  it('sakin ses ekranı dört ortam sesini listeler', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
    }));
    window.history.replaceState({}, '', '/sakin-ses');
    render(<App />);
    expect(await screen.findByText('Sessizlik de bir ses.')).toBeTruthy();
    expect(await screen.findByText('Yağmur')).toBeTruthy();
    expect(await screen.findByText('Zamanlayıcı')).toBeTruthy();
  });

  it('hesap ekranı kimliği, canlı fonu ve kariyeri gösterir', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
    }));
    window.history.replaceState({}, '', '/hesap');
    render(<App />);
    expect(await screen.findByText('Kimlik')).toBeTruthy();
    expect(await screen.findByText('Canlı fon')).toBeTruthy();
    expect(await screen.findByText('Kariyer')).toBeTruthy();
    expect(await screen.findByRole('button', { name: /Profil kartını oluştur/ })).toBeTruthy();
    expect((await screen.findAllByRole('button', { name: /Hesabı sil/ })).length).toBeGreaterThan(0);
  });

  it('herkese açık profil kendi cihazında çalışır', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
      social: {
        ...state.social,
        username: 'deniz_k',
        displayName: 'Deniz',
        bio: 'Küçük adımlar.',
        statusText: 'bugün yavaşım',
        statusEmoji: '☕',
        statusUntil: new Date(Date.now() + 86400000).toISOString(),
      },
    }));
    window.history.replaceState({}, '', '/u/deniz_k');
    render(<App />);
    expect(await screen.findByText('@deniz_k')).toBeTruthy();
    expect(await screen.findByText('bugün yavaşım')).toBeTruthy();
    expect(await screen.findByText('Kariyer')).toBeTruthy();
    expect(await screen.findByText('Hesabımı düzenle')).toBeTruthy();
  });

  it('profil kartı görünenleri ve PNG paylaşımını gösterir', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
      social: {
        ...state.social,
        username: 'deniz_k',
        displayName: 'Deniz',
        bio: 'Küçük adımlar.',
        statusText: 'bugün yavaşım',
        statusEmoji: '☕',
        statusUntil: new Date(Date.now() + 86400000).toISOString(),
      },
    }));
    window.history.replaceState({}, '', '/profil-karti');
    render(<App />);
    expect(await screen.findByText('Profil kartı')).toBeTruthy();
    expect((await screen.findAllByText('@deniz_k')).length).toBeGreaterThan(0);
    expect(await screen.findByRole('button', { name: /PNG olarak paylaş/ })).toBeTruthy();
    expect(await screen.findByText(/Görev metinleri, notlar/)).toBeTruthy();
  });

  it('herkese açık profil yeni ziyaretçiyi tanışmaya zorlamaz', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: false },
      social: { ...state.social, username: '' },
    }));
    window.history.replaceState({}, '', '/u/olmayan_profil');
    render(<App />);
    expect(await screen.findByText('Profil bulunamadı')).toBeTruthy();
    expect(screen.queryByText('Kutucuk senin olsun')).toBeNull();
  });

  it('anı feneri boş durumda günlüğe davet eder', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
    }));
    window.history.replaceState({}, '', '/fener');
    render(<App />);
    expect(await screen.findByText('Fener henüz boş.')).toBeTruthy();
    expect(await screen.findByRole('button', { name: /Bugünü yaz/ })).toBeTruthy();
  });

  it('keşfet arama parametresini devralır', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
    }));
    window.history.replaceState({}, '', '/kesfet?q=kahve');
    render(<App />);
    const search = await screen.findByPlaceholderText(/Ne yapmak istersin/);
    expect((search as HTMLInputElement).value).toBe('kahve');
  });

  it('günlük ekranı bugünün sorusunu gösterir', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
    }));
    window.history.replaceState({}, '', '/gunluk');
    render(<App />);
    expect(await screen.findByText('Bugünün sorusu')).toBeTruthy();
    expect(await screen.findByText('Günlüğe kaydet')).toBeTruthy();
  });

  it('yıllık özet ekranı açılır', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
    }));
    window.history.replaceState({}, '', '/yil');
    render(<App />);
    expect((await screen.findAllByText(/Yıllık hikâye/)).length).toBeGreaterThan(0);
    expect(await screen.findByText('küçük cesaret')).toBeTruthy();
    for (let i = 0; i < 3; i += 1) fireEvent.click(screen.getByRole('button', { name: /Devam/ }));
    expect(await screen.findByText('Yılın üç kelimesi')).toBeTruthy();
  });

  it('sezon hikâyesi ekranı dört yayı ve bölüm akışını gösterir', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
    }));
    window.history.replaceState({}, '', '/hikaye');
    render(<App />);
    expect(await screen.findByText('Yılın hikâyeleri')).toBeTruthy();
    expect(await screen.findByText('Cesaret Haftaları')).toBeTruthy();
    expect(await screen.findByText(/Hikâye ilerlemesi cihazında saklanır/)).toBeTruthy();
  });

  it('sağlık ekranı web’de sahte veri üretmediğini açıklar', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
    }));
    window.history.replaceState({}, '', '/saglik');
    render(<App />);
    expect(await screen.findByText('Health Connect · yalnızca cihazda')).toBeTruthy();
    expect(await screen.findByText(/tarayıcıda gerçek sağlık verisi okumaz/i)).toBeTruthy();
  });

  it('ana ekranda konumun cihazda kaldığı yazar', async () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
    }));
    window.history.replaceState({}, '', '/');
    render(<App />);
    expect((await screen.findAllByText(/Konumun cihazında kalır/)).length).toBeGreaterThan(0);
  });

  it('bozuk yerel veri uygulamayı kilitlemez', async () => {
    localStorage.setItem('kutucuk-state-v1', '{"state": bozuk');
    expect(() => render(<App />)).not.toThrow();
    expect(await screen.findByText(/Her gün küçük bir kutu|Bugünün görevi/)).toBeTruthy();
  });
});

describe('günlük kutu akışı', () => {
  beforeEach(() => {
    resetStore();
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz', categories: [] },
    }));
  });

  it('kutu açıldığında bugüne gerçek bir görev atar', () => {
    useGame.getState().ensureToday();
    useGame.getState().openBox('gunluk');
    const day = useGame.getState().days[dayKey()];
    expect(day).toBeTruthy();
    expect(day.taskId).toBeTruthy();
    expect(TASK_BY_ID[day.taskId as string]).toBeTruthy();
    expect(['acildi', 'acik']).toContain(day.status);
  });

  it('tamamlama kıvılcım, XP ve seri üretir; ikinci kez ödül vermez', () => {
    useGame.getState().ensureToday();
    useGame.getState().openBox('gunluk');
    const before = useGame.getState().economy;
    const first = useGame.getState().completeTask({ hasPhoto: false, hasAudio: false, partial: false, shareToFeed: false });
    const afterFirst = useGame.getState();
    expect(first).toBeTruthy();
    expect(afterFirst.economy.sparks).toBeGreaterThan(before.sparks);
    expect(afterFirst.economy.xp).toBeGreaterThan(before.xp);
    expect(afterFirst.streak.current).toBe(1);
    expect(afterFirst.completions.length).toBe(1);

    const second = useGame.getState().completeTask({ hasPhoto: false, hasAudio: false, partial: false, shareToFeed: false });
    expect(second).toBeNull();
    expect(useGame.getState().completions.length).toBe(1);
  });

  it('duygu etiketi tamamlamaya yazılır ve sonradan değiştirilebilir', () => {
    useGame.getState().ensureToday();
    useGame.getState().openBox('gunluk');
    const result = useGame.getState().completeTask({
      hasPhoto: false,
      hasAudio: false,
      partial: false,
      shareToFeed: false,
      mood: 'iyi',
    });
    expect(result?.completion.mood).toBe('iyi');
    const id = result!.completion.id;
    useGame.getState().setCompletionMood(id, 'zor');
    expect(useGame.getState().completions.find((c) => c.id === id)?.mood).toBe('zor');
    useGame.getState().setCompletionMood(id, null);
    expect(useGame.getState().completions.find((c) => c.id === id)?.mood).toBeUndefined();
  });

  it('günlük yazısı kaydedilir, boş metin reddedilir ve silinebilir', () => {
    expect(useGame.getState().saveJournal({ text: '   ', promptId: 'minnet' })).toBeNull();
    const entry = useGame.getState().saveJournal({ text: 'Bugün küçük bir şey iyi geldi.', promptId: 'minnet', mood: 'sakin' });
    expect(entry).toBeTruthy();
    expect(useGame.getState().journal).toHaveLength(1);
    expect(useGame.getState().journal[0].mood).toBe('sakin');
    useGame.getState().deleteJournal(entry!.id);
    expect(useGame.getState().journal).toHaveLength(0);
  });

  it('tamamlamada gelen rozet bildirim kutusuna düşer ve okundu işaretlenir', () => {
    useGame.getState().ensureToday();
    useGame.getState().openBox('gunluk');
    useGame.getState().completeTask({ hasPhoto: false, hasAudio: false, partial: false, shareToFeed: false });
    const inbox = useGame.getState().inbox;
    expect(inbox.length).toBeGreaterThan(0);
    expect(inbox.some((item) => item.kind === 'rozet' || item.kind === 'seviye')).toBe(true);
    expect(inbox.some((item) => !item.read)).toBe(true);
    useGame.getState().markInboxRead();
    expect(useGame.getState().inbox.every((item) => item.read)).toBe(true);
    useGame.getState().clearInbox();
    expect(useGame.getState().inbox).toHaveLength(0);
  });

  it('enerji modu değişir ve gün açılmamışsa görevi yeniden seçer', () => {
    useGame.getState().ensureToday();
    const before = useGame.getState().days[dayKey()]?.taskId;
    useGame.getState().setEnergy('cesur');
    expect(useGame.getState().energy).toBe('cesur');
    expect(useGame.getState().days[dayKey()]?.taskId).toBeTruthy();
    expect(typeof before).toBe('string');
  });

  it('haftalık hedef yalnızca hedefe ulaşınca ve bir kez ödül verir', () => {
    const week = weekStartKey(dayKey());
    useGame.setState((state) => ({
      weeklyGoal: 1,
      weeklyGoalClaims: [],
      completions: [
        {
          id: 'test-c1',
          taskId: 'sosyal-1',
          text: 'Test görevi',
          category: 'sosyal',
          sub: 'nezaket',
          rarity: 'yaygin',
          at: new Date().toISOString(),
          day: dayKey(),
          hasPhoto: false,
          hasAudio: false,
          partial: false,
          sparks: 10,
          xp: 20,
          shared: false,
        },
      ],
      economy: { ...state.economy, sparks: 0 },
    }));
    const first = useGame.getState().claimWeeklyGoal();
    expect(first.ok).toBe(true);
    expect(first.reward).toBe(60);
    expect(useGame.getState().economy.sparks).toBe(60);
    expect(useGame.getState().weeklyGoalClaims).toContain(week);
    expect(useGame.getState().claimWeeklyGoal().ok).toBe(false);
  });

  it('şans çarkı günde bir kez ödül verir', () => {
    useGame.setState((state) => ({ economy: { ...state.economy, sparks: 0 }, spins: {} }));
    const first = useGame.getState().spinWheel();
    expect(first.ok).toBe(true);
    expect(first.reward).toBeGreaterThanOrEqual(5);
    expect(useGame.getState().economy.sparks).toBe(first.reward);
    expect(useGame.getState().spinWheel().ok).toBe(false);
  });

  it('günlük ruh hali kaydedilir ve kaldırılabilir', () => {
    useGame.getState().setDayMood('iyi');
    expect(useGame.getState().moodsByDay[dayKey()]).toBe('iyi');
    useGame.getState().setDayMood(null);
    expect(useGame.getState().moodsByDay[dayKey()]).toBeUndefined();
  });

  it('dış ödül kıvılcım ekler ve bildirim bırakır', () => {
    useGame.setState((state) => ({ economy: { ...state.economy, sparks: 0 }, inbox: [] }));
    useGame.getState().grantSparks(40, 'Kulüp haftalık ödülü');
    expect(useGame.getState().economy.sparks).toBe(40);
    expect(useGame.getState().inbox[0]?.title).toBe('Kulüp haftalık ödülü');
  });

  it('sosyal vitrin rozet istatistiklerine yansır', () => {
    useGame.getState().setSocialMeta({ friends: 3, clan: true, clanOwner: true });
    expect(useGame.getState().socialMeta.friends).toBe(3);
    expect(useGame.getState().socialMeta.clan).toBe(true);
    expect(useGame.getState().socialMeta.clanOwner).toBe(true);
  });

  it('nefes ve odak kayıtları ilerlemeye işlenir', () => {
    useGame.getState().logBreath(180);
    useGame.getState().addFocus(10);
    expect(useGame.getState().breaths).toHaveLength(1);
    expect(useGame.getState().focus.minutes).toBe(10);
    expect(useGame.getState().focus.sessions).toBe(1);
  });

  it('nefes ekranı açılır', async () => {
    useGame.setState((state) => ({ profile: { ...state.profile, onboardingDone: true, name: 'Deniz' } }));
    window.history.replaceState({}, '', '/nefes');
    render(<App />);
    expect(await screen.findByText('Nefes molası')).toBeTruthy();
    expect(await screen.findByText('4 al · 4 tut · 6 ver')).toBeTruthy();
  });

  it('yolculuk ve analiz ekranları boş veriyle de açılır', async () => {
    useGame.setState((state) => ({ profile: { ...state.profile, onboardingDone: true, name: 'Deniz' } }));
    window.history.replaceState({}, '', '/yolculuk');
    const journey = render(<App />);
    expect(await screen.findByText('Sıradaki eşik')).toBeTruthy();
    journey.unmount();

    window.history.replaceState({}, '', '/analiz');
    render(<App />);
    expect(await screen.findByText('Kategori dengesi')).toBeTruthy();
    expect(await screen.findByText('Son 8 hafta')).toBeTruthy();
  });

  it('anılar ekranı boş durumda çağrı gösterir', async () => {
    useGame.setState((state) => ({ profile: { ...state.profile, onboardingDone: true, name: 'Deniz' } }));
    window.history.replaceState({}, '', '/anilar');
    render(<App />);
    expect(await screen.findByText('Henüz anı yok')).toBeTruthy();
    expect(await screen.findByText('Bugünün kutusu')).toBeTruthy();
  });

  it('favoriler açılıp kapanır ve kalıcı durumda tutulur', () => {
    const first = useGame.getState().toggleFavorite('sosyal-01');
    expect(first).toBe(true);
    expect(useGame.getState().favorites).toContain('sosyal-01');
    const second = useGame.getState().toggleFavorite('sosyal-01');
    expect(second).toBe(false);
    expect(useGame.getState().favorites).not.toContain('sosyal-01');
  });

  it('yeniden çevirme yeni bir görev verir ve ücretsiz hakkı tüketir', () => {
    useGame.getState().ensureToday();
    useGame.getState().openBox('gunluk');
    const firstId = useGame.getState().days[dayKey()].taskId;
    useGame.getState().rerollTask();
    const state = useGame.getState();
    expect(state.days[dayKey()].taskId).toBeTruthy();
    expect(state.days[dayKey()].taskId).not.toBe(firstId);
    expect(state.days[dayKey()].rerolls).toBe(1);
  });
});

describe('keşfet ve ritüel', () => {
  beforeEach(() => {
    resetStore();
    window.history.replaceState({}, '', '/');
  });

  it('keşfet ekranı arama ve bugüne alma düğmesi sunar', async () => {
    useGame.setState((state) => ({ profile: { ...state.profile, onboardingDone: true, name: 'Deniz' } }));
    useGame.getState().ensureToday();
    window.history.replaceState({}, '', '/kesfet');
    render(<App />);
    expect(await screen.findByLabelText('Görev ara')).toBeTruthy();
    expect((await screen.findAllByText(/Bugüne al/)).length).toBeGreaterThan(0);
  });

  it('keşfetten seçilen görev bugünün kutusuna yerleşir', () => {
    useGame.setState((state) => ({ profile: { ...state.profile, onboardingDone: true, name: 'Deniz' } }));
    useGame.getState().ensureToday();
    const today = dayKey();
    const current = useGame.getState().days[today].taskId;
    const target = TASKS.find((task) => task.id !== current);
    expect(target).toBeTruthy();
    const result = useGame.getState().chooseTask(target!.id);
    expect(result.ok).toBe(true);
    const day = useGame.getState().days[today];
    expect(day.taskId).toBe(target!.id);
    expect(day.status).toBe('acildi');
    expect(day.openedAt).toBeTruthy();
  });

  it('ritüel adımları tamamlanınca günde bir kez ödül verir', () => {
    useGame.setState((state) => ({ profile: { ...state.profile, onboardingDone: true, name: 'Deniz' } }));
    useGame.getState().ensureToday();
    const ids = TASKS.slice(0, 3).map((task) => task.id);
    const started = useGame.getState().startRitual('sabah', ids);
    expect(started.ok).toBe(true);
    expect(useGame.getState().finishRitual().ok).toBe(false);
    ids.forEach((id) => useGame.getState().toggleRitualStep(id));
    const before = useGame.getState().economy.sparks;
    const first = useGame.getState().finishRitual();
    expect(first.ok).toBe(true);
    expect(first.reward).toBe(18);
    expect(useGame.getState().economy.sparks).toBe(before + 18);
    expect(useGame.getState().ritual).toBeNull();
    expect(useGame.getState().finishRitual().ok).toBe(false);

    useGame.getState().startRitual('sabah', ids);
    ids.forEach((id) => useGame.getState().toggleRitualStep(id));
    expect(useGame.getState().finishRitual().ok).toBe(false);
  });

  it('ritüel ekranı öneriyi ve başlatma düğmesini gösterir', async () => {
    useGame.setState((state) => ({ profile: { ...state.profile, onboardingDone: true, name: 'Deniz' } }));
    window.history.replaceState({}, '', '/ritual');
    render(<App />);
    expect(await screen.findByText('Üç küçük adım, tek bir sıra')).toBeTruthy();
    expect(await screen.findByText('Ritüeli başlat')).toBeTruthy();
  });
});

describe('nazik kutu ve seri koruması', () => {
  beforeEach(() => {
    resetStore();
    window.history.replaceState({}, '', '/');
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('bugün olmadı denince ertesi gün daha yumuşak bir kutu gelir', () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-12-10T10:00:00'));
    useGame.setState((state) => ({ profile: { ...state.profile, onboardingDone: true, name: 'Deniz' } }));
    useGame.getState().ensureToday();
    useGame.getState().failTask();
    expect(useGame.getState().days['2026-12-10'].status).toBe('yapilmadi');

    vi.setSystemTime(new Date('2026-12-11T09:00:00'));
    useGame.getState().ensureToday();
    const next = useGame.getState().days['2026-12-11'];
    expect(next).toBeTruthy();
    expect(next.gentle).toBe(true);
    expect(next.boxType).toBe('donus');
    expect(next.reasons?.[0]).toMatch(/Dün olmadı/);
  });

  it('dondurucu seriyi korur ve hakkı tüketir', () => {
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true },
      streak: { ...state.streak, current: 4, longest: 4, lastCompleted: '2026-12-08', freezes: 1 },
    }));
    const first = useGame.getState().protectStreak();
    expect(first.ok).toBe(true);
    expect(useGame.getState().streak.freezes).toBe(0);
    expect(useGame.getState().streak.lastCompleted).toBe(dayKey());
    const second = useGame.getState().protectStreak();
    expect(second.ok).toBe(false);
  });
});

describe('paylaşım kartları', () => {
  it('zafer kartı anonim ve filigranlı görünür', () => {
    const completion: Completion = {
      id: 'c1',
      taskId: TASK_BY_ID['sosyal-01']?.id ?? 'sosyal-01',
      text: 'Bir yabancıya içten bir iltifat et.',
      category: 'sosyal',
      sub: 'yabanci',
      rarity: 'yaygin',
      at: '2026-12-10T10:00:00.000Z',
      day: '2026-12-10',
      hasPhoto: false,
      hasAudio: false,
      partial: false,
      sparks: 12,
      xp: 30,
      shared: false,
    };
    render(<VictoryCard completion={completion} />);
    expect(screen.getByText('bugünün küçük zaferi')).toBeTruthy();
    expect(screen.getByText('kutucuk.app')).toBeTruthy();
    expect(screen.getByText(/anonim · fotoğrafsız/)).toBeTruthy();
  });
});


describe('0.15.0 · mikro mod, sezon kutusu ve müze', () => {
  beforeEach(() => {
    resetStore();
    useGame.setState((state) => ({
      profile: { ...state.profile, onboardingDone: true, name: 'Selin', categories: [] },
    }));
  });

  it('mikro mod açılınca bugünün kutusu bir dakikalık göreve döner', () => {
    useGame.getState().ensureToday();
    useGame.getState().setMicroMode(true);
    const day = useGame.getState().days[dayKey()];
    expect(useGame.getState().microMode).toBe(true);
    expect(day.micro).toBe(true);
    expect(isMicroTask(TASK_BY_ID[day.taskId as string])).toBe(true);
    useGame.getState().setMicroMode(false);
    const normal = useGame.getState().days[dayKey()];
    expect(useGame.getState().microMode).toBe(false);
    expect(normal.micro).toBeFalsy();
    expect(isMicroTask(TASK_BY_ID[normal.taskId as string])).toBe(false);
  });

  it('sezon kutusu bir kez alınır; tema ve kıvılcım verir', () => {
    useGame.getState().ensureToday();
    const season = activeSeason();
    if (!season) return;
    const before = useGame.getState().economy.sparks;
    const result = useGame.getState().claimSeasonalBox();
    expect(result.ok).toBe(true);
    expect(result.themeId).toBe(season.themeId);
    expect(useGame.getState().seasonClaims).toContain(`${season.id}-${new Date().getFullYear()}`);
    expect(useGame.getState().inventory.owned).toContain(season.themeId);
    expect(useGame.getState().economy.sparks).toBe(before + 25);
    expect(useGame.getState().claimSeasonalBox().ok).toBe(false);
  });

  it('değiştirme hakkı günde bir ücretsiz, sonrası kıvılcımlı', () => {
    useGame.getState().ensureToday();
    const first = rerollRights(useGame.getState());
    expect(first.freeLeft).toBe(1);
    expect(first.isFree).toBe(true);
    useGame.getState().openBox('gunluk');
    useGame.getState().rerollTask();
    const second = rerollRights(useGame.getState());
    expect(second.freeLeft).toBe(0);
    expect(second.isFree).toBe(false);
    expect(second.paidCost).toBeGreaterThan(0);
  });

  it('anonim sayaç günü ve görevi yerelde bir kez işaretler', () => {
    useGame.getState().markCommunityStep('2026-12-03', 'beden-01');
    useGame.getState().markCommunityStep('2026-12-03', 'zihin-02');
    expect(useGame.getState().communitySteps['2026-12-03']).toBe('zihin-02');
    expect(Object.keys(useGame.getState().communitySteps)).toHaveLength(1);
  });

  it('ana ekranda mikro mod ve haftalık cümle görünür', async () => {
    useGame.getState().ensureToday();
    render(<App />);
    expect(await screen.findByText('Mikro mod · 1 dakika')).toBeTruthy();
    expect(await screen.findByText(/Bu hafta .*görevi yaptın|Bu hafta henüz bir görev yok/)).toBeTruthy();
  });

  it('aylık kart bağlantısı ay raporunu açar', async () => {
    window.history.replaceState({}, '', '/ozet?donem=ay');
    render(<App />);
    expect((await screen.findAllByText('Aylık Kutu Raporu')).length).toBeGreaterThan(0);
    expect(await screen.findByText('Aylık kart · yalnızca cihazında hesaplanır')).toBeTruthy();
  });

  it('müze ekranı kartpostal vitrini ve rozet duvarını gösterir', async () => {
    window.history.replaceState({}, '', '/muze');
    render(<App />);
    expect((await screen.findAllByText(/Kutucuk Müzesi/)).length).toBeGreaterThan(0);
    expect(await screen.findByText('Kartpostal vitrini')).toBeTruthy();
    expect(await screen.findByText('Rozet duvarı')).toBeTruthy();
  });
});

describe('0.17.0 · Kutu Kitabı ekranı', () => {
  beforeEach(() => {
    resetStore();
    const completion: Completion = {
      id: 'kitap-an-1',
      taskId: 'gorev-kitap-1',
      sub: '',
      rarity: 'yaygin',
      day: '2026-03-12',
      at: '2026-03-12T12:00:00.000Z',
      text: 'bugün küçük bir yürüyüş yaptım',
      note: 'hava soğuktu ama iyi geldi',
      category: 'beden',
      mood: 'iyi',
      sparks: 12,
      xp: 24,
      shared: false,
      hasPhoto: false,
      hasAudio: false,
      partial: false,
    };
    useGame.setState((state) => ({
      ...state,
      profile: { ...state.profile, onboardingDone: true, name: 'Deniz' },
      completions: [completion],
    }));
  });

  it('kitabı otomatik sayfalara böler ve cihazda kaldığını yazar', async () => {
    window.history.replaceState({}, '', '/kitap');
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Kutu Kitabı' })).toBeTruthy();
    expect(await screen.findByText('2026 Kutucuk Kitabım')).toBeTruthy();
    expect(screen.getByText(/Varsayılan cihazda/)).toBeTruthy();
    expect(await screen.findByText('Tasarım')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Sade/ })).toBeTruthy();
    expect(screen.getByRole('tab', { name: /A6 kartpostal/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Dijital kitabı paylaş/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Yazdır \/ PDF/ })).toBeTruthy();
  });

  it('kartpostal biçimine geçince dışa aktarma metni değişir', async () => {
    window.history.replaceState({}, '', '/kitap');
    render(<App />);
    await screen.findByText('2026 Kutucuk Kitabım');
    fireEvent.click(screen.getByRole('tab', { name: /A6 kartpostal/i }));
    expect(await screen.findByRole('button', { name: /Kartpostalları paylaş/ })).toBeTruthy();
    expect(screen.getByText('Matbaaya hazır sayfalar')).toBeTruthy();
    expect(screen.getByText(/300 gr mat kartpostal/)).toBeTruthy();
  });
});
