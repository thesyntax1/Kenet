import { useCallback, useEffect, useState } from 'react';
import { fetchLatestRelease, type ReleaseInfo } from './releases';

/** Son sürümü bir kez getirir; elle kontrol edince önbelleği atlar. */
export function useLatestRelease() {
  const [release, setRelease] = useState<ReleaseInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);

  const load = useCallback(async (force = false) => {
    setLoading(true);
    const latest = await fetchLatestRelease({ force });
    setRelease(latest);
    setCheckedAt(latest ? new Date().toISOString() : null);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load(false);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  return {
    release,
    loading,
    checkedAt,
    refresh: () => void load(true),
  };
}
