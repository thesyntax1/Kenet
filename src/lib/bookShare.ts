import { isNative, nativePrintBook, nativeShareFile } from './native';

export type BookShareOutcome = 'shared' | 'downloaded' | 'cancelled' | 'failed';

export function bookFilename(year: number, kind: 'kitap' | 'kartpostal' = 'kitap'): string {
  return kind === 'kartpostal' ? `kutucuk-${year}-kartpostal.html` : `kutucuk-${year}-kitabim.html`;
}

function blobToBase64(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const comma = result.indexOf(',');
        resolve(comma >= 0 ? result.slice(comma + 1) : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    } catch {
      resolve(null);
    }
  });
}

function downloadBlob(blob: Blob, filename: string): boolean {
  try {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15_000);
    return true;
  } catch {
    return false;
  }
}

/** Dijital kitabı tek HTML dosyası olarak paylaşır veya indirir. */
export async function shareBookFile(
  html: string,
  year: number,
  title: string,
  kind: 'kitap' | 'kartpostal' = 'kitap',
): Promise<BookShareOutcome> {
  const filename = bookFilename(year, kind);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const file = new File([blob], filename, { type: 'text/html' });

  if (isNative()) {
    const base64 = await blobToBase64(blob);
    if (base64) {
      const outcome = await nativeShareFile(base64, filename, title, 'Kutu Kitabımı paylaş');
      if (outcome !== 'failed') return outcome;
    }
  }

  const nav = typeof navigator === 'undefined' ? null : navigator;
  if (nav && typeof nav.share === 'function') {
    const canShareFiles =
      typeof nav.canShare !== 'function' || nav.canShare({ files: [file] });
    if (canShareFiles) {
      try {
        await nav.share({
          files: [file],
          title,
          text: `${year} Kutucuk Kitabım — cihazımda üretildi.`,
        });
        return 'shared';
      } catch (error) {
        if ((error as { name?: string } | null)?.name === 'AbortError') return 'cancelled';
        // Dosya paylaşımı desteklenmiyorsa indirmeye düş.
      }
    }
  }

  return downloadBlob(blob, filename) ? 'downloaded' : 'failed';
}

/**
 * A5 baskı önizlemesini görünmez bir çerçevede açar ve yazdırma/PDF penceresini başlatır.
 * Kullanıcı iptal ederse hiçbir şey olmaz; hiçbir veri dışarı gitmez.
 */
export async function printBookHtml(html: string, pageSize: 'A5' | 'A6' = 'A5'): Promise<boolean> {
  if (isNative()) {
    // Android'de WebView'ın window.print() desteği güvenilir değil: sistem yazdırma servisini kullan.
    return nativePrintBook(html, pageSize);
  }
  if (typeof document === 'undefined') return false;
  try {
    const frame = document.createElement('iframe');
    frame.title = 'Kutu Kitabı baskı önizlemesi';
    frame.setAttribute('aria-hidden', 'true');
    frame.style.position = 'fixed';
    frame.style.right = '0';
    frame.style.bottom = '0';
    frame.style.width = '1px';
    frame.style.height = '1px';
    frame.style.border = '0';
    frame.style.opacity = '0';
    frame.style.pointerEvents = 'none';
    frame.onload = () => {
      try {
        frame.contentWindow?.focus();
        frame.contentWindow?.print();
      } catch {
        /* Yazdırma desteklenmiyorsa kullanıcı dijital kitabı paylaşabilir. */
      }
      setTimeout(() => frame.remove(), 60_000);
    };
    frame.srcdoc = html;
    document.body.appendChild(frame);
    return true;
  } catch {
    return false;
  }
}
