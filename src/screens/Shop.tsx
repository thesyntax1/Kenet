import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Lock, Sparkles } from 'lucide-react';
import { Button, Card, Chip, ScreenHeader, Segmented } from '../components/ui';
import { AVATARS, FRAMES, THEMES } from '../data/boxes';
import { useGame, type ItemKind } from '../store/useGame';

export function ShopScreen() {
  const navigate = useNavigate();
  const state = useGame();
  const [tab, setTab] = useState<ItemKind>('theme');
  const [confirm, setConfirm] = useState<{ kind: ItemKind; id: string; name: string; price: number } | null>(null);
  const { inventory, economy } = state;

  const buy = () => {
    if (!confirm) return;
    if (confirm.price === 0) {
      useGame.setState((s) => ({ inventory: { ...s.inventory, owned: [...s.inventory.owned, confirm.id] } }));
      state.equip(confirm.kind, confirm.id);
      state.notify('Envanterine eklendi.', 'success');
      setConfirm(null);
      return;
    }
    const result = state.buy(confirm.kind, confirm.id, confirm.price);
    state.notify(result.message, result.ok ? 'success' : 'soft');
    if (result.ok) setConfirm(null);
  };

  return (
    <div className="screen screen--no-tabs">
      <ScreenHeader
        title="Kozmetik Mağaza"
        subtitle="Pay-to-win yok; sadece görünüm"
        back={() => navigate('/profil')}
        right={<span className="pill pill--accent"><Sparkles size={14} /> {economy.sparks}</span>}
      />

      <Segmented
        value={tab}
        onChange={setTab}
        label="Mağaza sekmeleri"
        items={[
          { id: 'theme', label: 'Temalar' },
          { id: 'frame', label: 'Çerçeveler' },
          { id: 'avatar', label: 'Avatarlar' },
        ]}
      />

      <Card tight glow style={{ marginTop: 14 }}>
        <div className="row" style={{ gap: 10 }}>
          <span style={{ fontSize: 22 }}>💡</span>
          <p className="tiny" style={{ margin: 0 }}>
            Kıvılcım yalnızca görev tamamlayarak kazanılır. Satın alınamaz. Tüm kozmetikler oyunu etkilemez.
          </p>
        </div>
      </Card>

      {tab === 'theme' && (
        <div className="stack gap-8" style={{ marginTop: 14 }}>
          {THEMES.map((theme) => {
            const seasonalLocked = Boolean(theme.seasonal && !inventory.owned.includes(theme.id));
            const owned = inventory.owned.includes(theme.id) || (theme.price === 0 && !theme.seasonal);
            const active = inventory.equipped.theme === theme.id;
            return (
              <Card key={theme.id} tight className={active ? 'card--glow' : ''}>
                <div className="row" style={{ gap: 12 }}>
                  <div className="theme-swatch" style={{ width: 86, height: 62, flex: 'none', background: theme.boxGradient, ['--ribbon' as string]: theme.ribbon }}>
                    <span className="theme-swatch__ribbon" />
                  </div>
                  <div className="grow">
                    <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{theme.name}</div>
                    <div className="tiny">{theme.desc}</div>
                    <div className="row" style={{ gap: 6, marginTop: 4 }}>
                      {seasonalLocked ? (
                        <Chip tone="accent">Sezonluk · kutuyla gelir</Chip>
                      ) : owned ? (
                        <Chip tone={active ? 'live' : undefined}>{active ? 'Kullanılıyor' : 'Sende var'}</Chip>
                      ) : (
                        <span className="price-tag"><Sparkles size={11} /> {theme.price}</span>
                      )}
                    </div>
                  </div>
                  {seasonalLocked ? (
                    <Button variant="ghost" disabled>Sezonu bekle</Button>
                  ) : owned ? (
                    <Button variant={active ? 'ghost' : 'soft'} onClick={() => state.equip('theme', theme.id)} disabled={active}>
                      {active ? <Check size={15} /> : 'Seç'}
                    </Button>
                  ) : (
                    <Button variant="soft" onClick={() => setConfirm({ kind: 'theme', id: theme.id, name: theme.name, price: theme.price })}>
                      Al
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {tab === 'frame' && (
        <div className="stack gap-8" style={{ marginTop: 14 }}>
          {FRAMES.map((frame) => {
            const owned = inventory.owned.includes(frame.id) || frame.price === 0;
            const active = inventory.equipped.frame === frame.id;
            return (
              <Card key={frame.id} tight className={active ? 'card--glow' : ''}>
                <div className="row" style={{ gap: 12 }}>
                  <div
                    style={{ width: 62, height: 74, borderRadius: 10, background: 'linear-gradient(165deg,#2a2536,#171420)', flex: 'none' }}
                    className={`frame ${frame.id === 'altin-cerceve' ? 'frame--altin' : frame.id === 'kagit' ? 'frame--kagit' : frame.id === 'isik' ? 'frame--isik' : frame.id === 'efsane' ? 'frame--efsane' : ''}`}
                  >
                    <div style={{ height: '100%', display: 'grid', placeItems: 'center', fontSize: 22 }}>🖼️</div>
                  </div>
                  <div className="grow">
                    <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{frame.name}</div>
                    <div className="tiny">{frame.desc}</div>
                    <div style={{ marginTop: 4 }}>
                      {owned ? <Chip>{active ? 'Kullanılıyor' : 'Sende var'}</Chip> : <span className="price-tag"><Sparkles size={11} /> {frame.price}</span>}
                    </div>
                  </div>
                  {owned ? (
                    <Button variant="soft" onClick={() => state.equip('frame', frame.id)} disabled={active}>{active ? <Check size={15} /> : 'Seç'}</Button>
                  ) : (
                    <Button variant="soft" onClick={() => setConfirm({ kind: 'frame', id: frame.id, name: frame.name, price: frame.price })}>Al</Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {tab === 'avatar' && (
        <div className="grid-3" style={{ marginTop: 14 }}>
          {AVATARS.map((avatar) => {
            const owned = inventory.owned.includes(avatar.id) || avatar.price === 0;
            const active = inventory.equipped.avatar === avatar.id;
            return (
              <Card key={avatar.id} tight className={active ? 'card--glow' : ''} style={{ textAlign: 'center' }}>
                <button
                  type="button"
                  className="avatar"
                  style={{ width: '100%', height: 64, borderRadius: 14, fontSize: 28, opacity: owned ? 1 : 0.45 }}
                  onClick={() => {
                    if (owned) state.equip('avatar', avatar.id);
                    else setConfirm({ kind: 'avatar', id: avatar.id, name: avatar.name, price: avatar.price });
                  }}
                  aria-label={avatar.name}
                >
                  {avatar.emoji}
                </button>
                <div className="tiny" style={{ marginTop: 6, fontWeight: 700 }}>{avatar.name}</div>
                {owned ? (
                  <div className="tiny" style={{ color: active ? 'var(--accent)' : 'var(--muted-2)' }}>{active ? 'Kullanılıyor' : 'Sende'}</div>
                ) : (
                  <div className="tiny row center" style={{ gap: 3, color: 'var(--accent)' }}>
                    <Sparkles size={10} /> {avatar.price}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Button variant="ghost" block style={{ marginTop: 20 }} onClick={() => navigate('/premium')}>
        <Lock size={15} /> Premium ile ikinci kutuyu aç
      </Button>

      <p className="legal center-text" style={{ marginTop: 14 }}>
        Satın alımlar yalnızca kıvılcımla yapılır. Gerçek para ile kozmetik alımı MVP sonrasında eklenecek; pay-to-win
        hiçbir zaman olmayacak.
      </p>

      {confirm && (
        <div className="sheet-backdrop" onClick={() => setConfirm(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet__grab" />
            <h2 className="h2">{confirm.name}</h2>
            <p className="small muted">
              {confirm.price} kıvılcım karşılığında envanterine eklenecek. Mevcut: {economy.sparks} kıvılcım.
            </p>
            <div className="stack gap-8" style={{ marginTop: 14 }}>
              <Button variant="primary" block onClick={buy} disabled={economy.sparks < confirm.price}>
                {confirm.price} kıvılcıma al
              </Button>
              <Button variant="quiet" block onClick={() => setConfirm(null)}>Vazgeç</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
