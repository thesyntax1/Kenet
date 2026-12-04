import type { BookMemory } from '../engine/book';
import { audioKey, loadMedia, photoKey } from './media';
import type { BookAssets } from './bookHtml';

/** Dijital kitaba gömülecek sesin üst sınırı — telefonlarda dosya paylaşımı patlamasın. */
export const MAX_BOOK_AUDIO_BYTES = 12 * 1024 * 1024;

export type BookAssetProgress = (done: number, total: number) => void;

function blobToDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    } catch {
      resolve(null);
    }
  });
}

async function mediaAsDataUrl(key: string, kind: 'image' | 'audio'): Promise<{ url: string | null; bytes: number }> {
  const value = await loadMedia(key);
  if (!value) return { url: null, bytes: 0 };
  if (typeof value === 'string') {
    return value.startsWith(`data:${kind}/`) ? { url: value, bytes: Math.round(value.length * 0.75) } : { url: null, bytes: 0 };
  }
  const url = await blobToDataUrl(value);
  return { url, bytes: url ? Math.round(url.length * 0.75) : 0 };
}

/**
 * Kitap sayfaları için fotoğraf ve sesleri IndexedDB'den okur.
 * Hiçbir dosya ağa çıkmaz; data URL'ler yalnızca bellekte ve dışa aktarılan dosyada yaşar.
 */
export async function loadBookAssets(
  memories: BookMemory[],
  options: { photos: boolean; audio: boolean },
  onProgress?: BookAssetProgress,
): Promise<BookAssets> {
  const assets: BookAssets = { photos: {}, audios: {}, audioOmitted: 0, bytes: 0 };
  const jobs: Array<{ memory: BookMemory; kind: 'photo' | 'audio' }> = [];
  for (const memory of memories) {
    if (options.photos && memory.photo) jobs.push({ memory, kind: 'photo' });
    if (options.audio && memory.audio) jobs.push({ memory, kind: 'audio' });
  }

  let done = 0;
  let audioBytes = 0;
  onProgress?.(0, jobs.length);
  for (const job of jobs) {
    const key = job.kind === 'photo' ? photoKey(job.memory.taskId, job.memory.day) : audioKey(job.memory.taskId, job.memory.day);
    const media = await mediaAsDataUrl(key, job.kind === 'photo' ? 'image' : 'audio');
    if (media.url) {
      if (job.kind === 'photo') {
        assets.photos[job.memory.completionId] = media.url;
        assets.bytes = (assets.bytes ?? 0) + media.bytes;
      } else if (audioBytes + media.bytes <= MAX_BOOK_AUDIO_BYTES) {
        assets.audios[job.memory.completionId] = media.url;
        audioBytes += media.bytes;
        assets.bytes = (assets.bytes ?? 0) + media.bytes;
      } else {
        assets.audioOmitted = (assets.audioOmitted ?? 0) + 1;
      }
    } else if (job.kind === 'audio') {
      assets.audioOmitted = (assets.audioOmitted ?? 0) + 1;
    }
    done += 1;
    onProgress?.(done, jobs.length);
  }
  return assets;
}
