import { describe, expect, it } from 'vitest';
import { createSkinUnit } from './skin-unit';
import { UNIT_DUAL_DEFS, UNIT_ORDER, UNIT_SHAPE, UNIT_TIERS } from './cohabit-solid';
import { SQUARE } from './skin-square';
import { vignetteLayout } from './cohabit-vignette';
import { OUTLINE } from './unit-forms-atlas';
import {
  OUTLINES,
  REACH_MAX,
  REACH_MIN,
  ROOT_STOW,
  STROKE,
  STRUT,
  TELE,
  UMBRELLA,
  flapShift,
  holdDown,
  lapForces,
  midlineReach,
  outlineFit,
  reachRange,
  bandAngle,
  clipHeight,
  halfSide,
  jointAt,
  layerBase,
  loadShare,
  ribPose,
  rootHeight,
  stowedLength,
  tierOf,
  unitPlan,
  type Tier,
} from './unit-umbrella';

const MM = 65 / UNIT_SHAPE.h; // 1 px = 这么多毫米
const TIERS: Tier[] = [0, 1, 2];

describe('伞式做法的几何（方案）', () => {
  it('三角形三边定长：根在行程里任何位置，伞骨与撑杆的长度都不变', () => {
    for (let k = 0; k <= 40; k++) {
      const d = rootHeight(k / 40);
      const j = jointAt(d);
      expect(Math.hypot(j.x, j.y)).toBeCloseTo(STRUT, 9);
      expect(Math.hypot(j.x, j.y - d)).toBeCloseTo(UMBRELLA.M, 9);
    }
  });

  it('根落到止挡上时伞骨水平，三档外端 = 引擎里台面外端', () => {
    for (const t of TIERS) {
      const p = ribPose(UMBRELLA.H, UMBRELLA.RIBS[t]);
      expect(p.droop).toBeCloseTo(0, 9);
      expect(p.tip.x).toBeCloseTo(UMBRELLA.RIBS[t], 9);
      expect(p.tip.y).toBeCloseTo(UMBRELLA.H, 9);
    }
  });

  it('二十根撑杆同长、接在同一圈：三档伞骨每一刻倾角相同，外端一路往外走', () => {
    let last = [-1, -1, -1];
    for (let k = 0; k <= 50; k++) {
      const d = rootHeight(k / 50);
      const poses = TIERS.map((t) => ribPose(d, UMBRELLA.RIBS[t]));
      expect(poses[1].droop).toBeCloseTo(poses[0].droop, 9);
      expect(poses[2].droop).toBeCloseTo(poses[0].droop, 9);
      poses.forEach((p, t) => expect(p.tip.x).toBeGreaterThan(last[t]));
      last = poses.map((p) => p.tip.x);
    }
  });

  it('行程与撑杆的数（改了要跟着改文档）', () => {
    expect(STRUT).toBeCloseTo(235.16, 2);
    expect(ROOT_STOW).toBeCloseTo(458.7, 1);
    expect(STROKE).toBeCloseTo(393.7, 1);
    // 上夹环到根的那截带要够让路往上收一整个行程
    expect(UMBRELLA.NECK).toBeGreaterThan(STROKE);
    expect(clipHeight(0) - clipHeight(1)).toBeCloseTo(STROKE, 9);
  });

  it('成台时二十个外端落在同一个方形的边上', () => {
    const sides = TIERS.map(halfSide);
    expect(Math.max(...sides) - Math.min(...sides)).toBeLessThan(4);
    expect(sides[1]).toBeGreaterThan(340);
    expect(sides[1]).toBeLessThan(350);
    const plan = unitPlan(1);
    for (const b of plan) {
      const x = Math.abs(b.tipR * Math.cos(b.angle));
      const z = Math.abs(b.tipR * Math.sin(b.angle));
      expect(Math.abs(Math.max(x, z) - 345)).toBeLessThan(4);
    }
  });

  it('档位编制、带子站位与方形环同一份', () => {
    expect(Array.from({ length: UMBRELLA.COUNT }, (_, i) => tierOf(i))).toEqual(UNIT_ORDER);
    expect(UMBRELLA.STATION).toBeCloseTo(SQUARE.RADIUS * MM, 9);
    expect(UMBRELLA.H).toBeCloseTo(UNIT_SHAPE.h * MM, 9);
    expect(bandAngle(2)).toBeCloseTo(Math.PI / 4, 12);
  });

  it('让路：提满一个行程才折到收起的位置，只提 185 外端只退 3 cm', () => {
    const full = ribPose(rootHeight(1, 1), UMBRELLA.RIBS[0]);
    expect(full.d).toBeCloseTo(ROOT_STOW, 9);
    expect(full.tip.x).toBeLessThan(25);
    const part = ribPose(UMBRELLA.H + 185, UMBRELLA.RIBS[0]);
    expect(UMBRELLA.RIBS[0] - part.tip.x).toBeLessThan(35);
    // 一条带让路不动别的带
    const plan = unitPlan(1, [1]);
    expect(plan[0].tipR).toBeLessThan(UMBRELLA.STATION + 25);
    expect(plan[1].tipR).toBeCloseTo(UMBRELLA.STATION + UMBRELLA.RIBS[1], 9);
  });

  it('受力的分法：压在撑杆接点以内根被压在止挡上，压在接点以外根被往上撬', () => {
    expect(loadShare(0).root).toBeCloseTo(1, 12);
    expect(loadShare(UMBRELLA.M).root).toBeCloseTo(0, 12);
    expect(loadShare(UMBRELLA.RIBS[2]).root).toBeCloseTo(-0.602, 3);
    expect(loadShare(UMBRELLA.RIBS[2]).strut).toBeCloseTo(5.795, 3);
  });

  it('两层：收起时上层的伞骨不碰下层的根', () => {
    const upperTip = layerBase(1) + ribPose(ROOT_STOW, UMBRELLA.RIBS[2]).tip.y;
    expect(upperTip).toBeGreaterThan(ROOT_STOW + 50);
    expect(layerBase(1)).toBeGreaterThan(ROOT_STOW);
    expect(stowedLength(2) - stowedLength(1)).toBeCloseTo(layerBase(1), 9);
  });
});

describe('伞式做法对引擎（现跑 Lab 2-15 的带子）', () => {
  /** 跑完正向协议，按锁上的键分出每块台，返回每块 [外端, 上根点高, 下根点高]（mm） */
  function plates(def: (typeof UNIT_TIERS)[number]): [number, number, number][] {
    const u = createSkinUnit(def.spec, def.opts);
    while (!u.done) u.advance();
    const blocks: { lo: number; hi: number }[] = [];
    for (const k of [...u.locked].sort((a, b) => a[0] - b[0])) {
      const b = blocks.find((q) => k[0] <= q.hi && k[1] >= q.lo);
      if (b) {
        b.lo = Math.min(b.lo, k[0]);
        b.hi = Math.max(b.hi, k[1]);
      } else blocks.push({ lo: k[0], hi: k[1] });
    }
    return blocks.map((b) => {
      let reach = 0;
      for (let i = b.lo; i <= b.hi; i++) reach = Math.max(reach, u.px[i]);
      return [reach * 100 * MM, u.py[b.lo] * 100 * MM, u.py[b.hi] * 100 * MM];
    });
  }

  it('一层：三档台面外端、根部厚度与伞骨长、止挡高度对得上', () => {
    UNIT_TIERS.forEach((def, t) => {
      const [[reach, top, bottom]] = plates(def);
      expect(Math.abs(reach - UMBRELLA.RIBS[t])).toBeLessThan(1);
      expect(top - bottom).toBeCloseTo(UMBRELLA.H, 0);
    });
  }, 60_000);

  it('两层：上下两块外端相同，两块之间的距离 = GAP', () => {
    UNIT_DUAL_DEFS.slice(0, 3).forEach((def, t) => {
      const [up, low] = plates(def);
      expect(Math.abs(up[0] - UMBRELLA.RIBS[t])).toBeLessThan(1);
      expect(Math.abs(low[0] - UMBRELLA.RIBS[t])).toBeLessThan(1);
      expect(Math.abs(up[2] - low[1] - UMBRELLA.GAP)).toBeLessThan(2);
    });
  }, 90_000);
});

describe('伞骨可伸缩（方案）', () => {
  const N = UMBRELLA.COUNT;

  it('范围：两节 226–366，三节 226–506；外节收得进内节', () => {
    expect(reachRange(2)).toEqual([226, 366]);
    expect(reachRange(3)).toEqual([226, 506]);
    expect(REACH_MIN).toBe(UMBRELLA.M);
    expect(TELE.OUTER).toBeLessThan(UMBRELLA.M);
    expect(TELE.LAP).toBeGreaterThan(0);
  });

  it('定长那版是它的一个特例：三档都在两节的范围里，按三档伸出时平面与定长逐项相同', () => {
    const sq = OUTLINES.square();
    for (const len of sq) {
      expect(len).toBeGreaterThanOrEqual(REACH_MIN);
      expect(len).toBeLessThanOrEqual(REACH_MAX);
    }
    expect(unitPlan(1, [], sq)).toEqual(unitPlan(1));
    expect(unitPlan(0.4, [], sq)).toEqual(unitPlan(0.4));
  });

  it('张开那个三角形不随伸出多远变：撑杆接点、伞骨的倾角只看根的位置', () => {
    for (let k = 0; k <= 10; k++) {
      const d = rootHeight(k / 10);
      const a = ribPose(d, REACH_MIN);
      const b = ribPose(d, REACH_MAX);
      expect(b.joint).toEqual(a.joint);
      expect(b.droop).toBe(a.droop);
    }
  });

  it('受力（估算）：伸得越长根被撬得越厉害，搭接处两头的力差正好是压力', () => {
    expect(holdDown(REACH_MIN)).toBe(0);
    expect(holdDown(REACH_MAX)).toBeCloseTo(0.619, 3);
    expect(holdDown(reachRange(3)[1])).toBeCloseTo(1.239, 3);
    expect(loadShare(REACH_MAX).strut).toBeCloseTo(5.86, 2);
    expect(lapForces(REACH_MIN)).toEqual({ front: 1, back: 0 });
    const lap = lapForces(REACH_MAX);
    expect(lap.front).toBeCloseTo(3.333, 3);
    expect(lap.front - lap.back).toBeCloseTo(1, 9);
  });

  it('单元形态研究的十三种轮廓：两节做得出圆、方、六边三种，三节五种', () => {
    const fit = (sections: number) => Object.entries(OUTLINE).filter(([, o]) => outlineFit((th) => o.r(th) * 1000, sections).ok).map(([k]) => k);
    expect(Object.keys(OUTLINE)).toHaveLength(13);
    expect(fit(2).sort()).toEqual(['circle', 'hexagon', 'square']);
    expect(fit(3)).toHaveLength(5);
    // 正方形最远比最近 = cos 9° / cos 45° = 1.397，两节给得出 1.402，差得不多
    expect(outlineFit((th) => 345 / Math.max(Math.abs(Math.cos(th)), Math.abs(Math.sin(th))), 2).ratio).toBeCloseTo(1.397, 3);
    expect(outlineFit(() => 400, 2).limit).toBeCloseTo(1.402, 3);
  });

  it('相邻单元：格距与 Lab 2-15 相同；两节时朝那边的四条带顶到中线，三节六条', () => {
    expect(Math.round(vignetteLayout(8).pitchM * 1000)).toBe(TELE.PITCH);
    expect(midlineReach(0)).toBeCloseTo(298.3, 1);
    expect(midlineReach(1)).toBeCloseTo(343.9, 1);
    expect(midlineReach(2)).toBeCloseTo(465, 0);
    expect(midlineReach(10)).toBe(Infinity);
    const onLine = (sections: number) => OUTLINES.join(0, sections).filter((len, i) => Math.abs((UMBRELLA.STATION + len) * Math.cos(bandAngle(i)) - TELE.PITCH / 2) < 0.01).length;
    expect(onLine(2)).toBe(4);
    expect(onLine(3)).toBe(6);
  });

  it('几种现成的轮廓都在伞骨够得着的范围里；长方的短边仍是 690', () => {
    for (const sections of [2, 3]) {
      const [lo, hi] = reachRange(sections);
      for (const make of Object.values(OUTLINES)) {
        const r = (make as (toward?: number, sections?: number) => number[])(0, sections);
        expect(r).toHaveLength(N);
        for (const len of r) {
          expect(len).toBeGreaterThanOrEqual(lo - 1e-9);
          expect(len).toBeLessThanOrEqual(hi + 1e-9);
        }
      }
    }
    const rect = OUTLINES.rect(0, 2);
    const ys = rect.map((len, i) => Math.abs((UMBRELLA.STATION + len) * Math.sin(bandAngle(i))));
    const xs = rect.map((len, i) => Math.abs((UMBRELLA.STATION + len) * Math.cos(bandAngle(i))));
    expect(Math.max(...ys)).toBeCloseTo(345, 0);
    expect(Math.max(...xs)).toBeGreaterThan(430);
    expect(OUTLINES.round().every((len) => len === REACH_MIN)).toBe(true);
  });

  it('带间的布：相邻两条差 136 时外面那截在旁边伞骨上错开约 42', () => {
    expect(flapShift(136)).toBeCloseTo(42.0, 1);
    expect(flapShift(0)).toBe(0);
  });
});
