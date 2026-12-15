/**
 * 伞式做法的几何（2026-12-15，课后清单 2-A2；方案，没有做过样件）。
 *
 * 研究稿 `reports/单元成形的实现办法研究.md` 4.1 挑出的做法：台面那一段带子背面贴板条当伞骨，
 * 下面一根撑杆接到芯上，芯缩短时伞骨的根往下走，伞骨被撑杆推平成台。键全部取消。
 * 这个模块只算一条带的那个三角形和一台二十条带怎么排，纯几何、不碰引擎，单位毫米
 * （Lab 2-15 那一间的尺度：台厚 16 px = 65 mm）。出图脚本与演示页共用它，引擎的数由守门现跑核对。
 *
 * 一条带的剖面，原点在撑杆脚 B，x 沿带子往外，y 朝上：
 *
 *   根 A = (0, d)      伞骨的根，在芯外面那只带竖槽的筒里上下滑；成台时落在止挡上，d = H
 *   接点 D             撑杆接在伞骨上，离根 M
 *   脚 B = (0, 0)      撑杆的脚，不动
 *   |AD| = M，|BD| = S = hypot(M, H)，所以 d = H 时伞骨水平
 *
 * 和研究稿那张示意图不同的三处（都是这一轮补的方案）：
 * ① 二十根撑杆一样长、都接在离根 M 的同一圈上。三档伞骨长短不同，撑杆要是各自接在外端，
 *    三档收直所需的行程不同（面 396 · 边 475 · 角 665），同一次芯缩短对不上。
 * ② 每条带的根各自挂在自己那条带上（带的上端在上夹环的收布卷轴里），不是一只共用的环：
 *    让路要单独提起一条带的根。
 * ③ 让路要把根提回收起的位置（一整个行程），研究稿写的 185 mm 只让外端退 3 cm。
 */

export const UMBRELLA = {
  /** 止挡：成台时伞骨的根比撑杆脚高这么多，也是台面根部的厚度（= 引擎里的键长 65 mm） */
  H: 65,
  /** 撑杆接在伞骨上离根多远（二十根一样，取最短那档伞骨的全长） */
  M: 226,
  /** 伞骨长 = 引擎成形后台面外端离带子站位：面 / 边 / 角 */
  RIBS: [226, 266, 362] as const,
  /** 收起时伞骨离竖直留的角：根、接点、脚三点共线是死点，不停在上面 */
  STOW_DEG: 6,
  /** 带子站位半径（方形环 SQUARE.RADIUS 30 px） */
  STATION: 121.875,
  COUNT: 20,
  /** 上夹环（卷轴）到根的那截带长：让路要往上收一整个行程，所以不能比行程短 */
  NECK: 420,
  /** 两层：下台顶面到上台撑杆脚（Lab 2-15 两块台之间引擎实测 514 mm） */
  GAP: 514,
} as const;

export type Tier = 0 | 1 | 2;
export interface Pt {
  x: number;
  y: number;
}

const { H, M } = UMBRELLA;

/** 撑杆长 */
export const STRUT = Math.hypot(M, H);

/** 伞骨离竖直 deg 度（外端朝下）时根离撑杆脚多高 */
export function rootAtAngle(deg: number): number {
  const a = (deg * Math.PI) / 180;
  return M * Math.cos(a) + Math.sqrt(STRUT * STRUT - (M * Math.sin(a)) ** 2);
}

/** 收起时根的高度，与一次成形根要走的行程 */
export const ROOT_STOW = rootAtAngle(UMBRELLA.STOW_DEG);
export const STROKE = ROOT_STOW - H;

/** 根离撑杆脚 d 时撑杆接点的位置（三边定长的三角形，取朝外的那个解） */
export function jointAt(d: number): Pt {
  const y = (d * d + STRUT * STRUT - M * M) / (2 * d);
  return { x: Math.sqrt(Math.max(0, STRUT * STRUT - y * y)), y };
}

export interface RibPose {
  /** 根离撑杆脚 */
  d: number;
  root: Pt;
  joint: Pt;
  tip: Pt;
  /** 伞骨比水平低多少度（0 = 成台，约 84 = 收起） */
  droop: number;
}

/** 一条带：根在 d、伞骨长 len 时各点的位置 */
export function ribPose(d: number, len: number): RibPose {
  const j = jointAt(d);
  const k = len / M;
  return {
    d,
    root: { x: 0, y: d },
    joint: j,
    tip: { x: j.x * k, y: d + (j.y - d) * k },
    droop: (Math.atan2(d - j.y, j.x) * 180) / Math.PI,
  };
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * 根的高度。open = 芯缩短走了多少（0 收起 … 1 成台），lift = 这条带的卷轴把根往回提了多少
 * （0 不提 … 1 提回收起的位置）。
 */
export function rootHeight(open: number, lift = 0): number {
  return H + STROKE * (1 - clamp01(open) * (1 - clamp01(lift)));
}

/** 上夹环离最下面那只撑杆脚多高（卷轴锁着时，根降多少它降多少） */
export function clipHeight(open: number, layers = 1): number {
  return (layers - 1) * layerBase(1) + H + STROKE * (1 - clamp01(open)) + UMBRELLA.NECK;
}

/** 第 k 层撑杆脚的高度（0 = 下台） */
export function layerBase(k: number): number {
  return k * (H + UMBRELLA.GAP);
}

/** 第 i 条带的方位角（与方形环同一个半格相位：四条带正对四个角） */
export function bandAngle(i: number): number {
  return ((i + 0.5) * Math.PI * 2) / UMBRELLA.COUNT;
}

/** 第 i 条带是哪一档（面 0 / 边 1 / 角 2），与 skin-square 的 squareClassOf 同一个算法 */
export function tierOf(i: number): Tier {
  const step = (Math.PI * 2) / UMBRELLA.COUNT;
  const q = ((bandAngle(i) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
  // || 0：四舍五入会给出 −0
  return (Math.round(Math.min(q, Math.PI / 2 - q) / step - 0.5) || 0) as Tier;
}

export interface BandPlan {
  i: number;
  tier: Tier;
  angle: number;
  pose: RibPose;
  /** 外端、撑杆接点离单元中心的水平距离 */
  tipR: number;
  jointR: number;
}

/**
 * 一台二十条带此刻的平面：lifts[i] = 第 i 条带让路提了多少；reach[i] = 这条带的伞骨此刻多长
 * （省略 = 三档定长；伞骨可伸缩时每条带各给各的，见本文件末「伞骨可伸缩」）。
 */
export function unitPlan(open: number, lifts: ArrayLike<number> = [], reach?: ArrayLike<number>): BandPlan[] {
  return Array.from({ length: UMBRELLA.COUNT }, (_, i) => {
    const tier = tierOf(i);
    const pose = ribPose(rootHeight(open, lifts[i] ?? 0), reach?.[i] ?? UMBRELLA.RIBS[tier]);
    return { i, tier, angle: bandAngle(i), pose, tipR: UMBRELLA.STATION + pose.tip.x, jointR: UMBRELLA.STATION + pose.joint.x };
  });
}

/** 成台时每一档的外端落在方形的哪条边上：返回半边长（三档应当几乎相同） */
export function halfSide(tier: Tier): number {
  const i = [0, 1, 2][tier];
  return (UMBRELLA.STATION + UMBRELLA.RIBS[tier]) * Math.cos(bandAngle(i));
}

/**
 * 成台时一个竖直向下的力 P 压在伞骨上离根 x 处，根和撑杆各受多少（P 的倍数，静力平衡，估算）。
 * root > 0 = 根被压在止挡上；root < 0 = 根被往上撬（x 超出撑杆接点时）。strut = 撑杆受的压力。
 */
export function loadShare(x: number): { root: number; strut: number } {
  return { root: 1 - x / M, strut: (x * STRUT) / (M * H) };
}

/** 收起时从最下面的撑杆脚到上夹环有多长：reeled = 卷轴把带收回、上夹环降到根的正上方 */
export function stowedLength(layers = 1, reeled = false): number {
  return (layers - 1) * layerBase(1) + ROOT_STOW + (reeled ? 120 : UMBRELLA.NECK);
}

// ── 伞骨可伸缩（2026-12-15，作者看过定长那版后「先试着做 B」；方案，没有做过样件）──────────────
//
// 定长那版造的时候就定死了台子伸出多远（三档 226 / 266 / 362）。这里把伞骨换成两节：
//   内节 = 根到撑杆接点（长 M，二十根一样），外节套在内节里往外抽。
// 撑杆仍接在内节的外端，所以张开那个三角形一个数不变，二十条带照旧一起到位；
// 变的只有外端在撑杆接点以外悬出多少（0 … OUTER − LAP）。
// 驱动（示意）：每条带多一根线，从下夹环上的小卷轴直上到根，沿内节到外端绕回来接在外节的里端，
// 外节由弹簧拉回。线一收，先把根拉到止挡上按住，再往下收才把外节抽出去。

export const TELE = {
  /** 外节长（要收得进 M 长的内节） */
  OUTER: 200,
  /** 两节至少搭接多少 */
  LAP: 60,
  /** 相邻两台单元的中心距（Lab 2-15 铺满整间房：6.64 m / 8） */
  PITCH: 830,
} as const;

/** 每多一节能多伸出多少 */
export const TELE_STEP = TELE.OUTER - TELE.LAP;

/** 伞骨能在多长之间变：sections = 2 是内节加一节外节，3 是再套一节（估算，第三节按同样的长与搭接算） */
export function reachRange(sections = 2): [number, number] {
  return [M, M + (sections - 1) * TELE_STEP];
}
export const REACH_MIN = reachRange(2)[0];
export const REACH_MAX = reachRange(2)[1];

export function clampReach(len: number, sections = 2): number {
  const [lo, hi] = reachRange(sections);
  return Math.min(hi, Math.max(lo, len));
}

/**
 * 伞骨长 len、一个竖直向下的力 P 压在最外端时，外节在搭接处两头各顶多大的力（P 的倍数，两节的伞骨，估算）。
 * front = 内节外口往上托的；back = 外节里端往下压内节的。
 */
export function lapForces(len: number): { front: number; back: number } {
  const e = Math.max(0, len - M);
  const lap = TELE.OUTER - e;
  return { front: TELE.OUTER / lap, back: e / lap };
}

/** 伞骨长 len、P 压在最外端时，要把根按在止挡上至少要多大的力（P 的倍数）。那根线的拉力要不小于它 */
export function holdDown(len: number): number {
  return Math.max(0, -loadShare(len).root);
}

/** 相邻两条带伸出差 delta 时，外面那截布在旁边那根伞骨上横向错开多少（搭接要多留这么宽） */
export function flapShift(delta: number): number {
  return Math.abs(delta) * Math.sin((Math.PI * 2) / UMBRELLA.COUNT);
}

/** 一种轮廓：方位角 → 外缘离单元中心多远（mm）。返回二十条带各要伸出多长（没有夹到范围里） */
export function outlineReach(rho: (theta: number) => number): number[] {
  return Array.from({ length: UMBRELLA.COUNT }, (_, i) => rho(bandAngle(i)) - UMBRELLA.STATION);
}

/**
 * 一种轮廓做不做得出（大小可以整体缩放，只看最远与最近的比）：
 * ratio = 二十条带里外缘最远 / 最近；limit = 伞骨给得出的最大比；
 * ok 时 scale = 轮廓至少要缩放到多少倍（最近那条带正好是最短的伞骨）。
 */
export function outlineFit(rho: (theta: number) => number, sections = 2): { ratio: number; limit: number; ok: boolean; scale: number } {
  const r = Array.from({ length: UMBRELLA.COUNT }, (_, i) => rho(bandAngle(i)));
  const lo = Math.min(...r);
  const hi = Math.max(...r);
  const [a, b] = reachRange(sections);
  const limit = (UMBRELLA.STATION + b) / (UMBRELLA.STATION + a);
  return { ratio: hi / lo, limit, ok: hi / lo <= limit + 1e-9, scale: (UMBRELLA.STATION + a) / lo };
}

/** 第 i 条带伸到 toward 方向那台相邻单元的中线（离中心 PITCH / 2 的那条线）要多长；背着那边的带返回 Infinity */
export function midlineReach(i: number, toward = 0, pitch: number = TELE.PITCH): number {
  const c = Math.cos(bandAngle(i) - toward);
  return c > 1e-9 ? pitch / 2 / c - UMBRELLA.STATION : Infinity;
}

/**
 * 几种现成的轮廓（演示页与出图共用）：toward = 朝哪个方向，sections = 伞骨几节。
 * 返回二十条带各伸出多长，已经夹在伞骨够得着的范围里。
 */
export const OUTLINES = {
  /** Lab 2-15 那只 690 方台：就是定长那版的三档 */
  square: () => Array.from({ length: UMBRELLA.COUNT }, (_, i) => UMBRELLA.RIBS[tierOf(i)] as number),
  /** 圆：二十条带都缩到最短 */
  round: () => new Array<number>(UMBRELLA.COUNT).fill(REACH_MIN),
  /** 长方：短边仍是 690，长边朝 toward 伸到伞骨够得着的最长 */
  rect: (toward = 0, sections = 2) => {
    const b = 345;
    // 长边一半 a：离长轴 27° 的那两条带最先顶到上限
    const a = (UMBRELLA.STATION + reachRange(sections)[1]) * Math.cos((1.5 * Math.PI * 2) / UMBRELLA.COUNT);
    return outlineReach((th) => {
      const c = Math.abs(Math.cos(th - toward));
      const s = Math.abs(Math.sin(th - toward));
      return Math.min(c > 1e-9 ? a / c : Infinity, s > 1e-9 ? b / s : Infinity);
    }).map((v) => clampReach(v, sections));
  },
  /** 方台朝 toward 那一侧的四条带伸到最长 */
  tongue: (toward = 0, sections = 2) =>
    Array.from({ length: UMBRELLA.COUNT }, (_, i) =>
      Math.cos(bandAngle(i) - toward) > Math.cos((1.6 * Math.PI * 2) / UMBRELLA.COUNT) ? reachRange(sections)[1] : UMBRELLA.RIBS[tierOf(i)],
    ),
  /** 方台朝 toward 那一侧伸到相邻单元的中线（够不着的夹在最长） */
  join: (toward = 0, sections = 2) =>
    Array.from({ length: UMBRELLA.COUNT }, (_, i) => {
      const base = UMBRELLA.RIBS[tierOf(i)];
      return Math.cos(bandAngle(i) - toward) > Math.cos((2.6 * Math.PI * 2) / UMBRELLA.COUNT) ? clampReach(Math.max(base, midlineReach(i, toward)), sections) : base;
    }),
} as const;
export type OutlineKey = keyof typeof OUTLINES;
