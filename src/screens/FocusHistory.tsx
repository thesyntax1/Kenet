import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, Timer, TrendingUp } from 'lucide-react';
import { Button, Card, Chip, ScreenHeader, SectionTitle, Stat } from '../components/ui';
import { addDays, dayKey, formatDateTR, formatTime } from '../lib/date';
import { useGame } from '../store/useGame';

export function FocusHistoryScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const log = state.focusLog ?? [];
  const sessions = useMemo(() => [...log].sort((a, b) => (a.at < b.at ? 1 : -1)), [log]);
  const total = log.reduce((sum, item) => sum + item.minutes, 0);
  const average = log.length ? Math.round(total / log.length) : 0;
  const days = useMemo(
    () =>
      Array.from({ length: 14 }, (_, index) => {
        const key = addDays(dayKey(), index - 13);
        const minutes = log.filter((item) => item.day === key).reduce((sum, item) => sum + item.minutes, 0);
        return { key, minutes };
      }),
    [log],
  );
  const max = Math.max(1, ...days.map((day) => day.minutes));
  const activeDays = days.filter((day) => day.minutes > 0).length;

  return (
    <div className="screen screen--no-tabs focus-history">
      <ScreenHeader
        title="Odak Geçmişi"
        subtitle="Sayaç bittiğinde burada bir iz kalır"
        back={() => navigate('/profil')}
        right={<Chip><Timer size={11} /> {state.focus.sessions}</Chip>}
      />

      <div className="stats-row">
        <Stat value={`${total}`} label="dakika" />
        <Stat value={log.length} label="oturum" />
        <Stat value={average ? `${average}` : '—'} label="ort. dk" />
      </div>

      <Card tight className="focus-chart">
        <div className="row row--between" style={{ marginBottom: 12 }}>
          <div>
            <div className="eyebrow">Son 14 gün</div>
            <div className="h3">Odak ritmi</div>
          </div>
          <Chip tone="soft">{activeDays} aktif gün</Chip>
        </div>
        <div className="focus-bars" role="img" aria-label={`Son 14 günde ${total} dakika odak, ${activeDays} aktif gün.`}>
          {days.map((day) => (
            <span key={day.key} className="focus-bar" title={`${formatDateTR(day.key)}: ${day.minutes} dk`}>
              <span className="focus-bar__track">
                <span className="focus-bar__fill" style={{ height: `${Math.max(3, (day.minutes / max) * 100)}%` }} />
              </span>
            </span>
          ))}
        </div>
        <div className="row row--between" style={{ marginTop: 8 }}>
          <span className="tiny">{formatDateTR(days[0].key)}</span>
          <span className="tiny">bugün</span>
        </div>
      </Card>

      <Card className="focus-note">
        <TrendingUp size={18} color="var(--accent)" />
        <div>
          <div className="small strong">Odak, süre yarışı değil.</div>
          <p className="tiny" style={{ margin: '3px 0 0' }}>
            Sayaç yalnızca sen başlattığında çalışır; kilit ekranında sessiz bir hatırlatıcı olur. Yarıda bırakmak
            da bir bilgi: belki bugünün süresi daha kısaydı.
          </p>
        </div>
      </Card>

      <SectionTitle title="Son oturumlar" action={<span className="tiny">{sessions.length} kayıt</span>} />
      {sessions.length === 0 ? (
        <Card tight className="focus-empty">
          <Clock size={20} color="var(--muted-2)" />
          <div className="small strong" style={{ marginTop: 8 }}>Henüz bir odak oturumu yok.</div>
          <p className="tiny" style={{ margin: '4px 0 10px' }}>
            Görev ekranındaki “Odak sayacı”nı başlat. Sayaç bittiğinde burada görünecek.
          </p>
          <Button variant="soft" block onClick={() => navigate('/gorev')}>
            Görev ekranına git <ArrowRight size={15} />
          </Button>
        </Card>
      ) : (
        <div className="stack gap-8">
          {sessions.slice(0, 30).map((session) => (
            <Card key={session.id} tight className="focus-session">
              <span className="focus-session__clock"><Timer size={15} /></span>
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="focus-session__task ellipsis">{session.taskText}</div>
                <div className="tiny">{formatDateTR(session.day, { weekday: true })} · {formatTime(session.at)}</div>
              </div>
              <span className="focus-session__minutes">{session.minutes} dk</span>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
