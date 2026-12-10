/**
 * 项目三 · 背板运动表的立体查看页（2026-12-10，作者看完 3-A2 的文字与平面图：「用 3 维模型给我看一下」）。
 *
 * 不进站上构建：build.mjs 把它连同站上的几何一起打成一个自包含的 HTML。
 * 几何一个数不改：床板各块怎么动 = src/lib/sleep/backrest.ts，床垫 = src/lib/sleep/mattress.ts，
 * 与 Lab 3-1、scripts/sleep-backrest/motion.mjs 同一份。画法照 components/lab/BackrestBench.tsx
 * （gl3d FlatRenderer + OrbitCamera 转盘，Z 朝上；渲染系里 x 取反）。
 *
 * 比 Lab 3-1 多的是运动表要看的几样：
 * - 转轴高度 h 可换（0 / 110 / 195 / 220 / 320）与运动表 §4 的三种做法；
 * - 按运动表 §2 的步序播放（可带到点前三小步，放平倒着走）；这一步在转的那几块板上项目色，其余压成灰；
 * - 沿中线剖开（留远侧那一半，翻身时抬起的就是它）；
 * - 髋线处两层的「对不上」：板面那一层两块板的髋边分开多少（琥珀），床垫顶面那一层两块板带着的点叠过去或分开多少（莲粉）——
 *   粘在板上时，这就是床垫底面要拉长、顶面要挤短的长度（运动表 §4）；
 * - 关键点从放平时走到现在的轨迹（背板床头端往床头板那边摆出去又回来、床尾端沿床架滑）。
 */
import type { Vec3 } from '../../../src/lib/linkage/solver3d';
import { OrbitCamera } from '../../../src/lib/linkage/camera3d';
import { FlatRenderer } from '../../../src/lib/linkage/gl3d';
import {
  A_HEAD, GETUP, HALF, HIP, KNEE, LEN, PELVIS_EDGE, T_MAT,
  bedPieces, bodyPolys, clipPoly, pieceMap, slatGeom, slatState, xf,
  type BedPiece, type BedPose, type SlatGeom, type V2, type V3,
} from '../../../src/lib/sleep/backrest';
import { blendAt, cellTris, drapeOnGrid, layerFrame, mattressGrid, mattressSkins, polyCentre, skinLayer, type MattressSkin, type SurfacePatch } from '../../../src/lib/sleep/mattress';

type Pose = { knee: number; back: number; tip: number };
type RGB = [number, number, number];
type ViewKey = 'axon' | 'cut' | 'foot' | 'top';
type Move = '' | 'knee' | 'back' | 'tip';

const b = PELVIS_EDGE; // 认可的那一版：斜线从骨盆外缘出发
const N_SLAT = 6;
const PLATE = 25;
const SIDE = 1; // 往人的右手边（出口）翻

// ───────────── 步序（项目三_背板运动表.md §2）─────────────
type Seg = { name: string; dur: number; to: Partial<Pose>; move: Move; group: string };
const st = {
  h: 195 as number, // 2026-12-10 作者选了做法一（转轴高出床板面 195），打开就停在这一档
  back: GETUP.back as number,
  knee: GETUP.knee as number,
  pre: false,
  t: 0,
  playing: true,
  speed: 1,
  cut: true,
  matt: 0.4,
  body: true,
  axes: true,
  marks: true,
  view: 'axon' as ViewKey,
};

function buildSeq(): Seg[] {
  const s: Seg[] = [{ name: '平躺', dur: 1.5, to: {}, move: '', group: 'flat' }];
  if (st.pre) {
    for (let k = 1; k <= 3; k++) {
      s.push({ name: `到点前 ${12 - 3 * k} 分钟 · 背抬一小下`, dur: 1.2, to: { back: (10 * k) / 3 }, move: 'back', group: 'pre' });
      s.push({ name: '（停几分钟，这里压缩）', dur: 0.7, to: {}, move: '', group: 'pre' });
    }
  }
  s.push({ name: `① 腿（座板）抬到 ${st.knee}°`, dur: 5, to: { knee: st.knee }, move: 'knee', group: 'knee' });
  s.push({ name: `② 背抬到 ${st.back}°`, dur: 7, to: { back: st.back }, move: 'back', group: 'back' });
  s.push({ name: '③ 往出口那边翻 20°', dur: 7, to: { tip: GETUP.tip }, move: 'tip', group: 'tip' });
  s.push({ name: '④ 停住', dur: 2.5, to: {}, move: '', group: 'hold' });
  s.push({ name: '⑤ 放平 · 先翻回', dur: 5, to: { tip: 0 }, move: 'tip', group: 'down' });
  s.push({ name: '⑤ 放平 · 再放背', dur: 5, to: { back: 0 }, move: 'back', group: 'down' });
  s.push({ name: '⑤ 放平 · 最后放腿', dur: 5, to: { knee: 0 }, move: 'knee', group: 'down' });
  return s;
}
let SEQ = buildSeq();
const seqT = () => SEQ.reduce((a, q) => a + q.dur, 0);
const ease = (u: number) => u * u * (3 - 2 * u);
function poseAt(t: number): { pose: Pose; stage: number } {
  let p: Pose = { knee: 0, back: 0, tip: 0 };
  let rest = Math.max(0, Math.min(seqT(), t));
  for (let i = 0; i < SEQ.length; i++) {
    const s = SEQ[i];
    const end: Pose = { ...p, ...s.to };
    if (rest <= s.dur || i === SEQ.length - 1) {
      const e = ease(Math.min(1, rest / s.dur));
      return { pose: { knee: p.knee + (end.knee - p.knee) * e, back: p.back + (end.back - p.back) * e, tip: p.tip + (end.tip - p.tip) * e }, stage: i };
    }
    rest -= s.dur;
    p = end;
  }
  return { pose: p, stage: SEQ.length - 1 };
}
const segStart = (i: number) => SEQ.slice(0, i).reduce((a, q) => a + q.dur, 0);

// ───────────── 视角 ─────────────
const rotX = (t: number) => { const c = Math.cos(t); const s = Math.sin(t); return [1, 0, 0, 0, c, -s, 0, s, c]; };
const rotZ = (t: number) => { const c = Math.cos(t); const s = Math.sin(t); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
const mul3 = (a: number[], c: number[]) => { const r: number[] = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * c[j] + a[i * 3 + 1] * c[3 + j] + a[i * 3 + 2] * c[6 + j]; return r; };
const turntable = (yaw: number, pitch: number) => mul3(rotX(pitch), mul3(rotX(Math.PI / 2), rotZ(yaw)));
const LW = 760;
const LH = 540;
// 取景按整段动作里最高的那一刻（背 30°、翻 20°，远侧床头角离床板面约 760）定，不按平躺
const VIEWS: Record<ViewKey, { yaw: number; pitch: number; scale: number; pivot: Vec3; name: string }> = {
  axon: { yaw: -0.78, pitch: -0.5, scale: 0.235, pivot: { x: 0, y: 1000, z: 330 }, name: '轴测' },
  cut: { yaw: -Math.PI / 2, pitch: 0, scale: 0.31, pivot: { x: 0, y: 1000, z: 330 }, name: '剖面立面' },
  foot: { yaw: 0, pitch: -0.25, scale: 0.36, pivot: { x: 0, y: 1000, z: 330 }, name: '床尾' },
  top: { yaw: 0, pitch: -Math.PI / 2, scale: 0.23, pivot: { x: 0, y: 1000, z: 0 }, name: '顶' },
};

// ───────────── 配色（暗底；项目三石板蓝只给这一步在转的板；琥珀 = 板面那一层的缝，莲粉 = 床垫顶面那一层）─────────────
const BOARD: [RGB, RGB] = [[0.09, 0.095, 0.1], [0.46, 0.48, 0.49]];
const ACTIVE: [RGB, RGB] = [[0.08, 0.12, 0.15], [0.6, 0.76, 0.88]];
const MATT: [RGB, RGB] = [[0.3, 0.29, 0.27], [0.86, 0.84, 0.79]];
const CUTF: [RGB, RGB] = [[0.33, 0.31, 0.28], [0.74, 0.71, 0.64]];
const FIG: [RGB, RGB] = [[0.13, 0.12, 0.11], [0.66, 0.62, 0.56]];
const C_EDGE: RGB = [0.05, 0.055, 0.06];
const C_MEDGE: RGB = [0.55, 0.53, 0.5];
const C_PROF: RGB = [0.97, 0.95, 0.88];
const C_AXIS: RGB = [0.62, 0.8, 0.93];
const C_AXIS_DIM: RGB = [0.26, 0.32, 0.37];
const C_GAP: RGB = [0.98, 0.72, 0.28];
const C_TOP: RGB = [0.95, 0.45, 0.6];
const C_FLOOR: RGB = [0.3, 0.32, 0.34];
const C_HEADB: RGB = [0.5, 0.52, 0.54];
const C_GHOST: RGB = [0.42, 0.44, 0.46];
const C_TRAIL: RGB = [0.82, 0.82, 0.78];
const C_MARK: RGB = [0.96, 0.96, 0.92];

// ───────────── 小工具（照 BackrestBench）─────────────
function earcut(poly: V2[]): [V2, V2, V2][] {
  let pts = [...poly];
  const area = pts.reduce((a, q, i) => { const r = pts[(i + 1) % pts.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0);
  if (area < 0) pts = pts.reverse();
  const out: [V2, V2, V2][] = [];
  const crs = (a: V2, c: V2, d: V2) => (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]);
  let guard = 0;
  while (pts.length > 3 && guard++ < 4000) {
    let cut = false;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[(i + pts.length - 1) % pts.length];
      const q = pts[i];
      const c = pts[(i + 1) % pts.length];
      if (crs(a, q, c) <= 1e-9) continue;
      if (pts.some((p) => p !== a && p !== q && p !== c && crs(a, q, p) >= 0 && crs(q, c, p) >= 0 && crs(c, a, p) >= 0)) continue;
      out.push([a, q, c]);
      pts.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  if (pts.length === 3) out.push([pts[0], pts[1], pts[2]]);
  return out;
}
class Tris {
  a: number[] = [];
  tri(p: V3, q: V3, r: V3): void {
    const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2];
    const vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    for (const s of [p, q, r]) this.a.push(s[0], s[1], s[2], nx, ny, nz);
  }
  prism(top: V3[], bot: V3[]): void {
    const n = top.length;
    for (let i = 1; i + 1 < n; i++) { this.tri(top[0], top[i], top[i + 1]); this.tri(bot[0], bot[i + 1], bot[i]); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.tri(top[i], top[j], bot[j]); this.tri(top[i], bot[j], bot[i]); }
  }
  tri3(p: V3, q: V3, r: V3, np: V3, nq: V3, nr: V3): void {
    this.a.push(p[0], p[1], p[2], np[0], np[1], np[2], q[0], q[1], q[2], nq[0], nq[1], nq[2], r[0], r[1], r[2], nr[0], nr[1], nr[2]);
  }
  f32(): Float32Array { return new Float32Array(this.a); }
}
const polyArea = (p: V2[]) => Math.abs(p.reduce((a, q, i) => { const r = p[(i + 1) % p.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;
const dedupe = (p: V2[]) => p.filter((q, i) => { const r = p[(i + 1) % p.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 1e-6; });

// 沿中线剖开：只留 x ≤ 0 那一半（远侧，翻身时抬起的那一侧），剖面朝出口那侧
const HALF_CLIP: V2[] = [[-HALF - 10, -10], [0, -10], [0, LEN + 10], [-HALF - 10, LEN + 10]];

/** 这一步在转的是哪几块板 */
function isActive(pc: BedPiece, mv: Move): boolean {
  if (mv === 'knee') return pc.role === 'seat' || pc.role === 'slat' || pc.role === 'leg';
  if (mv === 'back') return pc.role === 'back' || pc.role === 'tip';
  if (mv === 'tip') return pc.role === 'tip' || pc.role === 'slat';
  return false;
}

// ───────────── 几何缓存（按转轴高度 h）─────────────
const grid = mattressGrid();
const NV = grid.nx * grid.ny;
const I0 = grid.xs.findIndex((x) => Math.abs(x) < 1e-6); // 中线那一列
type Plan = { G: SlatGeom; plan: BedPiece[]; sup: number[]; ref: V2[]; top: MattressSkin; bot: MattressSkin };
const plans = new Map<number, Plan>();
function planOf(h: number): Plan {
  let P = plans.get(h);
  if (P) return P;
  const G = slatGeom(b, N_SLAT, { back: GETUP.back, knee: GETUP.knee, tip: GETUP.tip, side: 1 }, h);
  const plan = bedPieces(b, G);
  const sup = plan.map((pc, i) => (pc.carries ? i : -1)).filter((i) => i >= 0);
  const polys = sup.map((i) => plan[i].poly);
  // 转轴所在那一层过渡带窄、离它越远越宽（mattress.ts 的 blendAt）；h 不在顶面也不在底面时两层都按自己的距离取
  const [bot, top] = mattressSkins(polys, [blendAt(0, h), blendAt(T_MAT, h)]);
  P = { G, plan, sup, ref: polys.map(polyCentre), top, bot };
  plans.set(h, P);
  return P;
}
let BODY: [V2, V2, V2][] | null = null;
let PATCHES: SurfacePatch[] | null = null;

// ───────────── 关键点与读数（定义与 motion.mjs 相同）─────────────
const dist = (p: V3, q: V3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
const poseOf = (P: Pose): BedPose => ({ back: P.back, knee: P.knee, tip: P.tip, side: SIDE });
// 背板床头端中线（板底那条棱）挂在床头三角 T 上（motion.mjs 的 headC）；没翻身时 T 跟背板托架一起转
const KEY: { p: V3; piece: string }[] = [
  { p: [0, 0, -PLATE], piece: 'T' },
  { p: [0, HIP, 0], piece: 'B' },
  { p: [0, HIP, 0], piece: 'seat' },
  { p: [0, KNEE, 0], piece: 'seat' },
  { p: [0, LEN, 0], piece: 'leg' },
  { p: [-HALF, 0, 0], piece: 'Pm' },
];
/** 髋线中线处，某一层（z）上背板一侧与座板一侧的点：正 = 分开，负 = 叠过去 */
function hipPair(s: BedPose, h: number, z: number): { a: V3; c: V3; d: number } {
  const a = xf([0, HIP, z], 'B', s, b, h);
  const c = xf([0, HIP, z], 'seat', s, b, h);
  return { a, c, d: Math.sign(c[1] - a[1]) * dist(a, c) };
}
/** 背抬起的过程中，背板床头端板底那条棱最多越过原位多少、在背几度时（motion.mjs §3 的扫法） */
const swingCache = new Map<string, { max: number; at: number }>();
function headSwing(h: number, backMax: number): { max: number; at: number } {
  const k = `${h}:${backMax}`;
  let r = swingCache.get(k);
  if (r) return r;
  r = { max: 0, at: 0 };
  for (let a = 0; a <= backMax + 1e-9; a += 0.1) {
    const y = xf([0, 0, -PLATE], 'B', { back: a, knee: 0, tip: 0, side: SIDE }, b, h)[1];
    if (-y > r.max) r = { max: -y, at: a };
  }
  swingCache.set(k, r);
  return r;
}
function readings(P: Pose, h: number) {
  const s = poseOf(P);
  const bh = xf([0, HIP, 0], 'B', s, b, h);
  const sh = xf([0, HIP, 0], 'seat', s, b, h);
  const foot = xf([0, LEN, 0], 'leg', s, b, h);
  const head = xf([0, 0, -PLATE], 'T', s, b, h);
  const farHead = xf([-HALF, 0, 0], 'Pm', s, b, h);
  return {
    plate: hipPair(s, h, 0).d, top: hipPair(s, h, T_MAT).d,
    backToHead: HIP - bh[1], backRise: bh[2],
    seatToFoot: sh[1] - HIP, seatRise: sh[2],
    footSlide: foot[1] - LEN,
    headPast: -head[1],
    farHeadRise: farHead[2],
  };
}

// ───────────── 页面 ─────────────
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('cv');
const tags = $('tags');
const cam = new OrbitCamera({ cx: LW / 2, cy: LH / 2, pivot: VIEWS.axon.pivot, scale: VIEWS.axon.scale, zoomMin: 0.4, zoomMax: 5, mode: 'turntable', upAxis: 'z' });
let yawNow = VIEWS.axon.yaw, pitchNow = VIEWS.axon.pitch, scaleNow = VIEWS.axon.scale;
let pivotNow: Vec3 = { ...VIEWS.axon.pivot };
cam.retarget(pivotNow, scaleNow);
cam.setOrientation(turntable(yawNow, pitchNow));
let viewAnim: { y0: number; p0: number; s0: number; v0: Vec3; y1: number; p1: number; s1: number; v1: Vec3; u: number } | null = null;

let R: FlatRenderer;
try {
  R = new FlatRenderer(canvas, LW, LH, 1800);
} catch (e) {
  $('nogl').hidden = false;
  throw e;
}

const topP = new Float64Array(NV * 3);
const botP = new Float64Array(NV * 3);
const topN = new Float32Array(NV * 3);

/** 画面里的几行字：HTML 叠在画布上，位置由相机投影（视口逻辑坐标 → 百分比） */
type Tag = { p: V3; text: string; cls: string; dx?: number; dy?: number };

function draw(P: Pose, stage: number): void {
  const h = st.h;
  const pl = planOf(h);
  const s = poseOf(P);
  const S = slatState(s, pl.G);
  const maps = pl.plan.map((pc) => pieceMap(pc, s, b, h, S));
  const mv = SEQ[stage]?.move ?? '';
  const sx = -SIDE; // 渲染系 x 取反（见文件头）
  const toR = (p: V3): V3 => [sx * p[0], p[1], p[2]];
  const vec = (p: V3): Vec3 => ({ x: sx * p[0], y: p[1], z: p[2] });
  const seg = (p: V3, q: V3) => ({ a: vec(p), b: vec(q) });
  const tagList: Tag[] = [];

  R.beginFrame(cam);
  const groups = { board: new Tris(), active: new Tris(), body: new Tris() };
  const edges: { a: Vec3; b: Vec3 }[] = [];
  pl.plan.forEach((pc, k) => {
    const poly = st.cut ? dedupe(clipPoly(pc.poly, HALF_CLIP)) : pc.poly;
    if (poly.length < 3 || polyArea(poly) < 1) return;
    const f = maps[k];
    const top = poly.map(([x, y]) => toR(f([x, y, 0])));
    const bot = poly.map(([x, y]) => toR(f([x, y, -PLATE])));
    (isActive(pc, mv) ? groups.active : groups.board).prism(top, bot);
    for (let i = 0; i < top.length; i++) {
      const j = (i + 1) % top.length;
      edges.push({ a: { x: top[i][0], y: top[i][1], z: top[i][2] }, b: { x: top[j][0], y: top[j][1], z: top[j][2] } });
    }
  });

  // 床垫：一整块，顶面、底面各按自己那一层的权重跟着板走
  const nx = grid.nx, ny = grid.ny;
  skinLayer(pl.top, pl.sup.map((i, k) => layerFrame(maps[i], T_MAT, pl.ref[k])), topP);
  skinLayer(pl.bot, pl.sup.map((i, k) => layerFrame(maps[i], 0, pl.ref[k])), botP);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const v = j * nx + i;
      const a = (j * nx + Math.max(0, i - 1)) * 3, e = (j * nx + Math.min(nx - 1, i + 1)) * 3;
      const d = (Math.max(0, j - 1) * nx + i) * 3, u = (Math.min(ny - 1, j + 1) * nx + i) * 3;
      const ax = topP[e] - topP[a], ay = topP[e + 1] - topP[a + 1], az = topP[e + 2] - topP[a + 2];
      const bx = topP[u] - topP[d], by = topP[u + 1] - topP[d + 1], bz = topP[u + 2] - topP[d + 2];
      const qx = ay * bz - az * by, qy = az * bx - ax * bz, qz = ax * by - ay * bx;
      const l = Math.hypot(qx, qy, qz) || 1;
      topN[v * 3] = (sx * qx) / l; topN[v * 3 + 1] = qy / l; topN[v * 3 + 2] = qz / l;
    }
  }
  const at = (buf: Float64Array, v: number): V3 => [sx * buf[v * 3], buf[v * 3 + 1], buf[v * 3 + 2]];
  const iMax = st.cut ? I0 : nx - 1; // 剖开时只画到中线
  const matts: { data: Float32Array; depth: number; col: [RGB, RGB]; alpha: number }[] = [];
  const medges: { a: Vec3; b: Vec3 }[] = [];
  const prof: { a: Vec3; b: Vec3 }[] = [];
  const showMatt = st.matt > 0.02;
  if (showMatt) {
    const headDepth = cam.project(vec([0, 0, T_MAT])).depth;
    const footDepth = cam.project(vec([0, LEN, T_MAT])).depth;
    const asc = headDepth <= footDepth;
    const td: number[] = [];
    for (let r = 0; r + 1 < ny; r++) {
      const j = asc ? r : ny - 2 - r;
      for (let i = 0; i < iMax; i++) {
        for (const tri of cellTris(grid, i, j)) for (const v of tri) td.push(sx * topP[v * 3], topP[v * 3 + 1], topP[v * 3 + 2], topN[v * 3], topN[v * 3 + 1], topN[v * 3 + 2]);
      }
    }
    let cx = 0, cy = 0, cz = 0;
    for (let v = 0; v < NV; v++) { cx += sx * topP[v * 3]; cy += topP[v * 3 + 1]; cz += topP[v * 3 + 2]; }
    matts.push({ data: new Float32Array(td), depth: cam.project({ x: cx / NV, y: cy / NV, z: cz / NV - T_MAT / 2 }).depth, col: MATT, alpha: st.matt });
    // 四周侧面；剖开时第四条是中线上的剖面（不透明，不让后面的板条透出来）
    const rims: { v: number[]; cut: boolean }[] = [
      { v: Array.from({ length: iMax + 1 }, (_, i) => i), cut: false },
      { v: Array.from({ length: iMax + 1 }, (_, i) => (ny - 1) * nx + i), cut: false },
      { v: Array.from({ length: ny }, (_, j) => j * nx), cut: false },
      { v: Array.from({ length: ny }, (_, j) => j * nx + iMax), cut: st.cut },
    ];
    for (const rim of rims) {
      const mt = new Tris();
      let rx = 0, ry = 0, rz = 0;
      const rn = rim.v.map((v, k): V3 => {
        const p = at(topP, rim.v[Math.max(0, k - 1)]);
        const q = at(topP, rim.v[Math.min(rim.v.length - 1, k + 1)]);
        const t = at(topP, v), d = at(botP, v);
        const ax = q[0] - p[0], ay = q[1] - p[1], az = q[2] - p[2];
        const bx = t[0] - d[0], by = t[1] - d[1], bz = t[2] - d[2];
        const n0 = ay * bz - az * by, n1 = az * bx - ax * bz, n2 = ax * by - ay * bx;
        const l = Math.hypot(n0, n1, n2) || 1;
        return [n0 / l, n1 / l, n2 / l];
      });
      for (let k = 0; k + 1 < rim.v.length; k++) {
        const t0 = at(topP, rim.v[k]), t1 = at(topP, rim.v[k + 1]);
        const b0 = at(botP, rim.v[k]), b1 = at(botP, rim.v[k + 1]);
        mt.tri3(t0, t1, b1, rn[k], rn[k + 1], rn[k + 1]);
        mt.tri3(t0, b1, b0, rn[k], rn[k + 1], rn[k]);
        const L = rim.cut ? prof : medges;
        L.push({ a: { x: t0[0], y: t0[1], z: t0[2] }, b: { x: t1[0], y: t1[1], z: t1[2] } });
        L.push({ a: { x: b0[0], y: b0[1], z: b0[2] }, b: { x: b1[0], y: b1[1], z: b1[2] } });
        rx += t0[0] + b0[0]; ry += t0[1] + b0[1]; rz += t0[2] + b0[2];
      }
      const n = 2 * (rim.v.length - 1);
      matts.push({ data: mt.f32(), depth: cam.project({ x: rx / n, y: ry / n, z: rz / n }).depth, col: rim.cut ? CUTF : MATT, alpha: rim.cut ? 0.97 : st.matt });
    }
    for (const v of [0, iMax, (ny - 1) * nx, (ny - 1) * nx + iMax]) medges.push({ a: vec([topP[v * 3], topP[v * 3 + 1], topP[v * 3 + 2]]), b: vec([botP[v * 3], botP[v * 3 + 1], botP[v * 3 + 2]]) });
  }

  // 人：贴在床垫顶面；剖开时只留中线这一侧的片
  if (st.body) {
    BODY ??= bodyPolys().flatMap(earcut);
    PATCHES ??= drapeOnGrid(grid, BODY);
    const LIFT = 2.5;
    const nAt = (v: number): V3 => [topN[v * 3], topN[v * 3 + 1], topN[v * 3 + 2]];
    for (const pt of PATCHES) {
      if (st.cut && pt.v.some((v) => v % nx > I0)) continue;
      const Nn = pt.v.map(nAt);
      const V = pt.v.map((v, k): V3 => { const p = at(topP, v); return [p[0] + Nn[k][0] * LIFT, p[1] + Nn[k][1] * LIFT, p[2] + Nn[k][2] * LIFT]; });
      const q: V3[] = [], qn: V3[] = [];
      for (const [wa, wb, wc] of pt.poly) {
        q.push([wa * V[0][0] + wb * V[1][0] + wc * V[2][0], wa * V[0][1] + wb * V[1][1] + wc * V[2][1], wa * V[0][2] + wb * V[1][2] + wc * V[2][2]]);
        qn.push([wa * Nn[0][0] + wb * Nn[1][0] + wc * Nn[2][0], wa * Nn[0][1] + wb * Nn[1][1] + wc * Nn[2][1], wa * Nn[0][2] + wb * Nn[1][2] + wc * Nn[2][2]]);
      }
      for (let i = 1; i + 1 < q.length; i++) groups.body.tri3(q[0], q[i], q[i + 1], qn[0], qn[i], qn[i + 1]);
    }
  }

  R.drawDynamicMesh(groups.board.f32(), BOARD[0], BOARD[1]);
  R.drawDynamicMesh(groups.active.f32(), ACTIVE[0], ACTIVE[1]);
  if (st.body) R.drawDynamicMesh(groups.body.f32(), FIG[0], FIG[1]);
  R.drawLines(edges, C_EDGE, 0.006);

  // 参照：放平时床架的轮廓、床头板那一面（y = 0）
  const fz = -PLATE - 4;
  const xl = st.cut ? 0 : HALF;
  const foot: V3[] = [[-HALF, 0, fz], [xl, 0, fz], [xl, LEN, fz], [-HALF, LEN, fz]];
  R.drawLines(foot.map((p, i) => seg(p, foot[(i + 1) % 4])), C_FLOOR);
  const HB = 900;
  const hb: { a: Vec3; b: Vec3 }[] = [seg([-HALF, 0, fz], [-HALF, 0, HB]), seg([xl, 0, fz], [xl, 0, HB])];
  for (let z = fz; z <= HB; z += 70) hb.push(seg([-HALF, 0, z], [xl, 0, z]));
  R.drawLines(hb, C_HEADB, 0.004);
  tagList.push({ p: [st.cut ? -HALF / 2 : 0, 0, HB], text: '床头板（放平时床头端贴着它）', cls: 'ref', dy: -10 });

  // 转轴：这一步在转的那条亮，其余压暗
  const hipAxisOn = mv === 'knee' || mv === 'back';
  const axisPt = xf([0, HIP, h], 'seat', s, b, h); // 髋横线在中线那一点（就在转轴上，不随转动）
  if (st.axes) {
    const xr = st.cut ? 0 : HALF + 70;
    const hip = [seg([-HALF - 70, HIP, h], [xr, HIP, h])];
    const knee = [seg(xf([-HALF - 40, KNEE, 0], 'seat', s, b, h), xf([st.cut ? 0 : HALF + 40, KNEE, 0], 'seat', s, b, h))];
    const tipL = [seg(xf([-b, HIP, h], 'Pp', s, b, h), xf([A_HEAD, 0, h], 'Pp', s, b, h))];
    const slat = [seg(xf([-b, HIP, h], 'seat', s, b, h), xf([-b, KNEE, h], 'seat', s, b, h))];
    R.drawLines(hip, hipAxisOn ? C_AXIS : C_AXIS_DIM, 0.012);
    R.drawLines([...tipL, ...slat], mv === 'tip' ? C_AXIS : C_AXIS_DIM, 0.012);
    R.drawLines(knee, mv === 'knee' ? C_AXIS : C_AXIS_DIM, 0.012);
    if (mv === 'tip') tagList.push({ p: xf([(-b + A_HEAD) / 2, HIP / 2, h], 'Pp', s, b, h), text: '翻身的转轴（出口那条斜线）', cls: 'axis', dy: -12 });
  }

  // 关键点：放平时（灰点）→ 走过的路（细线）→ 现在（白点）
  if (st.marks) {
    const samples: Pose[] = [];
    for (let u = 0; u < st.t; u += 0.15) samples.push(poseAt(u).pose);
    samples.push(P);
    const trails: { a: Vec3; b: Vec3 }[] = [];
    const ghost: Vec3[] = [], now: Vec3[] = [];
    for (const k of KEY) {
      if (st.cut && k.p[0] > 0) continue;
      const path = samples.map((q) => xf(k.p, k.piece, poseOf(q), b, h));
      for (let i = 0; i + 1 < path.length; i++) if (dist(path[i], path[i + 1]) > 0.05) trails.push(seg(path[i], path[i + 1]));
      ghost.push(vec(path[0]));
      now.push(vec(path[path.length - 1]));
    }
    R.drawLines(trails, C_TRAIL, 0.02);
    R.drawDots(ghost, 7, C_GHOST, 0.02);
    R.drawDots(now, 7, C_MARK, 0.02);
    // 背板床头端：整段抬背中最靠床头板的那一刻
    const sw = headSwing(h, st.back);
    if (P.back > 0.5 && sw.max > 0.5) {
      const head = xf([0, 0, -PLATE], 'T', s, b, h);
      tagList.push({ p: head, text: `床头端：整段最多越过原位 ${sw.max.toFixed(0)}（背约 ${sw.at.toFixed(0)}° 时）`, cls: 'mark', dx: 10, dy: -14 });
    }
    const ft = xf([0, LEN, 0], 'leg', s, b, h);
    const fs = ft[1] - LEN;
    if (Math.abs(fs) > 0.5) tagList.push({ p: ft, text: `床尾端${fs > 0 ? '往床尾' : '往床头'} ${Math.abs(fs).toFixed(0)}`, cls: 'mark', dx: -10, dy: 18 });
  }

  // 半透明床垫最后画，从远到近；剖面的上下两条轮廓线压在上面
  if (showMatt) {
    R.drawLines(medges, C_MEDGE, 0.006);
    matts.sort((p, q) => p.depth - q.depth);
    for (const m of matts) R.drawDynamicMesh(m.data, m.col[0], m.col[1], m.alpha);
    if (st.cut) R.drawLines(prof, C_PROF, 0.03);
  }

  // 髋线中线处两层：板面那一层（琥珀）、床垫顶面那一层（莲粉）。压在床垫之上画，剖面挡不住
  const lo = hipPair(s, h, 0);
  const hi = hipPair(s, h, T_MAT);
  if (Math.abs(lo.d) > 1) {
    R.drawLines([seg(lo.a, lo.c)], C_GAP, 0.05);
    R.drawDots([vec(lo.a), vec(lo.c)], 8, C_GAP, 0.05);
    tagList.push({ p: [(lo.a[0] + lo.c[0]) / 2, (lo.a[1] + lo.c[1]) / 2, (lo.a[2] + lo.c[2]) / 2], text: `板面那一层：两块板分开 ${lo.d.toFixed(0)}`, cls: 'gap', dy: 22 });
  }
  if (Math.abs(hi.d) > 1) {
    R.drawLines([seg(hi.a, hi.c)], C_TOP, 0.05);
    R.drawDots([vec(hi.a), vec(hi.c)], 8, C_TOP, 0.05);
    tagList.push({ p: [(hi.a[0] + hi.c[0]) / 2, (hi.a[1] + hi.c[1]) / 2, (hi.a[2] + hi.c[2]) / 2], text: hi.d < 0 ? `顶面那一层：两边叠过去 ${(-hi.d).toFixed(0)}` : `顶面那一层：两边分开 ${hi.d.toFixed(0)}`, cls: 'top', dy: -18 });
  }
  if (st.axes) {
    R.drawDots([vec(axisPt)], hipAxisOn ? 10 : 7, hipAxisOn ? C_AXIS : C_AXIS_DIM, 0.05);
    tagList.push({ p: axisPt, text: `髋的转轴（高出板面 ${h}）`, cls: hipAxisOn ? 'axis' : 'axis dim', dx: 14, dy: -6 });
  }

  // 画面里的字
  tags.innerHTML = '';
  for (const t of tagList) {
    const q = cam.project(vec(t.p));
    const el = document.createElement('div');
    el.className = `tag ${t.cls}`;
    el.textContent = t.text;
    el.style.left = `${((q.x + (t.dx ?? 0)) / LW) * 100}%`;
    el.style.top = `${((q.y + (t.dy ?? 0)) / LH) * 100}%`;
    if ((t.dx ?? 0) < 0) el.classList.add('left');
    tags.appendChild(el);
  }
}

// ───────────── 面板 ─────────────
const f0 = (v: number) => (Math.abs(v) < 0.5 ? '0' : v.toFixed(0));
const PRACTICES = [
  { key: 'now', name: '原来的设定', sub: '转轴在床垫顶面 · h 220 · 背 30 腿 10', h: 220, back: 30, knee: 10 },
  { key: 'p1', name: '做法一（选定）', sub: '转轴在上面 50 的连续层里 · h 195 · 底面髋处开横槽（槽图上不画）', h: 195, back: 30, knee: 10 },
  { key: 'p2', name: '做法二', sub: '转轴在厚度一半 · h 110 · 不开槽', h: 110, back: 30, knee: 10 },
  { key: 'p3', name: '做法三', sub: '少折 · 背 20 腿 5 · h 220', h: 220, back: 20, knee: 5 },
];
const HS = [0, 110, 195, 220, 320];

function renderPractices(): void {
  const box = $('practices');
  box.innerHTML = '';
  for (const p of PRACTICES) {
    const on = p.h === st.h && p.back === st.back && p.knee === st.knee;
    const el = document.createElement('button');
    el.className = 'prac' + (on ? ' on' : '');
    el.innerHTML = `<b>${p.name}</b><span>${p.sub}</span>`;
    el.onclick = () => { st.h = p.h; st.back = p.back; st.knee = p.knee; rebuild(true); };
    box.appendChild(el);
  }
  const hb = $('hs');
  hb.innerHTML = '';
  for (const h of HS) {
    const el = document.createElement('button');
    el.textContent = String(h);
    if (h === st.h) el.className = 'on';
    el.onclick = () => { st.h = h; rebuild(false); };
    hb.appendChild(el);
  }
  const am = $('amp');
  am.innerHTML = '';
  for (const [bk, kn] of [[30, 10], [20, 5]]) {
    const el = document.createElement('button');
    el.textContent = `背 ${bk}° · 腿 ${kn}°`;
    if (bk === st.back && kn === st.knee) el.className = 'on';
    el.onclick = () => { st.back = bk; st.knee = kn; rebuild(true); };
    am.appendChild(el);
  }
}

function renderSteps(): void {
  const ol = $('steps');
  ol.innerHTML = '';
  SEQ.forEach((q, i) => {
    const li = document.createElement('li');
    li.dataset.i = String(i);
    li.className = q.group;
    li.innerHTML = `<span>${q.name}</span><em>${q.group === 'pre' ? '' : `${q.dur} s`}</em>`;
    li.onclick = () => { st.t = segStart(i) + q.dur; st.playing = false; syncPlay(); };
    ol.appendChild(li);
  });
  ($('scrub') as HTMLInputElement).max = String(seqT());
}

let lastStage = -1;
let lastRead = '';
function rebuild(restart: boolean): void {
  SEQ = buildSeq();
  if (restart) { st.t = 0; st.playing = true; syncPlay(); }
  else st.t = Math.min(st.t, seqT());
  lastStage = -1;
  lastRead = '';
  renderPractices();
  renderSteps();
}

function syncPlay(): void {
  $('play').textContent = st.playing ? '暂停' : '播放';
}

function updatePanel(P: Pose, stage: number): void {
  if (stage !== lastStage) {
    lastStage = stage;
    document.querySelectorAll('#steps li').forEach((li) => li.classList.toggle('cur', Number((li as HTMLElement).dataset.i) === stage));
    $('stage').textContent = SEQ[stage].name;
  }
  ($('scrub') as HTMLInputElement).value = String(st.t);
  const r = readings(P, st.h);
  const key = `${P.knee.toFixed(1)}|${P.back.toFixed(1)}|${P.tip.toFixed(1)}|${st.h}|${st.back}`;
  if (key === lastRead) return;
  lastRead = key;
  $('pose').textContent = `腿 ${P.knee.toFixed(1)}° · 背 ${P.back.toFixed(1)}° · 翻 ${P.tip.toFixed(1)}°`;
  const sw = headSwing(st.h, st.back);
  const topTxt = Math.abs(r.top) < 0.5 ? '对得上' : r.top < 0 ? `叠过去 ${f0(-r.top)}` : `分开 ${f0(r.top)}`;
  const rows: [string, string, string?][] = [
    ['髋线处板面：两块板分开', f0(r.plate), 'gap'],
    ['髋线处床垫顶面', topTxt, 'top'],
    ['背板髋边：往床头 / 抬', `${f0(r.backToHead)} / ${f0(r.backRise)}`],
    ['座板髋边：往床尾 / 抬', `${f0(r.seatToFoot)} / ${f0(r.seatRise)}`],
    ['小腿板床尾端沿床架', Math.abs(r.footSlide) < 0.5 ? '不动' : r.footSlide > 0 ? `往床尾 ${f0(r.footSlide)}` : `往床头 ${f0(-r.footSlide)}`],
    ['背板床头端板底：此刻越过原位', r.headPast > 0.5 ? f0(r.headPast) : '没越过'],
    ['　　整段抬背中最多越过', sw.max > 0.5 ? `${f0(sw.max)}（背约 ${sw.at.toFixed(0)}°）` : '不越过'],
    ['远侧床头角：比放平时高（含背）', f0(r.farHeadRise)],
  ];
  $('reads').innerHTML = rows.map(([k, v, c]) => `<div class="row${c ? ' ' + c : ''}"><span>${k}</span><b>${v}</b></div>`).join('');
}

// 控件接线
$('play').onclick = () => { if (st.t >= seqT() - 1e-6) st.t = 0; st.playing = !st.playing; syncPlay(); };
$('again').onclick = () => { st.t = 0; st.playing = true; syncPlay(); };
($('scrub') as HTMLInputElement).oninput = (e) => { st.t = Number((e.target as HTMLInputElement).value); st.playing = false; syncPlay(); };
document.querySelectorAll<HTMLButtonElement>('#speed button').forEach((el) => {
  el.onclick = () => { st.speed = Number(el.dataset.v); document.querySelectorAll('#speed button').forEach((x) => x.classList.toggle('on', x === el)); };
});
($('pre') as HTMLInputElement).onchange = (e) => { st.pre = (e.target as HTMLInputElement).checked; rebuild(true); };
($('cut') as HTMLInputElement).onchange = (e) => { st.cut = (e.target as HTMLInputElement).checked; };
($('body') as HTMLInputElement).onchange = (e) => { st.body = (e.target as HTMLInputElement).checked; };
($('axes') as HTMLInputElement).onchange = (e) => { st.axes = (e.target as HTMLInputElement).checked; };
($('marks') as HTMLInputElement).onchange = (e) => { st.marks = (e.target as HTMLInputElement).checked; };
($('matt') as HTMLInputElement).oninput = (e) => { st.matt = Number((e.target as HTMLInputElement).value); $('mattv').textContent = `${Math.round(st.matt * 100)}%`; };
const viewBox = $('views');
(Object.keys(VIEWS) as ViewKey[]).forEach((k) => {
  const el = document.createElement('button');
  el.textContent = VIEWS[k].name;
  el.dataset.k = k;
  if (k === st.view) el.className = 'on';
  el.onclick = () => goView(k);
  viewBox.appendChild(el);
});
function goView(k: ViewKey): void {
  st.view = k;
  viewBox.querySelectorAll('button').forEach((x) => x.classList.toggle('on', (x as HTMLElement).dataset.k === k));
  const v = VIEWS[k];
  let y1 = v.yaw;
  while (y1 - yawNow > Math.PI) y1 -= 2 * Math.PI;
  while (y1 - yawNow < -Math.PI) y1 += 2 * Math.PI;
  cam.reset();
  viewAnim = { y0: yawNow, p0: pitchNow, s0: scaleNow, v0: { ...pivotNow }, y1, p1: v.pitch, s1: v.scale, v1: v.pivot, u: 0 };
}

// 拖拽转动、右键平移、滚轮缩放
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  viewAnim = null;
  cam.pointerDown(e.pointerId, e.clientX, e.clientY, e.button === 2);
  try { canvas.setPointerCapture(e.pointerId); } catch { /* */ }
});
canvas.addEventListener('pointermove', (e) => cam.pointerMove(e.pointerId, e.clientX, e.clientY));
const up = (e: PointerEvent) => {
  cam.pointerUp(e.pointerId);
  const m = cam.matrix;
  pitchNow = Math.atan2(-m[5], m[8]) - Math.PI / 2;
  yawNow = Math.atan2(-m[1], m[0]);
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.wheel(e.deltaY); }, { passive: false });

// 主循环
let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (viewAnim) {
    viewAnim.u = Math.min(1, viewAnim.u + dt / 0.6);
    const e = ease(viewAnim.u);
    yawNow = viewAnim.y0 + (viewAnim.y1 - viewAnim.y0) * e;
    pitchNow = viewAnim.p0 + (viewAnim.p1 - viewAnim.p0) * e;
    scaleNow = viewAnim.s0 + (viewAnim.s1 - viewAnim.s0) * e;
    pivotNow = { x: viewAnim.v0.x + (viewAnim.v1.x - viewAnim.v0.x) * e, y: viewAnim.v0.y + (viewAnim.v1.y - viewAnim.v0.y) * e, z: viewAnim.v0.z + (viewAnim.v1.z - viewAnim.v0.z) * e };
    cam.retarget(pivotNow, scaleNow);
    cam.setOrientation(turntable(yawNow, pitchNow));
    if (viewAnim.u >= 1) viewAnim = null;
  }
  if (st.playing) {
    st.t += dt * st.speed;
    if (st.t >= seqT()) { st.t = seqT(); st.playing = false; syncPlay(); }
  }
  const { pose, stage } = poseAt(st.t);
  draw(pose, stage);
  updatePanel(pose, stage);
  requestAnimationFrame(frame);
}

// 只给截图与核对用：?t=秒&v=视角&h=…&back=…&knee=…&pre=1&cut=0
const qs = new URLSearchParams(location.search);
if (qs.has('h')) st.h = Number(qs.get('h'));
if (qs.has('back')) st.back = Number(qs.get('back'));
if (qs.has('knee')) st.knee = Number(qs.get('knee'));
if (qs.get('pre') === '1') st.pre = true;
if (qs.get('cut') === '0') { st.cut = false; ($('cut') as HTMLInputElement).checked = false; }
($('pre') as HTMLInputElement).checked = st.pre;
rebuild(true);
if (qs.has('t')) { st.t = Number(qs.get('t')); st.playing = false; syncPlay(); }
if (qs.has('v')) {
  const k = qs.get('v') as ViewKey;
  if (VIEWS[k]) { goView(k); if (viewAnim) viewAnim.u = 1; }
}
requestAnimationFrame(frame);
