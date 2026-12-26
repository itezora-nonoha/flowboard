interface Props {
  /** 完了した数 */
  done: number;
  /** 全体の数 */
  total: number;
  className?: string;
}

/** 内側の円の半径（viewBox 20 の中で、外側の枠との間に少し隙間を空ける） */
const R = 8;
const C = 10;

/**
 * 完了の割合を扇形で描く（12 時の位置から時計回り）。完了が 0 のときは何も描かない。
 * 色は currentColor（CSS の color）で指定する。
 */
export function ProgressPie({ done, total, className }: Props) {
  const frac = total > 0 ? Math.min(done / total, 1) : 0;
  if (frac <= 0) return null;

  let shape;
  if (frac >= 1) {
    shape = <circle cx={C} cy={C} r={R} fill="currentColor" />;
  } else {
    const a = 2 * Math.PI * frac;
    const x = C + R * Math.sin(a);
    const y = C - R * Math.cos(a);
    const large = frac > 0.5 ? 1 : 0;
    shape = <path d={`M${C},${C} L${C},${C - R} A${R},${R} 0 ${large} 1 ${x.toFixed(2)},${y.toFixed(2)} Z`} fill="currentColor" />;
  }
  return (
    <svg className={className} viewBox="0 0 20 20" aria-hidden="true">
      {shape}
    </svg>
  );
}
