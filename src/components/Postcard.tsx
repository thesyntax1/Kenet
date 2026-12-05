import { useEffect, useState } from 'react';
import { FRAMES, RARITY_META } from '../data/boxes';
import { CATEGORIES } from '../data/tasks';
import { formatDateTR } from '../lib/date';
import { SITE_HOST } from '../lib/appInfo';
import { mediaUrl, photoKey } from '../lib/media';
import type { Completion } from '../types';

const FRAME_CLASS: Record<string, string> = {
  sade: '',
  'altin-cerceve': 'frame--altin',
  kagit: 'frame--kagit',
  isik: 'frame--isik',
  efsane: 'frame--efsane',
};

export function usePhoto(completion: Completion): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let objectUrl: string | null = null;
    let active = true;
    if (!completion.hasPhoto) {
      setUrl(null);
      return;
    }
    mediaUrl(photoKey(completion.taskId, completion.day)).then((value) => {
      if (!active) {
        if (value?.startsWith('blob:')) URL.revokeObjectURL(value);
        return;
      }
      if (value?.startsWith('blob:')) objectUrl = value;
      setUrl(value);
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [completion.hasPhoto, completion.taskId, completion.day]);
  return url;
}

export function Postcard({
  completion,
  frame = 'sade',
  onClick,
}: {
  completion: Completion;
  frame?: string;
  onClick?: () => void;
}) {
  const photo = usePhoto(completion);
  const cat = CATEGORIES[completion.category];
  const frameClass = FRAME_CLASS[frame] ?? '';
  const rarity = RARITY_META[completion.rarity];
  const note = completion.note?.trim();
  const content = (
    <>
      {photo && <div className="postcard__photo" style={{ backgroundImage: `url(${photo})` }} />}
      <div className="row row--between" style={{ position: 'relative', zIndex: 1 }}>
        <span className="postcard__meta">
          <span className="dot" style={{ background: cat.color }} />
          {cat.short}
        </span>
        <span className="postcard__meta">{formatDateTR(completion.day)}</span>
      </div>
      <div className="postcard__body">
        <div className="postcard__quote">“{completion.text}”</div>
        {note && <p className="postcard__note">“{note}”</p>}
        <div className="row row--between" style={{ marginTop: 8, gap: 6 }}>
          <span className="postcard__meta">
            {completion.partial ? 'Kısmen' : 'Tamamlandı'} · +{completion.sparks} kıvılcım
          </span>
          <span className="postcard__rarity" style={{ color: rarity.color, background: rarity.soft }}>
            {rarity.name}
          </span>
        </div>
      </div>
      <div className="postcard__watermark" aria-hidden>
        <span>◈</span> Kutucuk · {SITE_HOST}
      </div>
    </>
  );
  const cls = `postcard ${frameClass}`;
  if (onClick) {
    return (
      <button type="button" className={cls} data-rarity={completion.rarity} onClick={onClick} aria-label={completion.text}>
        {content}
      </button>
    );
  }
  return <div className={cls} data-rarity={completion.rarity}>{content}</div>;
}

export function PostcardPreview({ completion, frame }: { completion: Completion; frame?: string }) {
  return <Postcard completion={completion} frame={frame} />;
}

export function frameClassFor(id: string): string {
  return FRAME_CLASS[id] ?? '';
}

export function frameLabel(id: string): string {
  return FRAMES.find((f) => f.id === id)?.name ?? 'Sade';
}
