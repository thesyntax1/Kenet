import { useMemo } from 'react';

const COLORS = ['#F5B942', '#6EE7B7', '#C4B5FD', '#FCA5A5', '#7FD4F0', '#FFD9A0', '#FF9EC4'];

export function Confetti({ count = 46 }: { count?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 1.4,
        duration: 2.4 + Math.random() * 2.2,
        color: COLORS[i % COLORS.length],
        width: 5 + Math.random() * 5,
        height: 8 + Math.random() * 8,
        radius: Math.random() > 0.6 ? '50%' : '2px',
      })),
    [count],
  );
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          style={{
            left: `${p.left}%`,
            width: p.width,
            height: p.height,
            background: p.color,
            borderRadius: p.radius,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            animationFillMode: 'both',
          }}
        />
      ))}
    </div>
  );
}
