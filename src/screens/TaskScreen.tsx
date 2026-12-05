import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Camera,
  ChevronDown,
  Clock,
  Info,
  Mic,
  Pause,
  Play,
  RefreshCw,
  Footprints,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  Users,
  Timer,
  ArrowRight,
} from 'lucide-react';
import { BoxVisual } from '../components/BoxVisual';
import { Celebration } from '../components/Celebration';
import { Button, Card, Chip, Progress, ScreenHeader, Sheet } from '../components/ui';
import { BOXES, RARITY_META, THEMES, THEME_BY_ID } from '../data/boxes';
import { CATEGORIES, difficultyLabel, getTask, isMicroTask, isSecretTask, SUBCATEGORY_LABELS, taskTimeLabel } from '../data/tasks';
import { MOODS } from '../data/moods';
import type { MoodId } from '../types';
import { dayKey } from '../lib/date';
import { sounds, vibrate } from '../lib/feedback';
import { compressImage, audioKey, photoKey, saveMedia } from '../lib/media';
import { rerollRights, useGame } from '../store/useGame';
import { fetchCommunityPulse, recordCommunityStep, type CommunityPulse } from '../lib/community';
import { SEASON_BY_ID } from '../data/seasons';
import { STORY_ARC_BY_ID, type StoryArcId } from '../data/story';
import { HEALTH_STEP_TARGET, healthVerifiesTask, isHealthVerifiableTask, stepProgress } from '../engine/health';
import { readHealthToday } from '../lib/health';
import { isNative } from '../lib/native';
import { ensureFocusNotificationPermission, formatFocusClock, pauseFocusLive, readFocusLive, startFocusLive, stopFocusLive } from '../lib/focus';

const TIMER_SECONDS = { kisa: 120, orta: 600, uzun: 1800 } as const;

export function TaskScreen() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const state = useGame();
  const { days, preferences, lastResult, inventory } = state;
  const today = dayKey();
  const day = days[today];
  const task = getTask(day?.taskId);
  const theme = THEME_BY_ID[inventory.equipped.theme] ?? THEMES[0];
  const isNew = params.get('yeni') === '1';

  const [revealing, setRevealing] = useState(isNew || day?.status === 'yeni');
  const last7 = state.completions.filter((item) => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 7);
    return item.day >= cutoff.toISOString().slice(0, 10);
  });
  const byCategory = last7.reduce<Record<string, number>>((acc, item) => {
    acc[item.category] = (acc[item.category] ?? 0) + 1;
    return acc;
  }, {});
  const [whyOpen, setWhyOpen] = useState(false);
  const [note, setNote] = useState('');
  const [mood, setMood] = useState<MoodId | null>(null);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [audio, setAudio] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [timerRunning, setTimerRunning] = useState(false);
  const timerDeadlineRef = useRef<number | null>(null);
  const timerRunningRef = useRef(false);
  const [failOpen, setFailOpen] = useState(false);
  const [rerollConfirm, setRerollConfirm] = useState(false);
  const [pulse, setPulse] = useState<CommunityPulse | null>(null);
  const [busy, setBusy] = useState(false);
  const [healthBusy, setHealthBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (!day) navigate('/', { replace: true });
  }, [day, navigate]);

  useEffect(() => {
    if (!isNative() || !task) return;
    let active = true;
    readFocusLive().then((saved) => {
      if (!active || !saved.active || timerRunningRef.current) return;
      if (saved.task !== task.text || saved.remaining <= 0) {
        void stopFocusLive();
        return;
      }
      setSecondsLeft(saved.remaining);
      setTimerRunning(saved.running);
      timerDeadlineRef.current = saved.running ? Date.now() + saved.remaining * 1000 : null;
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task?.id]);

  useEffect(() => {
    if (!task?.id) return;
    let active = true;
    fetchCommunityPulse(task.id).then((value) => {
      if (active) setPulse(value);
    });
    return () => {
      active = false;
    };
  }, [task?.id]);

  useEffect(() => {
    if (!revealing) return;
    const fresh = day?.status === 'yeni';
    const t = setTimeout(() => {
      state.openBox();
      if (fresh) {
        sounds.open(preferences.sound, today);
        vibrate(preferences.haptics, [8, 30, 12, 26, 18]);
      }
      setRevealing(false);
    }, fresh ? 1100 : 420);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    timerRunningRef.current = timerRunning;
  }, [timerRunning]);

  useEffect(() => {
    if (!timerRunning || !task) return;
    const tick = () => {
      const deadline = timerDeadlineRef.current;
      if (deadline === null) return;
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining > 0) return;
      setTimerRunning(false);
      timerDeadlineRef.current = null;
      sounds.sparkle(preferences.sound);
      vibrate(preferences.haptics, [30, 60, 30]);
      state.addFocus(TIMER_SECONDS[task.duration] / 60, task.text, task.id);
      state.notify('Süre doldu. Odak dakikalarına eklendi; hazırsan işaretle.', 'success');
      void stopFocusLive();
    };
    const timer = setInterval(tick, 1000);
    tick();
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timerRunning, task?.id, preferences.sound]);

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [photoPreview, audioUrl]);

  if (lastResult && lastResult.completion.day === today) {
    return <Celebration result={lastResult} />;
  }

  if (!day || !task) return null;
  const cat = CATEGORIES[task.category];
  const box = BOXES[day.boxType];
  const timerBase = isMicroTask(task) ? 60 : TIMER_SECONDS[task.duration];
  const rights = rerollRights(state);
  const season = day.season ? SEASON_BY_ID[day.season as keyof typeof SEASON_BY_ID] : null;
  const storyArc = day.story ? STORY_ARC_BY_ID[day.story.arcId as StoryArcId] ?? null : null;
  const storyChapter = storyArc?.chapters.find((chapter) => chapter.id === day.story?.chapterId) ?? null;
  const rarity = RARITY_META[day.rarity ?? 'yaygin'];
  const opened = Boolean(day.openedAt) && !revealing;
  const isDone = day.status === 'tamamlandi' || day.status === 'kismen';

  if (revealing) {
    return (
      <div className="screen screen--no-tabs" style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
        <div className="eyebrow" style={{ marginBottom: 20 }}>{box.name}</div>
        <BoxVisual theme={theme} boxType={day.boxType} opened={!revealing} size="lg" />
        <h1 className="h2" style={{ marginTop: 18 }}>Kutun açılıyor…</h1>
        <p className="tiny" style={{ marginTop: 6 }}>Bugün için seçilen küçük davet</p>
      </div>
    );
  }

  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    const compressed = await compressImage(file);
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhoto(compressed);
    setPhotoPreview(URL.createObjectURL(compressed));
    vibrate(preferences.haptics, 10);
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudio(blob);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((track) => track.stop());
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
      vibrate(preferences.haptics, 12);
    } catch {
      state.notify('Mikrofon izni verilmedi. Sorun değil, not da yeter.', 'soft');
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    recorderRef.current = null;
    setRecording(false);
  };

  const finish = (partial: boolean) => {
    setBusy(true);
    timerDeadlineRef.current = null;
    setTimerRunning(false);
    void stopFocusLive();
    if (photo) saveMedia(photoKey(task.id, today), photo);
    if (audio) saveMedia(audioKey(task.id, today), audio);
    const result = state.completeTask({
      note: note.trim() || undefined,
      mood: mood ?? undefined,
      hasPhoto: Boolean(photo),
      hasAudio: Boolean(audio),
      partial,
      shareToFeed: false,
    });
    setBusy(false);
    if (result) {
      sounds.complete(preferences.sound);
      vibrate(preferences.haptics, [12, 40, 12, 40, 24]);
      // Anonim sayaç: yalnızca toplam sayı gönderilir, isim/metin asla.
      state.markCommunityStep(today, task.id);
      void recordCommunityStep(state.social.deviceId, task.id, task.category);
    }
  };

  const startTimer = () => {
    const base = secondsLeft === null || secondsLeft === 0 ? timerBase : secondsLeft;
    setSecondsLeft(base);
    setTimerRunning(true);
    timerDeadlineRef.current = Date.now() + base * 1000;
    vibrate(preferences.haptics, 10);
    if (preferences.focusLive !== false) {
      void (async () => {
        const allowed = await ensureFocusNotificationPermission();
        if (!allowed || !timerRunningRef.current) return;
        await startFocusLive(base, timerBase, task.text);
      })();
    }
  };

  const toggleTimer = () => {
    if (timerRunning) {
      setTimerRunning(false);
      timerDeadlineRef.current = null;
      if (preferences.focusLive !== false) {
        void pauseFocusLive(secondsLeft ?? 0, task.text);
      }
      return;
    }
    startTimer();
  };

  const reroll = () => {
    timerDeadlineRef.current = null;
    setTimerRunning(false);
    void stopFocusLive();
    const rights = rerollRights(state);
    if (!rights.isFree) {
      setRerollConfirm(true);
      return;
    }
    const result = state.rerollTask();
    state.notify(result.message, result.ok ? 'soft' : 'default');
    if (result.ok) {
      setNote('');
      setMood(null);
      setPhoto(null);
      setPhotoPreview(null);
      setAudio(null);
      setAudioUrl(null);
      navigate('/gorev', { replace: true });
    }
  };

  return (
    <div className="screen screen--no-tabs" style={{ ['--cat' as string]: cat.color, ['--cat-soft' as string]: cat.soft }}>
      <ScreenHeader
        eyebrow="Günün daveti"
        title={box.name}
        subtitle={`${cat.name} · ${rarity.name}`}
        back={() => navigate('/')}
        right={
          <button type="button" className="btn btn--icon btn--ghost" onClick={() => setWhyOpen(true)} aria-label="Neden bu görev">
            <Info size={17} />
          </button>
        }
      />

      {storyArc && storyChapter && !isDone && (
        <button type="button" className="story-banner" onClick={() => navigate('/hikaye')}>
          <span className="story-banner__emoji" style={{ background: storyArc.soft }} aria-hidden>{storyArc.emoji}</span>
          <span className="grow">
            <span className="eyebrow">Sezon Hikâyesi · {storyChapter.number}. bölüm</span>
            <span className="story-banner__title">{storyChapter.title}</span>
          </span>
          <ArrowRight size={15} />
        </button>
      )}

      {isDone ? (
        <Card className="center" style={{ padding: 28, flexDirection: 'column', gap: 12, textAlign: 'center' }}>
          <div style={{ fontSize: 40 }}>✅</div>
          <div className="h2">Bu görev tamamlandı</div>
          <p className="tiny">Kartpostalın koleksiyonunda. Yarın yeni bir kutu seni bekliyor.</p>
          <Button variant="primary" block onClick={() => navigate('/koleksiyon')}>Koleksiyona git</Button>
          <Button variant="ghost" block onClick={() => navigate('/')}>Ana ekran</Button>
        </Card>
      ) : (
        <>
          <div className="task-hero">
            <div className="row row--between" style={{ position: 'relative', zIndex: 1 }}>
              <span className="rarity" style={{ color: rarity.color, background: rarity.soft }}>
                <span className="dot" style={{ background: rarity.color }} /> {rarity.label}
              </span>
              <span className="tiny row" style={{ gap: 5 }}>
                <ShieldCheck size={13} /> {day?.gentle ? 'nazik kutu' : 'güvenli görev'}
              </span>
            </div>
            <div className="task-hero__kicker">Bugünün küçük daveti</div>
            <p className="task-text">{task.text}</p>
            <div className="task-meta">
              <Chip><Clock size={12} /> {taskTimeLabel(task)}</Chip>
              <Chip>{difficultyLabel(task.difficulty)}</Chip>
              <Chip>{SUBCATEGORY_LABELS[task.sub] ?? cat.short}</Chip>
              {isMicroTask(task) && <Chip tone="accent">⏱️ mikro görev</Chip>}
              {season && <Chip tone="accent">{season.emoji} {season.name}</Chip>}
              {storyArc && <Chip tone="accent">{storyArc.emoji} {storyArc.title}</Chip>}
              {isSecretTask(task) && <Chip tone="accent">🔮 gizli kutu sürprizi</Chip>}
              {task.photo && <Chip tone="accent"><Camera size={12} /> fotoğraf önerilir</Chip>}
            </div>
            {isHealthVerifiableTask(task) && (state.health.connected || day?.healthVerified) && (
              <div className="health-verify" style={{ marginTop: 10, padding: '10px 12px', borderRadius: 14, border: '1px solid var(--line)', background: 'var(--card)' }}>
                <div className="row row--between">
                  <div className="row" style={{ gap: 6 }}>
                    <Footprints size={14} color={day?.healthVerified ? 'var(--good)' : 'var(--accent)'} />
                    <span className="tiny strong">
                      {day?.healthVerified ? 'Health Connect doğruladı' : 'Adımla doğrulanabilir'}
                    </span>
                  </div>
                  <span className="tiny">{Math.min(state.health.steps ?? 0, HEALTH_STEP_TARGET)}/{HEALTH_STEP_TARGET} adım</span>
                </div>
                <Progress value={stepProgress(state.health.steps)} />
                <div className="row row--between" style={{ marginTop: 7, gap: 8 }}>
                  <span className="tiny">
                    {day?.healthVerified
                      ? 'Bu görev bugün adımınla doğrulandı. Yine de kendi ritminde tamamla.'
                      : healthVerifiesTask(task, state.health.steps)
                        ? 'Adımın yeterli; yenile de doğrulansın.'
                        : '10 dakikalık yürüyüş yaklaşık 1.200 adım.'}
                  </span>
                  <button
                    type="button"
                    className="btn btn--quiet"
                    disabled={healthBusy}
                    style={{ fontSize: '0.68rem', padding: '3px 0', flex: 'none' }}
                    onClick={async () => {
                      setHealthBusy(true);
                      const result = await readHealthToday();
                      setHealthBusy(false);
                      if (!result.ok) {
                        state.notify(result.message, 'soft');
                        return;
                      }
                      state.setHealth({
                        connected: true,
                        steps: result.reading.steps,
                        sleepMinutes: result.reading.sleepMinutes,
                        sleepGranted: result.reading.sleepGranted ?? state.health.sleepGranted,
                        syncedAt: result.reading.syncedAt,
                      });
                    }}
                  >
                    {healthBusy ? 'Okunuyor…' : 'Yenile'}
                  </button>
                </div>
              </div>
            )}
            <button type="button" className="why-link" onClick={() => setWhyOpen(true)}>
              <Info size={13} /> Neden bu görev? · kural tabanlı, reklam yok
            </button>
            {day?.gentle && (
              <div className="tiny gentle-note">
                Dün olmadı; bugün daha yumuşak bir görev seçtik. Yine de istemezsen değiştirebilirsin.
              </div>
            )}
            {day?.boxType === 'donus' && (
              <div className="tiny gentle-note">
                Seni özledik. Bu kutu bir geri dönüş daveti; seri ya da geçmiş hesabı sorulmuyor.
              </div>
            )}
            {pulse?.live && pulse.task > 0 && (
              <div className="community-note">
                <Users size={12} />
                <span>
                  Bugün bu görevi {pulse.task.toLocaleString('tr-TR')} kişi yaptı
                  <span style={{ opacity: 0.65 }}> · anonim sayaç, isim yok</span>
                </span>
              </div>
            )}
          </div>

          <div className="task-tools">
            <button
              type="button"
              className="task-tool task-tool--focus"
              onClick={startTimer}
              disabled={timerRunning}
            >
              <span className="task-tool__icon"><Timer size={18} /></span>
              <span className="task-tool__copy">
                <strong>{timerRunning ? 'Odak sürüyor' : secondsLeft === null ? 'Odak sayacı' : 'Devam et'}</strong>
                <small>{taskTimeLabel(task)} · kilit ekranında sessiz</small>
              </span>
              <Play size={15} className="task-tool__play" />
            </button>
            <button type="button" className="task-tool task-tool--reroll" onClick={reroll}>
              <RefreshCw size={16} />
              <span>Değiştir</span>
              <small>{rights.freeLeft > 0 ? `${rights.freeLeft} ücretsiz` : `${rights.paidCost} ✦`}</small>
            </button>
          </div>
          <button
            type="button"
            className="btn btn--quiet task-discover"
            onClick={() => navigate('/kesfet')}
          >
            <Search size={14} /> Başka bir görev seç · Keşfet
          </button>

          {secondsLeft !== null && (
            <Card tight style={{ marginTop: 10, textAlign: 'center' }}>
              <div className="timer">{formatFocusClock(secondsLeft)}</div>
              <div className="row center" style={{ gap: 8 }}>
                <Button variant="ghost" onClick={toggleTimer}>
                  {timerRunning ? <Pause size={15} /> : <Play size={15} />}
                  {timerRunning ? 'Duraklat' : 'Başlat'}
                </Button>
                <Button variant="quiet" onClick={() => { setSecondsLeft(null); setTimerRunning(false); timerDeadlineRef.current = null; void stopFocusLive(); }}>
                  Sıfırla
                </Button>
              </div>
              <Progress value={1 - secondsLeft / timerBase} />
              <div className="tiny" style={{ marginTop: 6 }}>
                Sayaç sadece senin için. Süre bitince görev zorunlu bitmiş sayılmaz.
                {isNative() && preferences.focusLive !== false ? ' Kilit ekranında sessizce görünür.' : ''}
              </div>
              <div className="row center" style={{ gap: 8, marginTop: 8 }}>
                <span className="tiny">toplam {state.focus.minutes} dk odak</span>
                <button type="button" className="btn btn--quiet" onClick={() => navigate('/nefes')}>Nefes molası</button>
                <button type="button" className="btn btn--quiet" onClick={() => navigate('/odak')}>Odak geçmişi</button>
              </div>
            </Card>
          )}

          <details className="task-journal">
            <summary className="task-journal__summary">
              <span className="task-journal__icon"><Camera size={16} /></span>
              <span className="grow">
                <strong>Bir iz bırak</strong>
                <small>Not, fotoğraf, ses ve duygu · isteğe bağlı</small>
              </span>
              <ChevronDown size={17} className="task-journal__chev" />
            </summary>
            <div className="task-journal__body">
          <Card tight>
            <div className="row row--between" style={{ marginBottom: 8 }}>
              <span className="label">Küçük bir iz bırak (isteğe bağlı)</span>
              <span className="tiny">{note.length}/280</span>
            </div>
            <textarea
              className="textarea"
              placeholder="Nasıl gitti? Bir cümle yeter…"
              value={note}
              maxLength={280}
              onChange={(e) => setNote(e.target.value)}
            />
            <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                hidden
                onChange={(e) => onPhoto(e.target.files?.[0])}
              />
              <Button variant="ghost" onClick={() => fileRef.current?.click()}>
                <Camera size={16} /> {photo ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle'}
              </Button>
              {recording ? (
                <Button variant="danger" onClick={stopRecording}>
                  <Square size={14} /> Kaydı bitir
                </Button>
              ) : (
                <Button variant="ghost" onClick={startRecording}>
                  <Mic size={16} /> {audio ? 'Yeniden kaydet' : 'Ses kaydı'}
                </Button>
              )}
            </div>
            {photoPreview && (
              <div className="row" style={{ gap: 10, marginTop: 12 }}>
                <img src={photoPreview} alt="Eklediğin fotoğraf" style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 12 }} />
                <div className="tiny grow">
                  Bu fotoğraf tamamlayınca kartpostalına dönüşecek; yalnızca bu cihazda saklanır. Dilediğin zaman PNG
                  olarak paylaşabilirsin.
                </div>
                <Button variant="quiet" onClick={() => { setPhoto(null); setPhotoPreview(null); }}>Kaldır</Button>
              </div>
            )}
            {recording && (
              <div className="tiny" style={{ marginTop: 8, color: 'var(--bad)' }}>
                <span className="dot dot--pulse" style={{ background: 'var(--bad)', marginRight: 6 }} />
                Kayıt devam ediyor…
              </div>
            )}
            {audioUrl && !recording && (
              <div style={{ marginTop: 10 }}>
                <audio controls src={audioUrl} style={{ width: '100%', height: 40 }} />
              </div>
            )}
          </Card>

          <Card tight>
            <div className="row row--between" style={{ marginBottom: 8 }}>
              <span className="label">Nasıl hissettin?</span>
              <span className="tiny">isteğe bağlı · önerileri iyileştirir</span>
            </div>
            <div className="mood-grid" role="group" aria-label="Görev sonrası duygu">
              {MOODS.map((item) => {
                const selected = mood === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`mood-chip ${selected ? 'mood-chip--on' : ''}`}
                    aria-pressed={selected}
                    onClick={() => {
                      setMood(selected ? null : item.id);
                      vibrate(preferences.haptics, 6);
                    }}
                    style={selected ? { borderColor: item.color, background: item.soft } : undefined}
                  >
                    <span className="mood-chip__emoji">{item.emoji}</span>
                    <span className="mood-chip__label">{item.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="tiny" style={{ margin: '8px 0 0' }}>
              Zorlanmak da bir sonuç. “Zor” işaretlersen Kutucuk yakında daha yumuşak bir kutu seçer.
            </p>
          </Card>
            </div>
          </details>

          <div className="sticky-cta stack gap-8" style={{ marginTop: 14 }}>
            <Button variant="primary" size="lg" block disabled={busy} onClick={() => finish(false)}>
              <Sparkles size={18} /> Yaptım
            </Button>
            <div className="row" style={{ gap: 8 }}>
              <Button variant="ghost" block onClick={() => setFailOpen(true)}>Bugün olmadı</Button>
              <Button
                variant="ghost"
                block
                onClick={() => {
                  state.postponeTask();
                  navigate('/');
                }}
                title="Kutu silinmez; yarın da burada kalır."
              >
                Sonra
              </Button>
            </div>
            {!photo && !audio && !note && (
              <button type="button" className="btn btn--quiet" onClick={() => finish(true)}>
                Sadece bir kısmını yaptım
              </button>
            )}
          </div>

          <p className="tiny center-text" style={{ marginTop: 14, opacity: 0.75 }}>
            {task.social >= 2
              ? 'Kimse seni izlemiyor. Yapmak istemezsen değiştirebilirsin.'
              : 'Küçük bir şey bile bugünü değiştirir.'}
          </p>
        </>
      )}

      <Sheet open={whyOpen} onClose={() => setWhyOpen(false)} title="Neden bu görev?" eyebrow="Şeffaflık">
        <div className="stack gap-10">
          <p className="small muted" style={{ margin: 0 }}>
            Bu görev; seçtiğin ilgi alanları, son günlerdeki görevlerin, enerji modun ve serin gibi sinyallere göre
            sıralandı. Sana bir şey satmaya çalışmıyoruz: reklam, sponsorlu görev veya gizli puanlama yok.
          </p>
          <div className="checklist">
            {(day.reasons ?? ['Sana uygun bir sürpriz olarak seçildi']).map((reason) => (
              <div key={reason} className="checklist__item">
                <Sparkles size={14} />
                <span>{reason}</span>
              </div>
            ))}
          </div>
          <Card tight inset>
            <div className="row row--between" style={{ marginBottom: 4 }}>
              <span className="tiny">Son 7 gün</span>
              <span className="tiny">{last7.length} görev</span>
            </div>
            <div className="why-signals">
              {Object.entries(byCategory).map(([key, count]) => (
                <span key={key} className="why-signals__item">
                  <span className="dot" style={{ background: CATEGORIES[key as keyof typeof CATEGORIES].color }} />
                  <span className="tiny">{CATEGORIES[key as keyof typeof CATEGORIES].short}</span>
                  <strong>{count}</strong>
                </span>
              ))}
            </div>
            <p className="tiny" style={{ margin: '8px 0 0' }}>
              {last7.filter((c) => c.category === task.category).length === 0
                ? `Son 7 günde ${cat.short.toLocaleLowerCase('tr')} görevi yapmamışsın; bugün küçük bir denge önerdik.`
                : `Son 7 günde ${last7.filter((c) => c.category === task.category).length} ${cat.short.toLocaleLowerCase('tr')} görevi yaptın; bu görev o çizgiyi sürdürüyor.`}
            </p>
          </Card>
          <div className="divider" />
          <div className="row row--between">
            <span className="tiny">Kategori</span>
            <span className="small">{cat.name}</span>
          </div>
          <div className="row row--between">
            <span className="tiny">Zorluk</span>
            <span className="small">{difficultyLabel(task.difficulty)}</span>
          </div>
          <div className="row row--between">
            <span className="tiny">Tekrar aralığı</span>
            <span className="small">en az {task.cooldown} gün</span>
          </div>
          <div className="row row--between">
            <span className="tiny">Öneri motoru</span>
            <span className="small">kural tabanlı, cihazında</span>
          </div>
          <div className="row row--between">
            <span className="tiny">Yapay zekâ</span>
            <span className="small">kullanılmıyor · reklam yok</span>
          </div>
          <p className="legal" style={{ margin: 0 }}>
            Kutucuk bir terapi ya da tedavi aracı değildir. Öneriler cihazında çalışan basit kurallarla seçilir;
            hiçbir görev için ücret ya da sponsorluk almıyoruz. Verilerini profilinden indirebilir, silebilirsin.
          </p>
        </div>
      </Sheet>

      <Sheet open={rerollConfirm} onClose={() => setRerollConfirm(false)} title="Görevi değiştir" eyebrow="Değiştirme hakkı">
        <div className="stack gap-16">
          <p className="small muted" style={{ margin: 0 }}>
            Bugünkü ücretsiz değiştirme hakkını ({rights.limit}) kullandın. Yeni bir görev seçmek {rights.paidCost} kıvılcım.
            İstemezsen kutu olduğu gibi kalır; bu bir kayıp değil.
          </p>
          <div className="row" style={{ gap: 8 }}>
            <Chip>Serin: {state.streak.current} gün</Chip>
            <Chip tone="accent"><Sparkles size={12} /> {state.economy.sparks} kıvılcım</Chip>
          </div>
          <Button
            variant="primary"
            block
            disabled={!rights.canPaid}
            onClick={() => {
              setRerollConfirm(false);
              const result = state.rerollTask();
              state.notify(result.message, result.ok ? 'soft' : 'default');
              if (result.ok) {
                setNote('');
                setMood(null);
                setPhoto(null);
                setPhotoPreview(null);
                setAudio(null);
                setAudioUrl(null);
                navigate('/gorev', { replace: true });
              }
            }}
          >
            {rights.canPaid ? `${rights.paidCost} kıvılcımla değiştir` : `${rights.paidCost - state.economy.sparks} kıvılcım daha gerekiyor`}
          </Button>
          <Button variant="ghost" block onClick={() => setRerollConfirm(false)}>Vazgeç</Button>
        </div>
      </Sheet>

      <Sheet open={failOpen} onClose={() => setFailOpen(false)} title="Bugün olmadı." eyebrow="Sorun değil">
        <div className="stack gap-16">
          <p className="small muted" style={{ margin: 0 }}>
            Bu kutu sana küsmedi. Ceza yok, seri baskısı yok. Yarın yeni bir kutu var; istersen dondurma hakkın da
            serini koruyabilir.
          </p>
          <div className="card card--inset card--tight">
            <div className="tiny">
              Bugünkü serin: <strong>{state.streak.current} gün</strong> · Dondurma hakkın: {state.streak.freezes}
            </div>
          </div>
          {state.streak.freezes > 0 && state.streak.lastCompleted !== today && (
            <Button
              variant="soft"
              block
              onClick={() => {
                const outcome = state.protectStreak();
                state.notify(outcome.message, outcome.ok ? 'success' : 'soft');
                if (outcome.ok) {
                  setFailOpen(false);
                  navigate('/');
                }
              }}
            >
              <ShieldCheck size={15} /> Dondurucu kullan, serimi koru
            </Button>
          )}
          <Button
            variant="primary"
            block
            onClick={() => {
              state.failTask();
              setFailOpen(false);
              navigate('/');
            }}
          >
            Anladım, yarın görüşürüz
          </Button>
          <Button variant="quiet" block onClick={() => setFailOpen(false)}>Kutuya geri dön</Button>
        </div>
      </Sheet>

      <div style={{ display: 'none' }}>{task.id}{day.boxType}{day.status}{formatShortDate()}</div>
    </div>
  );
}

function formatShortDate() {
  try {
    return new Date().toISOString().slice(0, 10);
  } catch {
    return '';
  }
}
