import { describe, expect, it, vi } from 'vitest';

vi.mock('../lib/supabase', () => ({ supabase: null }));
import { fetchCommunityStats, fetchFeed, fetchLeaderboard, fetchSuggestions } from '../lib/social';
import { fetchCommunityPulse } from '../lib/community';

describe('uydurma topluluk verisi', () => {
  it('bağlantı yokken akış, sıralama ve öneri uydurmaz', async () => {
    expect(await fetchFeed()).toEqual({ items: [], live: false });
    expect(await fetchLeaderboard('2026-12-01', 'device-test')).toEqual({ rows: [], live: false });
    expect(await fetchSuggestions()).toEqual({ items: [], live: false });
  });

  it('topluluk sayacı yokken sıfır ve canlı değil der', async () => {
    const stats = await fetchCommunityStats();
    expect(stats.total).toBe(0);
    expect(stats.live).toBe(false);
    const pulse = await fetchCommunityPulse();
    expect(pulse.total).toBe(0);
    expect(pulse.live).toBe(false);
  });
});
