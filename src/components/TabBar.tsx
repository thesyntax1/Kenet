import { NavLink } from 'react-router-dom';
import { Archive, Home, Sparkles, UserRound } from 'lucide-react';

const TABS = [
  { to: '/', label: 'Ana', icon: Home },
  { to: '/koleksiyon', label: 'Koleksiyon', icon: Archive },
  { to: '/sosyal', label: 'Sosyal', icon: Sparkles },
  { to: '/profil', label: 'Profil', icon: UserRound },
];

export function TabBar() {
  return (
    <nav className="tabbar" aria-label="Ana gezinme">
      <div className="tabbar__inner">
        {TABS.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `tab ${isActive ? 'tab--active' : ''}`}>
            <Icon size={20} strokeWidth={1.85} />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
