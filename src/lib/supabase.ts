import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const SUPABASE_URL = url ?? '';
export const CLOUD_ENABLED = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = CLOUD_ENABLED
  ? createClient(url as string, anonKey as string, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      realtime: { params: { eventsPerSecond: 2 } },
    })
  : null;

export async function currentSession(): Promise<Session | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session ?? null;
  } catch {
    return null;
  }
}

export async function signInWithEmail(email: string): Promise<{ ok: boolean; message: string }> {
  if (!supabase) return { ok: false, message: 'Bulut bağlantısı yapılandırılmadı.' };
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true },
  });
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'Sihirli bağlantı ve doğrulama kodu e-postana gitti.' };
}

export async function verifyEmailCode(email: string, token: string): Promise<{ ok: boolean; message: string }> {
  if (!supabase) return { ok: false, message: 'Bulut bağlantısı yapılandırılmadı.' };
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'Giriş yapıldı.' };
}

export async function signOutCloud(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function saveCloudSnapshot(data: unknown): Promise<{ ok: boolean; message: string }> {
  if (!supabase) return { ok: false, message: 'Bulut bağlantısı yok.' };
  const session = await currentSession();
  if (!session) return { ok: false, message: 'Önce e-posta ile giriş yap.' };
  const { error } = await supabase.from('snapshots').upsert(
    {
      user_id: session.user.id,
      data,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'Yedek buluta kaydedildi.' };
}

export async function loadCloudSnapshot<T>(): Promise<{ ok: boolean; data?: T; message: string; updatedAt?: string }> {
  if (!supabase) return { ok: false, message: 'Bulut bağlantısı yok.' };
  const session = await currentSession();
  if (!session) return { ok: false, message: 'Oturum yok.' };
  const { data, error } = await supabase
    .from('snapshots')
    .select('data, updated_at')
    .eq('user_id', session.user.id)
    .maybeSingle();
  if (error) return { ok: false, message: error.message };
  if (!data) return { ok: false, message: 'Bu hesapta kayıtlı yedek yok.' };
  return { ok: true, data: data.data as T, message: 'Yedek bulundu.', updatedAt: data.updated_at as string };
}

export async function deleteCloudSnapshot(): Promise<{ ok: boolean; message: string }> {
  if (!supabase) return { ok: false, message: 'Bulut bağlantısı yok.' };
  const session = await currentSession();
  if (!session) return { ok: false, message: 'Oturum yok.' };
  const { error } = await supabase.from('snapshots').delete().eq('user_id', session.user.id);
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'Bulut yedeği silindi.' };
}
