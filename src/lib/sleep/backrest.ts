import { BED, BODY_POINTS } from '../site/case-sleep';

/**
 * 项目三 · 背板分块与起身动作的几何（纯函数，零 DOM）。
 *
 * 出处：项目三_背板分块设计.md（12-04 方案稿，作者还没定）。2026-12-06 从出图脚本
 * scripts/sleep-backrest/draft.mjs 抽出来，供 /lab 的 Lab 3-1 立体台架与出图脚本共用——
 * 两边各留一份，改一处另一处就漂（出图脚本改用这里以后，13 张图逐字节不变）。
 *
 * 坐标：X 横向（床宽 −600…600，+X = 人仰卧时的右手边）；Y 从床头 0 到床尾 2000；
 * Z 向上，0 = 床板面，T_MAT = 床垫顶面。床与人体的数取 case-sleep.ts（照 2607《折线位置表》）。
 *
 * 分块：两条斜线从髋线上离中线 bHip 处出发、伸到床头端离中线 A_HEAD 处。
 * bHip = 0 是 12-04 第一版（两条线都从髋的中点出发）；bHip = 180（骨盆外缘）时两条线在下背交叉，
 * 背板分四块：床头三角 T、骨盆下的三角 B（永远不翻）、两侧侧板 Pm（−X）与 Pp（+X）。
 *
 * 动作（按起身的顺序）：腿 knee°（座板，即大腿那一段，绕髋线抬起；膝那道往上拱，小腿板在膝处和座板铰在
 * 床板面、床尾那头落在床架上滑，设计稿 §7、§9，站上案例页 FIG.05 的画法）→ 背 back°（背板绕髋线抬起）
 * → 翻 tip°（往 side 那边：side 那侧的侧板不动，三角板和另一侧的侧板绕 side 那条斜线抬起）。
 * 髋与翻身的转轴都取在床垫顶面（本稿的设定，见设计稿 §5、§10）。
 * 2026-12-06 更正：此前 xf 把小腿板当成座板的一部分，腿一抬床尾整个翘起来，和背板成 V，不是设计的动作。
 */

export type V3 = [number, number, number];
export type V2 = [number, number];
export type PieceKey = 'T' | 'Pp' | 'Pm' | 'B' | 'seat' | 'leg';
export interface BedPose {
  /** 背板抬起的角度（°） */
  back?: number;
  /** 座板（大腿那一段）绕髋线抬起的角度（°）；膝往上拱，小腿板落回床架 */
  knee?: number;
  /** 翻身的角度（°） */
  tip?: number;
  /** 往哪边翻：+1 = 往 +X（人的右手边），−1 = 往 −X */
  side: 1 | -1;
}

export const W = 1200; // 床宽（建议值）
export const HALF = W / 2;
export const HIP = BED.fold; // 935
export const KNEE = BED.knee; // 1334
export const LEN = BED.length; // 2000
export const T_MAT = BED.thick; // 220 床垫
export const C_LAYER = 50; // 上面连续的舒适层厚（40–60 取中）
export const A_HEAD = 340; // 斜线在床头端离中线多远
export const Z_TIP = T_MAT; // 翻身的转轴：在床垫顶面上，沿斜线
export const Z_HIP = T_MAT; // 背板的转轴：画图取床垫顶面（定下的是「顶面到髋关节之间」）
/**
 * 床架机构设计选定的转轴高度（2026-12-10，项目三_床架机构设计.md 做法一）：高出床板面 195，在床垫上面 50 的连续层里，
 * 床垫底面在髋处开横槽。实验 3-1 的默认档、案例页项目三的两张图都按它画；Z_HIP 仍是函数缺省，出图脚本与守门不变。
 */
export const Z_PIVOT = 195;
/** 骨盆外缘离中线（方案：斜线从这里出发） */
export const PELVIS_EDGE = 180;
/** 起身动作停在哪（设计稿 §7）：腿 10° → 背 30° → 翻 20° */
export const GETUP = { knee: 10, back: 30, tip: 20 } as const;

export const pt = (k: string): V3 => {
  const p = BODY_POINTS.find((q) => q.key === k);
  if (!p) throw new Error(`backrest: 人体点 ${k} 不存在`);
  return p.at;
};

export const deg = (d: number) => (d * Math.PI) / 180;
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: V3): V3 => mul(a, 1 / Math.hypot(...a));

/** 绕过 a、方向 u 的轴转 ang（右手） */
export function rot(p: V3, a: V3, u: V3, ang: number): V3 {
  const v = sub(p, a);
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const r = add(add(mul(v, c), mul(cross(u, v), s)), mul(u, dot(u, v) * (1 - c)));
  return add(a, r);
}

/** 出口在 side 那边时转的那条斜线：从远侧髋 (−side·bHip, 935) 到近侧床头端 (side·A_HEAD, 0)；返回它在 y 处的 x */
export const lineX = (y: number, side: number, bHip: number) => side * (-bHip + (A_HEAD + bHip) * (HIP - y) / HIP);
/** 两条斜线的交点 y（bHip = 0 时就是髋线） */
export const yCross = (bHip: number) => (bHip ? HIP - (bHip * HIP) / (A_HEAD + bHip) : HIP);

/** 各块的平面轮廓（床板坐标 x, y） */
export function pieces(bHip: number): Partial<Record<PieceKey, V2[]>> {
  const yc = yCross(bHip);
  const o: Partial<Record<PieceKey, V2[]>> = {
    T: [[0, yc], [-A_HEAD, 0], [A_HEAD, 0]], // 床头那块三角板（第一版是唯一的三角板）
    Pp: [[0, yc], [A_HEAD, 0], [HALF, 0], [HALF, HIP], ...(bHip ? [[bHip, HIP] as V2] : [])], // +X 那侧的侧板
    Pm: [[0, yc], ...(bHip ? [[-bHip, HIP] as V2] : []), [-HALF, HIP], [-HALF, 0], [-A_HEAD, 0]],
    seat: [[-HALF, HIP], [HALF, HIP], [HALF, KNEE], [-HALF, KNEE]],
  };
  if (bHip) o.B = [[0, yc], [bHip, HIP], [-bHip, HIP]]; // 骨盆下那块，不翻
  return o;
}

/** 转轴所在的高度默认取床垫顶面（本稿的设定）；Lab 3-1 可以改到床板面（zAxis = 0）比一比 */
export const tipAxis = (side: number, bHip: number, zAxis: number = Z_TIP) => ({ a: [-side * bHip, HIP, zAxis] as V3, u: norm([side * (A_HEAD + bHip), -HIP, 0]) });
/** 往 side 那边翻（side 那侧的侧板不动，三角板和另一侧的侧板绕 side 那条斜线抬起）：选转向让三角板质心升高 */
export function tipSign(side: number, bHip: number): 1 | -1 {
  const { a, u } = tipAxis(side, bHip);
  const c: V3 = [0, yCross(bHip) / 3, 0];
  return rot(c, a, u, 0.1)[2] > 0 ? 1 : -1;
}
export const moving = (piece: string, side: number) => piece === 'T' || (side > 0 ? piece === 'Pm' : piece === 'Pp');

/** 床板坐标里的一点，按状态变到世界（仍以床板面为 Z=0，Y 不变方向） */
export function xf(p: V3, piece: string, st: BedPose, bHip: number, zAxis: number = Z_HIP): V3 {
  let q = p;
  if (piece === 'leg') return legXf(p, st, bHip, zAxis);
  if (piece === 'seat') {
    if (st.knee) q = rot(q, [0, HIP, zAxis], [1, 0, 0], deg(st.knee)); // 绕 X 正向：Y>HIP 的点抬起
    return q;
  }
  if (st.tip && moving(piece, st.side)) {
    const { a, u } = tipAxis(st.side, bHip, zAxis);
    q = rot(q, a, u, tipSign(st.side, bHip) * deg(st.tip));
  }
  if (st.back) q = rot(q, [0, HIP, zAxis], [1, 0, 0], -deg(st.back)); // Y<HIP 的点抬起
  return q;
}

/** 小腿板：床板面这一层是刚体——在膝处和座板铰在床板面，床尾那头落在床架上（z = 0），随膝抬起沿床架滑。
 *  床垫顶面（z > 0）在膝处和座板那块连着：顶面从座板在膝处的顶边，到床尾渐渐过渡回小腿板自己的顶面
 *  （膝那道是峰折，底面不切，设计稿 §9；顶面这样画是示意，不算泡沫怎么被拉长）。 */
export function legXf(p: V3, st: BedPose, bHip: number, zAxis: number = Z_HIP): V3 {
  const K = xf([p[0], KNEE, 0], 'seat', st, bHip, zAxis); // 膝处的铰（床板面）
  const L = LEN - KNEE;
  const s = Math.max(-1, Math.min(1, K[2] / L)); // 小腿板往床尾斜下的角的正弦
  const c = Math.sqrt(1 - s * s);
  const rigid = (y: number, z: number): V3 => {
    const dy = y - KNEE;
    return [p[0], K[1] + dy * c + z * s, K[2] - dy * s + z * c];
  };
  const q = rigid(p[1], p[2]);
  if (p[2] <= 0) return q;
  const seatTop = xf([p[0], KNEE, T_MAT], 'seat', st, bHip, zAxis);
  const own = rigid(KNEE, T_MAT);
  const u = Math.max(0, Math.min(1, (p[1] - KNEE) / L));
  const w = (1 - u) * Math.min(1, p[2] / T_MAT);
  return [q[0], q[1] + (seatTop[1] - own[1]) * w, q[2] + (seatTop[2] - own[2]) * w];
}

/** 背板这一侧、紧贴髋线的床垫顶面，翻身后比座板顶面高多少（只看翻身，背与腿都放平） */
export function hipStep(x: number, st: BedPose, bHip: number, zAxis: number = T_MAT): number {
  const y = HIP - 0.5;
  if (!(x < lineX(y, st.side, bHip) * 1)) return 0;
  return xf([x, y, T_MAT], 'T', { ...st, back: 0, knee: 0 }, bHip, zAxis)[2] - T_MAT;
}

/** 凸多边形 clip（逆时针或顺时针都行）裁 subject */
export function clipPoly(subject: V2[], clip: V2[]): V2[] {
  let area = 0;
  for (let i = 0; i < clip.length; i++) { const a = clip[i]; const b = clip[(i + 1) % clip.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const sg = Math.sign(area);
  let out = subject;
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i];
    const b = clip[(i + 1) % clip.length];
    const side = (p: V2) => sg * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
    const inp = out;
    out = [];
    for (let j = 0; j < inp.length; j++) {
      const p = inp[j];
      const q = inp[(j + 1) % inp.length];
      const sp = side(p);
      const sq = side(q);
      if (sp >= 0) out.push(p);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
  }
  return out;
}

/** 仰卧的人（中间那个参照人体）的平面轮廓：躯干连两腿一块、头一个椭圆、两臂各一条带（示意） */
export function bodyPolys(): V2[][] {
  const top = pt('top')[1];
  const ank = pt('ankle')[1];
  const sole = pt('sole')[1];
  const half: V2[] = [
    [0, 1085], [20, 1150], [30, KNEE], [25, 1600], [22, sole], [88, sole], [72, ank], [82, 1600], [115, KNEE], [150, 1150], [178, 985],
    [180, 900], [160, 800], [140, 700], [165, 620], [200, 520], [208, 450], [185, 405], [55, 388], [50, 352],
  ];
  const out: V2[][] = [[...half, ...half.slice(1).reverse().map(([x, yy]) => [-x, yy] as V2)]];
  const head: V2[] = [];
  for (let i = 0; i < 36; i++) { const a = (i / 36) * 2 * Math.PI; head.push([115 * Math.cos(a), top + 115 + 80 * Math.sin(a)]); }
  out.push(head);
  for (const sd of [1, -1]) {
    // 手臂：折线加宽 70 成一条带
    const line: V2[] = [[sd * 236, 470], [sd * 250, 760], [sd * 246, 1010]];
    const l: V2[] = [];
    const r: V2[] = [];
    line.forEach((p, i) => {
      const a = line[Math.max(0, i - 1)];
      const b = line[Math.min(line.length - 1, i + 1)];
      const t = [b[0] - a[0], b[1] - a[1]];
      const n = Math.hypot(t[0], t[1]);
      const nx = -t[1] / n * 35;
      const ny = t[0] / n * 35;
      l.push([p[0] + nx, p[1] + ny]);
      r.push([p[0] - nx, p[1] - ny]);
    });
    out.push([...l, ...r.reverse()]);
  }
  return out;
}

// ───────────────────────── 座板远侧切成板条（设计稿 §13.2，12-06 作者提） ─────────────────────────

/**
 * 板条的几何。只对「斜线从骨盆外缘出发」（bHip > 0）、往 +X 翻有意义（往 −X 翻按 x 取镜像）。
 * 各量都在**座板坐标**里：横（x）、往脚（从髋线量起）、高（从座板顶面量起）。
 * 切线按设计姿态（背 30°、腿 10°、翻 20°）定：第一刀顺着背板块盖过来的那条边，往膝依次转成横的。
 */
export function slatGeom(bHip: number, n = 6, design: BedPose = { back: GETUP.back, knee: GETUP.knee, tip: GETUP.tip, side: 1 }, zAxis: number = T_MAT) {
  const st = design;
  const n0 = xf([0, 0, 0], 'seat', st, bHip, zAxis);
  const lv = sub(xf([1, 0, 0], 'seat', st, bHip, zAxis), n0);
  const tv = sub(xf([0, 1, 0], 'seat', st, bHip, zAxis), n0);
  const uv = sub(xf([0, 0, 1], 'seat', st, bHip, zAxis), n0);
  const S0 = xf([0, HIP, zAxis], 'seat', st, bHip, zAxis);
  const toSeat = (p: V3): V3 => { const d = sub(p, S0); return [dot(d, lv), dot(d, tv), dot(d, uv)]; };
  const a0 = toSeat(xf([-HALF, HIP, zAxis], 'Pm', st, bHip, zAxis)); // 背板块远侧髋角（转轴那一层）：[横, 往脚, 高]
  const L0 = KNEE - HIP;
  const F = a0[1];
  const Hh = a0[2];
  const lat = a0[0] + HALF;
  // 第 j 刀（j = 0 是背板盖过来的那条边，j = n 是膝线）：在骨盆外缘处离髋线 L0(1 − c)，在远侧床边离髋线 L0 − (L0 − F)c，c = 1 − j/n
  const cut = (j: number) => { const c = 1 - j / n; return { c, near: L0 * (1 - c), far: L0 - (L0 - F) * c }; };
  const height = (k: number) => Hh * (1 - (k - 1) / n); // 第 k 根板条（k = 1 挨着背板）远端抬多高
  const surplus = (X: number) => L0 - X - Math.hypot(L0 - F, Hh - X, lat); // 髋处留一个高 X 的台阶、其余是直坡时，上面那层多出多少
  return { st, n, bHip, zAxis, toSeat, a0, L0, F, Hh, cut, height, surplus };
}
export type SlatGeom = ReturnType<typeof slatGeom>;

/**
 * 某个姿态下：背板远侧角在哪（座板坐标），直杆的高，各板条转多少。
 * 直杆（示意，作者没定）：在远侧床边外面，膝那头一个固定支点，过背板角——背板角上一根销插在杆的长槽里带着杆转；
 * 各板条远端搭在杆上，所以各级永远等差。pose.side 恒按 +1 算（往 −X 翻由调用方取镜像）。
 */
export function slatState(pose: Omit<BedPose, 'side'> & { side?: BedPose['side'] }, G: SlatGeom) {
  const st: BedPose = { back: pose.back ?? 0, knee: pose.knee ?? 0, tip: pose.tip ?? 0, side: 1 };
  // toSeat 只认设计姿态的座板；座板只随腿转，所以腿角不同的姿态要用这一刻的座板重新量
  const S0 = xf([0, HIP, G.zAxis], 'seat', st, G.bHip, G.zAxis);
  const n0 = xf([0, 0, 0], 'seat', st, G.bHip, G.zAxis);
  const lv = sub(xf([1, 0, 0], 'seat', st, G.bHip, G.zAxis), n0);
  const tv = sub(xf([0, 1, 0], 'seat', st, G.bHip, G.zAxis), n0);
  const uv = sub(xf([0, 0, 1], 'seat', st, G.bHip, G.zAxis), n0);
  const d = sub(xf([-HALF, HIP, G.zAxis], 'Pm', st, G.bHip, G.zAxis), S0);
  const a: V3 = [dot(d, lv), dot(d, tv), dot(d, uv)];
  const lift = a[2] > 1e-9 && G.L0 - a[1] > 1e-6;
  const barTop = (fwd: number) => (lift ? (a[2] * (G.L0 - fwd)) / (G.L0 - a[1]) : 0);
  const R = HALF - G.bHip;
  const ang: number[] = [];
  for (let k = 1; k <= G.n; k++) ang.push(Math.asin(Math.min(1, Math.max(0, barTop(G.cut(k - 1).far)) / R)));
  return { st, a, barTop, ang, alpha: lift ? Math.atan2(a[2], G.L0 - a[1]) : 0 };
}
export type SlatState = ReturnType<typeof slatState>;

/** 座板坐标里的一点（x, y, z = 床板平面坐标）→ 世界 */
export const seatPt = (p: V3, st: BedPose, bHip: number, zAxis: number = T_MAT) => xf(p, 'seat', st, bHip, zAxis);

/** 板条上的一点：先绕骨盆外缘那条纵线（x = −bHip，z = 转轴那一层）转 th，再随座板 */
export function slatPt(p: V3, th: number, st: BedPose, bHip: number, zAxis: number = T_MAT): V3 {
  const u = -bHip - p[0];
  const w = p[2] - zAxis;
  return seatPt([-bHip - (u * Math.cos(th) - w * Math.sin(th)), p[1], zAxis + u * Math.sin(th) + w * Math.cos(th)], st, bHip, zAxis);
}

/** 第 k 根板条（1 起）的平面轮廓（座板坐标，往 +X 翻时在 −X 那侧） */
export function slatPoly(G: SlatGeom, k: number): V2[] {
  const c0 = G.cut(k - 1);
  const c1 = G.cut(k);
  return [[-G.bHip, HIP + c0.near], [-G.bHip, HIP + c1.near], [-HALF, HIP + c1.far], [-HALF, HIP + c0.far]];
}

// ───────────────────────── 整张床分成哪几块板、各块怎么动（Lab 3-1 与守门共用） ─────────────────────────

/** 平面上的一块床板：role 决定它怎么动 */
export interface BedPiece {
  key: string;
  role: 'tip' | 'back' | 'seat' | 'leg' | 'slat';
  poly: V2[];
  /** 第几根板条（1 起） */
  slat?: number;
  /** 这块板带不带床垫。座板远侧髋线到第一刀之间那块三角不抬（设计稿 §13.3），床垫不跟它，由旁边的板带过去 */
  carries: boolean;
}

/** 一种切法的全部平面块；按往 +X 翻算，往 −X 翻时整体取镜像。G 给了就把座板两侧切成板条 */
export function bedPieces(bHip: number, G: SlatGeom | null): BedPiece[] {
  const P = pieces(bHip);
  const out: BedPiece[] = [];
  for (const k of ['T', 'Pm', 'Pp', 'B'] as const) {
    const poly = P[k];
    if (poly) out.push({ key: k, role: moving(k, 1) ? 'tip' : 'back', poly, carries: true });
  }
  if (G) {
    const b = bHip;
    out.push({ key: 'seat', role: 'seat', poly: [[-b, HIP], [b, HIP], [b, KNEE], [-b, KNEE]], carries: true });
    for (const sd of [-1, 1]) {
      // sd = −1：远侧（跟着翻）；+1：近侧，同样切开、这次不动（往另一边翻时用）
      const mir = (poly: V2[]): V2[] => (sd < 0 ? poly : poly.map(([x, y]) => [-x, y] as V2).reverse());
      out.push({ key: `lip${sd}`, role: 'seat', poly: mir([[-HALF, HIP], [-b, HIP], [-HALF, HIP + G.F]]), carries: sd > 0 });
      for (let k = 1; k <= G.n; k++) out.push({ key: `s${sd}${k}`, role: sd < 0 ? 'slat' : 'seat', poly: mir(slatPoly(G, k)), slat: k, carries: true });
    }
  } else {
    out.push({ key: 'seat', role: 'seat', poly: [[-HALF, HIP], [HALF, HIP], [HALF, KNEE], [-HALF, KNEE]], carries: true });
  }
  out.push({ key: 'leg', role: 'leg', poly: [[-HALF, KNEE], [HALF, KNEE], [HALF, LEN], [-HALF, LEN]], carries: true });
  return out;
}

/** 这块板上的点（床板坐标）在这个姿态下去到哪。S = 这一刻板条的状态（没切板条时可以不给） */
export function pieceMap(pc: BedPiece, st: BedPose, bHip: number, zAxis: number, S: SlatState | null): (p: V3) => V3 {
  if (pc.role === 'slat' && S) { const th = S.ang[(pc.slat ?? 1) - 1]; return (p) => slatPt(p, th, st, bHip, zAxis); }
  if (pc.role === 'seat' || pc.role === 'slat') return (p) => xf(p, 'seat', st, bHip, zAxis);
  if (pc.role === 'leg') return (p) => xf(p, 'leg', st, bHip, zAxis);
  return (p) => xf(p, pc.key, st, bHip, zAxis);
}
