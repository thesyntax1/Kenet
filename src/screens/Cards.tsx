import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bookmark, BookmarkCheck, ChevronRight, Sparkles } from 'lucide-react';
import { Button, Card, Chip, ScreenHeader, SectionTitle, Sheet } from '../components/ui';
import { CARD_BY_ID, CARD_DECK, CARD_FAMILIES, cardForDay } from '../data/cards';
import { dayKey } from '../lib/date';
import { useGame } from '../store/useGame';

const ORDER = ['cesaret', 'sakinlik', 'bag', 'merak'] as const;

export function CardsScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const today = dayKey();
  const todayId = state.dailyCards?.[today];
  const todayCard = todayId ? CARD_BY_ID[todayId] ?? cardForDay(today) : null;
  const seen = useMemo(() => new Set(Object.values(state.dailyCards ?? {})), [state.dailyCards]);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const preview = previewId ? CARD_BY_ID[previewId] : null;

  const draw = () => {
    const outcome = state.drawDailyCard();
    state.notify(outcome.message, outcome.ok ? 'success' : 'soft');
  };

  return (
    <div className="screen screen--no-tabs cards-screen">
      <ScreenHeader
        title="Küçük Kartlar"
        subtitle="Günde bir kart; kehanet değil, küçük bir bakış"
        back={() => navigate('/')}
        right={<Chip><Sparkles size={11} /> {seen.size}/52</Chip>}
      />

      {todayCard ? (
        <Card
          className="oracle-card oracle-card--today"
          style={{ borderColor: `${CARD_FAMILIES[todayCard.family].color}66` }}
        >
          <div className="oracle-card__top">
            <span
              className="oracle-card__mark"
              style={{ color: CARD_FAMILIES[todayCard.family].color, background: CARD_FAMILIES[todayCard.family].soft }}
              aria-hidden
            >
              {CARD_FAMILIES[todayCard.family].mark}
            </span>
            <div className="grow">
              <div className="eyebrow">Bugünün kartı</div>
              <div className="h3">{CARD_FAMILIES[todayCard.family].name}</div>
            </div>
            <Chip tone="soft">{todayCard.id.split('-')[1]}/13</Chip>
          </div>
          <h2 className="oracle-card__title">{todayCard.title}</h2>
          <p className="oracle-card__line">“{todayCard.line}”</p>
          <div className="oracle-card__action">
            <span className="tiny">Bugünün küçük daveti</span>
            <p>{todayCard.action}</p>
          </div>
          <Button
            variant={state.savedCards.includes(todayCard.id) ? 'soft' : 'ghost'}
            block
            style={{ marginTop: 12 }}
            onClick={() => state.toggleSavedCard(todayCard.id)}
          >
            {state.savedCards.includes(todayCard.id) ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
            {state.savedCards.includes(todayCard.id) ? 'Koleksiyonda' : 'Koleksiyona ekle'}
          </Button>
        </Card>
      ) : (
        <Card className="card-draw">
          <div className="card-draw__back" aria-hidden>
            <span>◫</span>
            <small>kutucuk</small>
          </div>
          <div className="grow">
            <div className="eyebrow">Günün kartı</div>
            <h2 className="h2" style={{ margin: '4px 0 6px' }}>Bugün için bir kart var.</h2>
            <p className="small muted" style={{ margin: 0 }}>
              Günde bir kez çekilir. Aynı gün aynı kart gelir; acele etmek zorunda değilsin.
            </p>
            <Button variant="primary" block style={{ marginTop: 12 }} onClick={draw}>
              Kartı çek <ChevronRight size={16} />
            </Button>
          </div>
        </Card>
      )}

      {state.savedCards.length > 0 && (
        <>
          <SectionTitle title="Koleksiyonun" action={<span className="tiny">{state.savedCards.length} kart</span>} />
          <div className="stack gap-8">
            {state.savedCards.slice().reverse().map((id) => {
              const card = CARD_BY_ID[id];
              if (!card) return null;
              const family = CARD_FAMILIES[card.family];
              return (
                <Card key={id} tight className="saved-card">
                  <span className="saved-card__mark" style={{ color: family.color }} aria-hidden>{family.mark}</span>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="small strong">{card.title}</div>
                    <div className="tiny ellipsis">{card.line}</div>
                  </div>
                  <button type="button" className="btn btn--quiet" onClick={() => state.toggleSavedCard(id)}>
                    çıkar
                  </button>
                </Card>
              );
            })}
          </div>
        </>
      )}

      <SectionTitle title="Deste" action={<span className="tiny">{seen.size}/52 görüldü</span>} />
      <div className="card-grid">
        {CARD_DECK.map((card) => {
          const family = CARD_FAMILIES[card.family];
          const isSeen = seen.has(card.id);
          return (
            <button
              key={card.id}
              type="button"
              className={`card-tile ${isSeen ? 'card-tile--seen' : 'card-tile--locked'}`}
              style={isSeen ? { borderColor: `${family.color}44`, color: family.color } : undefined}
              onClick={() => isSeen && setPreviewId(card.id)}
              disabled={!isSeen}
              aria-label={isSeen ? `${card.title}, ${family.name} kartı` : 'Henüz görülmemiş kart'}
            >
              <span className="card-tile__mark" aria-hidden>{isSeen ? family.mark : '·'}</span>
              <span className="card-tile__title">{isSeen ? card.title : 'kapalı'}</span>
            </button>
          );
        })}
      </div>

      <div className="stack gap-10" style={{ marginTop: 14 }}>
        {ORDER.map((familyId) => {
          const family = CARD_FAMILIES[familyId];
          const familyCards = CARD_DECK.filter((card) => card.family === familyId);
          const familySeen = familyCards.filter((card) => seen.has(card.id)).length;
          return (
            <Card key={familyId} tight>
              <div className="row row--between">
                <div className="row" style={{ gap: 8 }}>
                  <span style={{ color: family.color }} aria-hidden>{family.mark}</span>
                  <span className="small strong">{family.name}</span>
                </div>
                <span className="tiny">{familySeen}/13</span>
              </div>
              <div className="card-family__bar">
                <span style={{ width: `${Math.max(2, (familySeen / 13) * 100)}%`, background: family.color }} />
              </div>
            </Card>
          );
        })}
      </div>

      <p className="legal">
        Kartlar bir fal ya da kehanet değil. Her biri, bugün küçük bir şeye başka türlü bakmak için yazılmış
        kısa bir hatırlatıcı. Çekiliş cihazında kalan tarihten türetilir; sunucuya gitmez.
      </p>

      <Sheet open={Boolean(preview)} onClose={() => setPreviewId(null)} title={preview?.title} eyebrow={preview ? CARD_FAMILIES[preview.family].name : undefined}>
        {preview && (
          <div className="oracle-sheet">
            <p className="oracle-card__line">“{preview.line}”</p>
            <div className="oracle-card__action">
              <span className="tiny">Küçük davet</span>
              <p>{preview.action}</p>
            </div>
            <Button
              variant="soft"
              block
              style={{ marginTop: 12 }}
              onClick={() => state.toggleSavedCard(preview.id)}
            >
              {state.savedCards.includes(preview.id) ? 'Koleksiyondan çıkar' : 'Koleksiyona ekle'}
            </Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
