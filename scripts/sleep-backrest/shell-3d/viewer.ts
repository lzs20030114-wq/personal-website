/**
 * 项目三 · 灯、扬声器、触觉层、外壳试做的立体查看页（2026-12-16，作者看完试做的三张平面图：「做成 3D 模型给我看看」）。
 *
 * 不进站上构建：build.mjs 先跑 frame.mjs 与 shell-trial.mjs，把两份结果连同站上的几何打成一个自包含的 HTML。
 * 几何一个数不改：床板各块怎么动 = src/lib/sleep/backrest.ts，床垫 = mattress.ts，床架的件 = frame-scene.ts，
 * 动作的步序 = frame-scene 的 SEQ（与床架立体查看页同一份）。床头板、两块灯、扬声器、按键、围板、起夜光、
 * 换能器、隔振垫的位置与尺寸全取自 shell-trial.mjs 的结果（试做稿 项目三_灯声振动与外壳_试做.md）；
 * 那里没定、只为画出来补的（床头板两侧的收边、按键的样子、隔振垫的直径）逐处标「示意」。
 *
 * 读数是现算的：中间那个人（1.67 m）眼位的照度（两块灯面按试做定的亮度，眉骨按推断挡光）、扬声器看不看得见耳朵、
 * 板底和围板顶面的缝、床板床头端离床头板多近。算法与 shell-trial.mjs 同一套，只是灯面的格子与它同为 20。
 * 画法照 frame-3d/viewer.ts（gl3d FlatRenderer + OrbitCamera 转盘，Z 朝上；渲染系里 x 取反）。
 */
import type { Vec3 } from '../../../src/lib/linkage/solver3d';
import { OrbitCamera } from '../../../src/lib/linkage/camera3d';
import { FlatRenderer } from '../../../src/lib/linkage/gl3d';
import { A_HEAD, HALF, LEN, T_MAT, bodyPolys, pieceMap, slatState, xf, type BedPose, type V2, type V3 } from '../../../src/lib/sleep/backrest';
import { FRAME_FLOOR, SEQ as SEQ_WAKE, createScene, ease, type Map3, type Piece, type Pose, type Seg } from '../../../src/lib/sleep/frame-scene';
import { rigidOf } from '../../../src/lib/sleep/frame-rig';
import { blendAt, cellTris, drapeOnGrid, layerFrame, mattressGrid, mattressSkins, polyCentre, skinLayer } from '../../../src/lib/sleep/mattress';
import { bodyAt } from '../../../src/lib/site/case-sleep';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const __FRAME__: any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const __SHELL__: any;
const SC = createScene(__FRAME__);
const SH = __SHELL__;
const H: number = SC.H;
const B: number = SC.b;
const FLOOR = FRAME_FLOOR;
const PLATE = 25;

type RGB = [number, number, number];
type ViewKey = 'axon' | 'foot' | 'side' | 'under' | 'top';

// ───────────── 试做的尺寸（全部取自 shell-trial.mjs）─────────────
const A = SH.A;
const HB = { face: A.hbFace as number, back: (A.hbFace - A.hbThick) as number, top: SH.spk.hbTop as number, bot: SH.skirt.bottom as number, recessTop: SH.head.recessTop as number, recessY: SH.head.recessY as number };
const CAN = SH.lamp.can as { w: number; zc: number; th: number; tilt: number };
const LZ0 = SH.lamp.z0 as number;
const LZ1 = SH.lamp.z1 as number;
const LC = SH.lamp.pick.Lc as number; // 探出那条的亮度 cd/m²
const LV = SH.lamp.pick.Lv as number; // 竖的灯面
const SPK = SH.spk.at as V3;
const KEYS = SH.keys.at as V3[];
const SK = { inner: SH.skirt.inner as number, top: SH.skirt.top as number, bot: SH.skirt.bottom as number };
const SHIFT = HALF - A.skirtT - 4; // 床架纵梁等往里挪以后外面到 x 578（试做 §2.2，缝 4 挂围板）
const SHIFT_D = HALF - SHIFT;
/** 换能器（落位稿 项目三_硬件落位与走线.md §1）：板底，各随自己那块板 */
const PUCKS: { piece: string; c: V2; d: number; h: number; name: string }[] = [
  { piece: 'T', c: [0, 468], d: 89, h: 25, name: 'T：TT25-8（⌀89 × 25）' },
  { piece: 'Pm', c: [-180, 553], d: 160, h: 59, name: 'Pm：BST-1（⌀160 × 59）' },
  { piece: 'Pp', c: [180, 553], d: 160, h: 59, name: 'Pp：BST-1（⌀160 × 59）' },
];
const LEG_Y = [0, 980, LEN];
const K = 1; // 中间那个参照人体，1.67 m
const TOPY = bodyAt('top', K);
const EYE_Y = bodyAt('eye', K);
const EAR_Y = TOPY + 115;

// ───────────── 零件表（编号对试做稿与平面图 shell-headboard / shell-skirt / shell-vibration）─────────────
const PARTS: { id: number; name: string; note: string; tag: V3; close?: number; yaw?: number; pitch?: number; focus?: V3 }[] = [
  { id: 1, focus: [0, A.hbFace + CAN.w / 2, CAN.zc], name: '顶上探出的一条（底面发光）', note: `床头板顶上往床这边探出 ${CAN.w}，底面离地 ${CAN.zc - FLOOR}、厚 ${CAN.th}。底面整条是发光面，朝下、往床这边偏 ${CAN.tilt}°，照仰卧的人：光从头顶前上方来，眉骨挡不住。试做亮度 ${Math.round(LC)} cd/m²。背板抬到 20° 起它照不到眼睛。代价：人不能背靠床头板坐直，头会碰到它。`, tag: [HALF, A.hbFace + CAN.w, CAN.zc + 15], close: 0.5, yaw: -0.5, pitch: 0.32 },
  { id: 2, focus: [0, A.hbFace, (LZ0 + LZ1) / 2], name: '竖的灯面', note: `床头板正面，离地 ${LZ0 - FLOOR}…${LZ1 - FLOOR}，全宽。照侧卧的人：光从侧前方来。仰卧时光几乎平着从头顶方向射来，被眉骨挡住（推断），只靠它要 2823 cd/m²，所以拆成两块。试做亮度 ${Math.round(LV)} cd/m²。上沿按背 30° 时坐着的人看不见来定，背板 5° 起它就照不到眼睛。`, tag: [HALF, A.hbFace, (LZ0 + LZ1) / 2], close: 0.45, yaw: -0.4, pitch: -0.05 },
  { id: 3, focus: [SPK[0], SPK[1], SPK[2]], name: '扬声器', note: `装在探出那条的底面、离床头板正面 ${A.hbFace + CAN.w - 30 - A.hbFace}，朝下。背 0…30°，三个人仰卧两只耳、侧卧朝上那只耳都看得见它；装在床头板正面的话要高到离地 ${SH.spk.zMin - FLOOR} 才绕得过抬起的床垫，而探出那条又会挡在它前面。平躺离耳约 0.5 m。直径是示意。`, tag: [SPK[0], SPK[1], SPK[2] - 30], close: 0.8, yaw: -0.2, pitch: 0.25 },
  { id: 4, focus: [0, A.hbFace, KEYS[0][2] + 60], name: '按键 ×2', note: `床头板正面左右各一只，x ±${A.key[0]}、离地 ${KEYS[0][2] - FLOOR}，在枕头外侧、往后让的那一段以上（手不会伸进夹手的缝）。离三个人同侧肩关节 600 / 541 / 484，够得着（女 P5 上肢前伸 712）。样子是示意。`, tag: KEYS[1], close: 0.5, yaw: -0.35, pitch: -0.05 },
  { id: 5, focus: [0, HB.back, (HB.bot + HB.top) / 2], name: '床头板（下段往后让）', note: `离床板床头端 ${-A.hbFace}，厚 ${A.hbThick}，顶离地 ${HB.top - FLOOR}。床板床头端那条棱在动作里离床头板最近 8.8，正好在会夹手指的 8…25 之间，所以离地 ${HB.recessTop - FLOOR} 以下往后让 ${A.hbFace - HB.recessY}，缝始终 ≥ 25。两侧的收边是示意。`, tag: [-HALF, HB.back, HB.top - 60], close: 0.4, yaw: -0.9, pitch: -0.15 },
  { id: 6, focus: [0, 1000, (SK.bot + SK.top) / 2], name: '围板（两侧与床尾）', note: `外面与床板边齐平（x ±600），厚 ${A.skirtT}，离地 ${SK.bot - FLOOR}…${SK.top - FLOOR}。板底和围板顶面之间是 ${-PLATE - SK.top} 的缝：整段动作里两侧的板底从没低于平放的位置，缝只会变大，不会夹手。为了齐平，床架的纵梁、脚、托髋块要往里挪 ${SHIFT_D}（模型里已挪，「显示」里可以关掉看原来的位置）。床尾那段：床架床尾的脚比床板床尾端还多伸出 40，齐平的话它们也要往床头挪，模型里先画在脚的外面。`, tag: [HALF, 1300, SK.top - 40], close: 0.3, yaw: -1.25, pitch: -0.05 },
  { id: 7, focus: [0, 1000, SK.bot], name: '起夜光', note: `围板下沿里面，沿两侧 y 150…1900，朝地照。被子垂在围板外面盖不住它，站着的人看不见灯珠。地上的亮斑是示意。`, tag: [HALF, 1500, SK.bot + 10], close: 0.3, yaw: -1.3, pitch: 0.25 },
  { id: 8, focus: [0, 530, -60], name: '触觉换能器 ×3', note: `照落位稿装在板底，各随自己那块板：${PUCKS.map((u) => u.name).join('；')}。振动往上穿过床垫到人是要的；往下经滚轮、托架、纵梁、床脚到地板是不要的，所以滚轮压紧、下挡垫胶、推杆的销加衬套（试做 §3，模型里没画）。`, tag: [180, 553, -110], close: 0.6, yaw: -0.5, pitch: 0.45 },
  { id: 9, focus: [0, 1000, FLOOR], name: '床脚隔振垫 ×6', note: `按 10 Hz 估算：每只约 160 kN/m，床压下去 2.5 mm，人坐床边那侧再沉 2.4 mm；40 Hz 的振动传到地板只剩约 1/15。载波要放在 30 Hz 以上。直径是示意。`, tag: [HALF - SHIFT_D - 20, LEN + 20, FLOOR + 20], close: 0.3, yaw: -0.6, pitch: 0.1 },
  { id: 0, name: '床架、床板、床垫', note: `床架与床板同 3-A3 的立体模型（第七版），床垫画成一整块（Lab 3-1 同一套算法）。床架里外面在 |x| 440 以外的件按试做往里挪了 ${SHIFT_D}（frame.mjs 还没改）。床板面离地 ${-FLOOR}，床垫顶面离地 ${T_MAT - FLOOR}，比 2607 白模高 170。`, tag: [-HALF + 40, 1700, -170] },
];

// ───────────── 步序：唤醒（与床架立体模型同一套）/ 只翻不抬背（试做核对床头端夹手时多算的那一种）─────────────
const SEQ_FLAT: Seg[] = [
  { name: '平躺', dur: 1.5, to: {}, act: '' },
  { name: '③ 翻身推杆把杠杆顶上去', dur: 1.5, to: { lever: 1 }, act: 'lever' },
  { name: '④ 凸轮鼓转一档，拔出 +X 斜线上的两根锥销', dur: 1.5, to: { pin: 1 }, act: 'pins' },
  { name: '⑤ 不抬背，直接翻 20°', dur: 7, to: { tip: 20 }, act: 'tip' },
  { name: '⑥ 停住', dur: 2.5, to: {}, act: '' },
  { name: '⑦ 翻回', dur: 5, to: { tip: 0 }, act: 'tip' },
  { name: '⑧ 锥销弹回去插上，杠杆退开', dur: 1.5, to: { pin: 0, lever: 0 }, act: 'pins' },
];
let SEQ: Seg[] = SEQ_WAKE;
const seqLen = () => SEQ.reduce((a, q) => a + q.dur, 0);
const segStart = (i: number) => SEQ.slice(0, i).reduce((a, q) => a + q.dur, 0);
/** 与 frame-scene 的 poseAt 同一个写法，只是步序可换 */
function poseAt(t: number): { pose: Pose; stage: number } {
  let p: Pose = { knee: 0, back: 0, tip: 0, lever: 0, pin: 0 };
  let rest = Math.max(0, Math.min(seqLen(), t));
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

// ───────────── 视角 ─────────────
const rotX = (t: number) => { const c = Math.cos(t); const s = Math.sin(t); return [1, 0, 0, 0, c, -s, 0, s, c]; };
const rotZ = (t: number) => { const c = Math.cos(t); const s = Math.sin(t); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
const mul3 = (a: number[], c: number[]) => { const r: number[] = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * c[j] + a[i * 3 + 1] * c[3 + j] + a[i * 3 + 2] * c[6 + j]; return r; };
const turntable = (yaw: number, pitch: number) => mul3(rotX(pitch), mul3(rotX(Math.PI / 2), rotZ(yaw)));
const LW = 760;
const LH = 540;
type Cam = { yaw: number; pitch: number; scale: number; pivot: Vec3 };
const VIEWS: Record<ViewKey, Cam & { name: string }> = {
  axon: { yaw: -0.62, pitch: -0.36, scale: 0.22, pivot: { x: 0, y: 900, z: 120 }, name: '轴测' },
  foot: { yaw: 0, pitch: -0.1, scale: 0.29, pivot: { x: 0, y: 900, z: 180 }, name: '从床尾看床头板' },
  side: { yaw: -Math.PI / 2, pitch: 0, scale: 0.26, pivot: { x: 0, y: 950, z: 200 }, name: '侧面' },
  under: { yaw: -0.5, pitch: 0.42, scale: 0.24, pivot: { x: 0, y: 900, z: -150 }, name: '从下往上' },
  top: { yaw: 0, pitch: -Math.PI / 2, scale: 0.22, pivot: { x: 0, y: 950, z: 0 }, name: '顶' },
};
const TOPICS: { key: string; name: string; ids: number[]; cam: Cam | null }[] = [
  { key: 'all', name: '全部', ids: [], cam: null },
  { key: 'head', name: '床头板：灯、扬声器、按键', ids: [1, 2, 3, 4, 5], cam: { yaw: -0.45, pitch: 0.12, scale: 0.36, pivot: { x: 0, y: 200, z: 480 } } },
  { key: 'skirt', name: '围板与起夜光', ids: [6, 7], cam: { yaw: -1.15, pitch: -0.14, scale: 0.24, pivot: { x: 0, y: 950, z: -40 } } },
  { key: 'vib', name: '振动的路：换能器、床架、隔振垫', ids: [8, 9, 0], cam: { yaw: -0.55, pitch: 0.38, scale: 0.3, pivot: { x: 0, y: 900, z: -200 } } },
];

// ───────────── 配色（暗底；暖色 = 发光面，石板蓝 = 换能器与通的声线，琥珀 = 夹手处与被挡的线）─────────────
const C = {
  frame: [[0.07, 0.075, 0.08], [0.36, 0.38, 0.39]] as [RGB, RGB],
  board: [[0.16, 0.16, 0.16], [0.72, 0.72, 0.69]] as [RGB, RGB],
  shell: [[0.2, 0.2, 0.19], [0.86, 0.85, 0.81]] as [RGB, RGB],
  dark: [[0.04, 0.045, 0.05], [0.2, 0.21, 0.22]] as [RGB, RGB],
  lampOn: [[1.0, 0.86, 0.6], [1.0, 0.93, 0.78]] as [RGB, RGB],
  lampOff: [[0.22, 0.21, 0.19], [0.5, 0.48, 0.44]] as [RGB, RGB],
  puck: [[0.08, 0.13, 0.17], [0.6, 0.78, 0.92]] as [RGB, RGB],
  rubber: [[0.18, 0.12, 0.05], [0.62, 0.48, 0.3]] as [RGB, RGB],
  body: [[0.16, 0.22, 0.27], [0.55, 0.68, 0.78]] as [RGB, RGB],
  head: [[0.2, 0.17, 0.15], [0.82, 0.74, 0.66]] as [RGB, RGB],
  pillow: [[0.22, 0.22, 0.22], [0.9, 0.9, 0.88]] as [RGB, RGB],
  matt: [[0.24, 0.24, 0.23], [0.92, 0.91, 0.87]] as [RGB, RGB],
  sel: [[0.12, 0.2, 0.27], [0.74, 0.9, 1.0]] as [RGB, RGB],
  dim: [[0.25, 0.27, 0.29], [0.55, 0.57, 0.59]] as [RGB, RGB],
};
const C_EDGE: RGB = [0.62, 0.62, 0.58];
const C_FLOOR: RGB = [0.3, 0.32, 0.34];
const C_RAY: RGB = [1.0, 0.85, 0.55];
const C_RAY_OFF: RGB = [0.42, 0.36, 0.26];
const C_SND: RGB = [0.62, 0.8, 0.93];
const C_BLOCK: RGB = [0.95, 0.55, 0.25];

// ───────────── 状态 ─────────────
type LampMode = 'both' | 'can' | 'vert' | 'off';
const st = {
  side: 1 as 1 | -1,
  t: 0,
  playing: true,
  speed: 1,
  matt: 0.55,
  lamp: 'both' as LampMode,
  night: true,
  pose: 'sup' as 'sup' | 'side',
  frame: true,
  shift: true,
  rays: true,
  tags: true,
  sel: -1,
  topic: 'all',
  view: 'axon' as ViewKey,
};

// ───────────── 页面 ─────────────
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('cv');
const tagsEl = $('tags');
const cam = new OrbitCamera({ cx: LW / 2, cy: LH / 2, pivot: VIEWS.axon.pivot, scale: VIEWS.axon.scale, zoomMin: 0.4, zoomMax: 6, mode: 'turntable', upAxis: 'z' });
let yawNow = VIEWS.axon.yaw, pitchNow = VIEWS.axon.pitch, scaleNow = VIEWS.axon.scale;
let pivotNow: Vec3 = { ...VIEWS.axon.pivot };
cam.retarget(pivotNow, scaleNow);
cam.setOrientation(turntable(yawNow, pitchNow));
let viewAnim: { y0: number; p0: number; s0: number; v0: Vec3; y1: number; p1: number; s1: number; v1: Vec3; u: number } | null = null;

let R: FlatRenderer;
try {
  R = new FlatRenderer(canvas, LW, LH, 2400);
} catch (e) {
  $('nogl').hidden = false;
  throw e;
}

// 渲染系：先按往 +X 翻算，往 −X 翻取镜像；gl3d 的视空间会镜像，x 再取一次反
let sx = -1;
const toR = (p: V3): V3 => [sx * p[0], p[1], p[2]];
const vec = (p: V3): Vec3 => ({ x: sx * p[0], y: p[1], z: p[2] });
const seg = (p: V3, q: V3) => ({ a: vec(p), b: vec(q) });

// ───────────── 几何小件 ─────────────
const add = (a: V3, c: V3): V3 => [a[0] + c[0], a[1] + c[1], a[2] + c[2]];
const sub = (a: V3, c: V3): V3 => [a[0] - c[0], a[1] - c[1], a[2] - c[2]];
const mulv = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const crs = (a: V3, c: V3): V3 => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
const nrm = (a: V3): V3 => mulv(a, 1 / Math.hypot(...a));
const W: Map3 = (p) => p;
const prismP = (top: V3[], bot: V3[], f: Map3 = W): Piece => {
  const n = top.length;
  const F: number[][] = [Array.from({ length: n }, (_, i) => i), Array.from({ length: n }, (_, i) => n + i)];
  for (let i = 0; i < n; i++) { const k = (i + 1) % n; F.push([i, k, n + k, n + i]); }
  return { V: [...top, ...bot].map(f), F };
};
const boxP = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, f: Map3 = W): Piece =>
  prismP([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], f);
const cylP = (p: V3, q: V3, r: number, n = 20, f: Map3 = W): Piece => {
  const ax = nrm(sub(q, p));
  const s = nrm(Math.abs(ax[2]) < 0.9 ? crs(ax, [0, 0, 1]) : crs(ax, [1, 0, 0]));
  const o = crs(ax, s);
  const ring = (c: V3): V3[] => Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n; return add(c, add(mulv(s, r * Math.cos(a)), mulv(o, r * Math.sin(a)))); });
  return prismP(ring(q), ring(p), f);
};
const ellP = (c: V3, r: V3, f: Map3 = W, n = 12): Piece => {
  const V: V3[] = [[c[0], c[1], c[2] + r[2]]];
  for (let i = 1; i < n; i++) for (let k = 0; k < 2 * n; k++) { const th = (Math.PI * i) / n, ph = (Math.PI * k) / n; V.push([c[0] + r[0] * Math.sin(th) * Math.cos(ph), c[1] + r[1] * Math.sin(th) * Math.sin(ph), c[2] + r[2] * Math.cos(th)]); }
  V.push([c[0], c[1], c[2] - r[2]]);
  const at = (i: number, k: number) => 1 + (i - 1) * 2 * n + (k % (2 * n));
  const F: number[][] = [];
  for (let k = 0; k < 2 * n; k++) F.push([0, at(1, k), at(1, k + 1)]);
  for (let i = 1; i < n - 1; i++) for (let k = 0; k < 2 * n; k++) F.push([at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)]);
  for (let k = 0; k < 2 * n; k++) F.push([V.length - 1, at(n - 1, k + 1), at(n - 1, k)]);
  return { V: V.map(f), F };
};
/** 一块凸体 → 三角形（面扇形三角化），进渲染系 */
function emit(arr: number[], pc: Piece): void {
  const V = pc.V.map(toR);
  for (const f of pc.F) {
    const p = V[f[0]];
    for (let i = 1; i + 1 < f.length; i++) {
      const q = V[f[i]], r = V[f[i + 1]];
      let n = crs(sub(q, p), sub(r, p));
      const nl = Math.hypot(...n);
      if (nl < 1e-9) continue;
      n = mulv(n, 1 / nl);
      for (const w of [p, q, r]) arr.push(w[0], w[1], w[2], n[0], n[1], n[2]);
    }
  }
}
const dash = (p: V3, q: V3, on0 = 22, off = 14) => {
  const L = Math.hypot(...sub(q, p));
  const at = (t: number): V3 => add(p, mulv(sub(q, p), t / L));
  const out: { a: Vec3; b: Vec3 }[] = [];
  for (let t = 0; t < L; t += on0 + off) out.push(seg(at(t), at(Math.min(L, t + on0))));
  return out;
};

/** 床架里外面在 |x| 440 以外的件往里挪 22（试做 §2.2 的提议） */
const shiftV = (p: V3): V3 => (Math.abs(p[0]) >= 440 ? [p[0] - Math.sign(p[0]) * SHIFT_D, p[1], p[2]] : p);

// ───────────── 床垫与人（Lab 3-1 同一套）─────────────
const PLAN = SC.PLAN;
const SUP = PLAN.map((pc, i) => (pc.carries ? i : -1)).filter((i) => i >= 0);
const SUP_POLYS = SUP.map((i) => PLAN[i].poly);
const REF = SUP_POLYS.map(polyCentre);
const [SKIN_BOT, SKIN_TOP] = mattressSkins(SUP_POLYS, [blendAt(0, H), blendAt(T_MAT, H)]);
const GRID = mattressGrid();
const NV = GRID.nx * GRID.ny;
const topP = new Float64Array(NV * 3);
const botP = new Float64Array(NV * 3);
const topN = new Float32Array(NV * 3);
function earcut(poly: V2[]): [V2, V2, V2][] {
  let pts = [...poly];
  const area = pts.reduce((a, q, i) => { const r = pts[(i + 1) % pts.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0);
  if (area < 0) pts = pts.reverse();
  const out: [V2, V2, V2][] = [];
  const cr = (a: V2, b: V2, c: V2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let guard = 0;
  while (pts.length > 3 && guard++ < 4000) {
    let cut = false;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[(i + pts.length - 1) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length];
      if (cr(a, b, c) <= 1e-9) continue;
      if (pts.some((p) => p !== a && p !== b && p !== c && cr(a, b, p) >= 0 && cr(b, c, p) >= 0 && cr(c, a, p) >= 0)) continue;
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
// 人：身体与手臂的平面轮廓贴在床垫顶面（头的那一圈换成立体的头，放在枕头上）
const BODY_PATCHES = drapeOnGrid(GRID, bodyPolys().filter((_, i) => i !== 1).flatMap(earcut));

// ───────────── 现算：遮挡、照度、缝 ─────────────
/** 线段与盒子相交（slab），与 shell-trial.mjs 同一个 */
function segBox(p: V3, q: V3, lo: V3, hi: V3): boolean {
  let t0 = 0, t1 = 1;
  for (let i = 0; i < 3; i++) {
    const d = q[i] - p[i];
    if (Math.abs(d) < 1e-12) { if (p[i] < lo[i] || p[i] > hi[i]) return false; continue; }
    let a = (lo[i] - p[i]) / d, c = (hi[i] - p[i]) / d;
    if (a > c) [a, c] = [c, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, c);
    if (t0 > t1) return false;
  }
  return t1 > 1e-6 && t0 < 1 - 1e-6;
}
const pillowTop = () => T_MAT + (st.pose === 'side' ? A.pillow.side : A.pillow.supine);
/** 枕头（T 板坐标里的盒子） */
const blockedPillow = (eL: V3, qL: V3) => segBox(eL, qL, [-A.pillow.x, A.pillow.y[0], T_MAT], [A.pillow.x, A.pillow.y[1], pillowTop()]);
/** 凸多边形柱（板坐标：poly × z −25…220）与线段：Cyrus–Beck 裁剪 */
function segPrism(p: V3, q: V3, poly: V2[]): boolean {
  let t0 = 0, t1 = 1;
  const d = sub(q, p);
  const clip = (num: number, den: number) => { // 要求 num + den·t ≥ 0
    if (Math.abs(den) < 1e-12) return num >= 0;
    const t = -num / den;
    if (den > 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    return t0 <= t1;
  };
  if (!clip(p[2] + PLATE, d[2]) || !clip(T_MAT - p[2], -d[2])) return false;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ex = b[0] - a[0], ey = b[1] - a[1]; // 逆时针时内侧在左：−ey·(x−ax) + ex·(y−ay) ≥ 0
    if (!clip(-ey * (p[0] - a[0]) + ex * (p[1] - a[1]), -ey * d[0] + ex * d[1])) return false;
  }
  return t1 > 1e-6 && t0 < 1 - 1e-6;
}
/** 各块带床垫的板：凸包（逆时针），每帧换它的变换 */
const hull = (pts: V2[]): V2[] => {
  const P = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: V2, a: V2, b: V2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: V2[] = [], up: V2[] = [];
  for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of [...P].reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
};
const SUP_HULL = SUP_POLYS.map((p) => hull(p));
let pieceInv: { poly: V2[]; inv: ReturnType<typeof invOf> }[] = [];
/** 世界里的一段线被床垫（按块，各随自己那块板）或枕头挡住没有 */
function blockedBy(eW: V3, qW: V3, invT: ReturnType<typeof invOf>): '' | '床垫' | '枕头' {
  for (const { poly, inv } of pieceInv) if (segPrism(inv.pt(eW), inv.pt(qW), poly)) return '床垫';
  return blockedPillow(invT.pt(eW), invT.pt(qW)) ? '枕头' : '';
}
const blockedW = (eW: V3, qW: V3, invT: ReturnType<typeof invOf>) => blockedBy(eW, qW, invT) !== '';
type Cell = { p: V3; n: V3; a: number };
const canN: V3 = [0, Math.sin((CAN.tilt * Math.PI) / 180), -Math.cos((CAN.tilt * Math.PI) / 180)];
const CAN_CELLS: Cell[] = [];
for (let x = -HALF + 10; x < HALF; x += 20) for (let u = 10; u < CAN.w; u += 20) CAN_CELLS.push({ p: [x, A.hbFace + u, CAN.zc], n: canN, a: 400 });
const VERT_CELLS: Cell[] = [];
for (let x = -HALF + 10; x < HALF; x += 20) for (let z = LZ0 + 10; z < LZ1; z += 20) VERT_CELLS.push({ p: [x, A.hbFace, z], n: [0, 1, 0], a: 400 });
const BROW = 10 / 18;
/** 床头那块板（T）的刚体变换取反：世界 → 板坐标 */
function invOf(f: Map3): { pt: (w: V3) => V3; dir: (w: V3) => V3 } {
  const { R: m, o } = rigidOf(f);
  const dir = (w: V3): V3 => [m[0] * w[0] + m[3] * w[1] + m[6] * w[2], m[1] * w[0] + m[4] * w[1] + m[7] * w[2], m[2] * w[0] + m[5] * w[1] + m[8] * w[2]];
  return { pt: (w) => dir(sub(w, o)), dir };
}
/** 眼（板坐标 eL，朝 nL）从一块灯面收到的照度系数：E = L × g（与 shell-trial.mjs 的 gOf 同一套，眉骨按推断） */
function gOf(cells: Cell[], eL: V3, nL: V3, inv: ReturnType<typeof invOf>, eW: V3): number {
  let g = 0;
  for (const c of cells) {
    const qL = inv.pt(c.p), nq = inv.dir(c.n);
    const d = sub(qL, eL);
    const r = Math.hypot(...d);
    const ce = (d[0] * nL[0] + d[1] * nL[1] + d[2] * nL[2]) / r;
    const cp = -(d[0] * nq[0] + d[1] * nq[1] + d[2] * nq[2]) / r;
    if (ce <= 0 || cp <= 0) continue;
    const cc = -d[1] / r; // 头顶方向 = −y
    if (cc > 0 && ce < BROW * cc) continue;
    if (blockedW(eW, c.p, inv)) continue;
    g += (ce * cp * c.a) / (r * r);
  }
  return g;
}
/** 中间那个人的眼与耳（板坐标）：仰卧 / 朝 +X 侧卧 */
const eyeL = (): { e: V3; n: V3 } => (st.pose === 'sup' ? { e: [0, EYE_Y, T_MAT + A.eyeUp], n: [0, 0, 1] } : { e: [A.sideEyeX, EYE_Y, T_MAT + A.sideEye], n: [1, 0, 0] });
const earsL = (): V3[] => (st.pose === 'sup' ? [[-A.earX, EAR_Y, T_MAT + A.earUp], [A.earX, EAR_Y, T_MAT + A.earUp]] : [[0, EAR_Y, T_MAT + A.sideEar]]);
const lampOn = (k: 'can' | 'vert') => st.lamp === 'both' || st.lamp === k;
// 两侧板底（围板那一带）与床头端的采样点
const inPoly = (poly: V2[], x: number, y: number) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const EDGE_PTS: { k: number; p: V3 }[] = [];
PLAN.forEach((pc, k) => { for (const x of [-HALF + 0.5, -SK.inner, SK.inner, HALF - 0.5]) for (let y = 5; y < LEN; y += 25) if (inPoly(pc.poly, x, y)) EDGE_PTS.push({ k, p: [x, y, -PLATE] }); });
const headKey = (x: number) => (Math.abs(x) <= A_HEAD ? 'T' : x < 0 ? 'Pm' : 'Pp');

// ───────────── 外壳：不动的件（建一次）─────────────
type Item = { id: number; col: keyof typeof C | 'lamp'; lampOf?: 'can' | 'vert' | 'night'; pieces: Piece[] };
const STATIC: Item[] = (() => {
  const out: Item[] = [];
  // 床头板：上段正面在 face，下段让到 recessY；顶上探出那条；两侧收边示意
  const hb: Piece[] = [
    boxP(-HALF, HALF, HB.back, HB.face, HB.recessTop, CAN.zc),
    boxP(-HALF, HALF, HB.back, HB.recessY, HB.bot, HB.recessTop),
    boxP(-HALF, HALF, HB.back, A.hbFace + CAN.w, CAN.zc, HB.top),
  ];
  out.push({ id: 5, col: 'shell', pieces: hb });
  // 竖的灯面（凸出正面 2）
  out.push({ id: 2, col: 'lamp', lampOf: 'vert', pieces: [boxP(-HALF + 6, HALF - 6, A.hbFace, A.hbFace + 2, LZ0, LZ1)] });
  // 探出那条的底面发光（让开扬声器那一圈）
  out.push({ id: 1, col: 'lamp', lampOf: 'can', pieces: [boxP(-HALF + 6, -40, A.hbFace + 4, A.hbFace + CAN.w - 6, CAN.zc - 2, CAN.zc), boxP(40, HALF - 6, A.hbFace + 4, A.hbFace + CAN.w - 6, CAN.zc - 2, CAN.zc), boxP(-40, 40, A.hbFace + 4, SPK[1] - 34, CAN.zc - 2, CAN.zc)] });
  // 扬声器：网罩一圈，示意 ⌀60
  out.push({ id: 3, col: 'dark', pieces: [cylP([SPK[0], SPK[1], CAN.zc], [SPK[0], SPK[1], CAN.zc - 6], 30, 24)] });
  // 按键：⌀40 的边 + ⌀35 的键（示意）
  for (const k of KEYS) out.push({ id: 4, col: 'dark', pieces: [cylP([k[0], A.hbFace - 1, k[2]], [k[0], A.hbFace + 4, k[2]], 20, 24), cylP([k[0], A.hbFace + 4, k[2]], [k[0], A.hbFace + 8, k[2]], 17.5, 24)] });
  // 围板：两侧 + 床尾（床尾画在床架的脚外面，见零件说明）
  const yFoot = LEN + 40;
  out.push({ id: 6, col: 'shell', pieces: [
    boxP(SK.inner, HALF, HB.recessY, yFoot + A.skirtT, SK.bot, SK.top),
    boxP(-HALF, -SK.inner, HB.recessY, yFoot + A.skirtT, SK.bot, SK.top),
    boxP(-SK.inner, SK.inner, yFoot, yFoot + A.skirtT, SK.bot, SK.top),
  ] });
  // 起夜光：围板下沿里面，朝地
  out.push({ id: 7, col: 'lamp', lampOf: 'night', pieces: [boxP(SK.inner - 8, SK.inner, 150, 1900, SK.bot, SK.bot + 6), boxP(-SK.inner, -SK.inner + 8, 150, 1900, SK.bot, SK.bot + 6)] });
  // 床脚隔振垫（⌀70 × 12，示意）
  const iso: Piece[] = [];
  for (const sd of [-1, 1]) for (const y of LEG_Y) iso.push(cylP([sd * (580 - SHIFT_D), y + 20, FLOOR - 0.5], [sd * (580 - SHIFT_D), y + 20, FLOOR + 6], 35, 20));
  out.push({ id: 9, col: 'rubber', pieces: iso });
  return out;
})();

// ───────────── 一帧 ─────────────
let lastTags = new Map<number, V3>();
type Reads = { lux: number; luxCan: number; luxVert: number; spk: { d: number; ok: boolean; by: string }[]; skirtGap: number; headGap: number; headGapRaw: number; headZ: number };
function draw(P: Pose, stage: number): Reads {
  sx = -st.side;
  const act = SEQ[stage]?.act ?? '';
  const S = SC.build(P, act, 1);
  const bp: BedPose = { back: P.back, knee: P.knee, tip: P.tip, side: 1 };
  const SS = slatState(bp, SC.G);
  const maps = PLAN.map((pc) => pieceMap(pc, bp, B, H, SS));
  const MT: Map3 = (p) => xf(p, 'T', bp, B, H);
  const topicIds = TOPICS.find((q) => q.key === st.topic)?.ids ?? [];
  const lit: number[] | null = st.sel >= 0 ? [st.sel] : topicIds.length ? topicIds : null;
  const isLit = (id: number) => !lit || lit.includes(id) || (id === 10 && st.sel < 0); // 头与枕头是参照，按一套件看时不压暗
  const solids = new Map<string, { col: [RGB, RGB]; a: number[] }>();
  const dimArr: number[] = [];
  const put = (id: number, key: string, col: [RGB, RGB], pcs: Piece[]) => {
    if (!isLit(id)) { for (const pc of pcs) emit(dimArr, pc); return; }
    const k = st.sel === id ? 'sel' : key;
    const e = solids.get(k) ?? { col: st.sel === id ? C.sel : col, a: [] };
    for (const pc of pcs) emit(e.a, pc);
    solids.set(k, e);
  };
  const tagAt = new Map<number, V3>();

  // 床架机构（试做里往里挪 22）
  if (st.frame) {
    const pcs: Piece[] = [];
    for (const pt of S.parts) for (const pc of pt.pieces) pcs.push(st.shift && (pt.id === 0 || pt.id === 13) ? { ...pc, V: pc.V.map(shiftV) } : pc);
    put(0, 'frame', C.frame, pcs);
  }
  // 床板
  const boardPcs = S.boards.map((bd) => bd.piece);
  put(0, 'board', C.board, boardPcs);
  // 外壳不动的件
  const lampCol = (o: Item['lampOf']) => ((o === 'night' ? st.night : o ? lampOn(o) : false) ? C.lampOn : C.lampOff);
  for (const it of STATIC) put(it.id, it.col === 'lamp' ? `lamp-${it.lampOf}-${lampCol(it.lampOf) === C.lampOn}` : it.col, it.col === 'lamp' ? lampCol(it.lampOf) : C[it.col], it.pieces);
  // 换能器：板底，各随自己那块板
  put(8, 'puck', C.puck, PUCKS.map((u) => cylP([u.c[0], u.c[1], -PLATE], [u.c[0], u.c[1], -PLATE - u.h], u.d / 2, 24, S.bodyMap(u.piece))));
  // 枕头与头（跟着 T 走）
  const pt = pillowTop();
  const hc: V3 = st.pose === 'sup' ? [0, TOPY + 112, T_MAT + 95] : [0, TOPY + 112, pt + 78];
  const hr: V3 = st.pose === 'sup' ? [78, 100, 95] : [95, 100, 78];
  put(10, 'pillow', C.pillow, [boxP(-A.pillow.x, A.pillow.x, A.pillow.y[0], A.pillow.y[1], T_MAT, pt, MT)]);
  put(10, 'head', C.head, [ellP(hc, hr, MT)]);

  R.beginFrame(cam);
  for (const e of solids.values()) R.drawDynamicMesh(new Float32Array(e.a), e.col[0], e.col[1]);
  if (st.sel < 0) R.drawLines(S.boards.flatMap((bd) => bd.edges.map(([p, q]) => seg(p, q))), C_EDGE, 0.004);

  // 地面：外框与一圈格子
  const FL: { a: Vec3; b: Vec3 }[] = [];
  for (let x = -1200; x <= 1200; x += 200) FL.push(seg([x, -600, FLOOR], [x, LEN + 500, FLOOR]));
  for (let y = -600; y <= LEN + 500; y += 200) FL.push(seg([-1200, y, FLOOR], [1200, y, FLOOR]));
  R.drawLines(FL, C_FLOOR);

  // 光线、声线：中间那个人
  const inv = invOf(MT);
  pieceInv = SUP.map((i) => ({ poly: SUP_HULL[SUP.indexOf(i)], inv: invOf(maps[i]) }));
  const E = eyeL();
  const eW = MT(E.e);
  const gC = gOf(CAN_CELLS, E.e, E.n, inv, eW), gV = gOf(VERT_CELLS, E.e, E.n, inv, eW);
  const luxCan = lampOn('can') ? LC * gC : 0, luxVert = lampOn('vert') ? LV * gV : 0;
  const spk = earsL().map((ear) => ({ d: Math.hypot(...sub(MT(ear), SPK)) / 1000, by: blockedBy(MT(ear), SPK, inv), w: MT(ear) })).map((x) => ({ ...x, ok: x.by === '' }));
  if (st.rays) {
    const on: { a: Vec3; b: Vec3 }[] = [], off: { a: Vec3; b: Vec3 }[] = [];
    const rayOf = (q: V3, n: V3, use: boolean) => {
      if (!use) return;
      const qL = inv.pt(q), nq = inv.dir(n), d = sub(qL, E.e), r = Math.hypot(...d);
      const ce = (d[0] * E.n[0] + d[1] * E.n[1] + d[2] * E.n[2]) / r, cp = -(d[0] * nq[0] + d[1] * nq[1] + d[2] * nq[2]) / r, cc = -d[1] / r;
      const ok = ce > 0 && cp > 0 && !(cc > 0 && ce < BROW * cc) && !blockedW(eW, q, inv);
      (ok ? on : off).push(...(ok ? [seg(q, eW)] : dash(q, eW, 10, 12)));
    };
    for (const x of [-360, 0, 360]) { rayOf([x, A.hbFace + CAN.w / 2, CAN.zc], canN, lampOn('can')); rayOf([x, A.hbFace, (LZ0 + LZ1) / 2], [0, 1, 0], lampOn('vert')); }
    if (on.length) R.drawLines(on, C_RAY, 0.002);
    if (off.length) R.drawLines(off, C_RAY_OFF, 0.002);
    for (const s of spk) R.drawLines(s.ok ? dash(SPK, s.w, 6, 8) : dash(SPK, s.w, 3, 14), s.ok ? C_SND : C_BLOCK, 0.002);
  }

  // 两侧板底离围板顶面（围板那一带）
  let zMin = Infinity;
  for (const { k, p } of EDGE_PTS) { const w = maps[k](p); if (Math.abs(w[0]) >= SK.inner - 0.5 && w[2] < zMin) zMin = w[2]; }
  // 床板床头端离床头板（硬的板，z ≤ 0）
  let hg = Infinity, hraw = Infinity, hz = 0;
  for (let x = -HALF; x <= HALF; x += 25) for (const z of [-PLATE, -12, 0]) {
    const w = xf([x, 0, z], headKey(x), bp, B, H);
    const face = w[2] < HB.recessTop ? HB.recessY : A.hbFace;
    if (w[1] - face < hg) { hg = w[1] - face; hz = w[2]; }
    hraw = Math.min(hraw, w[1] - A.hbFace);
  }

  // 半透明：起夜光的亮斑、床垫、人、不在这一套里的件
  if (st.night && isLit(7)) for (const sd of [-1, 1]) {
    const a: number[] = [];
    emit(a, boxP(sd > 0 ? SK.inner - 150 : -HALF - 120, sd > 0 ? HALF + 120 : -SK.inner + 150, 150, 1900, FLOOR, FLOOR + 0.5));
    R.drawDynamicMesh(new Float32Array(a), [1.0, 0.8, 0.45], [1.0, 0.85, 0.55], 0.3);
  }
  drawMattress(maps);
  if (dimArr.length) R.drawDynamicMesh(new Float32Array(dimArr), C.dim[0], C.dim[1], st.sel >= 0 ? 0.06 : 0.12);

  // 编号
  for (const p of PARTS) tagAt.set(p.id, p.id === 8 ? S.bodyMap('Pp')([180, 553, -110]) : p.tag);
  lastTags = tagAt;
  tagsEl.innerHTML = '';
  if (st.tags) for (const [id, p] of tagAt) {
    if (lit && !lit.includes(id)) continue;
    const q = cam.project(vec(p));
    const el = document.createElement('div');
    el.className = 'tag' + (id === st.sel ? ' on' : '');
    el.textContent = id === 0 ? '床' : String(id);
    el.title = PARTS.find((x) => x.id === id)?.name ?? '';
    el.style.left = `${(q.x / LW) * 100}%`;
    el.style.top = `${(q.y / LH) * 100}%`;
    el.onclick = () => select(id);
    tagsEl.appendChild(el);
  }
  return { lux: luxCan + luxVert, luxCan, luxVert, spk: spk.map(({ d, ok, by }) => ({ d, ok, by })), skirtGap: zMin - SK.top, headGap: hg, headGapRaw: hraw, headZ: hz };
}

/** 床垫（一整块，半透明）与贴在顶面的人 */
function drawMattress(maps: Map3[]): void {
  const nx = GRID.nx, ny = GRID.ny;
  skinLayer(SKIN_TOP, SUP.map((i, k) => layerFrame(maps[i], T_MAT, REF[k])), topP);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v = j * nx + i;
    const a = (j * nx + Math.max(0, i - 1)) * 3, e = (j * nx + Math.min(nx - 1, i + 1)) * 3;
    const d = (Math.max(0, j - 1) * nx + i) * 3, u = (Math.min(ny - 1, j + 1) * nx + i) * 3;
    const q = crs([topP[e] - topP[a], topP[e + 1] - topP[a + 1], topP[e + 2] - topP[a + 2]], [topP[u] - topP[d], topP[u + 1] - topP[d + 1], topP[u + 2] - topP[d + 2]]);
    const l = Math.hypot(...q) || 1;
    topN[v * 3] = (sx * q[0]) / l; topN[v * 3 + 1] = q[1] / l; topN[v * 3 + 2] = q[2] / l;
  }
  const at = (buf: Float64Array, v: number): V3 => [sx * buf[v * 3], buf[v * 3 + 1], buf[v * 3 + 2]];
  // 人：贴在顶面上，抬高 2.5
  if (st.pose === 'sup' && (st.sel < 0 || st.sel === 10)) {
    const out: number[] = [];
    const nAt = (v: number): V3 => [topN[v * 3], topN[v * 3 + 1], topN[v * 3 + 2]];
    for (const pt of BODY_PATCHES) {
      const N = pt.v.map(nAt);
      const V = pt.v.map((v, k): V3 => add(at(topP, v), mulv(N[k], 2.5)));
      const q = pt.poly.map(([wa, wb, wc]): V3 => [wa * V[0][0] + wb * V[1][0] + wc * V[2][0], wa * V[0][1] + wb * V[1][1] + wc * V[2][1], wa * V[0][2] + wb * V[1][2] + wc * V[2][2]]);
      for (let i = 1; i + 1 < q.length; i++) for (const w of [q[0], q[i], q[i + 1]]) out.push(w[0], w[1], w[2], 0, 0, 1);
    }
    R.drawDynamicMesh(new Float32Array(out), C.body[0], C.body[1]);
  }
  if (st.matt <= 0.02) return;
  skinLayer(SKIN_BOT, SUP.map((i, k) => layerFrame(maps[i], 0, REF[k])), botP);
  const lay: { data: Float32Array; depth: number }[] = [];
  const top: number[] = [];
  const headD = cam.project(vec([0, 0, T_MAT])).depth, footD = cam.project(vec([0, LEN, T_MAT])).depth;
  const asc = headD <= footD;
  for (let r = 0; r + 1 < ny; r++) {
    const j = asc ? r : ny - 2 - r;
    for (let i = 0; i + 1 < nx; i++) for (const tri of cellTris(GRID, i, j)) for (const v of tri) top.push(sx * topP[v * 3], topP[v * 3 + 1], topP[v * 3 + 2], topN[v * 3], topN[v * 3 + 1], topN[v * 3 + 2]);
  }
  lay.push({ data: new Float32Array(top), depth: cam.project(vec([0, LEN / 2, T_MAT / 2])).depth });
  const rims: number[][] = [[], [], [], []];
  for (let i = 0; i < nx; i++) { rims[0].push(i); rims[1].push((ny - 1) * nx + i); }
  for (let j = 0; j < ny; j++) { rims[2].push(j * nx); rims[3].push(j * nx + nx - 1); }
  const medges: { a: Vec3; b: Vec3 }[] = [];
  for (const rim of rims) {
    const a: number[] = [];
    let cx = 0, cy = 0, cz = 0;
    for (let k = 0; k + 1 < rim.length; k++) {
      const t0 = at(topP, rim[k]), t1 = at(topP, rim[k + 1]), b0 = at(botP, rim[k]), b1 = at(botP, rim[k + 1]);
      let n = crs(sub(t1, t0), sub(b0, t0));
      n = mulv(n, 1 / (Math.hypot(...n) || 1));
      for (const w of [t0, t1, b1, t0, b1, b0]) a.push(w[0], w[1], w[2], n[0], n[1], n[2]);
      medges.push({ a: { x: t0[0], y: t0[1], z: t0[2] }, b: { x: t1[0], y: t1[1], z: t1[2] } });
      cx += t0[0]; cy += t0[1]; cz += t0[2];
    }
    const m = rim.length - 1;
    lay.push({ data: new Float32Array(a), depth: cam.project({ x: cx / m, y: cy / m, z: cz / m - T_MAT / 2 }).depth });
  }
  lay.sort((p, q) => p.depth - q.depth);
  for (const l of lay) R.drawDynamicMesh(l.data, C.matt[0], C.matt[1], st.sel >= 0 ? Math.min(0.15, st.matt) : st.matt);
  if (st.sel < 0) R.drawLines(medges, [0.7, 0.7, 0.66], 0.003);
}

// ───────────── 面板 ─────────────
const stepName = (n: string) => (st.side > 0 ? n : n.replace('+X', '−X'));
function btnRow(boxId: string, label: string, items: [string, string][], cur: () => string, set: (v: string) => void): void {
  const box = $(boxId);
  const render = () => {
    box.innerHTML = label ? `<span class="lab">${label}</span>` : '';
    for (const [v, name] of items) {
      const el = document.createElement('button');
      el.textContent = name;
      if (v === cur()) el.className = 'on';
      el.onclick = () => { set(v); render(); };
      box.appendChild(el);
    }
  };
  render();
}
function renderSteps(): void {
  const ol = $('steps');
  ol.innerHTML = '';
  SEQ.forEach((q, i) => {
    const li = document.createElement('li');
    li.dataset.i = String(i);
    li.innerHTML = `<span>${stepName(q.name)}</span><em>${q.dur} s</em>`;
    li.onclick = () => { st.t = segStart(i) + q.dur; st.playing = false; syncPlay(); };
    ol.appendChild(li);
  });
  ($('scrub') as HTMLInputElement).max = String(seqLen());
}
function renderTopics(): void {
  const box = $('topics');
  box.innerHTML = '';
  for (const q of TOPICS) {
    const el = document.createElement('button');
    el.textContent = q.name;
    if (q.key === st.topic) el.className = 'on';
    el.onclick = () => { st.topic = q.key; st.sel = -1; renderTopics(); renderParts(); if (q.cam) flyTo(q.cam); else goView('axon'); };
    box.appendChild(el);
  }
}
function renderParts(): void {
  const box = $('parts');
  box.innerHTML = '';
  for (const p of PARTS) {
    const el = document.createElement('button');
    el.className = 'part' + (st.sel === p.id ? ' on' : '');
    el.innerHTML = `<b>${p.id === 0 ? '—' : p.id}</b><span>${p.name}</span>`;
    el.onclick = () => select(p.id);
    box.appendChild(el);
  }
  const cur = PARTS.find((p) => p.id === st.sel);
  $('pnote').textContent = cur ? cur.note : '点一个件，只亮它，镜头拉近；再点一下回到原来的视角。';
}
function select(id: number, fly = true): void {
  st.sel = st.sel === id ? -1 : id;
  renderParts();
  if (!fly) return;
  const cur = PARTS.find((p) => p.id === st.sel);
  const tag = lastTags.get(st.sel);
  if (cur?.close && tag) flyTo({ yaw: cur.yaw ?? yawNow, pitch: cur.pitch ?? 0.1, scale: cur.close, pivot: vec(cur.focus ?? tag) });
  else if (st.sel < 0) { const q = TOPICS.find((x) => x.key === st.topic); if (q?.cam) flyTo(q.cam); else goView(st.view); }
}
function syncPlay(): void { $('play').textContent = st.playing ? '暂停' : '播放'; }

let lastStage = -1;
let lastRead = '';
function updatePanel(P: Pose, stage: number, r: Reads): void {
  if (stage !== lastStage) {
    lastStage = stage;
    document.querySelectorAll('#steps li').forEach((li) => li.classList.toggle('cur', Number((li as HTMLElement).dataset.i) === stage));
    $('stage').textContent = stepName(SEQ[stage].name);
  }
  ($('scrub') as HTMLInputElement).value = String(st.t);
  const f0 = (v: number) => v.toFixed(0);
  const who = st.pose === 'sup' ? '仰卧' : '朝 +X 侧卧';
  const rows: [string, string, string?][] = [
    [`中间那个人（1.67 m，${who}）眼位的照度`, `${f0(r.lux)} lux`, r.lux < 30 && st.lamp !== 'off' ? 'warn' : undefined],
    ['　其中顶上探出那条 / 竖的灯面', `${f0(r.luxCan)} / ${f0(r.luxVert)}`],
    ...r.spk.map((s, i): [string, string, string?] => [`扬声器到${st.pose === 'sup' ? (i ? '右耳' : '左耳') : '朝上那只耳'}`, `${s.d.toFixed(2)} m · ${s.ok ? '看得见' : `被${s.by}挡住`}`, s.ok ? undefined : 'warn']),
    ['两侧板底离围板顶面', `${f0(r.skirtGap)}（≥ ${A.pinchBig}）`, r.skirtGap < A.pinchBig - 0.5 ? 'warn' : undefined],
    ['床板床头端离床头板', `${r.headGap.toFixed(1)}`, r.headGap < A.pinchBig && r.headGap > A.pinchSmall ? 'warn' : undefined],
    ['　不往后让的话', `${r.headGapRaw.toFixed(1)}`, r.headGapRaw < A.pinchBig && r.headGapRaw > A.pinchSmall ? 'warn' : undefined],
  ];
  const html = `<div class="pose">腿 ${P.knee.toFixed(1)}° · 背 ${P.back.toFixed(1)}° · 翻 ${P.tip.toFixed(1)}°</div>` + rows.map(([k, v, c]) => `<div class="row${c ? ' gap' : ''}"><span>${k}</span><b>${v}</b></div>`).join('');
  if (html !== lastRead) { lastRead = html; $('reads').innerHTML = html; }
}

$('play').onclick = () => { if (st.t >= seqLen() - 1e-6) st.t = 0; st.playing = !st.playing; syncPlay(); };
$('again').onclick = () => { st.t = 0; st.playing = true; syncPlay(); };
($('scrub') as HTMLInputElement).oninput = (e) => { st.t = Number((e.target as HTMLInputElement).value); st.playing = false; syncPlay(); };
document.querySelectorAll<HTMLButtonElement>('#speed button').forEach((el) => {
  el.onclick = () => { st.speed = Number(el.dataset.v); document.querySelectorAll('#speed button').forEach((x) => x.classList.toggle('on', x === el)); };
});
for (const [id, key] of [['frameOn', 'frame'], ['shiftOn', 'shift'], ['raysOn', 'rays'], ['tagsOn', 'tags'], ['nightOn', 'night']] as const) {
  ($(id) as HTMLInputElement).onchange = (e) => { st[key] = (e.target as HTMLInputElement).checked; };
}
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
  flyTo(VIEWS[k]);
}
function flyTo(v: Cam): void {
  let y1 = v.yaw;
  while (y1 - yawNow > Math.PI) y1 -= 2 * Math.PI;
  while (y1 - yawNow < -Math.PI) y1 += 2 * Math.PI;
  cam.reset();
  viewAnim = { y0: yawNow, p0: pitchNow, s0: scaleNow, v0: { ...pivotNow }, y1, p1: v.pitch, s1: v.scale, v1: v.pivot, u: 0 };
}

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
  if (st.playing) { st.t += dt * st.speed; if (st.t >= seqLen()) st.t = 0; }
  const { pose, stage } = poseAt(st.t);
  updatePanel(pose, stage, draw(pose, stage));
  requestAnimationFrame(frame);
}

/** 截图用：镜头直接到位 */
function snapView(): void { const v = viewAnim as { u: number } | null; if (v) v.u = 1; }

// ───────────── 起步 ─────────────
btnRow('seq', '步序', [['wake', '唤醒'], ['flat', '只翻、不抬背（核对用）']], () => (SEQ === SEQ_WAKE ? 'wake' : 'flat'), (v) => { SEQ = v === 'wake' ? SEQ_WAKE : SEQ_FLAT; st.t = 0; renderSteps(); lastStage = -1; });
btnRow('side', '往哪边翻', [['1', '+X（人的右手边）'], ['-1', '−X（左手边）']], () => String(st.side), (v) => { st.side = Number(v) as 1 | -1; renderSteps(); lastStage = -1; });
btnRow('lamp', '床头灯', [['both', '两块都亮'], ['can', '只亮顶上那条'], ['vert', '只亮竖的'], ['off', '关']], () => st.lamp, (v) => { st.lamp = v as LampMode; });
btnRow('pose', '眼位按', [['sup', '仰卧'], ['side', '侧卧（朝 +X）']], () => st.pose, (v) => { st.pose = v as 'sup' | 'side'; });
renderSteps();
renderTopics();
renderParts();
// 只给截图与核对用：?t=秒&v=视角&sel=编号&topic=&lamp=&pose=&matt=
const qs = new URLSearchParams(location.search);
if (qs.has('lamp')) { st.lamp = qs.get('lamp') as LampMode; btnRow('lamp', '床头灯', [['both', '两块都亮'], ['can', '只亮顶上那条'], ['vert', '只亮竖的'], ['off', '关']], () => st.lamp, (v) => { st.lamp = v as LampMode; }); }
if (qs.has('pose')) { st.pose = qs.get('pose') as 'sup' | 'side'; btnRow('pose', '眼位按', [['sup', '仰卧'], ['side', '侧卧（朝 +X）']], () => st.pose, (v) => { st.pose = v as 'sup' | 'side'; }); }
if (qs.has('matt')) { st.matt = Number(qs.get('matt')); ($('matt') as HTMLInputElement).value = String(st.matt); $('mattv').textContent = `${Math.round(st.matt * 100)}%`; }
if (qs.has('topic')) { const q = TOPICS.find((x) => x.key === qs.get('topic')); if (q) { st.topic = q.key; renderTopics(); renderParts(); if (q.cam) { flyTo(q.cam); snapView(); } } }
if (qs.get('seq') === 'flat') { SEQ = SEQ_FLAT; renderSteps(); }
if (qs.has('t')) { st.t = Number(qs.get('t')); st.playing = false; syncPlay(); }
if (qs.has('v')) { const k = qs.get('v') as ViewKey; if (VIEWS[k]) { goView(k); snapView(); } }
if (qs.has('sel')) { draw(poseAt(st.t).pose, poseAt(st.t).stage); select(Number(qs.get('sel'))); snapView(); }
requestAnimationFrame(frame);
