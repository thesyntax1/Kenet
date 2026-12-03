import { useEffect, useState } from 'react';

/**
 * Bağlantı durumu. Kutucuk çevrimdışıyken de açılır ve çalışır;
 * yalnızca topluluk ve bulut yedeği bekler.
 */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  return online;
}
