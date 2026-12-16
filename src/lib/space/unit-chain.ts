/**
 * 链子做法的几何（2026-12-16；方案，没有做过样件，链子的规格也没有对过产品样本）。
 *
 * 作者 12-15 看过伞式两版后认为「整台收、伸出定长」的妥协不理想，要重新设计结构。
 * 伞的硬度来自一个三角形（伞骨 · 撑杆 · 芯上那一段），三条边一定长，台子伸多远就定死了；
 * 这一版改成让带子自己变硬：每条带里一根只能往一边弯的链子，推出去多少就伸多远，每条带各管各的。
 *
 * 链节在上沿用销子连着，下沿做成平面。往上弯（下沿张开）可以；往下弯时下沿互相抵住，弯不过直线。
 * 一条带的剖面，原点在单元中心线上、台面顶面那一高度，x 沿这条带往外，y 朝上：
 *
 *   收起的那段   竖着放在芯外面，下沿朝芯、销子朝外，二十根拼成一圈（链节的横截面是梯形）
 *   弯道         两个关节各转 45°，销子那条线绕一段半径 BEND_R 的弧，从竖着转成水平往外
 *   出口         弯道后面一节被上下夹住（上面压销子那侧、下面托下沿），挡住往下垂；再往外就是悬空的台面
 *   驱动         芯外一圈竖放的小电机，齿轮咬链节下沿的齿，在竖段里送链子
 *
 * 尺度与 Lab 2-15 那一间相同（台厚 16 px = 65 mm，铺满时格距 830 mm）。单位毫米。
 * 出图脚本 scripts/unit-chain/ 用它；守门 unit-chain.test.ts。
 */
import { UMBRELLA, bandAngle } from './unit-umbrella';

export const CHAIN = {
  COUNT: UMBRELLA.COUNT,
  /** 链节高 = 台面厚（2-15 的 6.5 cm） */
  H: 65,
  /** 节距 */
  P: 20,
  /** 每个关节最多往上弯多少度（弯道两节转 90°） */
  BEND: 45,
  /** 相邻两根链子之间留的缝 */
  GAP: 3,
  /** 吊杆最粗那一节的半径（Ø84，项目二_单元建模.md §2） */
  CORE_R: 42,
  /** 吊杆外面一圈竖放的小电机连齿轮占多厚 */
  MOTOR: 22,
  /** 弯道后面被上下夹住的直链节数（少于 1 节就挡不住往下垂，见 loads） */
  GUIDE: 1,
  /** 出口外壳的厚 */
  CAP: 5,
  /** 外端最远离单元中心多远（引擎里最长的台 492.6 + 带子站位 121.875） */
  TIP_MAX: 615,
  /** 竖段里始终留着、给齿轮咬住的链节数 */
  DRIVE: 2,
  /** 每个关节的间隙（度），估的 */
  PLAY_DEG: 0.1,
  /** 一只 5 kg 的猫（N） */
  CAT: 49,
  /** 2-15 铺满时格距的一半（830 / 2） */
  HALF_PITCH: 415,
  /** 人的身体半径（unit-activation 的 PLAN.BODY_R） */
  BODY: 220,
} as const;

const { COUNT, H, P, BEND, GAP, CORE_R, MOTOR, GUIDE, CAP, TIP_MAX, DRIVE } = CHAIN;
const rad = (d: number) => (d * Math.PI) / 180;

/** 收起时链节下沿离中心多远（朝芯那一面） */
export const R_IN = CORE_R + MOTOR;
/** 收起时链节上沿（销子那一面）离中心多远 */
export const R_OUT = R_IN + H;
/** 链节横截面：下沿宽、上沿宽（梯形，二十根收起时拼成一圈） */
export const W_IN = (2 * Math.PI * R_IN) / COUNT - GAP;
export const W_OUT = (2 * Math.PI * R_OUT) / COUNT - GAP;
/** 弯道里销子那条线的半径（两个关节各转 BEND 度，弦长 = 节距） */
export const BEND_R = P / (2 * Math.sin(rad(BEND) / 2));
export const BEND_LINKS = Math.round(90 / BEND);
/** 弯道结束、链子变水平的那一点离中心多远 */
export const X_BEND = R_OUT + BEND_R;
/** 出口：被夹住的那一节的外端 */
export const X_EXIT = X_BEND + GUIDE * P;
/** 全部收回时，这台单元在台面那一高度上最远到哪（出口外壳） */
export const COLLAR = X_EXIT + CAP;
/** 最多伸出多长（从出口量，取节距的整数倍，够到 TIP_MAX） */
export const E_MAX = Math.ceil((TIP_MAX - X_EXIT) / P) * P;
/** 一条链子几节 */
export const LINKS = E_MAX / P + GUIDE + BEND_LINKS + DRIVE;
/** 外端最远实际到哪 */
export const TIP_FAR = X_EXIT + E_MAX;

export interface Pt {
  x: number;
  y: number;
}

/** 弯道里的几个销子（从水平那端数起） */
function bendPins(): Pt[] {
  const c = { x: X_BEND, y: BEND_R };
  return Array.from({ length: BEND_LINKS + 1 }, (_, k) => {
    const a = -Math.PI / 2 - k * rad(BEND);
    return { x: c.x + BEND_R * Math.cos(a), y: c.y + BEND_R * Math.sin(a) };
  });
}
const BEND_PINS = bendPins();

/** 伸出 e（从出口量）按节距取整，画图与核对都用整节 */
export const snapReach = (e: number) => Math.min(E_MAX, Math.max(0, Math.round(e / P) * P));

/**
 * 伸出 e 时一条链子所有销子的位置（从外端数起，共 LINKS + 1 个）。
 * 路线：水平段 → 弯道两节 → 竖段。e 先按整节取。
 */
export function chainPins(e: number): Pt[] {
  const ee = snapReach(e);
  const lh = ee + GUIDE * P; // 水平段长（外端到弯道起点）
  return Array.from({ length: LINKS + 1 }, (_, k) => {
    const q = k * P;
    if (q <= lh) return { x: X_EXIT + ee - q, y: 0 };
    const b = (q - lh) / P;
    if (b <= BEND_LINKS) return BEND_PINS[Math.round(b)];
    return { x: R_OUT, y: BEND_R + (q - lh - BEND_LINKS * P) };
  });
}

/** 第 k 节链节（销子 k 到 k+1）的四个角：销子那条边在前，下沿朝弯道外侧 */
export function linkQuad(pins: readonly Pt[], k: number): [Pt, Pt, Pt, Pt] {
  const a = pins[k];
  const b = pins[k + 1];
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  const d = { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  const n = { x: -d.y, y: d.x };
  return [a, b, { x: b.x + n.x * H, y: b.y + n.y * H }, { x: a.x + n.x * H, y: a.y + n.y * H }];
}

/** 链子最上面那一节的高度（台面顶面以上）：伸得越远越低 */
export function tailHeight(e: number): number {
  const p = chainPins(e);
  return p[p.length - 1].y;
}

/** 收起来那一束从台底到链子最上面多高 */
export const STOW_HEIGHT = H + tailHeight(0);

// ── 受力与下垂（估算，静力平衡） ───────────────────────────────────────────

/**
 * 一只猫站在伸出 e 的外端：出口里上面那只滚轮往下压多少、下面那只往上托多少，
 * 出口外第一个关节上销子受拉多少（下沿受压一样大），都按牛顿。
 */
export function loads(e: number, w: number = CHAIN.CAT) {
  const m = w * e; // N·mm，对出口外端
  const span = GUIDE * P;
  const down = (w * e) / span; // 上滚轮（在弯道末端）往下压
  return { moment: m / 1000, top: down, bottom: down + w, pin: m / H };
}

/** 每个关节差 play 度时，伸出 e 的外端往下垂多少（mm） */
export function droop(e: number, playDeg: number = CHAIN.PLAY_DEG): number {
  const m = Math.round(snapReach(e) / P); // 悬空段的关节数（含出口那一个）
  return rad(playDeg) * P * ((m * (m + 1)) / 2);
}

// ── 平面：二十条带此刻伸多远、带与带之间多宽 ───────────────────────────────

export { bandAngle };

/** 外端离中心 r 时，两条带之间空出多宽（上沿宽 W_OUT） */
export const bandGap = (r: number) => (2 * Math.PI * r) / COUNT - W_OUT;

/** 一种轮廓（离中心的半径随方位角怎么变）缩放到够得着以后，二十条带各伸多远（从出口量） */
export function outlineReach(rho: (theta: number) => number, scale = 1): number[] {
  return Array.from({ length: COUNT }, (_, i) => Math.min(E_MAX, Math.max(0, rho(bandAngle(i)) * scale - X_EXIT)));
}

/**
 * 一种轮廓做不做得出（大小可以整体缩放）：最短那条至少伸出一节，最长那条不超过 TIP_FAR。
 * ratio = 外缘最远 / 最近；limit = 链子给得出的最大比；scale = 取最大时的缩放（最远那条正好到 TIP_FAR）。
 */
export function outlineFit(rho: (theta: number) => number) {
  const r = Array.from({ length: COUNT }, (_, i) => rho(bandAngle(i)));
  const lo = Math.min(...r);
  const hi = Math.max(...r);
  const limit = TIP_FAR / (X_EXIT + P);
  return { ratio: hi / lo, limit, ok: hi / lo <= limit + 1e-9, scale: TIP_FAR / hi };
}

/** 第 i 条带伸到 toward 那边相邻单元的中线（离中心 HALF_PITCH 的那条线）外端要离中心多远；背着那边返回 Infinity */
export function midlineTip(i: number, toward = 0): number {
  const c = Math.cos(bandAngle(i) - toward);
  return c > 1e-9 ? CHAIN.HALF_PITCH / c : Infinity;
}

/** 两台都全部收回时，从中间走过的人身边还剩多少（mm，负 = 碰到） */
export const passClearance = () => CHAIN.HALF_PITCH - COLLAR - CHAIN.BODY;

/** 一台、一层要几个电机，一间房 64 台要几个 */
export const MOTORS = { unit: COUNT, room: COUNT * 64 } as const;
