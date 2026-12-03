import { motion } from 'framer-motion';
import type { ThemeDef } from '../data/boxes';
import type { BoxType } from '../types';
import { BOXES } from '../data/boxes';

export function BoxVisual({
  theme,
  boxType = 'gunluk',
  size = 'md',
  opened,
  animated = true,
  onClick,
}: {
  theme: ThemeDef;
  boxType?: BoxType;
  size?: 'sm' | 'md' | 'lg';
  opened?: boolean;
  animated?: boolean;
  onClick?: () => void;
}) {
  const box = BOXES[boxType];
  const Tag = onClick ? 'button' : 'div';
  return (
    <div className="box-stage" style={{ ['--glow' as string]: theme.glow }}>
      {animated && <div className="box-halo" />}
      <Tag
        type={onClick ? 'button' : undefined}
        onClick={onClick}
        aria-label={onClick ? 'Kutuyu aç' : 'Kutu'}
        className={`box ${size === 'lg' ? 'box--lg' : size === 'sm' ? 'box--sm' : ''}`}
        style={{
          ['--box-grad' as string]: box.gradient,
          ['--ribbon' as string]: box.ribbon,
          ['--glow' as string]: box.glow,
        }}
      >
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
          animate={opened ? { rotate: -24, y: -18, x: -8 } : { rotate: 0, y: 0, x: 0 }}
          transition={{ type: 'spring', stiffness: 180, damping: 18 }}
        />
        <div className="box__body" />
        <div className="box__ribbon" />
        <div className="box__seal" style={{ fontSize: 20 }}>
          {opened ? '✨' : box.emoji}
        </div>
      </Tag>
    </div>
  );
}
