import { useRef, useState } from 'react';
import { ImageDown, Share2 } from 'lucide-react';
import { CATEGORIES, CATEGORY_EMOJI } from '../data/tasks';
import { formatDateTR } from '../lib/date';
import { shareNodeImage, shareOrCopy } from '../lib/share';
import { SITE_HOST } from '../lib/appInfo';
import { useGame } from '../store/useGame';
import type { Completion } from '../types';
import { Button } from './ui';

/**
 * "Bugünün küçük zaferi" kartı: fotoğrafsız, isimsiz, 4:5 oranında.
 * Instagram/TikTok hikâye formatına yakın durur; metin dışında hiçbir kişisel
 * veri taşımaz.
 */
export function VictoryCard({ completion }: { completion: Completion }) {
  const cat = CATEGORIES[completion.category];
  return (
    <div className="victory-card">
      <div className="victory-card__top">
        <span className="victory-card__brand">◈ KUTUCUK</span>
        <span>{formatDateTR(completion.day, { year: true })}</span>
      </div>
      <div className="victory-card__mid">
        <span className="victory-card__emoji" aria-hidden>{CATEGORY_EMOJI[completion.category]}</span>
        <span className="victory-card__category">{cat.name}</span>
        <p className="victory-card__quote">“{completion.text}”</p>
      </div>
      <div className="victory-card__bottom">
        <div className="victory-card__title">{completion.partial ? 'bugünün küçük adımı' : 'bugünün küçük zaferi'}</div>
        <div className="victory-card__foot">
          <span>anonim · fotoğrafsız</span>
          <span>{SITE_HOST}</span>
        </div>
      </div>
    </div>
  );
}

export function VictoryShareActions({ completion }: { completion: Completion }) {
  const state = useGame();
  const captureRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  const shareImage = async () => {
    if (busy) return;
    setBusy(true);
    const outcome = await shareNodeImage(captureRef.current, {
      filename: `kutucuk-zafer-${completion.day}.png`,
      title: 'Bugünün küçük zaferi',
      text: `Bugünün küçük zaferi: ${completion.text} · Kutucuk`,
      url: window.location.origin,
    });
    setBusy(false);
    state.notify(
      outcome === 'shared'
        ? 'Zafer kartı paylaşıma hazır.'
        : outcome === 'downloaded'
          ? 'Zafer kartı PNG olarak indirildi.'
          : outcome === 'copied'
            ? 'Görsel üretilemedi; metin kopyalandı.'
            : 'Paylaşım açılamadı.',
      outcome === 'failed' ? 'soft' : 'success',
    );
  };

  const copyText = async () => {
    const outcome = await shareOrCopy({
      title: 'Bugünün küçük zaferi',
      text: `“${completion.text}” — bugünün küçük zaferi · Kutucuk`,
      url: window.location.origin,
    });
    state.notify(outcome === 'share' ? 'Paylaşım açıldı.' : outcome === 'copied' ? 'Metin kopyalandı.' : 'Paylaşılamadı.', 'soft');
  };

  return (
    <>
      <div className="capture-stage" aria-hidden>
        <div ref={captureRef}>
          <VictoryCard completion={completion} />
        </div>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <Button variant="primary" block onClick={() => void shareImage()} disabled={busy}>
          <ImageDown size={15} /> {busy ? 'hazırlanıyor…' : 'PNG olarak paylaş'}
        </Button>
        <Button variant="ghost" block onClick={() => void copyText()}>
          <Share2 size={15} /> Metin
        </Button>
      </div>
    </>
  );
}
