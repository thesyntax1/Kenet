import { useMemo } from 'react';
import { heatmap } from '../engine/stats';
import { formatDateTR, parseDay } from '../lib/date';
import type { Completion } from '../types';

const LEVEL_LABEL = ['boş', '1 görev', '2 görev', '3 görev', '4+ görev'];

/**
 * Son 12 haftanın ısı haritası. Sütun = hafta, satır = pazartesi→pazar.
 * Renk körlüğü için yalnızca renge değil, hücre dolgusuna ve `title` metnine de güvenir.
 */
export function Heatmap({ completions, weeks = 12 }: { completions: Completion[]; weeks?: number }) {
  const columns = useMemo(() => heatmap(completions, weeks), [completions, weeks]);
  const total = columns.flat().reduce((sum, day) => sum + day.count, 0);
  const active = columns.flat().filter((day) => day.count > 0).length;

  return (
    <div className="heatmap">
      <div className="heatmap__head">
        <span className="label">Son {weeks} hafta</span>
        <span className="tiny">{active} aktif gün · {total} görev</span>
      </div>
      <div
        className="heatmap__grid"
        role="img"
        aria-label={`Son ${weeks} haftanın etkinlik haritası: ${active} aktif gün, ${total} görev.`}
        style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))` }}
      >
        {columns.map((column) =>
          column.map((day) => (
            <span
              key={day.key}
              className={`heatmap__cell heatmap__cell--${day.level}`}
              title={`${formatDateTR(day.key)}: ${LEVEL_LABEL[day.level]}`}
              aria-hidden="true"
            >
              <span className="heatmap__dot" />
            </span>
          )),
        )}
      </div>
      <div className="heatmap__foot">
        <span className="tiny">{formatDateTR(parseDay(columns[0][0].key))}</span>
        <span className="heatmap__legend" aria-hidden="true">
          az
          <span className="heatmap__cell heatmap__cell--1"><span className="heatmap__dot" /></span>
          <span className="heatmap__cell heatmap__cell--2"><span className="heatmap__dot" /></span>
          <span className="heatmap__cell heatmap__cell--3"><span className="heatmap__dot" /></span>
          <span className="heatmap__cell heatmap__cell--4"><span className="heatmap__dot" /></span>
          çok
        </span>
        <span className="tiny">bugün</span>
      </div>
    </div>
  );
}
