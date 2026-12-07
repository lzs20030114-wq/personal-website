import { describe, expect, it } from 'vitest';
import { HALF, UF, bandAt, planOf, reachAt, roundToSquare, type Pt } from './unit-forming';

/** 三张成形图（BandFold · RingForm · RoundSquare）的几何与图上手写的数 */
const at = (s: number) => UF.core0 + (UF.core1 - UF.core0) * s;
const lengthOf = (q: readonly Pt[]) => q.reduce((v, p, i) => (i ? v + Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]) : 0), 0);

describe('布带单元的成形图', () => {
  it('图上写的数就是实测数：边长 0.69 m、台厚 6.5 cm、芯 1.31 → 0.61 m', () => {
    expect((2 * HALF).toFixed(2)).toBe('0.69');
    expect((UF.thick * 100).toFixed(1)).toBe('6.5');
    expect([UF.core0, UF.core1].map((v) => v.toFixed(2))).toEqual(['1.31', '0.61']);
  });

  it('布长不变，芯越短台面越大，最后正好是方台', () => {
    let last = [0, 0, 0];
    for (let i = 0; i <= 40; i++) {
      const r = [0, 1, 2].map((t) => reachAt(at(i / 40), t));
      r.forEach((v, t) => expect(v).toBeGreaterThanOrEqual(last[t] - 1e-6));
      last = r;
      if (i <= 38) expect(lengthOf(bandAt(at(i / 40)).line)).toBeCloseTo(UF.band, 2);
    }
    expect(bandAt(at(1)).locked).toBe(true);
    roundToSquare(1).slice(0, 3).forEach((v, t) => expect(last[t]).toBeCloseTo(v, 4));
    // 离引擎折出来的三档不到 4 mm
    last.forEach((v, t) => expect(Math.abs(v - UF.reach[t])).toBeLessThan(0.004));
  });

  it('由圆到方：圆的二十条一样长，方的外轮廓四边是直的，途中没有坏数', () => {
    expect(Math.max(...roundToSquare(0)) - Math.min(...roundToSquare(0))).toBeLessThan(1e-9);
    planOf(roundToSquare(1)).rim.forEach(([x, y]) => expect(Math.max(Math.abs(x), Math.abs(y))).toBeCloseTo(HALF, 9));
    for (const u of [0.3, 0.999, 0.99999, 1 - 1e-12]) roundToSquare(u).forEach((v) => expect(v).toBeGreaterThan(0.22));
  });
});
