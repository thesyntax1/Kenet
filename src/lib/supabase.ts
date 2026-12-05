import { createClient, type Session, type SupabaseClient, type User } from '@supabase/supabase-js';
import { PUBLIC_SITE_URL } from './appInfo';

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

export interface AuthResult {
  ok: boolean;
  message: string;
  session?: Session | null;
}

function authMessage(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login')) return 'E-posta veya şifre hatalı.';
  if (lower.includes('already registered') || lower.includes('already been registered')) return 'Bu e-posta ile bir hesap var. Giriş yapmayı dene.';
  if (lower.includes('password should be')) return 'Şifre en az 6 karakter olmalı.';
  if (lower.includes('rate limit')) return 'Çok fazla deneme. Birkaç dakika sonra tekrar dene.';
  if (lower.includes('unable to validate email')) return 'Geçerli bir e-posta yaz.';
  return message;
}

/** E-posta + şifre ile yeni hesap. E-posta doğrulaması Supabase tarafında açıksa
 *  oturum hemen dönmez; kullanıcıya doğrulama mesajı gösterilir. */
export async function signUpWithPassword(email: string, password: string): Promise<AuthResult> {
  if (!supabase) return { ok: false, message: 'Bulut bağlantısı yapılandırılmadı.' };
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
  if (error) return { ok: false, message: authMessage(error.message) };
  if (data.session) return { ok: true, message: 'Hesap açıldı ve giriş yapıldı.', session: data.session };
  return { ok: false, message: 'Hesap açıldı. E-postandaki doğrulama bağlantısına dokun, sonra giriş yap.' };
}

export async function signInWithPassword(email: string, password: string): Promise<AuthResult> {
  if (!supabase) return { ok: false, message: 'Bulut bağlantısı yapılandırılmadı.' };
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return { ok: false, message: authMessage(error.message) };
  return { ok: true, message: 'Giriş yapıldı.', session: data.session };
}

export async function sendPasswordReset(email: string): Promise<{ ok: boolean; message: string }> {
  if (!supabase) return { ok: false, message: 'Bulut bağlantısı yapılandırılmadı.' };
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${PUBLIC_SITE_URL}/hesap`,
  });
  if (error) return { ok: false, message: authMessage(error.message) };
  return { ok: true, message: 'Şifre yenileme bağlantısı e-postana gitti.' };
}

export function onAuthChange(callback: (session: Session | null, user: User | null) => void): () => void {
  if (!supabase) return () => undefined;
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session, session?.user ?? null);
  });
  return () => data.subscription.unsubscribe();
}

export async function updatePassword(password: string): Promise<{ ok: boolean; message: string }> {
  if (!supabase) return { ok: false, message: 'Bulut bağlantısı yok.' };
  if (password.length < 6) return { ok: false, message: 'Şifre en az 6 karakter olmalı.' };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, message: authMessage(error.message) };
  return { ok: true, message: 'Şifren güncellendi.' };
}

export async function deleteMyCloudAccount(): Promise<{ ok: boolean; message: string }> {
  if (!supabase) return { ok: false, message: 'Bulut bağlantısı yok.' };
  const { data, error } = await supabase.rpc('delete_my_cloud_account');
  if (error) return { ok: false, message: 'Hesap silinemedi. Bağlantını kontrol edip tekrar dene.' };
  const payload = (Array.isArray(data) ? data[0] : data) as { ok?: boolean; message?: string } | null;
  return { ok: Boolean(payload?.ok), message: payload?.message ?? 'Hesap silindi.' };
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
      schema_version: 1,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'Yedek buluta kaydedildi.' };
}

export async function loadCloudSnapshot<T>(): Promise<{ ok: boolean; data?: T | null; message: string; updatedAt?: string }> {
  if (!supabase) return { ok: false, message: 'Bulut bağlantısı yok.' };
  const session = await currentSession();
  if (!session) return { ok: false, message: 'Oturum yok.' };
  const { data, error } = await supabase
    .from('snapshots')
    .select('data, updated_at')
    .eq('user_id', session.user.id)
    .maybeSingle();
  if (error) return { ok: false, message: error.message };
  if (!data) return { ok: true, data: null, message: 'Bu hesapta kayıtlı yedek yok.' };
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
