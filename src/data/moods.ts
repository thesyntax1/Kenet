import type { MoodId } from '../types';

export interface Mood {
  id: MoodId;
  emoji: string;
  label: string;
  /** Kısa açıklama: seçim ekranında ve koleksiyonda görünür. */
  hint: string;
  color: string;
  soft: string;
  /** 1–5 arası duygusal puan; özetlerde ortalamaya girer. */
  score: number;
}

/**
 * Görev sonrası duygu etiketi. Zorunlu değil — ama işaretlendiğinde hem
 * koleksiyonda hem öneri motorunda gerçek bir sinyal olur.
 * "Kötü" diye bir seçenek yok: zorlanmak da bir sonuç, cezalandırılmaz.
 */
export const MOODS: Mood[] = [
  {
    id: 'iyi',
    emoji: '😊',
    label: 'İyi geldi',
    hint: 'Yaparken hafifledim',
    color: '#7BC49A',
    soft: 'rgba(123, 196, 154, 0.14)',
    score: 5,
  },
  {
    id: 'sakin',
    emoji: '😌',
    label: 'Sakinleştim',
    hint: 'Nefesim yavaşladı',
    color: '#7FB3C8',
    soft: 'rgba(127, 179, 200, 0.14)',
    score: 4,
  },
  {
    id: 'gururlu',
    emoji: '💪',
    label: 'Gurur duydum',
    hint: 'Kendimle iyi hissettim',
    color: '#F5B942',
    soft: 'rgba(245, 185, 66, 0.14)',
    score: 5,
  },
  {
    id: 'zor',
    emoji: '😮‍💨',
    label: 'Zordu ama yaptım',
    hint: 'Zorlandım, yine de oldu',
    color: '#E9824B',
    soft: 'rgba(233, 130, 75, 0.14)',
    score: 3,
  },
  {
    id: 'degisik',
    emoji: '🤔',
    label: 'Değişik bir histi',
    hint: 'Ne hissettiğimi bilmiyorum',
    color: '#A99BE0',
    soft: 'rgba(169, 155, 224, 0.14)',
    score: 3,
  },
];

export const MOOD_BY_ID: Record<MoodId, Mood> = MOODS.reduce(
  (acc, mood) => ({ ...acc, [mood.id]: mood }),
  {} as Record<MoodId, Mood>,
);

export function moodById(id?: MoodId | null): Mood | null {
  if (!id) return null;
  return MOOD_BY_ID[id] ?? null;
}

/** Özet ekranındaki tek cümlelik yorum. */
export function moodSentence(counts: Partial<Record<MoodId, number>>, total: number): string | null {
  if (!total) return null;
  const top = (Object.entries(counts) as [MoodId, number][]).sort((a, b) => b[1] - a[1])[0];
  if (!top) return null;
  const mood = MOOD_BY_ID[top[0]];
  if (!mood) return null;
  const share = Math.round((top[1] / total) * 100);
  if (mood.id === 'zor' && share >= 40) {
    return 'Görevlerin çoğu zor gelmiş. Bu bir başarısızlık değil; belki bir tık daha kolay bir kutu iyi gelir.';
  }
  if (mood.id === 'iyi' || mood.id === 'gururlu') {
    return `Tamamladıklarının %${share}'i “${mood.label.toLowerCase()}” demiş. Bu, doğru şeyleri seçtiğinin işareti.`;
  }
  return `En sık hissettiğin şey “${mood.label.toLowerCase()}” (%${share}). Kutucuk bunu hatırlayacak.`;
}
