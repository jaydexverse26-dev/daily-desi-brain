import { useMemo } from 'react';
import type { CSSProperties } from 'react';

interface ConfettiBurstProps {
  triggerKey: number;
}

const COLORS = ['#F59E0B', '#8B5CF6', '#10B981', '#F43F5E', '#FDE68A', '#C4B5FD'];

interface Piece {
  id: number;
  left: number;
  color: string;
  size: number;
  isRect: boolean;
  delay: number;
  tx: number;
  ty: number;
  rot: number;
}

/** Zero-image CSS confetti burst triggered whenever triggerKey increments above 0. */
export function ConfettiBurst({ triggerKey }: ConfettiBurstProps) {
  const pieces = useMemo<Piece[]>(() => {
    if (triggerKey === 0) return [];
    return Array.from({ length: 28 }, (_, i) => {
      const spread = (i / 27) * 2 - 1;
      const randA = Math.sin((triggerKey + 1) * (i + 3) * 12.9898) * 43758.5453;
      const fracA = randA - Math.floor(randA);
      const randB = Math.sin((triggerKey + 2) * (i + 7) * 78.233) * 43758.5453;
      const fracB = randB - Math.floor(randB);

      return {
        id: i,
        left: 50 + spread * 14,
        color: COLORS[i % COLORS.length],
        size: 6 + Math.round(fracA * 5),
        isRect: i % 2 === 0,
        delay: Math.round(fracB * 140),
        tx: Math.round(spread * (95 + fracA * 120)),
        ty: Math.round(115 + fracB * 160),
        rot: Math.round((fracA > 0.5 ? 1 : -1) * (240 + fracB * 420)),
      };
    });
  }, [triggerKey]);

  if (triggerKey === 0) return null;

  return (
    <div
      key={triggerKey}
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-14 z-50 mx-auto h-64 max-w-[480px] overflow-hidden"
    >
      {pieces.map((p) => {
        const style: CSSProperties = {
          left: `${p.left}%`,
          top: '10px',
          width: `${p.isRect ? p.size * 1.45 : p.size}px`,
          height: `${p.size}px`,
          backgroundColor: p.color,
          animationDelay: `${p.delay}ms`,
          ['--tx' as string]: `${p.tx}px`,
          ['--ty' as string]: `${p.ty}px`,
          ['--rot' as string]: `${p.rot}deg`,
        };

        return (
          <span
            key={p.id}
            style={style}
            className={`confetti-piece absolute ${p.isRect ? 'rounded-[2px]' : 'rounded-full'}`}
          />
        );
      })}
    </div>
  );
}
