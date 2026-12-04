import { Capacitor, registerPlugin } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { App as CapacitorApp } from '@capacitor/app';
import { Directory, Filesystem } from '@capacitor/filesystem';

export const isNative = (): boolean => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

export const platformName = (): string => {
  try {
    return Capacitor.getPlatform();
  } catch {
    return 'web';
  }
};

/** Kutu açılışı / tamamlama gibi anlarda hafif dokunsal geri bildirim. */
export async function haptic(kind: 'light' | 'medium' | 'heavy' | 'success' | 'soft' = 'light'): Promise<boolean> {
  if (!isNative()) return false;
  try {
    if (kind === 'success') {
      await Haptics.notification({ type: NotificationType.Success });
      return true;
    }
    if (kind === 'soft') {
      await Haptics.selectionStart();
      await Haptics.selectionEnd();
      return true;
    }
    await Haptics.impact({ style: kind === 'heavy' ? ImpactStyle.Heavy : kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light });
    return true;
  } catch {
    return false;
  }
}

export async function initNativeChrome(): Promise<void> {
  if (!isNative()) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    if (platformName() === 'android') await StatusBar.setBackgroundColor({ color: '#08060c' });
  } catch {
    /* yoksay */
  }
  try {
    await SplashScreen.hide();
  } catch {
    /* yoksay */
  }
}

/** Bildirim metinleri döner: her gün aynı cümleyi görmek insanı yorar. */
const REMINDER_LINES = [
  'Bugünün kutusu hazır. Küçük bir şey yeter.',
  'Kutun seni bekliyor. Bir dakikan var mı?',
  'Bugün için seçilmiş küçük bir davet var.',
  'Küçük bir cesaret, günün geri kalanını değiştirebilir.',
  'Kutuda ne var diye merak etmiyor musun?',
  'Bugün zorunlu değil; sadece bir davet.',
  'Küçük bir şey yapmak, hiçbir şey yapmamaktan iyidir.',
  'Bugünün kutusu senin ritmini bekliyor.',
  'Bir nefes, bir adım, bir kutu.',
  'Hazır olduğunda kutu burada.',
];

export function dailyReminderBody(date: Date = new Date()): string {
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86400000);
  return REMINDER_LINES[dayOfYear % REMINDER_LINES.length];
}

/** Günde tek yerel bildirim — telefonda uygulama kapalıyken de çalışır. */
export async function scheduleDailyReminder(hour: number, enabled: boolean, requestPermission = true): Promise<{ ok: boolean; message: string }> {
  if (!isNative()) return { ok: false, message: 'Yerel bildirim yalnızca mobil uygulamada kullanılabilir.' };
  try {
    let permission = await LocalNotifications.checkPermissions();
    if (permission.display !== 'granted') {
      if (!requestPermission) return { ok: false, message: 'Bildirim izni yok.' };
      permission = await LocalNotifications.requestPermissions();
      if (permission.display !== 'granted') return { ok: false, message: 'Bildirim izni verilmedi.' };
    }
    await LocalNotifications.cancel({ notifications: [{ id: 1001 }] });
    if (!enabled) return { ok: true, message: 'Günlük hatırlatma kapatıldı.' };
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 1001,
          title: 'Kutucuk',
          body: dailyReminderBody(),
          schedule: { on: { hour, minute: 0 }, repeats: true, allowWhileIdle: true },
          smallIcon: 'ic_stat_kutucuk',
          iconColor: '#F5B942',
          extra: { kind: 'daily', route: '/' },
        },
      ],
    });
    return { ok: true, message: `Her gün ${String(hour).padStart(2, '0')}:00 için hatırlatma kuruldu.` };
  } catch (error) {
    return { ok: false, message: 'Hatırlatma kurulamadı.' };
  }
}

/** Base64 dosyayı önbelleğe yazar ve Android paylaşım sayfasına verir. */
export async function nativeShareFile(
  base64: string,
  filename: string,
  title: string,
  dialogTitle = 'Kutucuk’u paylaş',
): Promise<'shared' | 'cancelled' | 'failed'> {
  if (!isNative()) return 'failed';
  try {
    const written = await Filesystem.writeFile({
      path: `kutucuk/${filename}`,
      data: base64,
      directory: Directory.Cache,
      recursive: true,
    });
    await Share.share({
      title,
      files: [written.uri],
      dialogTitle,
    });
    return 'shared';
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return /cancel|iptal/i.test(message) ? 'cancelled' : 'failed';
  }
}

/** PNG'yi önbelleğe yazar ve Android paylaşım sayfasına dosya olarak verir. */
export async function nativeShareImage(base64: string, filename: string, title: string): Promise<boolean> {
  const outcome = await nativeShareFile(base64, filename, title, 'Kutucuk’u paylaş');
  return outcome === 'shared';
}

interface BookPrintBridge {
  printHtml(options: { html: string; pageSize: 'A5' | 'A6' }): Promise<{ ok?: boolean }>;
}

const BookPrint = registerPlugin<BookPrintBridge>('BookPrint');

/** Android yazdırma servisi: A5/A6, 300 DPI, kenar boşluksuz. */
export async function nativePrintBook(html: string, pageSize: 'A5' | 'A6' = 'A5'): Promise<boolean> {
  if (!isNative()) return false;
  try {
    const result = await BookPrint.printHtml({ html, pageSize });
    return result?.ok !== false;
  } catch {
    return false;
  }
}

export async function nativeShare(payload: { title: string; text: string; url?: string }): Promise<boolean> {
  if (!isNative()) return false;
  try {
    await Share.share({ title: payload.title, text: payload.text, url: payload.url, dialogTitle: 'Kutucuk’u paylaş' });
    return true;
  } catch {
    return false;
  }
}

export async function onAndroidBack(handler: () => void): Promise<() => void> {
  if (!isNative()) return () => {};
  const listener = await CapacitorApp.addListener('backButton', () => handler());
  return () => {
    listener.remove();
  };
}

/** Bildirime dokunulduğunda uygulamayı bugünün kutusuna götürmek için. */
export async function onNotificationTap(handler: () => void): Promise<() => void> {
  if (!isNative()) return () => {};
  try {
    const listener = await LocalNotifications.addListener('localNotificationActionPerformed', () => handler());
    return () => {
      listener.remove();
    };
  } catch {
    return () => {};
  }
}

/** Uygulama ön plana döndüğünde (gece yarısını geçen oturumlar) günü tazelemek için. */
export async function onAppResume(handler: () => void): Promise<() => void> {
  if (!isNative()) return () => {};
  try {
    const listener = await CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) handler();
    });
    return () => {
      listener.remove();
    };
  } catch {
    return () => {};
  }
}

/** Uzun basış kısayolları / widget gibi yerel girişlerin adresini yakalar. */
export async function onAppUrl(handler: (url: string) => void): Promise<() => void> {
  if (!isNative()) return () => {};
  try {
    const listener = await CapacitorApp.addListener('appUrlOpen', (event) => handler(event.url));
    return () => {
      listener.remove();
    };
  } catch {
    return () => {};
  }
}

/** Uygulama kapalıyken kısayoldan açıldıysa ilk adresi verir. */
export async function getLaunchUrl(): Promise<string | null> {
  if (!isNative()) return null;
  try {
    const result = await CapacitorApp.getLaunchUrl();
    return result?.url ?? null;
  } catch {
    return null;
  }
}

export async function minimizeApp(): Promise<void> {
  if (!isNative()) return;
  try {
    await CapacitorApp.minimizeApp();
  } catch {
    /* yoksay */
  }
}

export const nativeInfo = {
  get isNative() {
    return isNative();
  },
  get platform() {
    return platformName();
  },
};
