import { describe, expect, it } from 'vitest';
import { createSkinUnit } from './skin-unit';
import { UNIT_DUAL_DEFS, UNIT_ORDER, UNIT_SHAPE, UNIT_TIERS } from './cohabit-solid';
import { SQUARE } from './skin-square';
import {
  ROOT_STOW,
  STROKE,
  STRUT,
  UMBRELLA,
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
