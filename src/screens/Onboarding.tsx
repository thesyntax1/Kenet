import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Bell, Check, Leaf, Sparkles } from 'lucide-react';
import { BoxVisual } from '../components/BoxVisual';
import { Button, Card, Chip, Progress, Toggle } from '../components/ui';
import { ApkDownloadBar } from '../components/ReleaseCards';
import { AVATARS, THEMES, THEME_BY_ID } from '../data/boxes';
import { CATEGORIES, CATEGORY_ORDER } from '../data/tasks';
import { dayKey, formatDateTR } from '../lib/date';
import { useGame } from '../store/useGame';
import type { AgeBucket, CategoryId } from '../types';

const SLIDES = [
  {
    eyebrow: 'Hoş geldin',
    title: 'Her gün küçük bir kutu.',
    text: 'İçinde bir görev değil, bir davet var. Yapmazsan sorun değil; yarın yeni bir kutu gelir.',
  },
  {
    eyebrow: 'Neden',
    title: 'Küçük şeyler gerçekten işe yarar.',
    text: 'Bir iltifat, üç sayfa kitap, on dakika yürüyüş. Büyük değişimler küçük tekrarlardan doğar.',
  },
  {
    eyebrow: 'Nasıl',
    title: 'Kendi hızında, baskı yok.',
    text: 'Seri dondurma hakkı, esnek seri, ceza yok. Fotoğrafların cihazında kalır; paylaşmak senin seçimin.',
  },
];

const AGE_OPTIONS: { id: AgeBucket; label: string }[] = [
  { id: '13-17', label: '13–17' },
  { id: '18-24', label: '18–24' },
  { id: '25-34', label: '25–34' },
  { id: '35-44', label: '35–44' },
  { id: '45-54', label: '45–54' },
  { id: '55+', label: '55+' },
  { id: 'gizli', label: 'Belirtmek istemiyorum' },
];

export function OnboardingScreen() {
  const navigate = useNavigate();
  const { profile, finishOnboarding, setProfile, inventory, economy } = useGame();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile.name);
  const [pronoun, setPronoun] = useState(profile.pronoun);
  const [age, setAge] = useState<AgeBucket>(profile.ageBucket);
  const [categories, setCategories] = useState<CategoryId[]>(profile.categories);
  const [difficulty, setDifficulty] = useState<1 | 2 | 3>(profile.difficulty);
  const [minutes, setMinutes] = useState<2 | 5 | 15>(profile.dailyMinutes);
  const [socialEnabled, setSocialEnabled] = useState(profile.socialEnabled);
  const [hour, setHour] = useState(profile.notifyHour);
  const [theme, setTheme] = useState(inventory.equipped.theme);
  const [avatar, setAvatar] = useState(inventory.equipped.avatar);
  const [saving, setSaving] = useState(false);

  const totalSteps = 5;
  const activeTheme = THEME_BY_ID[theme] ?? THEMES[0];

  const toggleCategory = (id: CategoryId) => {
    setCategories((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };

  const finish = () => {
    setSaving(true);
    finishOnboarding({
      name: name.trim().slice(0, 18),
      pronoun,
      categories: categories.length ? categories : CATEGORY_ORDER,
      difficulty,
      dailyMinutes: minutes,
      socialEnabled,
      ageBucket: age,
      notifyHour: hour,
    });
    setProfile({});
    useGame.setState((s) => ({
      inventory: { ...s.inventory, equipped: { ...s.inventory.equipped, theme, avatar } },
    }));
    setTimeout(() => navigate('/gorev?yeni=1', { replace: true }), 350);
  };

  const next = () => {
    if (step === 0) {
      setStep(1);
      return;
    }
    if (step === 1) {
      setStep(2);
      return;
    }
    if (step === 2) {
      setStep(3);
      return;
    }
    if (step === 3) {
      setStep(4);
      return;
    }
    finish();
  };

  return (
    <div className="screen screen--no-tabs" style={{ paddingTop: 8, minHeight: '100dvh' }}>
      <div className="row row--between" style={{ paddingTop: 8 }}>
        <button
          type="button"
          className="btn btn--icon btn--ghost"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={step === 0}
          aria-label="Geri"
          style={{ visibility: step === 0 ? 'hidden' : 'visible' }}
        >
          <ArrowLeft size={18} />
        </button>
        <div className="brand">
          <span className="brand-mark">◈</span> Kutucuk
        </div>
        <button type="button" className="btn btn--quiet" onClick={() => navigate('/')}>
          Atla
        </button>
      </div>

      {step === 0 && <ApkDownloadBar compact />}

      {step > 0 && (
        <div style={{ marginTop: 8 }}>
          <Progress value={step / totalSteps} />
          <div className="tiny" style={{ marginTop: 6 }}>{step}/{totalSteps} · {formatDateTR(dayKey())}</div>
        </div>
      )}

      <div style={{ flex: 1, marginTop: step === 0 ? 20 : 26 }} key={step}>
        {step === 0 && <Slides onDone={() => setStep(1)} />}

        {step === 1 && (
          <div className="stack gap-16">
            <div>
              <div className="eyebrow">Tanışma</div>
              <h1 className="h1" style={{ marginTop: 8 }}>Sana nasıl seslenelim?</h1>
              <p className="small muted" style={{ marginTop: 8 }}>İstemezsen boş bırakabilirsin. Takma ad da olur.</p>
            </div>
            <div className="field">
              <label className="label" htmlFor="name">İsim ya da takma ad</label>
              <input
                id="name"
                className="input"
                placeholder="ör. Deniz"
                value={name}
                maxLength={18}
                onChange={(e) => setName(e.target.value)}
                autoComplete="nickname"
              />
            </div>
            <div className="field">
              <span className="label">Hitap</span>
              <div className="segmented">
                <button type="button" className={`segmented__item ${pronoun === 'sen' ? 'segmented__item--active' : ''}`} onClick={() => setPronoun('sen')}>
                  Sen
                </button>
                <button type="button" className={`segmented__item ${pronoun === 'siz' ? 'segmented__item--active' : ''}`} onClick={() => setPronoun('siz')}>
                  Siz
                </button>
              </div>
            </div>
            <div className="field">
              <span className="label">Yaş aralığı <span className="tiny">(isteğe bağlı)</span></span>
              <div className="row row--wrap" style={{ gap: 6 }}>
                {AGE_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={`chip ${age === option.id ? 'chip--accent' : ''}`}
                    style={{ minHeight: 36, padding: '0 12px' }}
                    onClick={() => setAge(option.id)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <p className="tiny">13–17 için görev havuzu farklıdır; sosyal görevler daha yumuşaktır.</p>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="stack gap-16">
            <div>
              <div className="eyebrow">İlgi alanları</div>
              <h1 className="h1" style={{ marginTop: 8 }}>Neler seni çeker?</h1>
              <p className="small muted" style={{ marginTop: 8 }}>En az birini seç. İstediğin kadar seçebilirsin; sonra ayarlardan değiştirebilirsin.</p>
            </div>
            <div className="stack gap-8">
              {CATEGORY_ORDER.map((id) => {
                const cat = CATEGORIES[id];
                const active = categories.includes(id);
                return (
                  <button key={id} type="button" className={`choice ${active ? 'choice--active' : ''}`} onClick={() => toggleCategory(id)}>
                    <span className="choice__emoji">{iconFor(id)}</span>
                    <span className="grow">
                      <span style={{ display: 'block', fontWeight: 700, fontSize: '0.94rem' }}>{cat.name}</span>
                      <span className="tiny">{cat.blurb}</span>
                    </span>
                    {active && <Check size={17} className="choice__check" />}
                  </button>
                );
              })}
            </div>
            {categories.length === 0 && <div className="tiny" style={{ color: 'var(--warn)' }}>Bir kategori seçmezsen altı kategori birlikte gelir.</div>}
          </div>
        )}

        {step === 3 && (
          <div className="stack gap-16">
            <div>
              <div className="eyebrow">Sana göre</div>
              <h1 className="h1" style={{ marginTop: 8 }}>Bugün ne kadar cesur?</h1>
              <p className="small muted" style={{ marginTop: 8 }}>Bu bir sınav değil. Sonradan değiştirebilirsin; sistem zaten sana uyum sağlar.</p>
            </div>
            <div className="stack gap-8">
              {[
                { id: 1 as const, emoji: '🌱', title: 'Çekingen', text: 'Yumuşak, evde ve tanıdık görevler' },
                { id: 2 as const, emoji: '🌤️', title: 'Dengeli', text: 'Arada bir konfor dışı, çoğunlukla rahat' },
                { id: 3 as const, emoji: '🔥', title: 'Cesur', text: 'Sosyal ve daha iddialı görevler' },
              ].map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`choice ${difficulty === option.id ? 'choice--active' : ''}`}
                  onClick={() => setDifficulty(option.id)}
                >
                  <span className="choice__emoji">{option.emoji}</span>
                  <span className="grow">
                    <span style={{ display: 'block', fontWeight: 700 }}>{option.title}</span>
                    <span className="tiny">{option.text}</span>
                  </span>
                  {difficulty === option.id && <Check size={17} className="choice__check" />}
                </button>
              ))}
            </div>
            <div className="field">
              <span className="label">Günlük ne kadar zamanın var?</span>
              <div className="row" style={{ gap: 8 }}>
                {[
                  { id: 2 as const, label: '2 dk' },
                  { id: 5 as const, label: '5 dk' },
                  { id: 15 as const, label: '15+ dk' },
                ].map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={`choice ${minutes === option.id ? 'choice--active' : ''}`}
                    style={{ justifyContent: 'center', padding: '13px 8px' }}
                    onClick={() => setMinutes(option.id)}
                  >
                    <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>{option.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <Card tight>
              <Toggle
                checked={socialEnabled}
                onChange={setSocialEnabled}
                label="Sosyal görevler olsun"
                hint="Kapatırsan yabancıyla temas gerektiren görevler hiç çıkmaz. Hiçbir özellik kaybetmezsin."
              />
            </Card>
          </div>
        )}

        {step === 4 && (
          <div className="stack gap-16">
            <div>
              <div className="eyebrow">Son dokunuş</div>
              <h1 className="h1" style={{ marginTop: 8 }}>Kutun sana benzesin.</h1>
              <p className="small muted" style={{ marginTop: 8 }}>Tema ve avatarı sonra mağazadan değiştirebilirsin.</p>
            </div>
            <Card tight>
              <div className="row row--between">
                <div className="row" style={{ gap: 9 }}>
                  <Bell size={18} color="var(--accent)" />
                  <div>
                    <div style={{ fontWeight: 650, fontSize: '0.92rem' }}>Günlük hatırlatma</div>
                    <div className="tiny">Günde en fazla 1 bildirim. Sessiz saatler 23:00–08:00.</div>
                  </div>
                </div>
                <span className="pill pill--accent">{String(hour).padStart(2, '0')}:00</span>
              </div>
              <input
                type="range"
                min={8}
                max={22}
                step={1}
                value={hour}
                onChange={(e) => setHour(Number(e.target.value))}
                style={{ width: '100%', marginTop: 14, accentColor: 'var(--accent)' }}
                aria-label="Bildirim saati"
              />
            </Card>

            <div className="field">
              <div className="row row--between">
                <span className="label">Kutu teması</span>
                <span className="tiny">kaydır →</span>
              </div>
              <div className="onboarding-themes">
                {THEMES.filter((t) => t.price === 0).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`onboarding-theme ${theme === t.id ? 'onboarding-theme--on' : ''}`}
                    onClick={() => setTheme(t.id)}
                    aria-pressed={theme === t.id}
                  >
                    <div className="theme-swatch" style={{ background: t.boxGradient, ['--ribbon' as string]: t.ribbon }}>
                      <span className="theme-swatch__ribbon" />
                    </div>
                    <div className="onboarding-theme__row">
                      <span className="onboarding-theme__name">{t.name}</span>
                      {theme === t.id && <Check size={12} color="var(--accent)" />}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <span className="label">Avatar</span>
              <div className="row row--wrap" style={{ gap: 8 }}>
                {AVATARS.filter((a) => a.price === 0).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className={`avatar ${avatar === a.id ? 'avatar--lg' : ''}`}
                    style={{ borderColor: avatar === a.id ? 'var(--accent)' : undefined, fontSize: avatar === a.id ? 30 : 20 }}
                    onClick={() => setAvatar(a.id)}
                    aria-label={a.name}
                    aria-pressed={avatar === a.id}
                  >
                    {a.emoji}
                  </button>
                ))}
              </div>
            </div>

            <Card tight className="card--glow">
              <div className="row" style={{ gap: 12 }}>
                <BoxVisual theme={activeTheme} size="sm" animated={false} />
                <div className="grow">
                  <div className="label">İlk kutun hediye</div>
                  <div style={{ fontWeight: 700, fontSize: '1rem', marginTop: 2 }}>Hazır olduğunda aç.</div>
                  <div className="tiny" style={{ marginTop: 4 }}>+20 kıvılcım başlangıç hediyesi</div>
                  <div className="row" style={{ gap: 6, marginTop: 8 }}>
                    <Chip tone="accent"><Sparkles size={11} /> {economy.sparks + 20} kıvılcım</Chip>
                  </div>
                </div>
              </div>
            </Card>
            <p className="legal">
              Devam ederek Gizlilik Politikası ve KVKK Aydınlatma Metni’ni okuduğunu kabul edersin. Kutucuk bir terapi
              aracı değildir. İstediğin zaman verilerini indirebilir veya silebilirsin.
            </p>
          </div>
        )}
      </div>

      {step > 0 && (
        <div className="sticky-cta">
          <Button variant="primary" size="lg" block onClick={next} disabled={saving}>
            {step === 4 ? 'İlk kutumu aç' : 'Devam'} <ArrowRight size={18} />
          </Button>
        </div>
      )}
    </div>
  );
}

function Slides({ onDone }: { onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const next = () => {
    if (index < SLIDES.length - 1) setIndex(index + 1);
    else onDone();
  };

  return (
    <div className="onboarding-slides">
      <div className="onboarding-poster">
        <div className="onboarding-poster__top">
          <span><strong>Kutucuk</strong> · günlük davet</span>
          <span>No. 0{index + 1} / 03</span>
        </div>

        <div className="onboarding-poster__body">
          <div className="eyebrow">{slide.eyebrow}</div>
          <h1 className="h1">{slide.title}</h1>
        </div>

        <div className="onboarding-poster__art" aria-hidden>
          <div className="onboarding-poster__mark">{['✳', '✦', '↺'][index]}</div>
          <BoxVisual
            theme={THEMES[index % THEMES.length]}
            boxType={index === 2 ? 'donus' : index === 1 ? 'nadir' : 'gunluk'}
            size="md"
            animated={false}
          />
        </div>

        <p className="onboarding-poster__text">{slide.text}</p>

        <div className="onboarding-poster__foot">
          <div className="onboarding-poster__dots" aria-hidden>
            {SLIDES.map((_, i) => <span key={i} className={i === index ? 'is-on' : ''} />)}
          </div>
          <span className="onboarding-poster__count">{String(index + 1).padStart(2, '0')} / 03</span>
        </div>
      </div>

      <Button variant="primary" size="lg" block onClick={next}>
        {index < SLIDES.length - 1 ? 'Devam' : 'Başlayalım'} <ArrowRight size={18} />
      </Button>
    </div>
  );
}

function iconFor(id: CategoryId): string {
  return { sosyal: '💬', beden: '🌿', zihin: '📖', yaraticilik: '🎨', iliski: '🤝', gizem: '🎲' }[id];
}
