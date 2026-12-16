import { describe, expect, it } from 'vitest';
import {
  BEND_LINKS,
  BRACKET,
  BRACKET_MOTORS,
  BRACKET_TIP_MIN,
  COLUMN_BOTTOM,
  GUIDE_IN_R,
  MOTORS,
  BEND_R,
  CHAIN,
  COLLAR,
  E_MAX,
  LINKS,
  MATERIALS,
  PARTS,
  R_IN,
  ROLLER_BOTTOM,
  ROLLER_TOP,
  SLEEVE,
  R_OUT,
  TIP_FAR,
  W_IN,
  W_OUT,
  X_BEND,
  X_EXIT,
  bandGap,
  bracketLoads,
  bracketStages,
  chainMass,
  chainPins,
  chainPinsAt,
  drive,
  droop,
  insideGuide,
  linkVolume,
  linkQuad,
  loads,
  midlineTip,
  outlineFit,
  partChecks,
  passClearance,
  playDeg,
  shoulderClearance,
  sleeveWall,
  tailHeight,
} from './unit-chain';
import { OUTLINE } from './unit-forms-atlas';

const { P, H, COUNT } = CHAIN;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('链子做法（方案）', () => {
  it('收起时二十根拼成一圈：梯形横截面的上下沿正好排满各自那一圈', () => {
    expect(R_OUT - R_IN).toBe(H);
    expect(COUNT * (W_IN + CHAIN.GAP)).toBeCloseTo(2 * Math.PI * R_IN, 6);
    expect(COUNT * (W_OUT + CHAIN.GAP)).toBeCloseTo(2 * Math.PI * R_OUT, 6);
    expect(W_IN).toBeGreaterThan(15);
    // 吊杆与电机在链子里面
    expect(R_IN).toBe(CHAIN.CORE_R + CHAIN.MOTOR);
  });

  it('每一节都是一个节距，弯道两节转 90°，伸多远都一样', () => {
    for (const e of [0, 220, E_MAX]) {
      const pins = chainPins(e);
      expect(pins).toHaveLength(LINKS + 1);
      for (let k = 0; k < LINKS; k++) expect(dist(pins[k], pins[k + 1])).toBeCloseTo(P, 9);
      // 外端在出口外 e，竖段在 R_OUT
      expect(pins[0]).toEqual({ x: X_EXIT + e, y: 0 });
      expect(pins[LINKS].x).toBeCloseTo(R_OUT, 9);
    }
    expect(BEND_LINKS).toBe(2);
    expect(X_BEND).toBeCloseTo(R_OUT + BEND_R, 9);
  });

  it('链节的下沿：直着时相邻两节贴着，弯道里张开（往上弯），竖段里朝芯', () => {
    const pins = chainPins(0);
    // 水平段的链节下沿朝下
    const flat = linkQuad(pins, 0);
    expect(flat[2].y).toBeCloseTo(-H, 9);
    // 竖段的链节下沿朝芯
    const up = linkQuad(pins, LINKS - 1);
    expect(up[2].x).toBeCloseTo(R_IN, 9);
    // 弯道里相邻两节下沿的角分开了
    const k = 1; // 水平那节的下一节就是弯道里的
    const a = linkQuad(pins, k);
    const b = linkQuad(pins, k + 1);
    expect(dist(a[2], b[3])).toBeGreaterThan(20);
  });

  it('伸得越远，竖着留在台面上方的那截越短', () => {
    expect(tailHeight(0)).toBeCloseTo(BEND_R + (E_MAX + CHAIN.DRIVE * P), 9);
    expect(tailHeight(E_MAX)).toBeCloseTo(BEND_R + CHAIN.DRIVE * P, 9);
    expect(tailHeight(0) - tailHeight(220)).toBeCloseTo(220, 9);
  });

  it('全部收回时这台在台面高度上不超过半个格距减去人的身体：人从两台中间走得过去', () => {
    expect(COLLAR).toBeLessThan(CHAIN.HALF_PITCH - CHAIN.BODY);
    // 出口外壳包住外径 16 的下滚轮
    expect(COLLAR).toBeCloseTo(ROLLER_BOTTOM.x + CHAIN.ROLLER_D / 2 + CHAIN.CAP, 9);
    expect(passClearance()).toBeCloseTo(9.9, 1);
  });

  it('伸到最远够到引擎里最长的台；十三种轮廓都做得出', () => {
    expect(TIP_FAR).toBeGreaterThanOrEqual(CHAIN.TIP_MAX);
    const ok = Object.entries(OUTLINE).filter(([, o]) => outlineFit((th) => o.r(th) * 1000).ok);
    expect(ok).toHaveLength(13);
    expect(outlineFit(() => 1).limit).toBeCloseTo(TIP_FAR / (X_EXIT + P), 9);
  });

  it('朝相邻单元伸：正对那条边的六条带都够得到中线，角上也接得上', () => {
    const reach = Array.from({ length: COUNT }, (_, i) => midlineTip(i, 0)).filter((t) => t <= TIP_FAR);
    expect(reach).toHaveLength(6);
    expect(Math.max(...reach)).toBeCloseTo(CHAIN.HALF_PITCH / Math.cos(Math.PI / 4), 6);
  });

  it('受力与下垂（估算）：猫站在最远的外端', () => {
    const f = loads(E_MAX);
    expect(f.moment).toBeCloseTo((CHAIN.CAT * E_MAX) / 1000, 9);
    expect(f.pin).toBeCloseTo((CHAIN.CAT * E_MAX) / H, 9);
    expect(f.bottom - f.top).toBeCloseTo(CHAIN.CAT, 9);
    expect(f.top).toBeCloseTo(1078, 0);
    expect(droop(E_MAX)).toBeCloseTo(8.8, 1);
    expect(droop(0)).toBe(0);
  });

  it('带与带之间空出多宽', () => {
    expect(bandGap(349)).toBeCloseTo(72.1, 1);
    expect(bandGap(TIP_FAR)).toBeGreaterThan(150);
  });

  it('出口两只滚轮相隔一节、贴着链子：上面压弯道末端的销子，下面托出口那一端的下沿', () => {
    expect(ROLLER_BOTTOM.x - ROLLER_TOP.x).toBeCloseTo(CHAIN.GUIDE * P, 9);
    expect(ROLLER_TOP.y - CHAIN.ROLLER_D / 2).toBeCloseTo(0, 9);
    expect(ROLLER_BOTTOM.y + CHAIN.ROLLER_D / 2).toBeCloseTo(-H, 9);
  });

  it('零件与材料（估算）：重量、余量、间隙、电机', () => {
    // 一节空心链节约 9 cm³；尼龙打印的一根链子约 0.3 kg，铝的两倍多
    expect(linkVolume()).toBeGreaterThan(8000);
    expect(linkVolume()).toBeLessThan(11000);
    const [pa, gf, al] = MATERIALS.map((m) => chainMass(m.rho));
    expect(pa.chain).toBeCloseTo(0.31, 2);
    expect(gf.room).toBeCloseTo(510, -1);
    expect(al.chain / pa.chain).toBeGreaterThan(2);
    // 猫站最远外端：销子双剪余量十倍以上，滚轮（KR 16 静载 3.1 kN）两倍半以上
    const c = partChecks();
    expect(c.pinSafety).toBeGreaterThan(10);
    expect(c.rollerSafety).toBeGreaterThan(2.5);
    expect(c.stopPressure).toBeLessThan(10);
    // 销孔比销子大 0.1 mm ≈ 每个关节晃 0.09°，外端垂约 8 mm；大到 0.3 mm 垂 23 mm
    expect(playDeg(0.1)).toBeCloseTo(0.088, 3);
    expect(droop(E_MAX, playDeg(0.1))).toBeCloseTo(7.8, 1);
    expect(droop(E_MAX, playDeg(0.3))).toBeCloseTo(23.4, 1);
    // 电机 1.3 W：小齿轮半径 6 时最大功率那一点推 13 N、走 104 mm/s，收回 440 约 4 秒
    const d = drive();
    // 按堵转一半、空载一半估的功率和样本给的最大输出功率对得上
    expect(Math.abs((d.force * d.speed) / 1000 - PARTS.MOTOR_POWER)).toBeLessThan(0.1);
    expect(d.force).toBeCloseTo(13.1, 1);
    expect(E_MAX / d.speed).toBeCloseTo(4.2, 1);
  });

  it('收起时看不出弯：套一个直筒，半径就是出口那一圈；端盖收回时正好堵在口里', () => {
    // 现在：出口那一圈比收着的那一束大出 56 mm
    expect(COLLAR - R_OUT).toBeCloseTo(56.1, 1);
    expect(SLEEVE.R).toBe(COLLAR);
    expect(X_EXIT + SLEEVE.cap).toBeCloseTo(SLEEVE.R, 9);
    // 布筒盖到收着的链子最上面，下摆就是出口外壳上沿
    expect(SLEEVE.top).toBeGreaterThan(tailHeight(0));
    expect(SLEEVE.hem).toBeCloseTo(ROLLER_TOP.y + CHAIN.ROLLER_D / 2 + 4, 9);
    // 口与口之间留得下壁
    const w = sleeveWall();
    expect(w.top).toBeGreaterThan(15);
    expect(w.bottom).toBeGreaterThan(w.top);
    // 代价：肩膀那一高度离旁边那台从 66 mm 变成 10 mm
    expect(shoulderClearance(R_OUT)).toBeCloseTo(66, 0);
    expect(shoulderClearance(SLEEVE.R)).toBeCloseTo(9.9, 1);
  });

  it('里面那一层：托架收得回柱子里，伸出去夹住台子根部；柱子里那块弧挨着链子、不出柱子表面', () => {
    // 弧形导向贴着弯道里两节链节下沿的角，全在柱子表面以内
    const g = insideGuide();
    for (const p of g) expect(p.x).toBeLessThanOrEqual(R_OUT + 1e-9);
    expect(Math.abs(g[0].x - R_IN)).toBeLessThan(1); // 接着竖段朝芯那一面往下
    const pins = chainPins(0);
    const c = { x: X_BEND, y: BEND_R };
    for (let i = 0; i < LINKS; i++) {
      const q = linkQuad(pins, i);
      const horizontal = q[0].y === 0 && q[1].y === 0;
      const vertical = q[0].x === R_OUT && q[1].x === R_OUT;
      if (horizontal || vertical) continue;
      // 弯道里的链节：下沿的角离弧只差 0.5，不穿进弧里
      for (const p of q.slice(2)) expect(GUIDE_IN_R - dist(p, c)).toBeCloseTo(0.5, 6);
    }
    // 弧最低处在托架顶面以上，托架从它下面滑过
    expect(Math.min(...g.map((p) => p.y))).toBeGreaterThan(-H);
    // 托架只夹已经平了的链节：靠里那一对在弯道末端再往外一节，两对相隔两节
    expect(BRACKET.HOLD_IN).toBeCloseTo(X_EXIT, 9);
    expect(BRACKET.HOLD_OUT - BRACKET.HOLD_IN).toBe(2 * P);
    // 托架比链节下沿窄
    expect(BRACKET.WIDTH).toBeLessThan(W_IN);
    // 收回来：两节都在柱子表面以内、不碰吊杆；二十个在最里面那一头也并得下
    const s = bracketStages(false);
    for (const [a, b] of [s.outer, s.inner]) {
      expect(b).toBeLessThan(R_OUT);
      expect(a).toBeGreaterThan(CHAIN.CORE_R);
    }
    expect((2 * Math.PI * s.outer[0]) / COUNT).toBeGreaterThan(BRACKET.WIDTH + 2);
    // 伸出去：外面那节盖住两对滚轮，里面那节留在柱子里一截、和外面那节搭着一截
    const o = bracketStages(true);
    expect(o.outer[1]).toBe(BRACKET.TIP);
    expect(o.outer[0]).toBeLessThan(BRACKET.HOLD_IN - BRACKET.ROLL_D);
    expect(R_OUT - o.inner[0]).toBeGreaterThanOrEqual(30);
    expect(o.inner[1] - o.outer[0]).toBeGreaterThanOrEqual(15);
    // 收着：柱子外面什么都不留（原来多出 56），柱子底下到台底以下 20
    expect(Math.max(s.outer[1], ...g.map((p) => p.x))).toBeLessThanOrEqual(R_OUT + 1e-9);
    expect(COLUMN_BOTTOM).toBe(-H - 20);
    expect(shoulderClearance(R_OUT)).toBeCloseTo(66, 0);
    // 受力：一只猫站在最远外端，两对相隔两节，力大约是原来两只滚轮的一半
    const b = bracketLoads();
    expect(b.down).toBeCloseTo(490, 0);
    expect(b.up).toBeCloseTo(539, 0);
    expect(b.up / loads(E_MAX).bottom).toBeLessThan(0.5);
    // 代价：最短的台要过靠外那一对再一节（235），最远比最近从 3.2 变成 2.6；电机多一倍
    expect(BRACKET_TIP_MIN).toBeCloseTo(235.1, 1);
    expect(TIP_FAR / BRACKET_TIP_MIN).toBeCloseTo(2.62, 2);
    expect(BRACKET_MOTORS.unit).toBe(2 * MOTORS.unit);
  });
  it('从收着一节一节往外送：先竖着、再拐两节、再平着出去；送够以后和 chainPins 是同一个形', () => {
    const stow = chainPinsAt(0);
    stow.forEach((p, k) => {
      expect(p.x).toBe(R_OUT);
      expect(p.y).toBeCloseTo(BEND_R + k * P, 9);
    });
    for (let n = 0; n <= E_MAX / P + 1 + BEND_LINKS; n++) {
      const pins = chainPinsAt(n);
      expect(pins).toHaveLength(LINKS + 1);
      for (let k = 0; k < LINKS; k++) expect(dist(pins[k], pins[k + 1])).toBeCloseTo(P, 9);
      // 外端：还在拐弯时在弯道上，之后在 X_BEND 往外 (n − 2) 节
      if (n > BEND_LINKS) expect(pins[0]).toEqual({ x: X_BEND + (n - BEND_LINKS) * P, y: 0 });
    }
    for (let e = 0; e <= E_MAX; e += P) {
      const a = chainPinsAt(e / P + 1 + BEND_LINKS);
      const b = chainPins(e);
      a.forEach((p, k) => {
        expect(p.x).toBeCloseTo(b[k].x, 9);
        expect(p.y).toBeCloseTo(b[k].y, 9);
      });
    }
    // 外端最远正好到 TIP_FAR，最短的台（过靠外那一对再一节）在第 6 节
    expect(chainPinsAt(E_MAX / P + 1 + BEND_LINKS)[0].x).toBeCloseTo(TIP_FAR, 9);
    expect(chainPinsAt(BEND_LINKS + 4)[0].x).toBeCloseTo(BRACKET_TIP_MIN, 9);
  });
});
