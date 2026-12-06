'use client';

import { useEffect, useRef, useState } from 'react';
import type { Vec3 } from '../../src/lib/linkage/solver3d';
import { OrbitCamera } from '../../src/lib/linkage/camera3d';
import { FlatRenderer } from '../../src/lib/linkage/gl3d';
import {
  A_HEAD, GETUP, HALF, HIP, KNEE, LEN, PELVIS_EDGE, T_MAT,
  bodyPolys, clipPoly, moving, pieces, slatGeom, slatPoly, slatPt, slatState, xf,
  type BedPose, type SlatGeom, type V2, type V3,
} from '../../src/lib/sleep/backrest';
import { useBenchLoop } from './useBenchLoop';
import { LabFold, LabPause, LabViewDock } from './LabCtl';
import { LabControlLabel } from './LabControlLabel';
import { attachLabCamera } from './labCameraInput';
import { useBenchLang } from './LabLanguage';
import { planFromHash } from './planHash';

/**
 * Lab 3-1 · 背板怎么抬（2026-12-06，作者「新开一个项目 3 的 lab，讨论背板抬起的问题，这次要立体的」）。
 *
 * 几何全在 src/lib/sleep/backrest.ts（与出图脚本 scripts/sleep-backrest/draft.mjs 同一份，
 * 方案见 项目三_背板分块设计.md）；这里只管摆、画、交互。装备沿用 3D 台架那一套：
 * gl3d FlatRenderer + OrbitCamera 转盘（Z 朝上），装备零改。
 *
 * 画的是：床板（每块 25 厚）、床垫（按块画，半透明，示意）、人（中间那个参照人体的平面轮廓，贴在床垫顶面）、
 * 转轴（髋线、翻身的斜线、板条的长铰）与直杆（示意）。床垫上面那层连续的舒适层不画。
 *
 * 一处装备的约定要绕开：gl3d 的视空间是「屏幕 x 右、y 下、z 朝人」，从右手系的世界转进去会镜像，
 * 所以这里把 x 取反再交给渲染器（往 +X 翻的出口才真的画在人的右手边）。
 */

type SchemeKey = 'mid' | 'edge' | 'slats';
type AxisKey = 'deck' | 'top';
type ViewKey = 'axon' | 'foot' | 'left' | 'right' | 'top';
type Pose = { knee: number; back: number; tip: number };
type RGB = [number, number, number];

export const BACKREST_SCHEMES: readonly { key: SchemeKey; bHip: number; zh: string; en: string }[] = [
  { key: 'mid', bHip: 0, zh: '第一版', en: 'First draft' },
  { key: 'edge', bHip: PELVIS_EDGE, zh: '骨盆外缘', en: 'Pelvis edge' },
  { key: 'slats', bHip: PELVIS_EDGE, zh: '加板条', en: '+ Slats' },
];
const SLAT_COUNTS = [6, 8, 10] as const;
const PLATE = 25; // 床板厚（画图用）
const BAR_OUT = 16; // 直杆在床边外面多远

/**
 * 一遍起身（设计稿 §7 的顺序与角度、§8 到点前的三小步）。
 * 起身那三步（腿 · 背 · 翻）按设计稿的目标时长放；到点前十分钟、离床后放平约 60 s，这两段快放。
 * gone = 人在不在床上（0 在 · 1 已下床）：设计稿里各段是人离床以后才放平的。
 */
type Step = { to: Partial<Pose>; gone?: number; dur: number; zh: string; en: string };
const PRE = 3.3; // §8：到点前 −9、−6、−3 分钟各抬一次背，每次约 3.3°、约 1 秒
const SEQ: Step[] = [
  { to: {}, dur: 1.6, zh: '睡着 · 平躺', en: 'Asleep · flat' },
  { to: { back: PRE }, dur: 0.9, zh: '到点前 9 分钟 · 背抬一小下（假设，快放）', en: '9 min before · back up a step (assumed, sped up)' },
  { to: {}, dur: 0.8, zh: '到点前 9 分钟 · 背抬一小下（假设，快放）', en: '9 min before · back up a step (assumed, sped up)' },
  { to: { back: 2 * PRE }, dur: 0.9, zh: '到点前 6 分钟 · 再一小下', en: '6 min before · another step' },
  { to: {}, dur: 0.8, zh: '到点前 6 分钟 · 再一小下', en: '6 min before · another step' },
  { to: { back: GETUP.back / 3 }, dur: 0.9, zh: '到点前 3 分钟 · 背停在约 10°', en: '3 min before · back at about 10°' },
  { to: {}, dur: 1.4, zh: '到点 · 人按键起身', en: 'Wake time · the person presses the key' },
  { to: { knee: GETUP.knee }, dur: 5, zh: '1 · 腿抬 10°（约 5 秒）', en: '1 · Legs 10° (about 5 s)' },
  { to: { back: GETUP.back }, dur: 7, zh: '2 · 背 10° → 30°（约 7 秒）', en: '2 · Back 10° → 30° (about 7 s)' },
  { to: { tip: GETUP.tip }, dur: 7, zh: '3 · 往出口那边翻 20°（约 7 秒）', en: '3 · Tip 20° to the exit (about 7 s)' },
  { to: {}, dur: 1.6, zh: '停住', en: 'Hold' },
  { to: {}, gone: 1, dur: 1.8, zh: '4 · 人自己下床', en: '4 · The person gets off' },
  { to: { knee: 0, back: 0, tip: 0 }, gone: 1, dur: 6, zh: '5 · 离床后各段放平（约 60 秒，快放）', en: '5 · Off the bed, all lower (about 60 s, sped up)' },
  { to: {}, gone: 0, dur: 1.2, zh: '平躺', en: 'Flat' },
];
const SEQ_T = SEQ.reduce((a, s) => a + s.dur, 0);
const ease = (u: number) => u * u * (3 - 2 * u);
function poseAt(t: number): { pose: Pose; gone: number; stage: number } {
  let p: Pose = { knee: 0, back: 0, tip: 0 };
  let g = 0;
  let rest = ((t % SEQ_T) + SEQ_T) % SEQ_T;
  for (let i = 0; i < SEQ.length; i++) {
    const s = SEQ[i];
    const end: Pose = { ...p, ...s.to };
    const g1 = s.gone ?? g;
    if (rest <= s.dur) {
      const e = ease(Math.min(1, rest / s.dur));
      return {
        pose: { knee: p.knee + (end.knee - p.knee) * e, back: p.back + (end.back - p.back) * e, tip: p.tip + (end.tip - p.tip) * e },
        gone: g + (g1 - g) * e,
        stage: i,
      };
    }
    rest -= s.dur;
    p = end;
    g = g1;
  }
  return { pose: p, gone: g, stage: SEQ.length - 1 };
}

// 转盘（Z 朝上）的姿态：环绕角 yaw、俯仰 pitch（负 = 从上往下看）。渲染系里 x 已取反，见文件头。
const rotX = (t: number) => { const c = Math.cos(t); const s = Math.sin(t); return [1, 0, 0, 0, c, -s, 0, s, c]; };
const rotZ = (t: number) => { const c = Math.cos(t); const s = Math.sin(t); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
const mul3 = (a: number[], b: number[]) => { const r: number[] = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return r; };
const turntable = (yaw: number, pitch: number) => mul3(rotX(pitch), mul3(rotX(Math.PI / 2), rotZ(yaw)));
// 每个视角自己的取景（scale = px/mm）：床长 2000、背抬起后高约 700，顶视要比侧视缩得多才装得下
const VIEWS: Record<ViewKey, { yaw: number; pitch: number; scale: number; zh: string; en: string }> = {
  axon: { yaw: 0.72, pitch: -0.62, scale: 0.25, zh: '轴测', en: 'Axon' },
  foot: { yaw: 0, pitch: -0.3, scale: 0.32, zh: '床尾', en: 'Foot end' },
  left: { yaw: Math.PI / 2, pitch: -0.22, scale: 0.27, zh: '左侧', en: 'Left side' },
  right: { yaw: -Math.PI / 2, pitch: -0.22, scale: 0.27, zh: '右侧', en: 'Right side' },
  top: { yaw: 0, pitch: -Math.PI / 2, scale: 0.21, zh: '顶', en: 'Top' },
};
const PIVOT = { x: 0, y: 1000, z: 280 };
const VIEW_ORDER: ViewKey[] = ['axon', 'foot', 'left', 'right', 'top'];
const VIEW_ANIM_S = 0.6;

// 暗底配色：不动的板中性灰；跟着翻的几块与远侧板条用项目三的石板蓝（颜色只表示项目）；床垫暖白半透明；人用台架共用的暖灰
const BOARD: [RGB, RGB] = [[0.1, 0.105, 0.11], [0.6, 0.62, 0.63]];
const TIP: [RGB, RGB] = [[0.07, 0.11, 0.14], [0.5, 0.66, 0.78]];
const SLAT: [RGB, RGB] = [[0.08, 0.12, 0.15], [0.6, 0.75, 0.86]];
const MATT: [RGB, RGB] = [[0.3, 0.29, 0.27], [0.86, 0.84, 0.79]];
const FIG: [RGB, RGB] = [[0.13, 0.12, 0.11], [0.66, 0.62, 0.56]];
const C_EDGE: RGB = [0.06, 0.065, 0.07];
const C_MEDGE: RGB = [0.62, 0.6, 0.56];
const C_AXIS: RGB = [0.62, 0.8, 0.93];
const C_FLOOR: RGB = [0.3, 0.32, 0.34];

/** 平面上的一块：role 决定它怎么动 */
interface PlanPiece {
  key: string;
  role: 'tip' | 'back' | 'seat' | 'leg' | 'slat';
  poly: V2[];
  slat?: number;
  /** 贴在这块床垫顶面上的人（已按这块裁好的凸多边形） */
  body: V2[][];
}

/** 简单多边形的耳切三角化（人体轮廓只做一次） */
function earcut(poly: V2[]): [V2, V2, V2][] {
  let pts = [...poly];
  const area = pts.reduce((a, q, i) => { const r = pts[(i + 1) % pts.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0);
  if (area < 0) pts = pts.reverse();
  const out: [V2, V2, V2][] = [];
  const crs = (a: V2, b: V2, c: V2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let guard = 0;
  while (pts.length > 3 && guard++ < 4000) {
    let cut = false;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[(i + pts.length - 1) % pts.length];
      const b = pts[i];
      const c = pts[(i + 1) % pts.length];
      if (crs(a, b, c) <= 1e-9) continue;
      const inside = pts.some((p) => p !== a && p !== b && p !== c && crs(a, b, p) >= 0 && crs(b, c, p) >= 0 && crs(c, a, p) >= 0);
      if (inside) continue;
      out.push([a, b, c]);
      pts.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  if (pts.length === 3) out.push([pts[0], pts[1], pts[2]]);
  return out;
}
let BODY_TRIS: [V2, V2, V2][] | null = null;
const bodyTris = () => (BODY_TRIS ??= bodyPolys().flatMap(earcut));

/** 一个方案（加板条时连板条数）的全部平面块；按 +X 为出口算，往 −X 翻时整体取镜像 */
function planPieces(scheme: SchemeKey, G: SlatGeom | null): PlanPiece[] {
  const b = BACKREST_SCHEMES.find((s) => s.key === scheme)!.bHip;
  const P = pieces(b);
  const out: Omit<PlanPiece, 'body'>[] = [];
  for (const k of ['T', 'Pm', 'Pp', 'B'] as const) {
    const poly = P[k];
    if (poly) out.push({ key: k, role: moving(k, 1) ? 'tip' : 'back', poly });
  }
  if (scheme === 'slats' && G) {
    out.push({ key: 'seat', role: 'seat', poly: [[-b, HIP], [b, HIP], [b, KNEE], [-b, KNEE]] });
    for (const sd of [-1, 1]) {
      // sd = −1：远侧（跟着翻）；+1：出口那侧，同样切开、这次不动（往另一边翻时用）
      const mir = (poly: V2[]): V2[] => (sd < 0 ? poly : poly.map(([x, y]) => [-x, y] as V2).reverse());
      out.push({ key: `lip${sd}`, role: 'seat', poly: mir([[-HALF, HIP], [-b, HIP], [-HALF, HIP + G.F]]) });
      for (let k = 1; k <= G.n; k++) out.push({ key: `s${sd}${k}`, role: sd < 0 ? 'slat' : 'seat', poly: mir(slatPoly(G, k)), slat: k });
    }
  } else {
    out.push({ key: 'seat', role: 'seat', poly: [[-HALF, HIP], [HALF, HIP], [HALF, KNEE], [-HALF, KNEE]] });
  }
  out.push({ key: 'leg', role: 'leg', poly: [[-HALF, KNEE], [HALF, KNEE], [HALF, LEN], [-HALF, LEN]] });
  const tris = bodyTris();
  return out.map((pc) => ({
    ...pc,
    body: tris.map((t) => clipPoly(t, pc.poly)).filter((q) => q.length > 2),
  }));
}

/** 平面上的这条边是不是床的外边（床边、床头、床尾） */
const onRim = (p: V2, q: V2): boolean => {
  const eq = (a: number, b: number) => Math.abs(a - b) < 1e-6;
  return (eq(p[0], q[0]) && eq(Math.abs(p[0]), HALF)) || (eq(p[1], q[1]) && (eq(p[1], 0) || eq(p[1], LEN)));
};

/** 平面着色三角形流（位置 + 法向，步长 6） */
class Tris {
  a: number[] = [];
  tri(p: V3, q: V3, r: V3): void {
    const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2];
    const vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    for (const s of [p, q, r]) this.a.push(s[0], s[1], s[2], nx, ny, nz);
  }
  /** 凸多边形柱：顶面、底面扇形三角化 + 侧面 */
  prism(top: V3[], bot: V3[]): void {
    const n = top.length;
    for (let i = 1; i + 1 < n; i++) {
      this.tri(top[0], top[i], top[i + 1]);
      this.tri(bot[0], bot[i + 1], bot[i]);
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      this.tri(top[i], top[j], bot[j]);
      this.tri(top[i], bot[j], bot[i]);
    }
  }
  fan(poly: V3[]): void {
    for (let i = 1; i + 1 < poly.length; i++) this.tri(poly[0], poly[i], poly[i + 1]);
  }
  f32(): Float32Array {
    return new Float32Array(this.a);
  }
}

const COPY = {
  zh: {
    aria: '项目三背板怎么抬：床板、床垫与人的立体模型；按起身的顺序到点前背抬到约 10°、腿抬起（膝往上拱）、背抬到 30°、往出口那边翻，人下床后各段放平；可切方案、出口在哪边、板条数、转轴放在哪一层，可拖拽旋转',
    kicker: '实验 3-1 / 项目三',
    title: '背板怎么抬',
    sub: { mid: '第一版 · 两条斜线从髋的中点出发', edge: '两条斜线从骨盆外缘出发，在下背交叉', slats: '骨盆外缘 · 座板远侧切成板条，往膝一级级降到 0' },
    hint: '拖拽旋转 · 右键平移 · 滚轮缩放（放大后）',
    exit: { 1: '出口在右手边', [-1]: '出口在左手边' } as Record<number, string>,
    axis: { deck: '转轴在床板面', top: '转轴在床垫顶面' },
    corner: '远侧髋角',
    up: '高',
    fwd: '往脚',
    slatEnds: '板条远端',
    trough: '沟宽',
    surplus: '上面那层多',
    noGl: '这台机器跑不了 3D',
  },
  en: {
    aria: 'Project III, how the backrest lifts: a 3D model of the bed boards, mattress and a person; in getting-up order the back is at about 10° by wake time, the thighs lift with the knee rising, the back lifts to 30° and the bed tips toward the exit, then everything lowers once the person is off; scheme, exit side, number of slats and the layer the pivots sit on can be switched; drag to orbit',
    kicker: 'Lab 3-1 / Project III',
    title: 'How the backrest lifts',
    sub: { mid: 'First draft · both diagonals start at the middle of the hip line', edge: 'Both diagonals start at the pelvis edges and cross at the lower back', slats: 'Pelvis edge · the far side of the seat cut into slats that step down to the knee' },
    hint: 'Drag to orbit · right-drag to pan · wheel zooms when expanded',
    exit: { 1: 'Exit on the right', [-1]: 'Exit on the left' } as Record<number, string>,
    axis: { deck: 'Pivots on the boards', top: 'Pivots at the mattress top' },
    corner: 'Far hip corner',
    up: 'up',
    fwd: 'toward feet',
    slatEnds: 'Slat ends',
    trough: 'gap',
    surplus: 'top layer longer by',
    noGl: '3D is not available on this device',
  },
} as const;

export function BackrestBench({
  active = true,
  controls = true,
  onLight = false,
  lang: explicitLang,
}: {
  active?: boolean;
  controls?: boolean;
  onLight?: boolean;
  lang?: 'en' | 'zh';
}) {
  const lang = useBenchLang(explicitLang);
  const L = COPY[lang];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [scheme, setScheme] = useState<SchemeKey>('slats');
  const [side, setSide] = useState<1 | -1>(1);
  const [slatN, setSlatN] = useState<(typeof SLAT_COUNTS)[number]>(6);
  const [axis, setAxis] = useState<AxisKey>('top');
  const [paused, setPaused] = useState(false);
  const [pose, setPose] = useState<Pose>({ knee: 0, back: 0, tip: 0 });
  const [stage, setStage] = useState(0);
  const [matt, setMatt] = useState(0.3);
  const [showBody, setShowBody] = useState(true);
  const [showAxes, setShowAxes] = useState(true);
  const [showBar, setShowBar] = useState(true);
  const [persp, setPersp] = useState(false);
  const [view, setView] = useState<ViewKey>('axon');
  const [read, setRead] = useState({ up: 0, fwd: 0, ends: [] as number[], trough: 0, surplus: 0 });
  const [note, setNote] = useState('');

  // 交给渲染循环的当前设定（主 effect 只建一次，按 ref 现读）
  const cfg = useRef({ scheme, side, slatN, axis, paused, matt, showBody, showAxes, showBar });
  cfg.current = { scheme, side, slatN, axis, paused, matt, showBody, showAxes, showBar };
  const manualRef = useRef<Pose | null>(null);
  const apiRef = useRef<{ step: (dt: number) => void; restart: () => void; viewTo: (k: ViewKey) => void; viewHome: () => void; setPersp: (on: boolean) => void } | null>(null);

  // 深链：/lab#lab3-1-mid 之类
  useEffect(() => {
    const k = planFromHash('3-1', BACKREST_SCHEMES.map((s) => s.key));
    if (k) setScheme(k);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cam = new OrbitCamera({ cx: 350, cy: 260, pivot: PIVOT, scale: VIEWS.axon.scale, zoomMin: 0.5, zoomMax: 4, mode: 'turntable', upAxis: 'z' });
    const home = () => { cam.reset(); cam.retarget(PIVOT, VIEWS.axon.scale); cam.setOrientation(turntable(VIEWS.axon.yaw, VIEWS.axon.pitch)); };
    home();
    let R: FlatRenderer | null = null;
    try {
      R = new FlatRenderer(canvas, 700, 520, 1700);
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'WebGL');
      return;
    }
    const renderer = R;

    // 平面块按（方案, 板条数）缓存；板条几何按（板条数, 转轴层）缓存
    const planCache = new Map<string, PlanPiece[]>();
    const geoCache = new Map<string, SlatGeom>();
    const geoOf = (bHip: number, n: number, zAxis: number) => {
      const key = `${bHip}:${n}:${zAxis}`;
      let G = geoCache.get(key);
      if (!G) { G = slatGeom(bHip, n, { back: GETUP.back, knee: GETUP.knee, tip: GETUP.tip, side: 1 }, zAxis); geoCache.set(key, G); }
      return G;
    };

    let t = 0;
    let viewAnim: { y0: number; p0: number; s0: number; y1: number; p1: number; s1: number; u: number } | null = null;
    let yawNow = VIEWS.axon.yaw;
    let pitchNow = VIEWS.axon.pitch;
    let scaleNow = VIEWS.axon.scale;
    let lastPose = '';
    let lastRead = '';

    const draw = (P: Pose, gone = 0): void => {
      const c = cfg.current;
      const sch = BACKREST_SCHEMES.find((s) => s.key === c.scheme)!;
      const b = sch.bHip;
      const Z = c.axis === 'top' ? T_MAT : 0;
      const G = geoOf(b, c.slatN, Z);
      const planKey = `${c.scheme}:${c.slatN}`;
      let plan = planCache.get(planKey);
      if (!plan) { plan = planPieces(c.scheme, c.scheme === 'slats' ? G : null); planCache.set(planKey, plan); }
      const st: BedPose = { back: P.back, knee: P.knee, tip: P.tip, side: 1 };
      const S = slatState(st, G);
      const sx = -c.side; // 先按 +X 为出口算，再按出口取镜像；渲染器要的 x 再取一次反（文件头）
      const toR = (p: V3): V3 => [sx * p[0], p[1], p[2]];
      const vec = (p: V3): Vec3 => ({ x: sx * p[0], y: p[1], z: p[2] });
      const mapOf = (pc: PlanPiece) => {
        if (pc.role === 'slat') { const th = S.ang[(pc.slat ?? 1) - 1]; return (p: V3) => slatPt(p, th, st, b, Z); }
        if (pc.role === 'seat') return (p: V3) => xf(p, 'seat', st, b, Z);
        if (pc.role === 'leg') return (p: V3) => xf(p, 'leg', st, b, Z);
        return (p: V3) => xf(p, pc.key, st, b, Z);
      };

      renderer.beginFrame(cam);
      const groups = { board: new Tris(), tip: new Tris(), slat: new Tris(), body: new Tris() };
      const edges: { a: Vec3; b: Vec3 }[] = [];
      const medges: { a: Vec3; b: Vec3 }[] = [];
      const matts: { data: Float32Array; depth: number }[] = [];
      for (const pc of plan) {
        const f = mapOf(pc);
        const top = pc.poly.map(([x, y]) => toR(f([x, y, 0])));
        const bot = pc.poly.map(([x, y]) => toR(f([x, y, -PLATE])));
        const g = pc.role === 'tip' ? groups.tip : pc.role === 'slat' ? groups.slat : groups.board;
        g.prism(top, bot);
        for (let i = 0; i < top.length; i++) {
          const j = (i + 1) % top.length;
          edges.push({ a: { x: top[i][0], y: top[i][1], z: top[i][2] }, b: { x: top[j][0], y: top[j][1], z: top[j][2] } });
        }
        const mtop = pc.poly.map(([x, y]) => toR(f([x, y, T_MAT])));
        if (c.matt > 0.02) {
          // 床垫只画顶面与床边外围的侧面：块与块之间的隔面在半透明下会叠成一排条纹，
          // 块缝改由顶面描线交代；折处挤进去的地方顶面会叠成两层，张开的地方露出下面的床板
          const mt = new Tris();
          mt.fan(mtop);
          for (let i = 0; i < pc.poly.length; i++) {
            const j = (i + 1) % pc.poly.length;
            if (!onRim(pc.poly[i], pc.poly[j])) continue;
            mt.tri(mtop[i], mtop[j], top[j]);
            mt.tri(mtop[i], top[j], top[i]);
          }
          let cx = 0, cy = 0, cz = 0;
          for (const q of mtop) { cx += q[0]; cy += q[1]; cz += q[2]; }
          const n = mtop.length;
          matts.push({ data: mt.f32(), depth: cam.project({ x: cx / n, y: cy / n, z: cz / n - T_MAT / 2 }).depth });
          for (let i = 0; i < n; i++) { const j = (i + 1) % n; medges.push({ a: { x: mtop[i][0], y: mtop[i][1], z: mtop[i][2] }, b: { x: mtop[j][0], y: mtop[j][1], z: mtop[j][2] } }); }
        }
        if (c.showBody) for (const q of pc.body) groups.body.fan(q.map(([x, y]) => toR(f([x, y, T_MAT + 2]))));
      }
      renderer.drawDynamicMesh(groups.board.f32(), BOARD[0], BOARD[1]);
      renderer.drawDynamicMesh(groups.tip.f32(), TIP[0], TIP[1]);
      renderer.drawDynamicMesh(groups.slat.f32(), SLAT[0], SLAT[1]);
      // 人：下床那一段淡出（设计稿 §7 第 4–5 步：人离床以后各段才放平）
      const bodyA = c.showBody ? 1 - gone : 0;
      if (bodyA > 0.985) renderer.drawDynamicMesh(groups.body.f32(), FIG[0], FIG[1]);
      renderer.drawLines(edges, C_EDGE, 0.006);
      // 地面上放平时的床边（参照）
      const fz = -PLATE - 4;
      const foot: V3[] = [[-HALF, 0, fz], [HALF, 0, fz], [HALF, LEN, fz], [-HALF, LEN, fz]];
      renderer.drawLines(foot.map((p, i) => ({ a: vec(p), b: vec(foot[(i + 1) % 4]) })), C_FLOOR);
      if (c.showAxes) {
        const ax: { a: Vec3; b: Vec3 }[] = [];
        ax.push({ a: vec(xf([-HALF - 40, HIP, Z], 'seat', st, b, Z)), b: vec(xf([HALF + 40, HIP, Z], 'seat', st, b, Z)) });
        ax.push({ a: vec(xf([-HALF - 40, KNEE, 0], 'seat', st, b, Z)), b: vec(xf([HALF + 40, KNEE, 0], 'seat', st, b, Z)) }); // 膝：座板与小腿板的铰，在床板面
        ax.push({ a: vec(xf([-b, HIP, Z], 'Pp', st, b, Z)), b: vec(xf([A_HEAD, 0, Z], 'Pp', st, b, Z)) });
        if (c.scheme === 'slats') ax.push({ a: vec(xf([-b, HIP, Z], 'seat', st, b, Z)), b: vec(xf([-b, KNEE, Z], 'seat', st, b, Z)) });
        renderer.drawLines(ax, C_AXIS, 0.012);
      }
      // 直杆（示意）：只在转轴放在床板面时画——转轴放在床垫顶面时，板在转轴下面 245，背板角走的是另一条路
      if (c.scheme === 'slats' && c.showBar && Z === 0) {
        const xb = -HALF - BAR_OUT;
        const bar = (fwd: number): V3 => xf([xb, HIP + fwd, Z - PLATE + S.barTop(fwd)], 'seat', st, b, Z);
        const Lb = G.L0 + 24;
        const end: V3 = xf([xb, HIP + G.L0 - Lb * Math.cos(S.alpha), Z - PLATE + Lb * Math.sin(S.alpha)], 'seat', st, b, Z);
        const tail: V3 = xf([xb, HIP + G.L0 + 20 * Math.cos(S.alpha), Z - PLATE - 20 * Math.sin(S.alpha)], 'seat', st, b, Z);
        const segs: { a: Vec3; b: Vec3 }[] = [{ a: vec(end), b: vec(tail) }];
        // 各板条远端伸出的小销、背板角上的销（短线连到杆上）
        for (let k = 1; k <= G.n; k++) {
          const fwd = G.cut(k - 1).far + 6;
          segs.push({ a: vec(slatPt([-HALF, HIP + fwd, Z - PLATE], S.ang[k - 1], st, b, Z)), b: vec(bar(fwd)) });
        }
        segs.push({ a: vec(xf([-HALF, HIP, Z - PLATE], 'Pm', st, b, Z)), b: vec(bar(S.a[1])) });
        renderer.drawLines(segs, C_AXIS, 0.012);
        renderer.drawDots([vec(bar(G.L0))], 5, C_AXIS);
      }
      if (bodyA > 0.02 && bodyA <= 0.985) renderer.drawDynamicMesh(groups.body.f32(), FIG[0], FIG[1], bodyA);
      // 半透明床垫最后画，从远到近
      if (c.matt > 0.02) {
        renderer.drawLines(medges, C_MEDGE, 0.006);
        matts.sort((p, q) => p.depth - q.depth);
        for (const m of matts) renderer.drawDynamicMesh(m.data, MATT[0], MATT[1], c.matt);
      }

      // 读数
      const ends = c.scheme === 'slats' ? S.ang.map((th) => Math.round((HALF - b) * Math.sin(th))) : [];
      const trough = c.scheme === 'slats' && P.tip > 0.2 ? Math.max(0, Math.round(G.F - S.a[1])) : 0;
      const surplus = c.scheme === 'slats' ? Math.max(0, Math.round(G.L0 - Math.hypot(G.L0 - S.a[1], S.a[2], S.a[0] + HALF))) : 0;
      const r = { up: Math.round(S.a[2]), fwd: Math.round(S.a[1]), ends, trough, surplus };
      const key = JSON.stringify(r);
      if (key !== lastRead) { lastRead = key; setRead(r); }
    };

    const step = (dt: number): void => {
      if (viewAnim) {
        viewAnim.u = Math.min(1, viewAnim.u + dt / VIEW_ANIM_S);
        const e = ease(viewAnim.u);
        yawNow = viewAnim.y0 + (viewAnim.y1 - viewAnim.y0) * e;
        pitchNow = viewAnim.p0 + (viewAnim.p1 - viewAnim.p0) * e;
        scaleNow = viewAnim.s0 + (viewAnim.s1 - viewAnim.s0) * e;
        cam.retarget(PIVOT, scaleNow);
        cam.setOrientation(turntable(yawNow, pitchNow));
        if (viewAnim.u >= 1) viewAnim = null;
      }
      let P: Pose;
      let gone = 0;
      if (manualRef.current) P = manualRef.current;
      else {
        if (!cfg.current.paused) t += dt;
        const at = poseAt(t);
        P = at.pose;
        gone = at.gone;
        setStage((s) => (s === at.stage ? s : at.stage));
      }
      const pk = `${P.knee.toFixed(1)}/${P.back.toFixed(1)}/${P.tip.toFixed(1)}`;
      if (pk !== lastPose) { lastPose = pk; setPose(P); }
      draw(P, gone);
    };

    apiRef.current = {
      step,
      restart: () => { t = 0; manualRef.current = null; },
      viewTo: (k) => {
        const v = VIEWS[k];
        // 环绕角取最近的那一圈，免得绕远路
        let y1 = v.yaw;
        while (y1 - yawNow > Math.PI) y1 -= 2 * Math.PI;
        while (y1 - yawNow < -Math.PI) y1 += 2 * Math.PI;
        if (reduced) { yawNow = y1; pitchNow = v.pitch; scaleNow = v.scale; cam.retarget(PIVOT, v.scale); cam.setOrientation(turntable(y1, v.pitch)); viewAnim = null; return; }
        viewAnim = { y0: yawNow, p0: pitchNow, s0: scaleNow, y1, p1: v.pitch, s1: v.scale, u: 0 };
      },
      viewHome: () => { viewAnim = null; yawNow = VIEWS.axon.yaw; pitchNow = VIEWS.axon.pitch; scaleNow = VIEWS.axon.scale; home(); },
      setPersp: (on) => renderer.setPerspective(on ? 3200 : 0),
    };

    const onCtx = (ev: Event): void => ev.preventDefault();
    const onDown = (ev: PointerEvent): void => {
      viewAnim = null;
      cam.pointerDown(ev.pointerId, ev.clientX, ev.clientY, ev.button === 2);
      try { canvas.setPointerCapture(ev.pointerId); } catch { /* 合成事件 */ }
    };
    const onMove = (ev: PointerEvent): void => cam.pointerMove(ev.pointerId, ev.clientX, ev.clientY);
    const onUp = (ev: PointerEvent): void => {
      cam.pointerUp(ev.pointerId);
      // 拖完以后的姿态交给预设切换做起点（转盘只有这两个数）
      const m = cam.matrix;
      pitchNow = Math.atan2(-m[5], m[8]) - Math.PI / 2;
      yawNow = Math.atan2(-m[1], m[0]);
    };
    const detach = attachLabCamera(canvas, { wheel: (d) => cam.wheel(d), home: () => { apiRef.current?.viewHome(); setView('axon'); } });
    canvas.addEventListener('contextmenu', onCtx);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    draw({ knee: 0, back: 0, tip: 0 });
    return () => {
      apiRef.current = null;
      detach();
      canvas.removeEventListener('contextmenu', onCtx);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    };
  }, []);

  useBenchLoop(canvasRef, (dt) => apiRef.current?.step(dt), [], active);

  const manual = (k: keyof Pose, v: number) => {
    const base = manualRef.current ?? pose;
    const next = { ...base, [k]: v };
    manualRef.current = next;
    setPose(next);
    setPaused(true);
  };
  const goView = (k: ViewKey) => { setView(k); apiRef.current?.viewTo(k); };
  const tx2 = (zh: string, en: string) => (lang === 'zh' ? zh : en);
  const slider = (k: keyof Pose, zh: string, en: string, max: number, help: [string, string]) => (
    <div className="grp">
      <LabControlLabel help={help} lang={lang}>
        {tx2(zh, en)} <b className="v">{pose[k].toFixed(0)}°</b>
      </LabControlLabel>
      <input type="range" min={0} max={max} step={0.5} value={pose[k]} style={{ width: 92 }} aria-label={tx2(zh, en)} onChange={(e) => manual(k, Number(e.target.value))} />
    </div>
  );

  const seg = <T extends string | number>(cur: T, opts: readonly { key: T; label: string; title?: string; disabled?: boolean }[], set: (k: T) => void) => (
    <span className="seg">
      {opts.map((o) => (
        <button key={String(o.key)} type="button" className={o.key === cur ? 'active' : undefined} disabled={o.disabled} title={o.title} onClick={() => set(o.key)}>
          {o.label}
        </button>
      ))}
    </span>
  );

  return (
    <div className={`lab-wrap${onLight ? ' on-light' : ''}`}>
      <div className="lab-fig">
        <canvas ref={canvasRef} width={1400} height={1040} aria-label={L.aria} />
        <div className="lab-hud tl">
          <div style={{ color: 'var(--slate)' }}>{L.kicker}</div>
          <div>{L.title}</div>
          <div className="dim">{L.sub[scheme]}</div>
          <div className="dim">{L.exit[side]} · {L.axis[axis]}</div>
        </div>
        <div className="lab-hud br" style={{ maxWidth: '48%' }}>
          <div className="num">
            {tx2('腿', 'Legs')} {pose.knee.toFixed(0)}° · {tx2('背', 'Back')} {pose.back.toFixed(0)}° · {tx2('翻', 'Tip')} {pose.tip.toFixed(0)}°
          </div>
          {scheme === 'slats' ? (
            <div className="dim">
              {L.slatEnds} {read.ends.join(' · ')}
              {read.trough ? ` · ${L.trough} ${read.trough}` : ''}
              {read.surplus ? ` · ${L.surplus} ${read.surplus}` : ''}
            </div>
          ) : (
            <div className="dim">{L.corner} {L.up} {read.up} · {L.fwd} {read.fwd}</div>
          )}
          <div className="dim">{manualRef.current ? tx2('手动', 'Manual') : tx2(SEQ[stage].zh, SEQ[stage].en)}</div>
        </div>
        <div className="lab-hud bl dim">{note ? L.noGl : L.hint}</div>
      </div>
      {controls ? (
        <div className="lab-ctl lab-ctl--tiered">
          <div className="lab-ctl__row lab-ctl__solve">
            <div className="grp">
              <LabControlLabel help={['第一版：两条斜线都从髋的中点出发；骨盆外缘：两条斜线从骨盆外缘出发、在下背交叉，骨盆下那块不翻；加板条：再把座板远侧切成板条，往膝一级级降到 0。', 'First draft: both diagonals start at the middle of the hip line. Pelvis edge: they start at the pelvis edges and cross at the lower back, so the piece under the pelvis never tips. + Slats: the far side of the seat is also cut into slats that step down to the knee.']} lang={lang}>
                {tx2('切法', 'Scheme')}
              </LabControlLabel>
              {seg(scheme, BACKREST_SCHEMES.map((s) => ({ key: s.key, label: lang === 'zh' ? s.zh : s.en })), (k) => setScheme(k))}
            </div>
            <div className="grp">
              <LabControlLabel help={['出口在哪边就往哪边翻：那一侧的侧板不动，三角板和另一侧的侧板绕那一侧的斜线抬起。', 'The bed tips toward the exit: the side piece on that side stays, the head triangle and the far side piece lift about that side’s diagonal.']} lang={lang}>
                {tx2('出口', 'Exit')}
              </LabControlLabel>
              {seg(side, [{ key: 1 as const, label: tx2('右手边', 'Right hand') }, { key: -1 as const, label: tx2('左手边', 'Left hand') }], (k) => setSide(k))}
            </div>
            <div className="grp">
              <LabControlLabel help={['座板远侧切几根板条：6 根每级 15 mm，8 根约 11，10 根约 9（远侧床边处）。只在「加板条」下有意义。', 'How many slats the far side of the seat is cut into: six give 15 mm steps, eight about 11, ten about 9 (at the far edge). Only with + Slats.']} lang={lang}>
                {tx2('板条', 'Slats')}
              </LabControlLabel>
              {seg(slatN, SLAT_COUNTS.map((n) => ({ key: n, label: String(n), disabled: scheme !== 'slats' })), (k) => setSlatN(k))}
            </div>
            <div className="grp">
              <LabControlLabel help={['髋与翻身的转轴放在床垫顶面（设计稿的设定，默认）：床垫顶面不挤，板在下面绕一条看不见的轴转、底下张开缝。放在床板面：板直接用铰连起来，床垫在折处被挤（半透明的块会叠在一起）。两种情况下转轴那一层的动作完全一样。膝那道铰两种都在床板面。', 'Hip and tipping pivots at the mattress top (the design draft’s setting, the default): the top is not squeezed, and the boards turn about a pivot above them, opening gaps underneath. Pivots on the boards: the boards are hinged directly and the mattress is squeezed at the folds (the translucent blocks overlap). The motion at the pivot layer is the same either way. The knee hinge is on the boards in both.']} lang={lang}>
                {tx2('转轴在', 'Pivots')}
              </LabControlLabel>
              {seg(axis, [{ key: 'top' as const, label: tx2('床垫顶面', 'Mattress top') }, { key: 'deck' as const, label: tx2('床板面', 'Boards') }], (k) => setAxis(k))}
            </div>
          </div>
          <div className="lab-ctl__row">
            <div className="grp lab-play">
              <LabPause lang={lang} paused={paused} onChange={(p) => { if (!p) manualRef.current = null; setPaused(p); }} />
              <button type="button" onClick={() => { apiRef.current?.restart(); setPaused(false); }}>
                {tx2('从头起身', 'Get up again')}
              </button>
            </div>
            {slider('knee', '腿', 'Legs', 20, ['大腿那一段（座板）绕髋线抬起的角度，膝往上拱，小腿板在膝处铰着、床尾那头落在床架上滑；起身时先抬到 10°，人不往床尾滑。拖动即停下自动播放。', 'Angle the thigh section (the seat) lifts about the hip line: the knee rises, and the calf board, hinged at the knee, rests on the frame at the foot end and slides. Getting up starts at 10° so the person does not slide down. Dragging stops the playback.'])}
            {slider('back', '背', 'Back', 50, ['背板绕髋线抬起的角度；起身时抬到 30°。', 'Angle the backrest lifts about the hip line; 30° when getting up.'])}
            {slider('tip', '翻', 'Tip', 30, ['往出口那边翻的角度；起身时翻到 20°。板条的切法按 30° / 10° / 20° 这个姿态定，停在别的角度时可以看对不对得上。', 'Angle the bed tips toward the exit; 20° when getting up. The slat cuts are set for the 30° / 10° / 20° pose, so other angles show how far they drift.'])}
            <LabFold>
              <div className="grp">
                <LabControlLabel help={['床垫的不透明度；调到 0 只看床板。床垫按块画，上面那层连续的舒适层没画。', 'Mattress opacity; at 0 only the boards show. The mattress is drawn block by block; the continuous top layer is not drawn.']} lang={lang}>
                  {tx2('床垫', 'Mattress')} <b className="v">{Math.round(matt * 100)}%</b>
                </LabControlLabel>
                <input type="range" min={0} max={1} step={0.01} value={matt} style={{ width: 92 }} aria-label={tx2('床垫不透明度', 'Mattress opacity')} onChange={(e) => setMatt(Number(e.target.value))} />
              </div>
              <div className="grp">
                <label><input type="checkbox" checked={showBody} onChange={(e) => setShowBody(e.target.checked)} />{tx2('人', 'Person')}</label>
                <label><input type="checkbox" checked={showAxes} onChange={(e) => setShowAxes(e.target.checked)} />{tx2('转轴', 'Pivots')}</label>
                <label title={tx2('示意：直杆在远侧床边外面，膝那头一个支点，背板角上一根销插在杆的长槽里带着杆转；只在转轴放在床板面时画（这根杆是按板那一层的转轴算的）', 'Sketch: a bar outside the far edge, pivoted at the knee end and carried by a pin on the back corner in a slot; drawn only with the pivots on the boards (it is worked out for pivots at the board layer)')}>
                  <input type="checkbox" checked={showBar} disabled={scheme !== 'slats'} onChange={(e) => setShowBar(e.target.checked)} />{tx2('直杆', 'Bar')}
                </label>
                <label><input type="checkbox" checked={persp} onChange={(e) => { setPersp(e.target.checked); apiRef.current?.setPersp(e.target.checked); }} />{tx2('透视', 'Perspective')}</label>
              </div>
            </LabFold>
            <LabViewDock>
              <LabControlLabel help={['切换视角，不改变模型。左侧 / 右侧按躺着的人说。', 'Switch views without changing the model. Left and right are the lying person’s.']} lang={lang}>
                {tx2('视角', 'View')}
              </LabControlLabel>
              {seg(view, VIEW_ORDER.map((k) => ({ key: k, label: lang === 'zh' ? VIEWS[k].zh : VIEWS[k].en })), goView)}
            </LabViewDock>
          </div>
        </div>
      ) : null}
    </div>
  );
}
