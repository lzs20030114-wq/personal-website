import { describe, expect, it } from 'vitest';
import {
  BEND_LINKS,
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
  chainMass,
  chainPins,
  drive,
  droop,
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
});
