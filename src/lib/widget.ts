import { registerPlugin } from '@capacitor/core';
import { isNative } from './native';

interface KutucukWidgetPlugin {
  update(options: { task: string; streak: number; sparks: number; done: boolean }): Promise<void>;
  clear(): Promise<void>;
}

const KutucukWidget = registerPlugin<KutucukWidgetPlugin>('KutucukWidget');

/**
 * Ana ekran widget'ını son durumla besler. Web'de sessizce hiçbir şey yapmaz;
 * Android'de Kotlin tarafı SharedPreferences'a yazıp widget'ı tazeler.
 */
export async function syncHomeWidget(data: {
  task: string;
  streak: number;
  sparks: number;
  done: boolean;
}): Promise<void> {
  if (!isNative()) return;
  try {
    await KutucukWidget.update(data);
  } catch {
    /* widget kurulu değilse yoksay */
  }
}
