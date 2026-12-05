import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CloudAccountCard } from '../components/CloudAccountCard';

vi.mock('../lib/supabase', () => ({
  CLOUD_ENABLED: true,
  currentSession: async () => null,
  onAuthChange: () => () => undefined,
  loadCloudSnapshot: async () => ({ ok: true, data: null, message: 'yok' }),
  saveCloudSnapshot: async () => ({ ok: true, message: 'kaydedildi' }),
  signInWithPassword: async () => ({ ok: false, message: 'E-posta veya şifre hatalı.' }),
  signUpWithPassword: async () => ({ ok: false, message: 'test' }),
  signOutCloud: async () => undefined,
  sendPasswordReset: async () => ({ ok: true, message: 'gönderildi' }),
  updatePassword: async () => ({ ok: true, message: 'güncellendi' }),
}));

vi.mock('../lib/friends', () => ({
  linkPlayerToAccount: async () => ({ ok: true, message: 'bağlandı' }),
}));

describe('hesap kartı', () => {
  it('giriş formunu açar ve boş e-postayı reddeder', async () => {
    render(
      <MemoryRouter>
        <CloudAccountCard />
      </MemoryRouter>,
    );
    expect(await screen.findByText('İlerlemeni hesabına bağla.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Giriş yap/ }));
    expect((await screen.findByRole('alert')).textContent).toContain('Geçerli bir e-posta yaz.');
  });
});
