import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { ChevronLeft, X } from 'lucide-react';
import { useGame } from '../store/useGame';

export function Button({
  variant = 'default',
  size,
  block,
  children,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'primary' | 'soft' | 'ghost' | 'danger' | 'quiet';
  size?: 'lg';
  block?: boolean;
}) {
  const classes = [
    'btn',
    variant !== 'default' ? `btn--${variant}` : '',
    size === 'lg' ? 'btn--lg' : '',
    block ? 'btn--block' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <button type="button" className={classes} {...rest}>
      {children}
    </button>
  );
}

export function Card({
  children,
  className = '',
  tight,
  strong,
  glow,
  inset,
  onClick,
  ...rest
}: {
  children: ReactNode;
  className?: string;
  tight?: boolean;
  strong?: boolean;
  glow?: boolean;
  inset?: boolean;
  onClick?: () => void;
  [key: string]: unknown;
}) {
  const classes = [
    'card',
    tight ? 'card--tight' : '',
    strong ? 'card--strong' : '',
    glow ? 'card--glow' : '',
    inset ? 'card--inset' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  if (onClick) {
    return (
      <button type="button" className={classes} onClick={onClick} {...rest}>
        {children}
      </button>
    );
  }
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  );
}

export function Chip({
  children,
  tone,
  className = '',
  style,
}: {
  children: ReactNode;
  tone?: 'accent' | 'live' | 'soft';
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <span className={`chip ${tone === 'accent' ? 'chip--accent' : tone === 'live' ? 'chip--live' : ''} ${className}`} style={style}>
      {children}
    </span>
  );
}

export function Progress({ value, tall, soft }: { value: number; tall?: boolean; soft?: boolean }) {
  return (
    <div className={`bar ${tall ? 'bar--tall' : ''} ${soft ? 'bar--soft' : ''}`} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className="bar__fill" style={{ width: `${Math.max(2, Math.min(100, value * 100))}%` }} />
    </div>
  );
}

export function Stat({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="stat">
      <div className="stat__num">{value}</div>
      <div className="stat__label">{label}</div>
    </div>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  back,
  right,
  eyebrow,
}: {
  title: string;
  subtitle?: string;
  back?: () => void;
  right?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <header className="topbar">
      <div className="row" style={{ gap: 10, minWidth: 0 }}>
        {back && (
          <button type="button" className="btn btn--icon btn--ghost" onClick={back} aria-label="Geri">
            <ChevronLeft size={19} />
          </button>
        )}
        <div style={{ minWidth: 0 }}>
          {eyebrow && <div className="eyebrow" style={{ marginBottom: 2 }}>{eyebrow}</div>}
          <h1 style={{ fontSize: '1.12rem', margin: 0, fontWeight: 700, letterSpacing: '-0.02em' }} className="ellipsis">
            {title}
          </h1>
          {subtitle && <div className="tiny ellipsis">{subtitle}</div>}
        </div>
      </div>
      {right && <div className="row" style={{ gap: 8 }}>{right}</div>}
    </header>
  );
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  eyebrow,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  eyebrow?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet__grab" />
        <div className="sheet__title">
          <div>
            {eyebrow && <div className="eyebrow" style={{ marginBottom: 4 }}>{eyebrow}</div>}
            {title && <h2 className="h2">{title}</h2>}
          </div>
          <button type="button" className="btn btn--icon btn--ghost" onClick={onClose} aria-label="Kapat">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <div className="list-row" style={{ borderBottom: 'none', padding: '10px 0' }}>
      <div className="grow">
        <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{label}</div>
        {hint && <div className="tiny" style={{ marginTop: 2 }}>{hint}</div>}
      </div>
      <button
        type="button"
        className={`switch ${checked ? 'switch--on' : ''}`}
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
      />
    </div>
  );
}

export function Segmented<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: { id: T; label: string; icon?: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
}) {
  return (
    <div className="segmented" role="tablist" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={value === item.id}
          className={`segmented__item ${value === item.id ? 'segmented__item--active' : ''}`}
          onClick={() => onChange(item.id)}
        >
          {item.icon}
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, text }: { icon?: ReactNode; title: string; text?: string }) {
  return (
    <div className="empty">
      {icon && <div style={{ marginBottom: 8, opacity: 0.7 }}>{icon}</div>}
      <div style={{ fontWeight: 700, color: 'var(--text)' }}>{title}</div>
      {text && <div className="tiny" style={{ marginTop: 4 }}>{text}</div>}
    </div>
  );
}

export function ToastHost() {
  const toast = useGame((s) => s.toast);
  const clear = useGame((s) => s.clearToast);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(clear, 3200);
    return () => clearTimeout(t);
  }, [toast, clear]);
  if (!toast) return null;
  return (
    <div className={`toast ${toast.tone === 'success' ? 'toast--success' : toast.tone === 'soft' ? 'toast--soft' : ''}`} role="status" aria-live="polite" aria-atomic="true">
      {toast.text}
    </div>
  );
}

export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="row row--between" style={{ marginBottom: 10 }}>
      <h2 className="h3">{title}</h2>
      {action}
    </div>
  );
}
