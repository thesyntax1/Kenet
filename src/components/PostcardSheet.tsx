import { useRef, useState } from 'react';
import { ImageDown, Share2 } from 'lucide-react';
import { Button, Chip, Sheet } from './ui';
import { Postcard } from './Postcard';
import { CATEGORIES } from '../data/tasks';
import { MOOD_BY_ID } from '../data/moods';
import { formatDateTR, formatTime } from '../lib/date';
import { shareNodeImage, shareOrCopy, shareTextForTask } from '../lib/share';
import { useGame } from '../store/useGame';
import type { Completion } from '../types';

/**
 * Kartpostalı PNG olarak dışa aktarır. Cihazda kalan fotoğraf da karta dahil olur;
 * görsel üretilemezse metin paylaşımına düşer.
 */
export function PostcardShareActions({ completion, frame }: { completion: Completion; frame: string }) {
  const state = useGame();
  const captureRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  const shareImage = async () => {
    if (busy) return;
    setBusy(true);
    const outcome = await shareNodeImage(captureRef.current, {
      filename: `kutucuk-${completion.day}.png`,
      title: 'Kutucuk kartpostalı',
      text: shareTextForTask(completion.text),
      url: window.location.origin,
    });
    setBusy(false);
    state.notify(
      outcome === 'shared'
        ? 'Kartpostal paylaşıma hazır.'
        : outcome === 'downloaded'
          ? 'Kartpostal PNG olarak indirildi.'
          : outcome === 'copied'
            ? 'Görsel üretilemedi; metin kopyalandı.'
            : 'Paylaşım açılamadı.',
      outcome === 'failed' ? 'soft' : 'success',
    );
  };

  const shareText = async () => {
    const outcome = await shareOrCopy({
      title: 'Kutucuk kartpostalı',
      text: shareTextForTask(completion.text),
      url: window.location.origin,
    });
    state.notify(outcome === 'share' ? 'Paylaşım açıldı.' : outcome === 'copied' ? 'Bağlantı kopyalandı.' : 'Paylaşılamadı.', 'soft');
  };

  return (
    <>
      <div className="capture-stage" aria-hidden>
        <div ref={captureRef}>
          <Postcard completion={completion} frame={frame} />
        </div>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <Button variant="primary" block onClick={() => void shareImage()} disabled={busy}>
          <ImageDown size={15} /> {busy ? 'hazırlanıyor…' : 'PNG olarak paylaş'}
        </Button>
        <Button variant="ghost" block onClick={() => void shareText()}>
          <Share2 size={15} /> Bağlantı
        </Button>
      </div>
      <p className="tiny" style={{ margin: 0 }}>
        Fotoğraf yalnızca kartın içine gömülür; yükleme yapılmaz. Paylaşmak tamamen senin seçimin.
      </p>
    </>
  );
}

export function PostcardSheet({
  completion,
  frame,
  onClose,
}: {
  completion: Completion | null;
  frame: string;
  onClose: () => void;
}) {
  const cat = completion ? CATEGORIES[completion.category] : null;
  const mood = completion?.mood ? MOOD_BY_ID[completion.mood] : null;
  return (
    <Sheet open={Boolean(completion)} onClose={onClose} eyebrow="Kartpostal" title={cat ? cat.name : ''}>
      {completion && (
        <div className="stack gap-14">
          <Postcard completion={completion} frame={frame} />
          <div className="row row--between">
            <span className="tiny">
              {formatDateTR(completion.day, { weekday: true, year: true })} · {formatTime(completion.at)}
            </span>
            {mood ? (
              <Chip tone="soft">
                {mood.emoji} {mood.label}
              </Chip>
            ) : (
              <Chip tone="soft">duygu işaretlenmedi</Chip>
            )}
          </div>
          {completion.note?.trim() && (
            <div className="card card--inset card--tight">
              <div className="label" style={{ marginBottom: 4 }}>Notun</div>
              <p className="small" style={{ margin: 0, lineHeight: 1.5 }}>{completion.note}</p>
            </div>
          )}
          <PostcardShareActions completion={completion} frame={frame} />
          <Button variant="quiet" block onClick={onClose}>Kapat</Button>
        </div>
      )}
    </Sheet>
  );
}
