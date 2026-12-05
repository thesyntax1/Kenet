import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  ChevronRight,
  Cloud,
  Crown,
  Feather,
  Flame,
  Gift,
  Info,
  Palette,
  Settings,
  ShieldCheck,
  Sparkles,
  Trophy,
  Wind,
  Compass,
  BarChart3,
  BookHeart,
  BookOpen,
  Search,
  Sprout,
  UserPlus,
  Users,
  Archive,
  Route,
  Timer,
  ClipboardCheck,
  Grid3X3,
  Headphones,
} from 'lucide-react';
import { Button, Card, Chip, Progress, SectionTitle, Sheet, Stat, Toggle } from '../components/ui';
import { AVATARS, THEMES, THEME_BY_ID } from '../data/boxes';
import { BADGES, BADGE_BY_ID } from '../data/badges';
import { levelInfo } from '../data/levels';
import { CATEGORIES, CATEGORY_ORDER, TASKS } from '../data/tasks';
import { dayKey, formatDateTR, weekStartKey } from '../lib/date';
import { STORY_ARC_BY_ID, activeStoryArc, storyDoneCount, type StoryArcId } from '../data/story';
import { badgeStats } from '../engine/stats';
import { Heatmap } from '../components/Heatmap';
import { useGame } from '../store/useGame';

export function ProfileScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState(state.social.displayName);
  const level = levelInfo(state.economy.xp);
  const stats = badgeStats(state);
  const avatar = AVATARS.find((a) => a.id === state.inventory.equipped.avatar) ?? AVATARS[0];
  const theme = THEME_BY_ID[state.inventory.equipped.theme] ?? THEMES[0];
  const earned = BADGES.filter((b) => state.badges[b.id]);
  const preview = earned.slice(-6).reverse();
  const storyRun = state.story?.active ?? null;
  const storyArc = storyRun ? STORY_ARC_BY_ID[storyRun.arcId as StoryArcId] ?? null : activeStoryArc();
  const storyDone = storyDoneCount(storyRun);

  return (
    <div className="screen">
      <header className="topbar">
        <div>
          <div className="eyebrow">Sen</div>
          <h1 className="h1" style={{ fontSize: '1.7rem', marginTop: 4 }}>Profil</h1>
        </div>
        <button type="button" className="btn btn--icon btn--ghost" onClick={() => navigate('/ayarlar')} aria-label="Ayarlar">
          <Settings size={19} />
        </button>
      </header>

      <Card glow style={{ padding: 20 }}>
        <div className="row" style={{ gap: 14 }}>
          <button type="button" className="avatar avatar--lg" onClick={() => setEditOpen(true)} aria-label="Profili düzenle">
            {avatar.emoji}
          </button>
          <div className="grow">
            <div className="eyebrow">{level.tier}</div>
            <h2 className="h2" style={{ fontSize: '1.35rem', marginTop: 2 }}>
              {state.profile.name || (state.social.hidden ? 'Anonim' : state.social.displayName)}
            </h2>
            <div className="small muted">{level.title} · Seviye {level.level}</div>
          </div>
          {state.premium && <Chip tone="accent"><Crown size={12} /> Premium</Chip>}
        </div>
        <div style={{ marginTop: 16 }}>
          <div className="row row--between" style={{ marginBottom: 6 }}>
            <span className="tiny">{state.economy.xp} XP</span>
            <span className="tiny">Sonraki seviye: {level.nextAt === level.threshold ? 'maksimum' : `${level.nextAt} XP`}</span>
          </div>
          <Progress value={level.progress} tall />
        </div>
        <div className="row" style={{ gap: 8, marginTop: 14 }}>
          <span className="pill pill--warm"><Flame size={14} /> {state.streak.current} gün</span>
          <span className="pill pill--accent"><Sparkles size={14} /> {state.economy.sparks}</span>
          <span className="pill"><Trophy size={14} /> {Object.keys(state.badges).length}/{BADGES.length}</span>
        </div>
      </Card>

      <div className="stats-row" style={{ marginTop: 12 }}>
        <Stat value={stats.total} label="tamamlanan" />
        <Stat value={state.streak.longest} label="en uzun seri" />
        <Stat value={stats.distinct} label="farklı görev" />
      </div>

      <div className="row" style={{ gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
        <button type="button" className="pill" onClick={() => navigate('/arkadaslar')}>
          <UserPlus size={12} /> {state.socialMeta.friends} arkadaş
        </button>
        <button type="button" className="pill" onClick={() => navigate('/klan')}>
          <Users size={12} /> {state.socialMeta.clan ? 'kulübünde' : 'kulüp kur'}
        </button>
      </div>

      <Card tight style={{ marginTop: 12 }}>
        <div className="row row--between" style={{ marginBottom: 10 }}>
          <div>
            <div className="eyebrow">Ritim</div>
            <div className="h3">Sürekliliğin</div>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="pill" onClick={() => navigate('/takvim')}>Takvim</button>
            <button type="button" className="pill" onClick={() => navigate('/yil')}>
              {new Date().getFullYear()} özeti <ChevronRight size={13} />
            </button>
          </div>
        </div>
        <Heatmap completions={state.completions} />
        <p className="tiny" style={{ margin: '8px 0 0' }}>
          Her hücre bir gün. Boş günler eksiklik değil; ritmin doğal bir parçası.
        </p>
      </Card>

      <section style={{ marginTop: 18 }}>
        <SectionTitle title="Seri koruması" action={<span className="tiny">ceza yok</span>} />
        <Card tight>
          <div className="streak-guard">
            <div className="streak-guard__cell">
              <span className="tiny">Dondurma</span>
              <strong>{state.streak.freezes}</strong>
              <span className="tiny">ayda {state.premium ? 3 : 1}</span>
            </div>
            <div className="streak-guard__cell">
              <span className="tiny">Haftalık izin</span>
              <strong>{state.streak.skipUsedWeek === weekStartKey(dayKey()) ? 'kullanıldı' : 'hazır'}</strong>
              <span className="tiny">esnek mod{state.profile.flexibleStreak ? ' açık' : ' kapalı'}</span>
            </div>
            <div className="streak-guard__cell">
              <span className="tiny">Bugün</span>
              <strong>{state.streak.lastCompleted === dayKey() ? 'güvende' : 'bekliyor'}</strong>
              <span className="tiny">{state.streak.current} günlük seri</span>
            </div>
          </div>
          {state.streak.lastCompleted !== dayKey() && state.streak.current > 0 && state.streak.freezes > 0 && (
            <Button
              variant="soft"
              block
              style={{ marginTop: 10 }}
              onClick={() => {
                const outcome = state.protectStreak();
                state.notify(outcome.message, outcome.ok ? 'success' : 'soft');
              }}
            >
              <ShieldCheck size={15} /> Dondurucu kullan, serimi koru
            </Button>
          )}
          <p className="tiny" style={{ margin: '8px 0 0' }}>
            Dondurucu bugünü “yapılmış” saymaz; yalnızca serinin kopmasını engeller. Bugünün görevini yine
            tamamlayabilirsin.
          </p>
        </Card>
      </section>

      <section style={{ marginTop: 22 }}>
        <SectionTitle
          title="Rozetler"
          action={
            <button type="button" className="btn btn--quiet" onClick={() => navigate('/rozetler')}>
              Tümü <ChevronRight size={14} />
            </button>
          }
        />
        {preview.length ? (
          <div className="grid-3">
            {preview.map((badge) => (
              <button key={badge.id} type="button" className="badge-cell badge-cell--earned" onClick={() => navigate('/rozetler')} aria-label={badge.name}>
                {badge.icon}
                <span className="badge-cell__dot" />
              </button>
            ))}
          </div>
        ) : (
          <Card tight className="center" style={{ flexDirection: 'column', gap: 6, padding: 22 }}>
            <span style={{ fontSize: 28 }}>🏅</span>
            <div className="small">İlk rozetin ilk görevle gelir.</div>
            <Button variant="soft" onClick={() => navigate('/')}>Kutunu aç</Button>
          </Card>
        )}
      </section>

      <section style={{ marginTop: 22 }}>
        <SectionTitle title="Kutucuk dünyan" />
        <div className="grid-2">
          <Card tight onClick={() => navigate('/gunluk')} style={{ textAlign: 'left' }}>
            <Feather size={18} color="var(--muted)" />
            <div className="small strong" style={{ marginTop: 8 }}>Günlük</div>
            <div className="tiny">{state.journal.length} yazı · yalnızca sende</div>
          </Card>
          <Card tight onClick={() => navigate('/takvim')} style={{ textAlign: 'left' }}>
            <CalendarDays size={18} color="var(--muted)" />
            <div className="small strong" style={{ marginTop: 8 }}>Takvim</div>
            <div className="tiny">Gün gün ritmin</div>
          </Card>
          <Card tight onClick={() => navigate('/magaza')} style={{ textAlign: 'left' }}>
            <Palette size={18} color={theme.accent} />
            <div className="small strong" style={{ marginTop: 8 }}>{theme.name}</div>
            <div className="tiny">Tema · {state.inventory.owned.length} eşya</div>
          </Card>
          <Card tight onClick={() => navigate('/koleksiyon')} style={{ textAlign: 'left' }}>
            <Gift size={18} color="var(--accent)" />
            <div className="small strong" style={{ marginTop: 8 }}>Koleksiyon</div>
            <div className="tiny">{state.completions.length} kartpostal</div>
          </Card>
          <Card tight onClick={() => navigate('/ozet')} style={{ textAlign: 'left' }}>
            <Sparkles size={18} color="var(--good)" />
            <div className="small strong" style={{ marginTop: 8 }}>Haftalık özet</div>
            <div className="tiny">Paylaşılabilir rapor</div>
          </Card>
          <Card tight onClick={() => navigate('/ozet?donem=ay')} style={{ textAlign: 'left' }}>
            <CalendarDays size={18} color="var(--accent)" />
            <div className="small strong" style={{ marginTop: 8 }}>Aylık kart</div>
            <div className="tiny">Ayın kartpostalı · PNG</div>
          </Card>
          <Card tight onClick={() => navigate('/muze')} style={{ textAlign: 'left' }}>
            <Archive size={18} color="var(--accent)" />
            <div className="small strong" style={{ marginTop: 8 }}>Kutucuk Müzesi</div>
            <div className="tiny">{state.completions.length} kartpostal · {Object.keys(state.badges).length} rozet</div>
          </Card>
          <Card tight onClick={() => navigate('/nefes')} style={{ textAlign: 'left' }}>
            <Wind size={18} color="var(--good)" />
            <div className="small strong" style={{ marginTop: 8 }}>Nefes molası</div>
            <div className="tiny">{state.breaths.length} mola · 4-4-6</div>
          </Card>
          <Card tight onClick={() => navigate('/kesfet')} style={{ textAlign: 'left' }}>
            <Search size={18} color="var(--accent)" />
            <div className="small strong" style={{ marginTop: 8 }}>Keşfet</div>
            <div className="tiny">{TASKS.length} görev ara · bugüne al</div>
          </Card>
          <Card tight onClick={() => navigate('/ritual')} style={{ textAlign: 'left' }}>
            <Sprout size={18} color="var(--good)" />
            <div className="small strong" style={{ marginTop: 8 }}>Ritüel</div>
            <div className="tiny">{state.ritualClaims.length} tamamlanan · üç adım</div>
          </Card>
          <Card tight onClick={() => navigate('/yollar')} style={{ textAlign: 'left' }}>
            <Route size={18} color="var(--accent)" />
            <div className="small strong" style={{ marginTop: 8 }}>Yollar</div>
            <div className="tiny">
              {state.paths?.active
                ? `${state.paths.active.completed.length} adım · devam ediyor`
                : `${state.paths?.history.length ?? 0} tamamlanan yol`}
            </div>
          </Card>
          <Card tight onClick={() => navigate('/haftalik')} style={{ textAlign: 'left' }}>
            <ClipboardCheck size={18} color="var(--good)" />
            <div className="small strong" style={{ marginTop: 8 }}>Hafta kapanışı</div>
            <div className="tiny">{state.reviews?.length ?? 0} değerlendirme · üç cümle</div>
          </Card>
          <Card tight onClick={() => navigate('/odak')} style={{ textAlign: 'left' }}>
            <Timer size={18} color="var(--accent)" />
            <div className="small strong" style={{ marginTop: 8 }}>Odak geçmişi</div>
            <div className="tiny">{state.focusLog?.length ?? 0} oturum · {state.focus.minutes} dk</div>
          </Card>
          <Card tight onClick={() => navigate('/kartlar')} style={{ textAlign: 'left' }}>
            <Sparkles size={18} color="var(--accent)" />
            <div className="small strong" style={{ marginTop: 8 }}>Küçük kartlar</div>
            <div className="tiny">{Object.keys(state.dailyCards ?? {}).length} gün · 52 kart</div>
          </Card>
          <Card tight onClick={() => navigate('/kapsul')} style={{ textAlign: 'left' }}>
            <Feather size={18} color="var(--good)" />
            <div className="small strong" style={{ marginTop: 8 }}>Zaman kapsülü</div>
            <div className="tiny">{(state.capsules ?? []).filter((capsule) => !capsule.openedAt).length} mühürlü mektup</div>
          </Card>
          <Card tight onClick={() => navigate('/bahce')} style={{ textAlign: 'left' }}>
            <Sprout size={18} color="var(--good)" />
            <div className="small strong" style={{ marginTop: 8 }}>Küçük bahçe</div>
            <div className="tiny">son 30 günün bitkileri</div>
          </Card>
          <Card tight onClick={() => navigate('/bingo')} style={{ textAlign: 'left' }}>
            <Grid3X3 size={18} color="var(--accent)" />
            <div className="small strong" style={{ marginTop: 8 }}>Haftalık bingo</div>
            <div className="tiny">dokuz küçük kutu · bir hafta</div>
          </Card>
          <Card tight onClick={() => navigate('/sakin-ses')} style={{ textAlign: 'left' }}>
            <Headphones size={18} color="var(--accent-2, #9CC8B8)" />
            <div className="small strong" style={{ marginTop: 8 }}>Sakin ses</div>
            <div className="tiny">yağmur, rüzgâr, ateş, gece</div>
          </Card>
          <Card tight onClick={() => navigate('/fener')} style={{ textAlign: 'left' }}>
            <Flame size={18} color="var(--accent)" />
            <div className="small strong" style={{ marginTop: 8 }}>Anı feneri</div>
            <div className="tiny">{state.lanternNights?.length ?? 0} gece yandı</div>
          </Card>
          <Card tight onClick={() => navigate('/yolculuk')} style={{ textAlign: 'left' }}>
            <Compass size={18} color="var(--accent)" />
            <div className="small strong" style={{ marginTop: 8 }}>Yolculuk</div>
            <div className="tiny">Açılan eşikler</div>
          </Card>
          <Card tight onClick={() => navigate('/analiz')} style={{ textAlign: 'left' }}>
            <BarChart3 size={18} color="var(--muted)" />
            <div className="small strong" style={{ marginTop: 8 }}>Analiz</div>
            <div className="tiny">Kategori dengesi</div>
          </Card>
          <Card tight onClick={() => navigate('/arkadaslar')} style={{ textAlign: 'left' }}>
            <UserPlus size={18} color="var(--good)" />
            <div className="small strong" style={{ marginTop: 8 }}>Arkadaşlar</div>
            <div className="tiny">{state.socialMeta.friends} arkadaş · kodla ekle</div>
          </Card>
          <Card tight onClick={() => navigate('/klan')} style={{ textAlign: 'left' }}>
            <Users size={18} color="var(--accent)" />
            <div className="small strong" style={{ marginTop: 8 }}>Kulüp</div>
            <div className="tiny">{state.socialMeta.clan ? 'Kulübünü gör' : 'Kur veya katıl'}</div>
          </Card>
          <Card tight onClick={() => navigate('/kitap')} style={{ textAlign: 'left' }}>
            <BookOpen size={18} color="var(--accent)" />
            <div className="small strong" style={{ marginTop: 8 }}>Kutu Kitabı</div>
            <div className="tiny">{state.completions.length} an · cihazda</div>
          </Card>
          <Card tight onClick={() => navigate('/hikaye')} style={{ textAlign: 'left' }}>
            <Sparkles size={18} color="var(--accent)" />
            <div className="small strong" style={{ marginTop: 8 }}>Sezon Hikâyesi</div>
            <div className="tiny">
              {storyArc
                ? storyRun
                  ? `${storyArc.title} · ${storyDone}/${storyArc.chapters.length}`
                  : `${storyArc.title} · başlamadı`
                : 'Yeni bir yay yakında'}
            </div>
          </Card>
          <Card tight onClick={() => navigate('/anilar')} style={{ textAlign: 'left' }}>
            <BookHeart size={18} color="var(--accent)" />
            <div className="small strong" style={{ marginTop: 8 }}>Anılar</div>
            <div className="tiny">{stats.memories} not & duygu</div>
          </Card>
          <Card tight onClick={() => navigate('/premium')} style={{ textAlign: 'left' }}>
            <Crown size={18} color="var(--accent)" />
            <div className="small strong" style={{ marginTop: 8 }}>Kutucuk+</div>
            <div className="tiny">{state.premium ? 'Etkin (demo)' : 'İkinci kutu, 3 değiştirme'}</div>
          </Card>
        </div>
      </section>

      <section style={{ marginTop: 22 }}>
        <SectionTitle title="Ayarlar" />
        <Card tight>
          <button type="button" className="list-row" onClick={() => navigate('/ayarlar')}>
            <span className="list-row__icon"><Settings size={17} /></span>
            <span className="grow">
              <span style={{ display: 'block', fontWeight: 600, fontSize: '0.9rem' }}>Tercihler ve görünüm</span>
              <span className="tiny">Hitap, kategori, yazı boyutu, animasyon</span>
            </span>
            <ChevronRight size={16} className="list-row__chev" />
          </button>
          <button type="button" className="list-row" onClick={() => navigate('/ayarlar#gizlilik')}>
            <span className="list-row__icon"><ShieldCheck size={17} /></span>
            <span className="grow">
              <span style={{ display: 'block', fontWeight: 600, fontSize: '0.9rem' }}>Gizlilik ve veriler</span>
              <span className="tiny">Fotoğraflar cihazda · KVKK · veri indirme</span>
            </span>
            <ChevronRight size={16} className="list-row__chev" />
          </button>
          <button type="button" className="list-row" onClick={() => navigate('/ayarlar#bulut')}>
            <span className="list-row__icon"><Cloud size={17} /></span>
            <span className="grow">
              <span style={{ display: 'block', fontWeight: 600, fontSize: '0.9rem' }}>Bulut yedeği</span>
              <span className="tiny">E-posta ile hesap · isteğe bağlı</span>
            </span>
            <ChevronRight size={16} className="list-row__chev" />
          </button>
          <button type="button" className="list-row" onClick={() => navigate('/ayarlar#hakkinda')}>
            <span className="list-row__icon"><Info size={17} /></span>
            <span className="grow">
              <span style={{ display: 'block', fontWeight: 600, fontSize: '0.9rem' }}>Kutucuk hakkında</span>
              <span className="tiny">Sürüm, kaynaklar, terapi değildir notu</span>
            </span>
            <ChevronRight size={16} className="list-row__chev" />
          </button>
        </Card>
      </section>

      <section style={{ marginTop: 16 }}>
        <Card tight>
          <Toggle
            checked={state.social.hidden}
            onChange={(v) => state.setAnonymous(v)}
            label="Toplulukta anonim görün"
            hint="Kapatırsan takma adın görünür. Fotoğraf ve not asla paylaşılmaz."
          />
        </Card>
      </section>

      <div className="row center" style={{ gap: 8, marginTop: 22, flexWrap: 'wrap' }}>
        {CATEGORY_ORDER.slice(0, 6).map((id) => (
          <span key={id} className="tiny" style={{ color: CATEGORIES[id].color }}>
            {state.profile.categories.includes(id) ? '●' : '○'} {CATEGORIES[id].short}
          </span>
        ))}
      </div>
      <p className="legal center-text" style={{ marginTop: 12 }}>
        Üyelik: {formatDateTR(state.profile.joinedAt.slice(0, 10), { year: true })} · Kutucuk v0.9.0
        <br />
        Kutucuk bir terapi, teşhis veya tedavi aracı değildir. Zorlandığın konularda profesyonel destek alabilirsin.
      </p>

      <Sheet open={editOpen} onClose={() => setEditOpen(false)} title="Profilini düzenle" eyebrow="Topluluk kimliği">
        <div className="stack gap-14">
          <div className="field">
            <label className="label" htmlFor="displayName">Toplulukta görünecek takma ad</label>
            <input
              id="displayName"
              className="input"
              value={name}
              maxLength={24}
              onChange={(e) => setName(e.target.value)}
              placeholder="ör. Gece Yolcusu"
            />
            <span className="tiny">En fazla 24 karakter. Gerçek adını kullanmak zorunda değilsin.</span>
          </div>
          <div className="field">
            <span className="label">Avatar</span>
            <div className="row row--wrap" style={{ gap: 8 }}>
              {AVATARS.map((a) => {
                const owned = state.inventory.owned.includes(a.id) || a.price === 0;
                return (
                  <button
                    key={a.id}
                    type="button"
                    className="avatar"
                    disabled={!owned}
                    style={{
                      opacity: owned ? 1 : 0.35,
                      borderColor: state.inventory.equipped.avatar === a.id ? 'var(--accent)' : undefined,
                    }}
                    onClick={() => (owned ? state.equip('avatar', a.id) : navigate('/magaza'))}
                    aria-label={a.name}
                  >
                    {a.emoji}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="field">
            <span className="label">İlgi alanların</span>
            <div className="row row--wrap" style={{ gap: 6 }}>
              {CATEGORY_ORDER.map((id) => {
                const active = state.profile.categories.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    className={`chip ${active ? 'chip--accent' : ''}`}
                    style={{ minHeight: 34 }}
                    onClick={() =>
                      state.setProfile({
                        categories: active
                          ? state.profile.categories.filter((c) => c !== id)
                          : [...state.profile.categories, id],
                      })
                    }
                  >
                    {CATEGORIES[id].short}
                  </button>
                );
              })}
            </div>
            <span className="tiny">En az bir kategori açık kalmalı. Değişiklik yarınki kutudan itibaren geçerli.</span>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <Button
              variant="primary"
              block
              onClick={() => {
                state.setDisplayName(name.trim() || state.social.displayName);
                setEditOpen(false);
                state.notify('Profilin güncellendi.', 'success');
              }}
            >
              Kaydet
            </Button>
            <Button variant="ghost" onClick={() => navigate('/magaza')}>Mağaza</Button>
          </div>
          <p className="legal">
            Değiştirdiğin takma ad yalnızca bundan sonraki paylaşımlarda görünür. Eski paylaşımlar anonim kalır.
          </p>
        </div>
      </Sheet>

      <span className="tiny center-text" style={{ opacity: 0.45, marginTop: 16 }}>
        {BADGE_BY_ID['ilk-adim'].name} ile başladın · şimdi {Object.keys(state.badges).length} rozetin var
      </span>
    </div>
  );
}
