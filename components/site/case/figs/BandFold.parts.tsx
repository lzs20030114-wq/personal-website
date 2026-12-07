import { UF } from '../../../../src/lib/site/figs/unit-forming';

/**
 * 三张成形图（BandFold · RingForm · RoundSquare）共用的画法件：芯、上端、下端、箭头。
 * 空心的一端会动，实心加斜线的一端不动（与作者看过的成形过程图同一套符号）。
 */
const r1 = (v: number) => +v.toFixed(1);

/** 芯：四节等长的伸缩管，上粗下细，缩短时四节一起变短（同实验 2-15 的机构件）。x = 轴线，y0 → y1 从上到下，k = 每米多少像素 */
export function corePath(x: number, y0: number, y1: number, k: number): string {
  const n = 4;
  const at = (i: number) => r1(y0 + ((y1 - y0) * i) / n);
  const w = [1, 0.8, 0.6, 0.4].map((f) => (UF.coreD * k * f) / 2);
  let right = `M${r1(x - w[0])} ${at(0)}H${r1(x + w[0])}`;
  let left = '';
  let joints = '';
  for (let i = 0; i < n; i++) {
    right += `V${at(i + 1)}H${i < n - 1 ? r1(x + w[i + 1]) : r1(x - w[i])}`;
    if (i < n - 1) {
      left = `V${at(i + 1)}H${r1(x - w[i])}${left}`;
      joints += `M${r1(x - w[i])} ${at(i + 1)}H${r1(x + w[i])}`;
    }
  }
  return `${right}${left}Z${joints}`;
}

/** 上端：空心框 */
export function UpperEnd({ x1, x2, y, h = 7 }: { x1: number; x2: number; y: number; h?: number }) {
  return <rect className="l l--o uf-open" x={r1(x1)} y={r1(y - h / 2)} width={r1(x2 - x1)} height={h} />;
}
/** 下端：实心框，底下几道斜线 = 不动 */
export function LowerEnd({ x1, x2, y, h = 7 }: { x1: number; x2: number; y: number; h?: number }) {
  const n = Math.max(3, Math.round((x2 - x1) / 10));
  return (
    <g>
      <rect className="uf-solid" x={r1(x1)} y={r1(y - h / 2)} width={r1(x2 - x1)} height={h} />
      <path className="l l--f uf-hatch" d={Array.from({ length: n }, (_, i) => `M${r1(x1 + 5 + (i * (x2 - x1 - 5)) / (n - 1))} ${r1(y + h / 2 + 2)}l-5 6`).join('')} />
    </g>
  );
}
/** 箭头：尖在 (x, y)，杆往 dx / dy 那一侧伸；底下垫一块底色，盖住从它背后穿过的细线 */
export function Arrow({ x, y, dx = 0, dy = 0 }: { x: number; y: number; dx?: number; dy?: number }) {
  const sx = Math.sign(dx);
  const sy = Math.sign(dy);
  return (
    <g>
      <rect className="fill-bg" x={r1(Math.min(x, x + dx) - 5)} y={r1(Math.min(y, y + dy) - 5)} width={r1(Math.abs(dx) + 10)} height={r1(Math.abs(dy) + (dy ? 7 : 10))} />
      <path className="uf-arrow" d={`M${r1(x + dx)} ${r1(y + dy)}L${r1(x + sx * 7)} ${r1(y + sy * 7)}`} />
      <path className="uf-tip" d={`M${r1(x)} ${r1(y)}l${sx * 8 - sy * 3.6} ${sy * 8 - sx * 3.6}l${sy * 7.2} ${sx * 7.2}z`} />
    </g>
  );
}
