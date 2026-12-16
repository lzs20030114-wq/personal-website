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
  /** 出口的两只滚轮外径（螺栓型滚轮轴承 KR 16，见 PARTS） */
  ROLLER_D: 16,
  /** 出口外壳包住下滚轮以后再多出的厚 */
  CAP: 2,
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

const { COUNT, H, P, BEND, GAP, CORE_R, MOTOR, GUIDE, ROLLER_D, CAP, TIP_MAX, DRIVE } = CHAIN;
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
/**
 * 出口两只滚轮的中心：上面那只压在弯道末端的销子上，下面那只托在出口那一端的下沿下面
 * （两只相隔一节，受力按这个距离算，见 loads）
 */
export const ROLLER_TOP = { x: X_BEND, y: ROLLER_D / 2 };
export const ROLLER_BOTTOM = { x: X_EXIT, y: -H - ROLLER_D / 2 };
/** 全部收回时，这台单元在台面那一高度上最远到哪（出口外壳包住下滚轮） */
export const COLLAR = X_EXIT + ROLLER_D / 2 + CAP;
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

/**
 * 链子从收着往外送了 n 节时所有销子的位置（托架做法：收着时最前面那一节停在弯道上方）。
 * n = 0 收着；n ≤ BEND_LINKS 还在拐弯；再往后外端在 X_BEND + (n − BEND_LINKS)·P。
 * chainPinsAt(e / P + GUIDE + BEND_LINKS) 与 chainPins(e) 相同。
 */
export function chainPinsAt(n: number): Pt[] {
  const m = Math.round(n);
  return Array.from({ length: LINKS + 1 }, (_, k) => {
    const q = m - k;
    if (q <= 0) return { x: R_OUT, y: BEND_R - q * P };
    if (q <= BEND_LINKS) return BEND_PINS[BEND_LINKS - q];
    return { x: X_BEND + (q - BEND_LINKS) * P, y: 0 };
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

// ── 零件与材料（估算；2026-12-16 作者问「具体用什么材料、什么结构」） ─────────────

/**
 * 一节链节按真的零件来定：一段梯形截面的空心短管（两侧壁 + 顶板 + 底板），
 * 两端顶上各有套筒，像门合页那样和前后两节交错，穿一根钢销；
 * 两个端面下面那一截是抵住面；底板下面一排齿，和链节做成一体；顶板上一根压条把布压住。
 * 滚轮与电机是查到的现成件，数从样本抄（出处写在研究稿第九节）；其余是估的。
 */
export const PARTS = {
  /** 侧壁、顶板、底板厚 */
  WALL: 2,
  TOP: 3,
  BOTTOM: 4,
  /** 销子直径（钢的圆柱销），套筒外径 */
  PIN_D: 3,
  KNUCKLE_D: 8,
  /** 端面下面这一截做抵住面，上面那截退开一点，只让下面碰 */
  STOP: 16,
  /** 钢销抗剪（MPa），取保守值 */
  PIN_TAU: 300,
  /** 出口滚轮：SKF KR 16（外径 16、宽 11），额定静载 3.1 kN */
  ROLLER_C0: 3100,
  /** 电机：截面 10 × 12 mm 的微型金属减速电机（Pololu 100:1 HPCB，6 V）：空载 330 rpm，堵转 1.6 kg·cm，最大输出 1.3 W */
  MOTOR_SIZE: [10, 12, 26] as const,
  MOTOR_FREE_RPM: 330,
  MOTOR_STALL: 0.157,
  MOTOR_POWER: 1.3,
  /** 咬链节齿的小齿轮半径 */
  PINION_R: 6,
} as const;

/** 几种做链节的料（g/cm³） */
export const MATERIALS = [
  { key: 'pa12', zh: '尼龙 PA12（打印）', rho: 1.01 },
  { key: 'pa-gf', zh: '玻纤增强尼龙（注塑）', rho: 1.36 },
  { key: 'al', zh: '铝合金', rho: 2.7 },
] as const;

/** 一节链节本体的体积（mm³）：两侧壁 + 顶板 + 底板 + 套筒的一半 + 齿 */
export function linkVolume(): number {
  const { WALL, TOP, BOTTOM, PIN_D, KNUCKLE_D } = PARTS;
  const slant = Math.hypot(H, (W_OUT - W_IN) / 2);
  const walls = 2 * slant * WALL * P;
  const top = (W_OUT - 2 * WALL) * TOP * P;
  const bottom = (W_IN - 2 * WALL) * BOTTOM * P;
  const knuckle = 0.5 * (Math.PI / 4) * (KNUCKLE_D ** 2 - PIN_D ** 2) * W_OUT;
  const teeth = 0.5 * 1.5 * W_IN * P;
  return walls + top + bottom + knuckle + teeth;
}

/** 一根销子的质量（g，钢 7.85） */
export const pinMass = () => (((Math.PI / 4) * PARTS.PIN_D ** 2 * (W_OUT - 2)) / 1000) * 7.85;

/** 用某种料时一节（含销子）、一根链子、一台一层二十根、一间房六十四台各多重（kg，一节是 g） */
export function chainMass(rho: number) {
  const link = (linkVolume() / 1000) * rho + pinMass();
  const chain = (link * LINKS) / 1000;
  return { link, chain, unit: chain * COUNT, room: chain * COUNT * 64 };
}

/** 销孔比销子大 c（mm）时，一个关节能晃多少度（绕下面抵住的那条边转） */
export const playDeg = (c: number) => (Math.atan(c / H) * 180) / Math.PI;

/** 一只猫站在最远外端时，几处零件的余量（倍）与压强（MPa） */
export function partChecks(w: number = CHAIN.CAT) {
  const L = loads(E_MAX, w);
  const pinCap = 2 * (Math.PI / 4) * PARTS.PIN_D ** 2 * PARTS.PIN_TAU; // 双剪
  return {
    pinSafety: pinCap / L.pin,
    stopPressure: L.pin / (W_IN * PARTS.BOTTOM),
    pinBearing: L.pin / (PARTS.PIN_D * (W_OUT - 4)),
    rollerSafety: PARTS.ROLLER_C0 / L.bottom,
  };
}

/** 电机经小齿轮推链子：最大功率那一点的推力与速度、空载速度、堵转推力（N、mm/s） */
export function drive(r: number = PARTS.PINION_R) {
  const w = (rpm: number) => (rpm * 2 * Math.PI) / 60;
  return {
    force: PARTS.MOTOR_STALL / 2 / (r / 1000),
    speed: w(PARTS.MOTOR_FREE_RPM / 2) * r,
    free: w(PARTS.MOTOR_FREE_RPM) * r,
    stall: PARTS.MOTOR_STALL / (r / 1000),
  };
}

// ── 收起时看不出弯（2026-12-16 作者：竖着转成横着的那一下，垂着的时候不想看出一个凸起） ────────

/**
 * 弯本身去不掉：链节 65 厚，从竖着转成横着要占一圈地方，加上两只滚轮和出口外壳，
 * 收着时这一圈比上面那一束链子大出 COLLAR − R_OUT，在柱子底下凸出来。
 * 做法是把它藏起来：外面套一个直上直下的筒，半径就是出口那一圈。
 *   上面一截是布筒，从收着的链子顶上垂到出口外壳上沿；
 *   下面一截是出口那一圈硬壳：二十个和链子截面一样大的口，口与口之间是固定的壁；
 *   每根链子最外那一节装一个端盖，外面做成筒面的弧，收回时正好堵在自己那个口里，
 *   伸出去时它就是台面外缘那一头。台面的布从口上沿和外壳之间那道缝里过。
 * 都是方案，没有做过样件。
 */
export const SLEEVE = {
  R: COLLAR,
  /** 布筒上沿（台面顶面以上）：收着的链子最上面再高 10 */
  top: tailHeight(0) + 10,
  /** 布筒下摆 = 出口外壳上沿（盖住上滚轮） */
  hem: ROLLER_D + 4,
  /** 硬壳下沿 = 底板底面 */
  bottom: -H - 22,
  /** 口比链子截面每边大多少 */
  clear: 1,
  /** 端盖厚：收回时从链子外端补到筒面 */
  cap: COLLAR - X_EXIT,
} as const;

/** 筒上两个口之间那块固定的壁有多宽（口的上沿、下沿处） */
export function sleeveWall() {
  const pitch = (2 * Math.PI * SLEEVE.R) / COUNT;
  return { pitch, top: pitch - W_OUT - 2 * SLEEVE.clear, bottom: pitch - W_IN - 2 * SLEEVE.clear };
}

/** 两台都收着时，人从中间走过，肩膀那一高度离旁边那台还剩多少（柱子半径 r） */
export const shoulderClearance = (r: number) => CHAIN.HALF_PITCH - r - CHAIN.BODY;

// ── 里面那一层：收得回去的托架（2026-12-16 作者提议：外面一层布，中间链子，里面一层管「凸起」，用时伸出、不用缩回） ──

/**
 * 收着时凸出来的那一圈是出口：两只滚轮、外壳、弯道外面那一截导槽和上面那块肩。改成：
 *
 *   弯道只留柱子里面那块弧形导向：链子拐弯时贴着它的是下沿那一侧，这一侧的弧全在柱子表面以内。
 *     往外推和往回推，链子都是被压着走，关节被推向这块弧，不需要上面那块肩。
 *     只有从上面往回拉时链子会离开它、抄近路，所以不从上面拉（见下）。
 *   每条带底下一个托架：一根比链节下沿还窄的条，从柱子底下往外滑到台子根部下面。
 *     链节底面做成一道槽（两边各有一条边），托架上两对小滚轮卡在槽里：
 *     靠里那一对压在两条边上，往下拽，台子根部翘不起来，台子不点头；
 *     靠外那一对顶在槽顶，往上托。两对相隔两节。
 *     托架只能夹已经平了的链节，所以靠里那一对放在弯道末端再往外一节。
 *   往外伸：上面的电机把链子往下送，链子贴着那块弧拐过来，滑进托架。
 *   往回收：托架上一个小齿轮把台子往里推，链子仍旧贴着那块弧回到柱子里，上面的电机只是跟着收。
 *   收着：链子全部竖着收进柱子，最前面那一节停在弧的上方；托架用同一个小齿轮沿底板上的齿条缩回柱子底下，
 *     分两节，像抽屉滑轨。
 *   外面那层布从柱子顶上一直包到底板，下面那一截开二十道竖缝，链子和托架从缝里出来，收回去缝又合上。
 *
 * 收着时柱子外面什么都不留；伸出去时只在台子根部下面露出托架。都是方案，没有做过样件。
 */
export const BRACKET = {
  /** 靠里、靠外那两对滚轮离中心多远：弯道末端往外一节、再往外两节 */
  HOLD_IN: X_BEND + P,
  HOLD_OUT: X_BEND + 3 * P,
  /** 小滚轮外径 */
  ROLL_D: 10,
  /** 托架伸出去以后最远到哪 */
  TIP: X_BEND + 3 * P + 10,
  /** 托架在台底以下多厚 */
  DEPTH: 14,
  /** 托架宽（比链节下沿 W_IN 窄） */
  WIDTH: 12,
  /** 柱子底板厚 */
  BASE: 6,
  /** 托架两节各多长 */
  STAGE: 76,
} as const;

/** 柱子里面那块弧形导向的半径（圆心就是弯道的圆心）：贴着弯道里两节链节下沿的角，留 0.5 */
export const GUIDE_IN_R = Math.hypot(Math.sqrt(BEND_R ** 2 - (P / 2) ** 2) + H, P / 2) + 0.5;

/** 那块弧形导向：从竖段朝芯那一面接下来，到柱子表面为止（台面顶面 = 0） */
export function insideGuide(n = 24): Pt[] {
  const c = { x: X_BEND, y: BEND_R };
  const end = Math.PI + Math.acos((X_BEND - R_OUT) / GUIDE_IN_R); // x 正好到 R_OUT 那一点
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = Math.PI + ((end - Math.PI) * i) / n;
    return { x: c.x + GUIDE_IN_R * Math.cos(a), y: c.y + GUIDE_IN_R * Math.sin(a) };
  });
}

/** 托架两节伸出去、缩回来时各占 x 从哪到哪 */
export function bracketStages(out: boolean): { outer: [number, number]; inner: [number, number] } {
  const { TIP, STAGE } = BRACKET;
  if (out) return { outer: [TIP - STAGE, TIP], inner: [R_OUT - 40, R_OUT - 40 + STAGE] };
  const s: [number, number] = [R_OUT - 2 - STAGE, R_OUT - 2];
  return { outer: s, inner: [...s] as [number, number] };
}

/** 柱子底下最低到哪（台面顶面以下）：托架和底板 */
export const COLUMN_BOTTOM = -H - BRACKET.DEPTH - BRACKET.BASE;

/** 托架夹住以后最短伸到哪：靠外那一对后面至少还有一节 */
export const BRACKET_TIP_MIN = BRACKET.HOLD_OUT + P;

/** 一只猫站在最远的外端：靠里那一对往下拽多少、靠外那一对往上托多少（N） */
export function bracketLoads(w: number = CHAIN.CAT) {
  const span = BRACKET.HOLD_OUT - BRACKET.HOLD_IN;
  const down = (w * (TIP_FAR - BRACKET.HOLD_OUT)) / span;
  return { span, down, up: down + w };
}

/** 换成托架以后，一台一层要几个电机（每条带送链子一个、托架一个） */
export const BRACKET_MOTORS = { unit: 2 * COUNT, room: 2 * COUNT * 64 } as const;
