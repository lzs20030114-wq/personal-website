/**
 * 床架机构立体模型的几何（2026-12-10）：不碰 DOM，查看页（viewer.ts）和核对脚本（check.mjs）共用这一份，
 * 画出来的件与拿去算干涉的件是同一组凸块，不会两边各写一份。
 *
 * 每个件 = 若干凸块（顶点 + 面），每块注明跟着谁动（body）；同一处铰接里本来就贴着的两块打同一个 j 标签，核对时不算撞。
 * 床板、转轴、步序由 src/lib/sleep/backrest.ts 给；机构件的位置尺寸由 frame.mjs 的参数表（F）给；
 * 托架、座板框、床架的梁与支架的截面是为了让件连得上补的示意。
 */
import {
  HALF, HIP, KNEE, LEN, PELVIS_EDGE,
  bedPieces, cross, dot, lineX, norm, pieceMap, slatGeom, slatPt, slatState, sub, tipAxis, xf,
  type BedPose, type V2, type V3,
} from '../../../src/lib/sleep/backrest';

export type Act = '' | 'knee' | 'back' | 'lever' | 'pins' | 'tip';
export type Pose = { knee: number; back: number; tip: number; lever: number; pin: number };
export type Map3 = (p: V3) => V3;
/** 一块凸体：顶点（世界坐标）与面（顶点下标的环）。j = 铰接标签 */
export type Piece = { V: V3[]; F: number[][]; j?: string[] };
export type ScenePart = { id: number; body: string; moving: boolean; pin?: boolean; pieces: Piece[]; tag?: V3; hangs: { p: V3; body: string; what: string }[] };
export type SceneBoard = { key: string; body: string; moving: boolean; piece: Piece; poly: V2[]; edges: [V3, V3][]; centre: V3 };
export type Scene = { parts: ScenePart[]; boards: SceneBoard[]; lines: { kind: 'cable' | 'belt'; a: V3; b: V3 }[]; axes: { a: V3; b: V3; live: boolean }[]; reads: Record<string, string>; psi: number; psiCam: number };

export const PLATE = 25;
const d2r = (d: number) => (d * Math.PI) / 180;
const r2d = (r: number) => (r * 180) / Math.PI;
export const add = (a: V3, c: V3): V3 => [a[0] + c[0], a[1] + c[1], a[2] + c[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dist = (p: V3, q: V3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
const mirX = (p: V3): V3 => [-p[0], p[1], p[2]];

// ───────────── 步序 ─────────────
export type Seg = { name: string; dur: number; to: Partial<Pose>; act: Act };
export const SEQ: Seg[] = [
  { name: '平躺', dur: 1.5, to: {}, act: '' },
  { name: '① 腿推杆往床尾拉，座板绕髋的转轴抬到 10°', dur: 5, to: { knee: 10 }, act: 'knee' },
  { name: '② 背推杆往床头推，托架带着背板抬到 30°', dur: 7, to: { back: 30 }, act: 'back' },
  { name: '③ 翻身推杆把杠杆顶上去，球贴到 T 底面的钢垫', dur: 1.5, to: { lever: 1 }, act: 'lever' },
  { name: '④ 凸轮鼓转一档，拔出 +X 斜线上的两根锥销', dur: 1.5, to: { pin: 1 }, act: 'pins' },
  { name: '⑤ 翻 20°：杠杆顶起 T 与远侧板，凸轮轴转、远侧板条跟着抬', dur: 7, to: { tip: 20 }, act: 'tip' },
  { name: '⑥ 停住', dur: 2.5, to: {}, act: '' },
  { name: '⑦ 翻回，T 落到下挡上', dur: 5, to: { tip: 0 }, act: 'tip' },
  { name: '⑧ 锥销弹回去插上，杠杆退开', dur: 1.5, to: { pin: 0, lever: 0 }, act: 'pins' },
  { name: '⑨ 放背', dur: 5, to: { back: 0 }, act: 'back' },
  { name: '⑩ 放腿', dur: 5, to: { knee: 0 }, act: 'knee' },
];
export const seqT = SEQ.reduce((a, q) => a + q.dur, 0);
export const ease = (u: number) => u * u * (3 - 2 * u);
const ZERO: Pose = { knee: 0, back: 0, tip: 0, lever: 0, pin: 0 };
export function poseAt(t: number): { pose: Pose; stage: number } {
  let p: Pose = { ...ZERO };
  let rest = Math.max(0, Math.min(seqT, t));
  for (let i = 0; i < SEQ.length; i++) {
    const s = SEQ[i];
    const end: Pose = { ...p, ...s.to };
    if (rest <= s.dur || i === SEQ.length - 1) {
      const e = ease(Math.min(1, rest / s.dur));
      const q = { ...p };
      for (const k of Object.keys(q) as (keyof Pose)[]) q[k] = p[k] + (end[k] - p[k]) * e;
      return { pose: q, stage: i };
    }
    rest -= s.dur;
    p = end;
  }
  return { pose: p, stage: SEQ.length - 1 };
}
export const segStart = (i: number) => SEQ.slice(0, i).reduce((a, q) => a + q.dur, 0);

// ───────────── 造凸块 ─────────────
class Builder {
  pieces: Piece[] = [];
  j: string[] | undefined;
  constructor(public tf: Map3) {}
  private push(V0: V3[], F: number[][]): void { this.pieces.push({ V: V0.map(this.tf), F, j: this.j }); }
  /** 凸多边形的柱：top、bot 两圈点一一对应 */
  prism(top: V3[], bot: V3[]): void {
    const n = top.length;
    const F: number[][] = [Array.from({ length: n }, (_, i) => i), Array.from({ length: n }, (_, i) => n + i)];
    for (let i = 0; i < n; i++) { const k = (i + 1) % n; F.push([i, k, n + k, n + i]); }
    this.push([...top, ...bot], F);
  }
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void {
    this.prism([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]]);
  }
  /** 沿 p→q 的方条，截面 w（沿 side）× t */
  bar(p: V3, q: V3, w: number, t: number, side: V3 = [1, 0, 0]): void {
    const ax = norm(sub(q, p));
    let s = sub(side, mul(ax, dot(side, ax)));
    if (Math.hypot(...s) < 1e-6) s = sub([0, 0, 1], mul(ax, ax[2]));
    s = norm(s);
    const o = cross(ax, s);
    const ring = (c: V3): V3[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => add(c, add(mul(s, (i * w) / 2), mul(o, (k * t) / 2))));
    this.prism(ring(q), ring(p));
  }
  cyl(p: V3, q: V3, r: number, n = 14): void {
    const ax = norm(sub(q, p));
    const s = norm(Math.abs(ax[2]) < 0.9 ? cross(ax, [0, 0, 1]) : cross(ax, [1, 0, 0]));
    const o = cross(ax, s);
    const ring = (c: V3): V3[] => Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n; return add(c, add(mul(s, r * Math.cos(a)), mul(o, r * Math.sin(a)))); });
    this.prism(ring(q), ring(p));
  }
  sphere(c: V3, r: number, n = 8): void {
    const V: V3[] = [[c[0], c[1], c[2] + r]];
    for (let i = 1; i < n; i++) for (let k = 0; k < 2 * n; k++) { const th = (Math.PI * i) / n, ph = (Math.PI * k) / n; V.push([c[0] + r * Math.sin(th) * Math.cos(ph), c[1] + r * Math.sin(th) * Math.sin(ph), c[2] + r * Math.cos(th)]); }
    V.push([c[0], c[1], c[2] - r]);
    const at = (i: number, k: number) => 1 + (i - 1) * 2 * n + (k % (2 * n));
    const F: number[][] = [];
    for (let k = 0; k < 2 * n; k++) F.push([0, at(1, k), at(1, k + 1)]);
    for (let i = 1; i < n - 1; i++) for (let k = 0; k < 2 * n; k++) F.push([at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)]);
    for (let k = 0; k < 2 * n; k++) F.push([V.length - 1, at(n - 1, k + 1), at(n - 1, k)]);
    this.push(V, F);
  }
  /** 圆弧段：每一小段是一块凸体。pt(r, φ, 面)，面 = ±1 是两块板面 */
  sector(pt: (r: number, phi: number, s: number) => V3, r0: number, r1: number, f0: number, f1: number, steps = 12): void {
    for (let i = 0; i < steps; i++) {
      const a = f0 + ((f1 - f0) * i) / steps, c = f0 + ((f1 - f0) * (i + 1)) / steps;
      this.prism([pt(r0, a, 1), pt(r1, a, 1), pt(r1, c, 1), pt(r0, c, 1)], [pt(r0, a, -1), pt(r1, a, -1), pt(r1, c, -1), pt(r0, c, -1)]);
    }
  }
}

/** 开槽的圆弧板：内外两道壁 + 两端收口，中间那道槽留空 */
function slotPlate(T: Builder, pt: (r: number, phi: number, s: number) => V3, R: number, rr: number, phiA: number, phiB: number, wall: number): void {
  const g = rr + 1;
  const ca = r2d(g / R), cw = r2d(wall / R);
  const s0 = phiA - ca, s1 = phiB + ca;
  T.sector(pt, R - g - wall, R - g, s0 - cw, s1 + cw);
  T.sector(pt, R + g, R + g + wall, s0 - cw, s1 + cw);
  T.sector(pt, R - g, R + g, s0 - cw, s0, 1);
  T.sector(pt, R - g, R + g, s1, s1 + cw, 1);
}

/** 推杆两端的耳座：两片侧板夹一根销，中间让出推杆（cx 是推杆轴线的 x） */
function fork(T: Builder, cx: number, y0: number, y1: number, z0: number, z1: number): void {
  T.box(cx - 15, cx - 11, y0, y1, z0, z1);
  T.box(cx + 11, cx + 15, y0, y1, z0, z1);
}

function hull2(pts: V2[]): V2[] {
  const p = [...pts].sort((a, c) => a[0] - c[0] || a[1] - c[1]);
  const crs = (o: V2, a: V2, c: V2) => (a[0] - o[0]) * (c[1] - o[1]) - (a[1] - o[1]) * (c[0] - o[0]);
  const lo: V2[] = [], up: V2[] = [];
  for (const q of p) { while (lo.length >= 2 && crs(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && crs(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createScene(F: any) {
  const b = PELVIS_EDGE;
  const H: number = F.h;
  const G = slatGeom(b, 6, { back: 30, knee: 10, tip: 20, side: 1 }, H);
  const PLAN = bedPieces(b, G);

  // 杠杆（frame.mjs §3 的 leverState，托架坐标 = 背放平时的世界坐标）
  const LEV = F.tipLever;
  const ballAt = (psi: number): V3 => { const c = Math.cos(psi), sn = Math.sin(psi); const [, y, z] = LEV.ballArm; return [0, LEV.pivot[1] + y * c - z * sn, LEV.pivot[2] + y * sn + z * c]; };
  const armEnd = (psi: number): V3 => [0, LEV.pivot[1] + LEV.down * Math.sin(psi), LEV.pivot[2] - LEV.down * Math.cos(psi)];
  const leverCache = new Map<number, number>();
  function leverContact(tipDeg: number, side: 1 | -1): number {
    const key = side * (Math.round(tipDeg * 100) + 1);
    const hit = leverCache.get(key);
    if (hit !== undefined) return hit;
    const s: BedPose = { back: 0, knee: 0, tip: Math.round(tipDeg * 100) / 100, side };
    const zPad = -PLATE - LEV.pad;
    const o = xf([0, 200, zPad], 'T', s, b, H);
    const n = norm(cross(sub(xf([1, 200, zPad], 'T', s, b, H), o), sub(xf([0, 201, zPad], 'T', s, b, H), o)));
    const g = (psi: number) => dot(sub(o, ballAt(psi)), n) - LEV.ballR;
    let lo = 0.05, hi = -1.2;
    for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (g(lo) * g(m) <= 0) hi = m; else lo = m; }
    const v = (lo + hi) / 2;
    leverCache.set(key, v);
    return v;
  }
  const leverPsi = (P: Pose, side: 1 | -1) => (P.tip > 0.01 ? leverContact(P.tip, side) : leverContact(0, side) * P.lever);

  // 凸轮（frame.mjs §4）
  const CAM = F.slats.cam;
  const TH_MAX = d2r(F.slats.thMax);
  const CAM_SHAPES: V2[][] = (F.slats.camPts as V2[][]).map((pts) => {
    const circ: V2[] = Array.from({ length: 48 }, (_, i) => { const a = (2 * Math.PI * i) / 48; return [CAM.r0 * Math.cos(a), CAM.r0 * Math.sin(a)]; });
    return hull2([...pts, ...circ]);
  });
  // 平时停在 −dwell（纯基圆）；拔销那一步先转到 0，翻身时凸轮带着板条走（板条的角由凸轮给，不先于凸轮动）
  const camPsi = (th1: number, pin: number) => (CAM.travel * th1) / TH_MAX - CAM.dwell * (1 - pin);
  const slatYAt = (k: number, x: number) => { const c0 = G.cut(k - 1), c1 = G.cut(k); const f = (-x - b) / (HALF - b); return HIP + ((c0.near + (c0.far - c0.near) * f) + (c1.near + (c1.far - c1.near) * f)) / 2; };

  /** 床板各块跟着谁动 */
  const boardBody = (pc: (typeof PLAN)[number]) => (pc.role === 'slat' ? `slat${pc.slat}` : pc.role === 'seat' ? 'seat' : pc.role === 'leg' ? 'leg' : pc.key);

  /** side：往哪边翻（+1 = +X，人的右手边；−1 = −X，所有翻身的件取镜像） */
  function build(P: Pose, act: Act, SIDE: 1 | -1 = 1): Scene {
    const s: BedPose = { back: P.back, knee: P.knee, tip: P.tip, side: SIDE };
    const mir = (f: Map3): Map3 => (p) => mirX(f(mirX(p)));
    const S = slatState(s, G);
    const parts: ScenePart[] = [];
    const lines: Scene['lines'] = [];
    const on = (...acts: Act[]) => acts.includes(act);
    const part = (id: number, body: string, map: Map3, moving: boolean, fn: (T: Builder, hang: (p: V3, what: string) => void) => void, opts: { pin?: boolean; tag?: V3 } = {}) => {
      const T = new Builder(map);
      const hangs: ScenePart['hangs'] = [];
      fn(T, (p, what) => hangs.push({ p, body, what }));
      parts.push({ id, body, moving, pin: opts.pin, pieces: T.pieces, tag: opts.tag ? map(opts.tag) : undefined, hangs });
    };
    const W: Map3 = (p) => p;
    const M = (key: string): Map3 => (p) => xf(p, key, s, b, H);
    const MB = M('B'), MT = M('T'), MPp = M('Pp'), MPm = M('Pm'), MS = M('seat'), ML = M('leg');
    const MSlat = (k: number): Map3 => { const f: Map3 = (p) => slatPt(p, S.ang[k - 1], s, b, H); return SIDE > 0 ? f : mir(f); };

    // ───── 0. 床架（不动；截面与位置示意）─────
    const RZ0 = -175, RZ1 = -135, FLOOR = -400;
    part(0, 'world', W, false, (T) => {
      for (const sd of [-1, 1]) {
        T.box(sd > 0 ? 560 : -600, sd > 0 ? 600 : -560, 0, LEN + 40, RZ0, RZ1);
        for (const y of [0, 980, LEN]) T.box(sd > 0 ? 560 : -600, sd > 0 ? 600 : -560, y, y + 40, FLOOR, RZ0);
        T.box(sd > 0 ? 450 : -600, sd > 0 ? 600 : -450, 800, 1070, RZ0, -129); // 托髋处弧板（弧板外壁最低 −129）
      }
      for (const [y0, y1] of [[0, 25], [1142, 1172], [1340, 1370], [LEN - 10, LEN + 40]]) T.box(-600, 600, y0, y1, RZ0, RZ1);
      T.j = ['backT']; fork(T, F.backAct.tail[0], 1345, 1365, RZ1, -80);
      T.j = ['legT']; fork(T, F.legAct.tail[0], 1147, 1167, RZ1, -80);
    }, { tag: [-580, 1600, RZ1] });

    // ───── 2. 髋处圆弧槽板（床架上）与滚轮（托架 / 座板上）─────
    const RH: number = F.hip.R;
    const hipPt = (x: number) => (r: number, phi: number, sd: number): V3 => [x + sd * 5, HIP - r * Math.sin(d2r(phi)), H - r * Math.cos(d2r(phi))];
    for (const who of ['carrier', 'seat'] as const) {
      const h = F.hip[who];
      const map = who === 'carrier' ? MB : MS;
      const live = who === 'carrier' ? on('back') : on('knee');
      for (const sd of [-1, 1]) {
        const x = sd * h.x;
        part(2, 'world', W, false, (T) => slotPlate(T, hipPt(x), RH, 13, h.slot.phiMin, h.slot.phiMax, 10), { tag: sd < 0 && who === 'seat' ? [x, HIP, -139] : undefined });
        for (const row of h.rows) {
          const p0: V3 = [x, row.p0[1], row.p0[2]];
          const inward = who === 'carrier' ? -sd : sd;
          part(2, who === 'carrier' ? 'B' : 'seat', map, live, (T) => {
            T.cyl(add(p0, [-8, 0, 0]), add(p0, [8, 0, 0]), 13);
            T.cyl(p0, add(p0, [inward * 18, 0, 0]), 4, 8);
          });
        }
      }
    }

    // ───── 1. 托架（随背转；梁与横梁是示意）─────
    part(1, 'B', MB, on('back'), (T, hang) => {
      for (const sd of [-1, 1]) {
        const xo = sd > 0 ? [420, 448] : [-448, -420];
        T.box(xo[0], xo[1], 40, 900, -75, -45);
        const xa = sd > 0 ? [438, 448] : [-448, -438];
        T.box(xa[0], xa[1], 900, 1100, -115, -50);
        for (const [y0, y1] of [[40, 70], [165, 195], [790, 850]]) T.box(xo[0], xo[1], y0, y1, -155, -45); // 立板
        T.box(sd > 0 ? 30 : -45, sd > 0 ? 45 : -30, 165, 850, -150, -130); // 中线两侧的小纵梁（在翻身推杆两边）
      }
      T.box(-448, 448, 40, 70, -150, -125); // 头端横梁（低于上半段弧板）
      T.box(-448, 448, 165, 195, -155, -130); // 托下挡的横梁（y ≥ 160、低于 −125）
      T.box(-448, 448, 790, 850, -150, -125); // 托下半段弧板的横梁
      for (const [y0, y1] of [[300, 312], [572, 590], [690, 710]]) T.box(-45, 45, y0, y1, -150, -130); // 杠杆铰、推杆尾、凸轮鼓的小横梁（都不在推杆底下）
      T.box(30, 50, 850, 945, -150, -125); // 伸到髋下面、托背推杆头端的臂
      T.j = ['backH']; fork(T, F.backAct.head[0], 925, 945, -125, -78);
      T.j = undefined;
      // 托架顶到 B 底面的立板：放在中线、髋那头（两条斜线在 y 611 交叉，B 越往髋越宽；下半段翻身站在两条斜线边上，立板要离它们远）
      T.box(-10, 10, 880, 905, -150, -25); T.box(-10, 30, 880, 905, -150, -130); hang([0, 892, -25], '托架顶到 B 底面的立板');
    }, { tag: [-434, 520, -45] });

    // ───── 3 / 4. 背推杆、腿推杆 ─────
    const backTail: V3 = F.backAct.tail, backHead = MB(F.backAct.head as V3);
    const legTail: V3 = F.legAct.tail, legHead = MS(F.legAct.head as V3);
    const actuator = (id: number, key: string, tail: V3, head: V3, bodyLen: number, live: boolean, rBody = 22) => {
      const u = norm(sub(head, tail));
      const mid = add(tail, mul(u, bodyLen));
      part(id, `act:${key}`, W, live, (T) => {
        T.j = [`${key}T`]; T.cyl(tail, mid, rBody, 16); T.cyl(add(tail, [-14, 0, 0]), add(tail, [14, 0, 0]), 7, 8);
        T.j = [`${key}H`]; T.cyl(mid, head, 9, 10); T.cyl(add(head, [-14, 0, 0]), add(head, [14, 0, 0]), 7, 8);
      }, { tag: add(tail, mul(u, bodyLen * 0.5)) });
    };
    actuator(3, 'back', backTail, backHead, 360, on('back'));
    actuator(4, 'leg', legTail, legHead, 130, on('knee'), 18);

    // ───── 座板框（随腿转；示意）─────
    part(20, 'seat', MS, on('knee'), (T) => {
      for (const sd of [-1, 1]) {
        T.box(sd > 0 ? 495 : -505, sd > 0 ? 505 : -495, 820, KNEE, -105, -28); // 两侧板（外侧装座板走髋处外层槽的滚轮）
        T.box(sd > 0 ? 60 : -80, sd > 0 ? 80 : -60, 952, KNEE - 6, -45, -25); // 座板中段下的两根纵梁（板条弧板挂在上面）
      }
      // 两道横梁：髋那头贴着床板底走（托架的臂、背推杆都在它下面），膝那头躲开第 6 根板条的滚轴
      T.box(-505, 505, 940, 952, -45, -25);
      T.box(-505, 505, KNEE - 6, KNEE, -60, -34);
      T.j = ['legH']; fork(T, F.legAct.head[0], 925, 952, -100, -45);
    }, { tag: [500, 1250, -45] });

    // ───── 12. 膝铰 ─────
    part(12, 'seat', MS, on('knee'), (T) => { T.j = ['knee']; for (const x of [-130, -45, 45, 130]) T.cyl([x - 40, KNEE, 0], [x + 40, KNEE, 0], 7, 10); }, { tag: [130, KNEE, 0] });

    // ───── 13. 床尾滚轮与导轨 ─────
    for (const sd of [-1, 1]) {
      part(13, 'world', W, false, (T) => {
        T.j = ['footroll']; T.box(sd > 0 ? 545 : -575, sd > 0 ? 575 : -545, 1900, LEN + 60, -72, -55);
        T.j = undefined; for (const y of [1920, LEN + 30]) T.box(sd > 0 ? 560 : -575, sd > 0 ? 575 : -560, y - 10, y + 10, RZ1, -72); // 导轨落到床架纵梁上
      });
      part(13, 'leg', ML, on('knee'), (T) => {
        const c: V3 = [sd * 560, LEN, -40]; // 滚轮轴放在小腿板的尾端：腿抬起时这一点只抬 0.2
        T.j = ['footroll']; T.cyl(add(c, [-9, 0, 0]), add(c, [9, 0, 0]), 15);
        T.j = undefined; T.box(sd * 560 - 6, sd * 560 + 6, LEN - 40, LEN, -40, -25); T.box(sd * 560 - 6, sd * 560 + 6, LEN - 10, LEN + 8, -40, -25);
      }, { tag: sd < 0 ? [sd * 560, LEN, -40] : undefined });
    }

    // ───── 5 / 8. 翻身站 ─────
    const RT: number = F.tipStations.R;
    const perp: V3 = F.tipStations.perp;
    const u1: V3 = tipAxis(1, b, H).u;
    for (const sd of [1, -1]) {
      const m = (p: V3): V3 => (sd > 0 ? p : mirX(p));
      const tipping = sd === SIDE;
      const uu = sd > 0 ? u1 : mirX(u1);
      for (const t of F.tipStations.rows) {
        const c: V3 = [t.x, t.y, H];
        const pt = (r: number, phi: number, f: number): V3 => m([c[0] + perp[0] * r * Math.sin(d2r(phi)) + u1[0] * f * 5, c[1] + perp[1] * r * Math.sin(d2r(phi)) + u1[1] * f * 5, H - r * Math.cos(d2r(phi))]);
        const upper = t.k === 'upper';
        const plateBody = upper ? (sd > 0 ? 'Pp' : 'Pm') : 'B';
        const plateMap = upper ? (sd > 0 ? MPp : MPm) : MB;
        const plateMoving = upper ? (sd < 0 && on('tip')) : on('back');
        const id = upper ? 5 : 8;
        part(id, plateBody, plateMap, plateMoving, (T, hang) => {
          slotPlate(T, pt, RT, 13, t.slot.phiMin, t.slot.phiMax, 10);
          if (upper) {
            // 吊柱只放在侧板自己那一侧（φ < 0）；弧板另一头伸到 T 底下，T 翻起来时离它越来越远
            for (const ph of [t.slot.phiMin - 7, -6]) { const q = pt(RT - 24, ph, 0); /* 从内壁上沿往上，不穿过槽 */ T.bar(q, [q[0], q[1], -PLATE], 12, 10, uu); hang([q[0], q[1], -PLATE], `上半段弧板吊柱 φ ${ph.toFixed(0)}`); }
          } else {
            const q = pt(RT + 24, 0, 0);
            T.bar(q, [q[0], q[1], -150], 16, 10, uu);
          }
        }, { tag: sd > 0 && t.k !== 'lowerB' ? pt(RT + 24, 12, 0) : undefined });
        const rollBody = upper ? 'T' : sd > 0 ? 'Pm' : 'Pp';
        const rollMap = upper ? MT : sd > 0 ? MPm : MPp;
        const rollMoving = (tipping && on('tip')) || on('back');
        // 滚轮架：滚轮平放时在缝的另一边（φ −16、−2，在邻板底下），所以滚轮架是一块与弧板平行、圆心同在斜线上的弧形板，
        // 在 φ +12（翻起那块板自己这一侧）立一根短柱接到板底，再沿同一个圆伸过缝去托住两只滚轮。
        // 它绕斜线转，缝那边的部分只会往下、往自己这边走，碰不到邻板。
        const cp = (r: number, phi: number, f: number): V3 => m([c[0] + perp[0] * r * Math.sin(d2r(phi)) + u1[0] * (-16 + f * 5), c[1] + perp[1] * r * Math.sin(d2r(phi)) + u1[1] * (-16 + f * 5), H - r * Math.cos(d2r(phi))]);
        const ROOT = 12;
        part(id, rollBody, rollMap, rollMoving, (T, hang) => {
          T.j = [`pin:${sd}:${t.k}`];
          T.sector(cp, RT - 26, RT + 16, -20, ROOT + 4, 8); // 往里多伸到内壁那一圈，锥销从内壁穿过来插在这里
          T.j = undefined;
          const top = cp(RT - 26, ROOT, 0);
          T.bar(cp(RT - 26, ROOT, 0), [top[0], top[1], -PLATE], 12, 10, uu);
          hang([top[0], top[1], -PLATE], `${upper ? '上' : '下'}半段滚轮架的柱 φ ${ROOT}`);
          for (const r of t.rollers) {
            const p0 = m(r.p0 as V3);
            T.cyl(add(p0, mul(uu, -8)), add(p0, mul(uu, 8)), 13);
            T.cyl(p0, add(p0, mul(uu, -12)), 4, 8);
          }
        });
      }
    }

    // ───── 6 / 7. 锥销与凸轮鼓 ─────
    const drum: V3 = F.lock.drum;
    part(7, 'B', MB, on('pins'), (T) => { T.cyl(add(drum, [0, -30, 0]), add(drum, [0, 30, 0]), 26, 18); T.box(-8, 8, drum[1] - 10, drum[1] + 10, -130, drum[2] - 20); }, { tag: add(drum, [0, 0, 26]) });
    for (const pin of F.lock.pins) {
      const sd: number = pin.side;
      const upper = pin.station === 'upper';
      // 锥销不放在槽里（翻身时滚轮要从 φ −9 走过去），从弧板内壁（半径 R − 19）穿过去，位置取 frame.mjs 第七版
      const pinP: V3 = pin.p as V3;
      const body = upper ? (sd > 0 ? 'Pp' : 'Pm') : 'B';
      const map = upper ? (sd > 0 ? MPp : MPm) : MB;
      const uu = sd > 0 ? u1 : mirX(u1);
      const pulled = sd === SIDE ? P.pin : 0;
      // 插着：销从弧板另一面穿过槽、插进滚轮架上的孔（滚轮架在 u −21…−11）；拔：往外退 14，离开滚轮架
      const p: V3 = add(pinP, mul(uu, 14 * pulled));
      part(6, body, map, false, (T) => {
        T.j = [`pin:${sd}:${pin.station}`];
        T.cyl(add(p, mul(uu, -19)), add(p, mul(uu, 12)), 5, 10); // Ø10，整根在内壁的厚度里（R − 24…R − 14）
        T.j = undefined;
        T.cyl(add(p, mul(uu, 12)), add(p, mul(uu, 18)), 11, 10);
      }, { pin: pulled > 0.5, tag: sd > 0 && upper ? add(p, mul(uu, 18)) : undefined });
      lines.push({ kind: 'cable', a: map(add(p, mul(uu, 18))), b: MB(drum) });
    }

    // ───── 9. 翻身杠杆、推杆、万向球、钢垫、下挡 ─────
    const psi = leverPsi(P, SIDE);
    const piv: V3 = LEV.pivot;
    const ae = armEnd(psi), ball = ballAt(psi);
    const leverLive = on('lever', 'tip');
    part(9, 'lever', MB, leverLive, (T) => {
      T.j = ['levH']; T.bar(piv, ae, 16, 16);
      T.j = ['ball']; T.bar(piv, ball, 16, 16); T.sphere(ball, LEV.ballR, 8);
      T.j = ['levP']; T.cyl(add(piv, [-26, 0, 0]), add(piv, [26, 0, 0]), 7, 10);
    }, { tag: ball });
    part(9, 'B', MB, false, (T) => {
      T.j = ['levP']; for (const sd of [-1, 1]) T.box(sd > 0 ? 18 : -26, sd > 0 ? 26 : -18, 300, piv[1] + 50, -135, piv[2] + 10);
      T.j = ['stop'];
      const fs: V3 = LEV.flatStop;
      T.box(-10, 10, fs[1] - 10, 195, -145, -130);
      T.cyl([fs[0], fs[1], -130], [fs[0], fs[1], -PLATE - 0.5], 9, 10);
      T.j = ['levT']; T.box(-12, 12, LEV.tail[1] - 8, 572, -150, LEV.tail[2] + 8);
    });
    part(9, 'T', MT, on('tip'), (T) => { T.j = ['ball']; T.box(-80, 80, 180, 280, -PLATE - LEV.pad, -PLATE); });
    {
      const tail: V3 = LEV.tail;
      const u = norm(sub(ae, tail));
      const mid = add(tail, mul(u, 170));
      part(9, 'act:lev', MB, leverLive, (T) => { T.j = ['levT']; T.cyl(tail, mid, 21, 16); T.j = ['levH']; T.cyl(mid, ae, 8, 10); });
    }

    // ───── 10 / 11. 板条弧板与滚轮，凸轮轴 ─────
    const SL = F.slats;
    const psiCam = camPsi(S.ang[0], P.pin);
    for (const sd of [-1, 1]) {
      const m = (p: V3): V3 => (sd < 0 ? p : mirX(p));
      const far = sd === -SIDE;
      for (let k = 1; k <= 6; k++) {
        const yk = slatYAt(k, -155);
        const slatBody = far ? `slat${k}` : 'seat';
        const slatMap: Map3 = far ? MSlat(k) : MS;
        for (const dy of [-SL.pairGap / 2, SL.pairGap / 2]) {
          const pt = (r: number, phi: number, f: number): V3 => m([-180 - r * Math.sin(d2r(phi)), yk + dy + f * 3, H - r * Math.cos(d2r(phi))]);
          part(10, 'seat', MS, on('knee'), (T) => {
            slotPlate(T, pt, SL.R, 10, SL.slot.phiMin, SL.slot.phiMax, 6);
            const q = pt(SL.R - 11, SL.slot.phiMin - 3.6, 0); T.bar(q, [q[0], q[1], -45], 8, 6, [0, 1, 0]); // 弧板靠中线那头挂到座板中段的纵梁上
          }, { tag: far && k === 3 && dy > 0 ? pt(SL.R + 17, 5, 0) : undefined });
        }
        const rp = (phi: number): V3 => [-180 - SL.R * Math.sin(d2r(phi)), yk, H - SL.R * Math.cos(d2r(phi))];
        const r1 = rp(SL.phi[0]), r2 = rp(SL.phi[1]);
        part(10, slatBody, (p) => slatMap(m(p)), (far && on('tip')) || on('knee'), (T, hang) => {
          // 每个位置两只滚轮，各在一片弧板的槽里；滚轴穿过中间的支架
          for (const r of [r1, r2]) { for (const dy of [-SL.pairGap / 2, SL.pairGap / 2]) T.cyl(add(r, [0, dy - 5, 0]), add(r, [0, dy + 5, 0]), 10, 12); T.cyl(add(r, [0, -26, 0]), add(r, [0, 26, 0]), 4, 8); }
          const a: V3 = [-193, yk, -PLATE], c: V3 = [-193, yk, r2[2] - 4];
          T.bar(a, c, 10, 12, [0, 1, 0]);
          T.bar(c, r2, 10, 12, [0, 1, 0]);
          T.bar(r2, r1, 10, 12, [0, 1, 0]);
          hang(m(a), `第 ${k} 根板条的滚轮支架`);
        });
      }
      const z0: number = CAM.z;
      const ps = far ? psiCam : -CAM.dwell;
      part(11, far ? 'cam-far' : 'cam-near', (p) => MS(m(p)), (far && on('tip')) || on('knee'), (T) => {
        T.j = ['shaft']; T.cyl([CAM.x, CAM.y0, z0], [CAM.x, CAM.y1, z0], 12, 12);
        T.j = undefined;
        const cps = Math.cos(d2r(ps)), sps = Math.sin(d2r(ps));
        SL.cams.forEach((cm: { y: number }, i: number) => {
          const shape = CAM_SHAPES[i].map(([x0, z]) => [CAM.x + x0 * cps - z * sps, z0 + x0 * sps + z * cps] as V2);
          const y0 = cm.y - CAM.width / 2, y1 = cm.y + CAM.width / 2;
          T.prism(shape.map(([x, z]) => [x, y1, z] as V3), shape.map(([x, z]) => [x, y0, z] as V3));
        });
        T.j = ['shaft']; T.cyl([CAM.x, CAM.y0 + 1, z0], [CAM.x, CAM.y0 + 11, z0], 20, 16);
      }, { tag: far ? [CAM.x, 1160, z0 - 60] : undefined });
      part(11, 'seat', (p) => MS(m(p)), on('knee'), (T) => {
        T.j = ['shaft'];
        for (const [y0, y1] of [[976, 986], [1318, 1328]]) T.box(CAM.x - 15, CAM.x + 15, y0, y1, z0 - 20, -40);
        T.box(CAM.x - 15, CAM.x + 15, 952, 976, -45, -40); // 床头那只轴承座连到横梁
        T.j = undefined;
        T.box(CAM.x, CAM.x + 80, 925, 985, -150, -100);
        T.box(CAM.x + 60, CAM.x + 80, 940, 952, -100, -45); // 吊架挂到髋那头的横梁上
        T.cyl([CAM.x + 40, 985, -125], [CAM.x + 40, 996, -125], 20, 16);
      });
      const beltA: V3 = m([CAM.x, 991, z0]), beltB: V3 = m([CAM.x + 40, 991, -125]);
      const nrm: V3 = norm(cross(norm(sub(beltB, beltA)), [0, 1, 0]));
      for (const sg of [20, -20]) lines.push({ kind: 'belt', a: MS(add(beltA, mul(nrm, sg))), b: MS(add(beltB, mul(nrm, sg))) });
    }

    // ───── 床板 ─────
    const swapKey = (k: string) => (k === 'Pp' ? 'Pm' : k === 'Pm' ? 'Pp' : k);
    const boards: SceneBoard[] = PLAN.map((pc0) => {
      // 往 −X 翻：整套板取镜像，两块侧板互换名字
      const pc = SIDE > 0 ? pc0 : { ...pc0, key: swapKey(pc0.key), poly: pc0.poly.map(([x, y]) => [-x, y] as V2).reverse() };
      const f: Map3 = SIDE > 0 ? pieceMap(pc0, s, b, H, S) : pc0.role === 'tip' || pc0.role === 'back' ? (p) => xf(p, pc.key, s, b, H) : mir(pieceMap(pc0, s, b, H, S));
      const T = new Builder(f);
      T.prism(pc.poly.map(([x, y]) => [x, y, 0] as V3), pc.poly.map(([x, y]) => [x, y, -PLATE] as V3));
      const moving = (on('knee') && (pc.role === 'seat' || pc.role === 'slat' || pc.role === 'leg')) || (on('back') && (pc.role === 'back' || pc.role === 'tip')) || (on('tip') && (pc.role === 'tip' || pc.role === 'slat'));
      const top = pc.poly.map(([x, y]) => f([x, y, 0]));
      const cx = pc.poly.reduce((a, q) => a + q[0], 0) / pc.poly.length, cy = pc.poly.reduce((a, q) => a + q[1], 0) / pc.poly.length;
      if (pc.role === 'leg') T.pieces[0].j = ['knee'];
      return { key: pc.key, body: boardBody(pc), moving, piece: T.pieces[0], poly: pc.poly, edges: top.map((p, i) => [p, top[(i + 1) % top.length]] as [V3, V3]), centre: f([cx, cy, -12]) };
    });

    // ───── 转轴（虚线）─────
    const axes: Scene['axes'] = [{ a: [-HALF - 60, HIP, H], b: [HALF + 60, HIP, H], live: on('knee', 'back') }];
    for (const sd of [1, -1]) {
      axes.push({ a: MB([lineX(HIP, sd, b), HIP, H]), b: MB([lineX(0, sd, b), 0, H]), live: sd === SIDE && on('tip') });
      axes.push({ a: MS([-sd * 180, HIP, H]), b: MS([-sd * 180, KNEE, H]), live: sd === -SIDE && on('tip') });
    }

    const f0 = (v: number) => v.toFixed(0);
    const pinsOut = P.pin > 0.5;
    const reads: Record<string, string> = {
      背推杆两铰距: `${f0(dist(backTail, backHead))}（420 → 564）`,
      腿推杆两铰距: `${f0(dist(legTail, legHead))}（222 → 173）`,
      翻身推杆两铰距: `${f0(dist(LEV.tail, ae))}（230 → 261）`,
      杠杆转过: `${f0(-r2d(psi))}°`,
      远侧凸轮轴转到: `${f0(psiCam)}°（平时 −5°，最深 90°）`,
      '远侧第 1 / 6 根板条': `${r2d(S.ang[0]).toFixed(1)}° / ${r2d(S.ang[5]).toFixed(1)}°`,
      锥销: pinsOut ? (SIDE > 0 ? '+X 斜线两根拔出，−X 两根插着' : '−X 斜线两根拔出，+X 两根插着') : '四根插着',
      凸轮鼓: pinsOut ? (SIDE > 0 ? '往 +X 翻那一档' : '往 −X 翻那一档') : '中间档',
    };
    return { parts, boards, lines, axes, reads, psi, psiCam };
  }

  return { build, PLAN, G, boardBody, H, b };
}
