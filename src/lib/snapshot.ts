import { APP_VERSION } from './appInfo';
import { useGame } from '../store/useGame';
import type { AppState } from '../types';

/** Buluta giden tam durum. Günlük yazıları ve geçici UI durumu asla gitmez. */
export function cloudSnapshot(): Partial<AppState> {
  const state = useGame.getState();
  const { toast, lastResult, journal, ...rest } = state;
  void toast;
  void lastResult;
  void journal;
  return { ...rest, appVersion: APP_VERSION } as Partial<AppState> & { appVersion: string };
}
