import { motion } from 'framer-motion';
import type { ThemeDef } from '../data/boxes';
import type { BoxType } from '../types';
import { BOXES } from '../data/boxes';

const SEAL_GLYPH: Record<BoxType, string> = {
  gunluk: '✦',
  nadir: '◆',
  efsane: '★',
  gizli: '◈',
  arkadas: '✉',
  hediye: '❖',
  donus: '↺',
};

export function BoxVisual({
  theme,
  boxType = 'gunluk',
  size = 'md',
  opened,
  opening = false,
  animated = true,
  onClick,
}: {
  theme: ThemeDef;
  boxType?: BoxType;
  size?: 'sm' | 'md' | 'lg';
  opened?: boolean;
  /** Açılış töreni sürüyor: kapak kalkar, kutu hafifçe titrer. */
  opening?: boolean;
  animated?: boolean;
  onClick?: () => void;
}) {
  const box = BOXES[boxType];
  const Tag = onClick ? 'button' : 'div';
  return (
    <div className="box-stage" style={{ ['--glow' as string]: theme.glow }}>
      {animated && <div className={`box-halo ${opening ? 'box-halo--burst' : ''}`} />}
      <Tag
        type={onClick ? 'button' : undefined}
        onClick={onClick}
        aria-label={onClick ? 'Kutuyu aç' : 'Kutu'}
        className={`box ${size === 'lg' ? 'box--lg' : size === 'sm' ? 'box--sm' : ''} ${opening ? 'box--opening' : ''}`}
        style={{
          ['--box-grad' as string]: box.gradient,
          ['--ribbon' as string]: box.ribbon,
          ['--glow' as string]: box.glow,
        }}
      >
        {opening && <span className="box__burst" aria-hidden />}
        {animated && (
          <>
            <span className="box__spark" />
            <span className="box__spark" />
            <span className="box__spark" />
            <span className="box__spark" />
            <span className="box__spark" />
          </>
        )}
        <motion.div
          className="box__lid"
          initial={false}
          animate={
            opening
              ? { rotate: -38, y: -40, x: -16, scale: 1.05 }
              : opened
                ? { rotate: -24, y: -18, x: -8 }
                : { rotate: 0, y: 0, x: 0 }
          }
          transition={opening ? { type: 'spring', stiffness: 130, damping: 11 } : { type: 'spring', stiffness: 180, damping: 18 }}
        />
        <div className="box__body" />
        <div className="box__ribbon" />
        <div className="box__seal">
          {opened ? '✓' : SEAL_GLYPH[boxType]}
        </div>
      </Tag>
    </div>
  );
}
