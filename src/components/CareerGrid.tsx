import type { CareerStats } from '../engine/career';

export function CareerGrid({ career, compact = false }: { career: CareerStats; compact?: boolean }) {
  const items = [
    ['Toplam', career.total],
    ['Farklı görev', career.distinct],
    ['En uzun seri', career.longestStreak],
    ['En iyi hafta', career.bestWeek],
    ['Rozet', `${career.badges}/${career.badgesTotal}`],
    ['Odak', `${career.focusMinutes} dk`],
    ['Yol', career.pathsCompleted],
    ['Kart', `${career.cards}/52`],
  ] as const;
  const shown = compact ? items.slice(0, 6) : items;
  return (
    <div className={`career-grid ${compact ? 'career-grid--compact' : ''}`}>
      {shown.map(([label, value]) => (
        <div key={label} className="career-cell">
          <strong>{value}</strong>
          <span className="tiny">{label}</span>
        </div>
      ))}
    </div>
  );
}
