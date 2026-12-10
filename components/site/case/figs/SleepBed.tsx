import type { ReactNode } from 'react';
import { BED } from '../../../../src/lib/site/case-sleep';
import { Z_PIVOT } from '../../../../src/lib/sleep/backrest';

/**
 * 项目三 · 床和人的侧立面（2026-12-07 重画，项目三各图共用这一份）。
 * 坐标是毫米：x 从床垫床头端往床尾，z 从地面往上。画的是位置关系，形还在作者的模型里。
 *
 * 床：床垫 2000 × 220、床面高 450、床头与灯的高度取 case-sleep.ts 的 BED。床垫分两层，上层 50 连续，下层在髋部切开。
 * 抬起时背板和大腿那段都绕髋那条线转，转轴高出床板 195、在上层的厚度里（2026-12-10 床架设计选定的做法一，
 * src/lib/sleep/backrest.ts 的 Z_PIVOT，与实验 3-1 的默认档相同）：上表面只被挤短十几毫米，背板整块退向床头，下层的切口张开。膝处往上拱，小腿那段的床尾落回床架。
 *
 * 人：中间那个参照人体（身高 1668）的侧面轮廓。关节间距照《折线位置表》，厚度取 GB/T 10000 中位数附近，是示意。
 * 头颈、躯干、大腿、小腿、足五段各带自己的轮廓点，按姿势接成一条闭合曲线。
 */
export type P = [number, number];

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const r0 = Math.round;
const add = (p: P, d: P, k: number): P => [p[0] + d[0] * k, p[1] + d[1] * k];
const rot = (p: P, o: P, a: number): P => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [o[0] + (p[0] - o[0]) * c - (p[1] - o[1]) * s, o[1] + (p[0] - o[0]) * s + (p[1] - o[1]) * c];
};
/** 直线 ab 与 cd 的交点；平行时取两端的中点 */
const meet = (a: P, b: P, c: P, d: P): P => {
  const r: P = [b[0] - a[0], b[1] - a[1]];
  const s: P = [d[0] - c[0], d[1] - c[1]];
  const det = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(det) < 1e-3) return [(b[0] + d[0]) / 2, (b[1] + d[1]) / 2];
  return add(a, r, ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / det);
};
const xy = (p: P) => `${r0(p[0])} ${r0(p[1])}`;
export const poly = (pts: P[], closed = true) => `M${pts.map(xy).join('L')}${closed ? 'z' : ''}`;
export const box = (x: number, z: number, w: number, h: number) => `M${x} ${z}h${w}v${h}h${-w}z`;

/** 过一串点的光滑闭合曲线（三次贝塞尔，相对坐标、取整到毫米）。切线按相邻两段的长短加权，点疏密不匀也不鼓包。
    base = 首尾之间用直线收口 */
export function smooth(pts: P[], base = false): string {
  const n = pts.length;
  const at = (i: number) => pts[(i + n) % n];
  const tan = pts.map((p, i): P => {
    const a = base && i === 0 ? p : at(i - 1);
    const b = base && i === n - 1 ? p : at(i + 1);
    const la = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1;
    const lb = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    const x = ((p[0] - a[0]) / la) * lb + ((b[0] - p[0]) / lb) * la;
    const y = ((p[1] - a[1]) / la) * lb + ((b[1] - p[1]) / lb) * la;
    const l = Math.hypot(x, y) || 1;
    return [x / l, y / l];
  });
  let cx = r0(pts[0][0]);
  let cy = r0(pts[0][1]);
  let d = `M${cx} ${cy}c`;
  for (let i = 0; i < (base ? n - 1 : n); i++) {
    const p = at(i);
    const q = at(i + 1);
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) / 3;
    const t = tan[i];
    const u = tan[(i + 1) % n];
    const ex = r0(q[0]);
    const ey = r0(q[1]);
    d += `${i ? ' ' : ''}${[p[0] + t[0] * l - cx, p[1] + t[1] * l - cy, q[0] - u[0] * l - cx, q[1] - u[1] * l - cy, ex - cx, ey - cy].map(r0).join(' ')}`;
    cx = ex;
    cy = ey;
  }
  return `${d.replace(/ -/g, '-')}z`;
}

/* ───────────── 床 ───────────── */

const TOP = BED.top; // 床垫顶面 450
const BOT = TOP - BED.thick; // 床垫底面 = 床板面 230
export const UPPER = 50; // 上层厚（backrest.ts 的 C_LAYER）
const HIP: P = [BED.fold, BOT + Z_PIVOT]; // 转轴：髋那条线，高出床板 195（床垫顶面往下 25，在上层里）
const LEN = BED.length;
const ARC = 120; // 上层在髋处弯成一段弧，两端各离髋线这么远
const KARC = 110; // 膝处同样
export const BOARD = 25;
export const PANEL_X = -52; // 床头灯发光面

/** 床在某个姿态下的几何：back = 背板抬起的角度，knee = 大腿那段抬起的角度。on* 把平放时的 (x, z) 变到转过以后 */
export function bedShape(back: number, knee: number) {
  const b = rad(back);
  const k = rad(knee);
  const onBack = (x: number, z: number): P => rot([x, z], HIP, -b);
  const onThigh = (x: number, z: number): P => rot([x, z], HIP, k);
  // 小腿那段：膝处与大腿板铰在床板面，床尾那头落在床架上
  const K = onThigh(BED.knee, BOT);
  const f = Math.asin(Math.max(-1, Math.min(1, (K[1] - BOT) / (LEN - BED.knee))));
  const onLeg = (x: number, z: number): P => rot([K[0] + x - BED.knee, K[1] + z - BOT], K, -f);
  /** 沿床长的一道面（高 z）：床头端 a，髋处的弧 h1 hc h2，膝处的弧 k1 kt k2，床尾端 e */
  const surface = (z: number) => {
    const a = onBack(0, z);
    const h1 = onBack(BED.fold - ARC, z);
    const h2 = onThigh(BED.fold + ARC, z);
    const kt = meet(h2, onThigh(BED.knee, z), onLeg(BED.knee, z), onLeg(LEN, z));
    const k1 = add(kt, [Math.cos(k), Math.sin(k)], -KARC);
    const k2 = add(kt, [Math.cos(f), -Math.sin(f)], KARC);
    return { a, h1, hc: z === HIP[1] ? HIP : meet(a, h1, k1, h2), h2, k1, kt, k2, e: onLeg(LEN, z) };
  };
  return { back, knee, b, k, f, K, onBack, onThigh, onLeg, surface };
}
export type BedShape = ReturnType<typeof bedShape>;
export const FLAT = bedShape(0, 0);

/** 上层：从头到脚一整块 */
export function upperPath(s: BedShape): string {
  const t = s.surface(TOP);
  const u = s.surface(TOP - UPPER);
  return (
    `M${xy(t.a)}L${xy(t.h1)}Q${xy(t.hc)} ${xy(t.h2)}L${xy(t.k1)}Q${xy(t.kt)} ${xy(t.k2)}L${xy(t.e)}` +
    `L${xy(u.e)}L${xy(u.k2)}Q${xy(u.kt)} ${xy(u.k1)}L${xy(u.h2)}Q${xy(u.hc)} ${xy(u.h1)}L${xy(u.a)}z`
  );
}
/** 下层：背后一块、腿下一块，中间是髋部的切口 */
export function lowerPaths(s: BedShape): [string, string] {
  const z = TOP - UPPER;
  const u = s.surface(z);
  return [
    poly([s.onBack(0, z), s.onBack(BED.fold, z), s.onBack(BED.fold, BOT), s.onBack(0, BOT)]),
    `M${xy(s.onThigh(BED.fold, z))}L${xy(u.k1)}Q${xy(u.kt)} ${xy(u.k2)}L${xy(u.e)}L${xy(s.onLeg(LEN, BOT))}L${xy(s.K)}L${xy(s.onThigh(BED.fold, BOT))}z`,
  ];
}
/** 张开的切口：上层底面以下、两块下层之间 */
export function gapPath(s: BedShape): string {
  const z = TOP - UPPER;
  const u = s.surface(z);
  return `M${xy(u.h1)}Q${xy(u.hc)} ${xy(u.h2)}L${xy(s.onThigh(BED.fold, z))}L${xy(s.onThigh(BED.fold, BOT))}L${xy(s.onBack(BED.fold, BOT))}L${xy(s.onBack(BED.fold, z))}z`;
}
/** 三块床板：背板、大腿下、小腿下 */
export function boardPaths(s: BedShape): [string, string, string] {
  const b = BOT - BOARD;
  const quad = (f: (x: number, z: number) => P, x0: number, x1: number) => poly([f(x0, BOT), f(x1, BOT), f(x1, b), f(x0, b)]);
  return [quad(s.onBack, 0, BED.fold - 5), quad(s.onThigh, BED.fold + 5, BED.knee - 4), quad(s.onLeg, BED.knee + 4, LEN)];
}
/** 整个床垫的外轮廓（画另一个位置的虚线用） */
export function outlinePath(s: BedShape): string {
  const t = s.surface(TOP);
  return `M${xy(s.onBack(BED.fold, BOT))}L${xy(s.onBack(0, BOT))}L${xy(t.a)}L${xy(t.h1)}Q${xy(t.hc)} ${xy(t.h2)}L${xy(t.k1)}Q${xy(t.kt)} ${xy(t.k2)}L${xy(t.e)}L${xy(s.onLeg(LEN, BOT))}L${xy(s.K)}L${xy(s.onThigh(BED.fold, BOT))}`;
}

/* ───────────── 人 ───────────── */

/** 一段肢体的局部坐标：u 沿肢体、v 朝身体前面。turn = 1 躯干与头（从下往上量），−1 四肢（从上往下量） */
const limb = (o: P, a: number, turn: 1 | -1) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return (u: number, v: number): P => [o[0] + u * c + turn * v * s, o[1] + u * s - turn * v * c];
};

/** 体型：躯干与头按比例放缩，大腿、小腿给毫米，厚度按比例 */
export type BodySize = { trunk: number; thigh: number; shank: number; depth: number };
const MID_BODY: BodySize = { trunk: 1, thigh: 399, shank: 387, depth: 1 };

export type Pose = {
  hip: P;
  /** 各段的朝向，度，从 +x 逆时针量：躯干指向头，其余指向肢端 */
  trunk: number;
  /** 头颈往前低的角度 */
  neck: number;
  thigh: number;
  shank: number;
  /** 足背绷直的角度，0 = 足与小腿垂直 */
  foot: number;
  arm: [number, number, number];
  /** 臀到髋关节的距离；躺着时取到床面为止，背也按床面压平 */
  seat?: number;
  size?: BodySize;
};

const SEAT = 97; // 仰卧时髋关节高出床面
const LEG_UP = 66; // 膝、踝高出床面

/* 轮廓点（毫米，中间参照人体）。头：u 从颈椎点量；躯干：u 从髋关节往头量；大腿、小腿、足各从近端关节量 */
const FACE: P[] = [[232, 0], [228, 40], [211, 73], [184, 91], [154, 97], [133, 93], [120, 95], [103, 106], [85, 119], [77, 111], [72, 102], [60, 104], [49, 103], [38, 96], [24, 98], [10, 91], [0, 74]];
const NAPE: P[] = [[26, -58], [52, -63], [79, -78], [110, -93], [146, -97], [182, -88], [212, -62]];
const CHEST: P[] = [[516, 50], [488, 66], [462, 88], [426, 107], [382, 116], [332, 111], [276, 99], [216, 92], [158, 95], [104, 98]];
const BACK: P[] = [[62, -99], [112, -82], [162, -73], [222, -76], [290, -90], [360, -103], [430, -107], [490, -98], [538, -79], [573, -62]];
const THIGH_F: P[] = [[96, 93], [160, 88], [230, 79], [300, 70], [362, 64]];
const THIGH_B: P[] = [[366, -53], [310, -60], [236, -70], [160, -80], [84, -92]];
const SHIN: P[] = [[-4, 66], [30, 58], [74, 52], [140, 49], [214, 44], [286, 38], [344, 36]];
const CALF: P[] = [[340, -36], [286, -40], [224, -52], [164, -64], [112, -66], [62, -60], [14, -54]];
const FOOT: P[] = [[0, 44], [18, 70], [34, 112], [43, 150], [48, 174], [56, 186], [65, 180], [67, 150], [64, 92], [67, 24], [67, -26], [58, -50], [36, -59], [8, -48]];

const footAt = (ankle: P, shank: number, foot: number, k: number) => {
  const A = limb(ankle, rad(shank), -1);
  const c = Math.cos(rad(foot));
  const s = Math.sin(rad(foot));
  return ([u, v]: P) => A((u * c + v * s) * k, (v * c - u * s) * k);
};
const headAt = (p: Pose, z: BodySize) => {
  const C7 = limb(p.hip, rad(p.trunk), 1)(573 * z.trunk, -30 * z.depth);
  const H = limb(C7, rad(p.trunk - p.neck), 1);
  return (u: number, v: number) => H(u * z.trunk, (v + 30) * z.depth);
};

/** 整个人（不含手臂）的闭合轮廓 */
export function bodyPath(p: Pose): string {
  const z = p.size ?? MID_BODY;
  const { trunk: kt, depth: kd } = z;
  const T = limb(p.hip, rad(p.trunk), 1);
  const H = headAt(p, z);
  const G = limb(p.hip, rad(p.thigh), -1);
  const S = limb(G(z.thigh, 0), rad(p.shank), -1);
  const foot = footAt(S(z.shank, 0), p.shank, p.foot, kd);
  const gl = z.thigh / 399;
  const sl = z.shank / 387;
  // 喉：头和躯干两边各取一点的中间，低头时不打折
  const t1 = H(-4, 58);
  const t2 = T(546 * kt, 46 * kd);
  // 臀：背面和大腿后面两个方向的中间取一点，髋屈起来也是圆的
  const nb = T(0, -1);
  const nt = G(0, -1);
  const m: P = [nb[0] + nt[0] - 2 * p.hip[0], nb[1] + nt[1] - 2 * p.hip[1]];
  const ml = Math.hypot(m[0], m[1]) || 1;
  return smooth([
    ...FACE.map(([u, v]) => H(u, v)),
    [(t1[0] + t2[0]) / 2, (t1[1] + t2[1]) / 2],
    ...CHEST.map(([u, v]) => T(u * kt, v * kd)),
    ...THIGH_F.map(([u, v]) => G(u * gl, v * kd)),
    ...SHIN.map(([u, v]) => S(u * sl, v * kd)),
    ...FOOT.map(foot),
    ...CALF.map(([u, v]) => S(u * sl, v * kd)),
    ...THIGH_B.map(([u, v]) => G(u * gl, v * kd)),
    add(p.hip, [m[0] / ml, m[1] / ml], p.seat ?? 109 * kd),
    ...BACK.map(([u, v]) => T(u * kt, (p.seat === undefined ? v : Math.max(v, -SEAT)) * kd)),
    ...NAPE.map(([u, v]) => H(u, v)),
  ]);
}

/** 手臂连手：上臂 288、前臂 226、手 172，半宽逐点给 */
export function armPath(p: Pose): string {
  const { trunk: l, depth: k } = p.size ?? MID_BODY;
  const [a, b, c] = p.arm.map(rad);
  const U = limb(limb(p.hip, rad(p.trunk), 1)(476 * l, -10 * k), a, -1);
  const F = limb(U(288 * l, 0), b, -1);
  const D = limb(F(226 * l, 0), c, -1);
  // 肘弯得多时，内侧两条边按交点收短
  const bend = Math.abs(p.arm[1] - p.arm[0]);
  const e = bend > 24 ? 37 * Math.tan(rad(bend) / 2) + 12 : 0;
  const u = ([x, y]: P) => U(x * l, y * k);
  const f = ([x, y]: P) => F(x * l, y * k);
  const d = ([x, y]: P) => D(x * l, y * k);
  return smooth([
    ...([[-48, 0], [-34, 34], [10, 50], [90, 46], [e ? Math.min(190, 260 - e) : 190, 39], [e ? 288 - e : 262, 37]] as P[]).map(u),
    ...([[e || 34, 37], [e ? Math.max(110, e + 48) : 110, 33], [196, 24]] as P[]).map(f),
    ...([[14, 25], [52, 32], [104, 28], [152, 18], [172, 2], [160, -14], [104, -26], [50, -28], [8, -24]] as P[]).map(d),
    ...([[150, -29], [60, -38], [4, -40]] as P[]).map(f),
    ...([[250, -40], [160, -43], [70, -46], [0, -44], [-34, -32]] as P[]).map(u),
  ]);
}

/** 走路时远侧的一条腿 */
export function farLegPath(p: Pose, q: { thigh: number; shank: number; foot: number }): string {
  const G = limb(p.hip, rad(q.thigh), -1);
  const S = limb(G(399, 0), rad(q.shank), -1);
  return smooth([
    G(0, 90),
    ...THIGH_F.map(([u, v]) => G(u, v)),
    ...SHIN.map(([u, v]) => S(u, v)),
    ...FOOT.map(footAt(S(387, 0), q.shank, q.foot, 1)),
    ...CALF.map(([u, v]) => S(u, v)),
    ...THIGH_B.map(([u, v]) => G(u, v)),
    G(0, -90),
  ]);
}

/** 眼睛的位置；头的中心 */
export const eyeAt = (p: Pose): P => headAt(p, p.size ?? MID_BODY)(118, 88);
export const headCentre = (p: Pose): P => headAt(p, p.size ?? MID_BODY)(118, 0);
/** 闭着的眼：一小段弧 */
const eyelid = (p: Pose) => {
  const H = headAt(p, p.size ?? MID_BODY);
  return `M${xy(H(126, 70))}Q${xy(H(112, 70))} ${xy(H(112, 88))}`;
};

/** 躺着或靠着：人贴着这一刻的床面 */
export function bedPose(s: BedShape, opt: { neck?: number; size?: BodySize } = {}): Pose {
  const z = opt.size ?? MID_BODY;
  const h = SEAT * z.depth;
  const up = LEG_UP * z.depth;
  const half = (s.b + s.k) / 2;
  const away = (h + TOP - HIP[1]) / Math.cos(half); // 髋离床面 h，转轴在床面下 TOP − HIP[1]
  const hip = add(HIP, [Math.sin((s.b - s.k) / 2), Math.cos((s.b - s.k) / 2)], away);
  // 膝离大腿那段床面 up，踝离小腿那段床面 up
  const thigh = s.k - Math.asin((h - up) / z.thigh);
  const knee = add(hip, [Math.cos(thigh), Math.sin(thigh)], z.thigh);
  const o = s.onLeg(BED.knee, TOP);
  const kh = (knee[0] - o[0]) * Math.sin(s.f) + (knee[1] - o[1]) * Math.cos(s.f);
  const shank = -s.f - Math.asin(Math.max(-1, Math.min(1, (kh - up) / z.shank)));
  const raised = s.back > 14;
  return {
    hip,
    trunk: 180 - s.back,
    neck: opt.neck ?? (raised ? 16 + s.back * 0.3 : 18),
    thigh: deg(thigh),
    shank: deg(shank),
    foot: 24,
    arm: raised ? [-(s.back + 8), 2 + s.back * 0.06, -4] : [-8.6 - s.back, -1.5 - s.back * 0.4, -1],
    seat: away - (ARC / 2) * Math.sin(half) + 2,
    size: opt.size,
  };
}

/** 站着低头看手机 */
export const STAND: Pose = { hip: [1420, 853], trunk: 90, neck: 24, thigh: -89, shank: -91.5, foot: 0, arm: [-78, 20, 30] };
/** 往床尾方向走：近侧腿在前，远侧脚尖着地 */
export const WALK: Pose = { hip: [1420, 825], trunk: 87, neck: 4, thigh: -69, shank: -86, foot: -10, arm: [-106, -86, -84] };
const WALK_FAR = { thigh: -100, shank: -124, foot: -17 };

/* ───────────── 画 ───────────── */

/** 毫米坐标的一块画面：(x, y) = 床头端地面那一点在屏幕上的位置，k = 每毫米多少像素 */
export const Side = ({ x, y, k, children }: { x: number; y: number; k: number; children: ReactNode }) => (
  <g className="slb" transform={`translate(${x} ${y}) scale(${k} ${-k})`}>
    {children}
  </g>
);

export function Person({ pose, walk, eye }: { pose: Pose; walk?: boolean; eye?: boolean }) {
  return (
    <>
      {walk ? <path className="slb__p is-far" d={farLegPath(pose, WALK_FAR)} /> : null}
      <path className="slb__p" d={bodyPath(pose)} />
      {eye ? <path className="slb__f" d={eyelid(pose)} /> : null}
      <path className="slb__p is-in" d={armPath(pose)} />
    </>
  );
}

/** 床头、灯、床架、床腿。lit = 灯亮着 */
export function Frame({ lit }: { lit?: boolean }) {
  return (
    <>
      <path className="slb__s is-solid" d={box(-170, 0, 90, BED.headboardTop)} />
      <path className="slb__s" d={box(110, 0, 56, 110) + box(1834, 0, 56, 110) + box(0, 110, LEN, 85)} />
      <path className={lit ? 'slb__dot' : 'slb__s'} d={box(-80, BED.lamp[0], 28, BED.lamp[1] - BED.lamp[0])} />
    </>
  );
}

/** 床垫两层。gap = 切口涂色 */
export function Mattress({ s, gap, boards }: { s: BedShape; gap?: boolean; boards?: boolean }) {
  const [a, b] = lowerPaths(s);
  return (
    <>
      {boards ? <path className="slb__b" d={boardPaths(s).join('')} /> : null}
      {gap && s.back ? <path className="slb__gap" d={gapPath(s)} /> : null}
      <path className="slb__m" d={a + b} />
      <path className="slb__m" d={upperPath(s)} />
    </>
  );
}

/** 枕头：底面贴着床垫，跟着背板走，靠坐时竖起来一些 */
export function Pillow({ s }: { s: BedShape }) {
  const k = 1 + s.back / 70;
  const pts: P[] = [[40, 0], [18, 20], [16, 56], [42, 88], [84, 98], [126, 86], [170, 60], [240, 50], [316, 54], [366, 62], [400, 50], [414, 24], [398, 0]];
  return <path className="slb__m" d={smooth(pts.map(([x, z]) => s.onBack(x, TOP + z * k)), true)} />;
}

/** 灯光：平躺时从发光面照到眼睛的一束；背板抬起时挡在灯的前面，光从背板上方过去，画到 top 那么高 */
export function light(s: BedShape, pose: Pose, top: number): string {
  const [lo, hi] = [BED.lamp[0] + 6, BED.lamp[1] - 6];
  if (!s.back) return poly([[PANEL_X, hi], [PANEL_X, lo], eyeAt(pose)]);
  const c = s.onBack(0, TOP);
  return poly([[PANEL_X, lo], c, [c[0] + ((top - c[1]) * (c[0] - PANEL_X)) / (c[1] - lo), top], [PANEL_X, top]]);
}

/** 背板抬起后灯光在房间剖面里照到的范围。full = 看得到整个发光面，part = 只看得到发光面的上边一部分；wall = 照到对面墙上的最低处 */
export function spill(s: BedShape, ceiling: number, far: number): { full: string; part: string; wall: number } {
  const c = s.onBack(0, TOP);
  const at = (z: number) => (c[1] - z) / (c[0] - PANEL_X);
  const x = c[0] + (ceiling - c[1]) / at(BED.lamp[0]);
  const wall = c[1] + (far - c[0]) * at(BED.lamp[1]);
  return {
    full: poly([[PANEL_X, BED.lamp[0]], c, [x, ceiling], [PANEL_X, ceiling]]),
    part: poly([c, [x, ceiling], [far, ceiling], [far, wall]]),
    wall: r0(wall),
  };
}

/** 背板上的一个矩形，跟着背板走 */
export const onBoard = (s: BedShape, x: number, z: number, w: number, h: number): string => poly([s.onBack(x, z), s.onBack(x + w, z), s.onBack(x + w, z + h), s.onBack(x, z + h)]);
/** 触觉层：压在床垫下面的一条，与九件图里同一段 */
export const hapticStrip = (s: BedShape, h: number): string => onBoard(s, 330, 226, 570, h);
/** 振动：紧贴触觉层上面的一段折线，强振动幅度更大 */
export function buzz(s: BedShape, amp: number, strip: number, step = 40, x0 = 372, x1 = 852): string {
  const mid = 226 + strip + 12 + amp;
  const pts: P[] = [];
  for (let x = x0, i = 0; x <= x1; x += step, i++) pts.push(s.onBack(x, mid + (i % 2 ? amp : -amp)));
  return poly(pts, false);
}

/** 扬声器：枕头后面，跟着背板走，与九件图里同一处 */
export const speakerBox = (s: BedShape): string => onBoard(s, -44, BED.top, 32, 92);
export const speakerAt = (s: BedShape): P => s.onBack(-28, BED.top + 46);

/** 声音：以扬声器为圆心的几段弧 */
export function waves(c: P, rs: number[], a0: number, a1: number): string {
  const at = (r: number, a: number): P => [c[0] + r * Math.cos(rad(a)), c[1] + r * Math.sin(rad(a))];
  return rs.map((r) => `M${xy(at(r, a0))}A${r} ${r} 0 0 1 ${xy(at(r, a1))}`).join('');
}
