import { registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { isNative } from './native';

interface FocusLiveState {
  active: boolean;
  running: boolean;
  remaining: number;
  totalSeconds: number;
  task: string;
  endAt: number;
}

interface KutucukFocusPlugin {
  start(options: { seconds: number; totalSeconds: number; task: string }): Promise<{ shown: boolean; endAt: number }>;
  pause(options: { remaining: number; task: string }): Promise<{ active: boolean; remaining?: number }>;
  resume(options: { seconds: number; totalSeconds: number; task: string }): Promise<{ shown: boolean; endAt: number }>;
  stop(): Promise<void>;
  state(): Promise<FocusLiveState>;
}

const KutucukFocus = registerPlugin<KutucukFocusPlugin>('KutucukFocus');

const EMPTY: FocusLiveState = { active: false, running: false, remaining: 0, totalSeconds: 0, task: '', endAt: 0 };

/**
 * Odak sayacını kilit ekranına taşır. Android'de sessiz, kullanıcı başlatmalı
 * bir bildirim + ana ekran widget'ı kullanılır; web'de sessizce yoksayılır.
 */
/** Odak bildirimi için bağlamsal izin; günlük hatırlatmadan ayrıdır. */
export async function ensureFocusNotificationPermission(): Promise<boolean> {
  if (!isNative()) return false;
  try {
    const current = await LocalNotifications.checkPermissions();
    if (current.display === 'granted') return true;
    const requested = await LocalNotifications.requestPermissions();
    return requested.display === 'granted';
  } catch {
    return false;
  }
}

export async function startFocusLive(seconds: number, totalSeconds: number, task: string): Promise<boolean> {
  if (!isNative() || seconds <= 0) return false;
  try {
    const result = await KutucukFocus.start({ seconds: Math.round(seconds), totalSeconds: Math.round(totalSeconds), task: task.slice(0, 140) });
    return Boolean(result?.shown);
  } catch {
    return false;
  }
}

export async function pauseFocusLive(remaining: number, task: string): Promise<void> {
  if (!isNative()) return;
  try {
    await KutucukFocus.pause({ remaining: Math.max(0, Math.round(remaining)), task: task.slice(0, 140) });
  } catch {
    /* yerel katman yoksa yoksay */
  }
}

export async function resumeFocusLive(seconds: number, totalSeconds: number, task: string): Promise<void> {
  if (!isNative() || seconds <= 0) return;
  try {
    await KutucukFocus.resume({ seconds: Math.round(seconds), totalSeconds: Math.round(totalSeconds), task: task.slice(0, 140) });
  } catch {
    /* yoksay */
  }
}

export async function stopFocusLive(): Promise<void> {
  if (!isNative()) return;
  try {
    await KutucukFocus.stop();
  } catch {
    /* yoksay */
  }
}

/** Uygulama yeniden açıldığında yarım kalan sayacı geri yüklemek için. */
export async function readFocusLive(): Promise<FocusLiveState> {
  if (!isNative()) return EMPTY;
  try {
    const value = await KutucukFocus.state();
    return { ...EMPTY, ...value };
  } catch {
    return EMPTY;
  }
}

export function formatFocusClock(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}
