import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BookMemory } from '../engine/book';

const loadMedia = vi.fn();
vi.mock('../lib/media', () => ({
  loadMedia: (...args: unknown[]) => loadMedia(...args),
  photoKey: (taskId: string, day: string) => `foto:${day}:${taskId}`,
  audioKey: (taskId: string, day: string) => `ses:${day}:${taskId}`,
}));

import { loadBookAssets } from '../lib/bookAssets';
import { bookFilename, shareBookFile } from '../lib/bookShare';

const memory: BookMemory = {
  completionId: 'c1',
  taskId: 't1',
  day: '2026-03-12',
  text: 'küçük bir yürüyüş',
  note: 'iyi geldi',
  category: 'beden',
  mood: 'iyi',
  sparks: 10,
  photo: true,
  audio: true,
  partial: false,
};

describe('0.17.0 · kitap dosyaları', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    loadMedia.mockReset();
    Reflect.deleteProperty(navigator, 'share');
  });

  it('fotoğraf ve sesi cihazdan okuyup data URL’ye çevirir', async () => {
    loadMedia.mockImplementation((key: string) =>
      Promise.resolve(
        key.startsWith('foto')
          ? new Blob(['foto'], { type: 'image/jpeg' })
          : new Blob(['ses'], { type: 'audio/webm' }),
      ),
    );
    const progress = vi.fn();
    const assets = await loadBookAssets([memory], { photos: true, audio: true }, progress);
    expect(assets.photos.c1).toMatch(/^data:image\/jpeg;base64,/);
    expect(assets.audios.c1).toMatch(/^data:audio\/webm;base64,/);
    expect(progress).toHaveBeenCalledWith(0, 2);
    expect(progress).toHaveBeenLastCalledWith(2, 2);
  });

  it('kapatılan ortamı okumaz, eksik dosyada çökmez', async () => {
    loadMedia.mockResolvedValue(null);
    const assets = await loadBookAssets([memory], { photos: false, audio: false });
    expect(assets.photos).toEqual({});
    expect(assets.audios).toEqual({});
    expect(loadMedia).not.toHaveBeenCalled();
  });

  it('dosya adını biçime göre üretir', () => {
    expect(bookFilename(2026)).toBe('kutucuk-2026-kitabim.html');
    expect(bookFilename(2026, 'kartpostal')).toBe('kutucuk-2026-kartpostal.html');
  });

  it('paylaşımı kullanıcı başlatınca dosya olarak verir', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    const outcome = await shareBookFile('<html>kitap</html>', 2026, '2026 Kutucuk Kitabım');
    expect(outcome).toBe('shared');
    expect(share).toHaveBeenCalledTimes(1);
    const payload = share.mock.calls[0][0] as { title: string; files: File[] };
    expect(payload.title).toBe('2026 Kutucuk Kitabım');
    expect(payload.files[0].name).toBe('kutucuk-2026-kitabim.html');
  });

  it('paylaşım iptalini başarısızlık saymaz', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('iptal', 'AbortError'));
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    expect(await shareBookFile('<html></html>', 2026, 'Kitap')).toBe('cancelled');
  });
});
