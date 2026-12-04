import { useMemo } from 'react';

const COLORS = ['#E9B76B', '#A8CFB2', '#D8936B', '#F2D8A7', '#9FC0B6', '#E7A49A', '#C7B6DF'];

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
