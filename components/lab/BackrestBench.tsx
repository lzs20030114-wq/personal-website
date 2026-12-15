'use client';

import { useEffect, useRef, useState } from 'react';
import type { Vec3 } from '../../src/lib/linkage/solver3d';
import { OrbitCamera } from '../../src/lib/linkage/camera3d';
import { FlatRenderer, type CellFrame } from '../../src/lib/linkage/gl3d';
import {
  A_HEAD, GETUP, HALF, HIP, KNEE, LEN, PELVIS_EDGE, T_MAT, Z_PIVOT,
  bedPieces, bodyPolys, pieceMap, slatGeom, slatState, xf,
  type BedPiece, type BedPose, type SlatGeom, type V2, type V3,
} from '../../src/lib/sleep/backrest';
import FRAME_PARAMS from '../../src/lib/sleep/frame-params.json';
import { FRAME_FLOOR, createScene, type Act, type Map3, type Piece, type Pose as FramePose } from '../../src/lib/sleep/frame-scene';
import { isLiveGeom, rigidOf } from '../../src/lib/sleep/frame-rig';
import { blendAt, cellTris, drapeOnGrid, layerFrame, mattressGrid, mattressSkins, polyCentre, skinLayer, type MattressSkin, type SurfacePatch } from '../../src/lib/sleep/mattress';
import { SEQ, ease, mechAt, poseAt, type MoveMech, type MovePose } from '../../src/lib/sleep/wake-move';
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
 * 画的是：床板（每块 25 厚）、床垫（一整块，半透明，示意）、人（中间那个参照人体的平面轮廓，贴在床垫顶面）、
 * 转轴（髋线、翻身的斜线、板条的长铰）与床架机构。
 *
 * 床架（2026-12-13，课后清单 3-A5：示意的直杆换成设计出来的机构）：项目三_床架机构设计.md 第七版的件，
 * 几何与床架立体查看页、核对脚本同一份（src/lib/sleep/frame-scene.ts，参数表副本 frame-params.json）。
 * 刚性跟着某块板走的件在平放时建一次、上传一次，每帧只换这块板的变换；推杆、杠杆、凸轮轴、锥销每帧现建
 * （分法见 src/lib/sleep/frame-rig.ts，frame-scene.test.ts 逐个姿态核对两种画法逐点相同）。
 * 只按选定的那一版（加板条、6 根、转轴高出床板 195）设计，别的切法下不画。
 *
 * 床垫（2026-12-09 作者：「床垫是一整块，不是现在这种和底板绑定的状态」）：此前按床板的块切开、每块跟着自己那块板，
 * 座板远侧那块不抬的三角（设计稿 §13.3）上面的床垫也留在下面。现在是一张连续的面，跟着下面的板走、板缝处过渡，
 * 那块三角不带床垫；算法在 src/lib/sleep/mattress.ts，是形的示意，不算泡沫。
 *
 * 一处装备的约定要绕开：gl3d 的视空间是「屏幕 x 右、y 下、z 朝人」，从右手系的世界转进去会镜像，
 * 所以这里把 x 取反再交给渲染器（往 +X 翻才真的画成往人的右手边翻）。
 */

type SchemeKey = 'mid' | 'edge' | 'slats';
type AxisKey = 'deck' | 'inner' | 'top';
type ViewKey = 'axon' | 'foot' | 'left' | 'right' | 'top' | 'under';
type Pose = MovePose;
type RGB = [number, number, number];

export const BACKREST_SCHEMES: readonly { key: SchemeKey; bHip: number; zh: string; en: string }[] = [
  { key: 'mid', bHip: 0, zh: '第一版', en: 'First draft' },
  { key: 'edge', bHip: PELVIS_EDGE, zh: '骨盆外缘', en: 'Pelvis edge' },
  { key: 'slats', bHip: PELVIS_EDGE, zh: '加板条', en: '+ Slats' },
];
const SLAT_COUNTS = [6, 8, 10] as const;

/**
 * 外面给的床的状态（Lab 3-2 的 App 模拟器用，2026-12-15）。给了 drive，台架不再自己循环播放，每一帧照它画，
 * 切法固定在选定的那一版；床、灯、视角都没有变的帧不重画（2026-12-16：原来每一帧都从头重算，主线程一直是满的）。另画床头板、床头灯和起夜灯（Lab 3-1 自己不画这三样），整个画面的明暗跟着床头灯走。
 * 床头板与灯的位置取案例页床的侧面那份尺寸（case-sleep.ts 的 BED，按离床垫顶面多高换算），是示意。
 */
export type BedDrive = {
  pose: MovePose;
  mech: MoveMech;
  /** 向哪一侧翻转：+1 = 躺着的人的右手边 */
  side: 1 | -1;
  /** 床头灯的亮度 0–1 */
  lamp: number;
  /** 起夜灯的亮度 0–1 */
  floor: number;
  /** 人在不在床上 */
  inBed: boolean;
  /** 旁边正有东西在过渡：每秒只画三十次 */
  calm?: boolean;
};
export type BedViewKey = ViewKey;
/**
 * 髋与翻身的转轴高出床板面多少（毫米）。2026-12-10 作者选了做法一：转轴在床垫上面那层连续层里，高出床板面 195，
 * 床垫底面在髋处开横槽（项目三_背板运动表.md §4、项目三_床架机构设计.md），默认就用它；另两档留着对照。
 */
const AXIS_Z: Record<AxisKey, number> = { deck: 0, inner: Z_PIVOT, top: T_MAT };
const PLATE = 25; // 床板厚（画图用）

/** 床架只按选定的那一版设计 */
const frameFits = (scheme: SchemeKey, slatN: number, axis: AxisKey) => scheme === 'slats' && slatN === 6 && axis === 'inner';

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
  // 床架在床板底下，轴测看不到，从床底下斜着往上看
  under: { yaw: 0.72, pitch: 0.42, scale: 0.25, zh: '仰视', en: 'From below' },
};
const PIVOT = { x: 0, y: 1000, z: 280 };
// 外面驱动时多画了床头板，背板还会抬到靠坐的 45°：取景缩小一些，枢轴往床头和上方挪
const DRIVE_VIEW = { zoom: 0.8, pivot: { x: 0, y: 900, z: 330 } };
const VIEW_ORDER: ViewKey[] = ['axon', 'foot', 'left', 'right', 'top', 'under'];
/** 视角的名单（模拟器的底栏用同一份） */
export const BED_VIEWS: readonly { key: ViewKey; zh: string; en: string }[] = VIEW_ORDER.map((k) => ({ key: k, zh: VIEWS[k].zh, en: VIEWS[k].en }));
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
// 床架：不动的件压暗，跟着板走的件中性灰，这一步在出力的件用项目三的石板蓝（与床架立体查看页同一种分法）
const FRAME_TONE = {
  fix: [[0.07, 0.075, 0.08], [0.33, 0.35, 0.36]] as [RGB, RGB],
  move: [[0.1, 0.1, 0.1], [0.62, 0.62, 0.6]] as [RGB, RGB],
  act: [[0.08, 0.13, 0.17], [0.6, 0.78, 0.92]] as [RGB, RGB],
};
const C_CABLE: RGB = [0.55, 0.55, 0.5];
const FLAT_POSE: FramePose = { knee: 0, back: 0, tip: 0, lever: 0, pin: 0 };
// 只在外面驱动时画的三样：床头板（中性灰）、床头灯（暖白，不受明暗影响）、起夜灯（琥珀色，朝地面）
const HEAD_TONE: [RGB, RGB] = [[0.09, 0.095, 0.1], [0.44, 0.45, 0.46]];
const LAMP_OFF: RGB = [0.2, 0.2, 0.21];
const LAMP_ON: RGB = [1, 0.9, 0.7];
const AMBER: RGB = [1, 0.62, 0.2];
const HEAD = { y0: -170, y1: -80, over: 20, top: T_MAT + 650 }; // 床头板：厚 90，高出床垫顶面 650
const LAMP = { half: 350, y1: -66, z0: T_MAT + 150, z1: T_MAT + 570 }; // 灯：床垫顶面以上 150–570
const DRIVE_MATT = 0.85; // 外面驱动时床垫画得实一些
const DIM = 0.38; // 灯全关时画面留多少亮度

/** 床架的一块凸体 → 三角形（面扇形三角化），x 取反进渲染系；与床架立体查看页的 emit 同一种写法 */
function emitPiece(arr: number[], pc: Piece): void {
  const V = pc.V.map((p) => [-p[0], p[1], p[2]] as V3);
  for (const f of pc.F) {
    const p = V[f[0]];
    for (let i = 1; i + 1 < f.length; i++) {
      const q = V[f[i]];
      const r = V[f[i + 1]];
      const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2];
      const vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz);
      if (nl < 1e-9) continue;
      nx /= nl; ny /= nl; nz /= nl;
      for (const w of [p, q, r]) arr.push(w[0], w[1], w[2], nx, ny, nz);
    }
  }
}
/** 跟随体的刚体变换 → gl3d 的模型变换。渲染系 x 取反：R' = F·R·F，o' = F·o（F = diag(−1, 1, 1)） */
function cellOf(map: Map3): CellFrame {
  const { R, o } = rigidOf(map);
  return { ux: R[0], uy: -R[3], uz: -R[6], ex: -R[1], ey: R[4], ez: R[7], fx: -R[2], fy: R[5], fz: R[8], o: { x: -o[0], y: o[1], z: o[2] } };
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
  /** 三个顶点的法向由调用方给（曲面上的片用顶点法向，明暗才连得上） */
  tri3(p: V3, q: V3, r: V3, np: V3, nq: V3, nr: V3): void {
    this.a.push(p[0], p[1], p[2], np[0], np[1], np[2], q[0], q[1], q[2], nq[0], nq[1], nq[2], r[0], r[1], r[2], nr[0], nr[1], nr[2]);
  }
  f32(): Float32Array {
    return new Float32Array(this.a);
  }
}

const COPY = {
  zh: {
    aria: '项目三用于唤醒的床体动作：床板、床垫、人与床架机构的立体模型；腿抬起 10°（膝往上拱）、上身抬起 30°、向一侧翻转 20°，然后翻回、放下上身、放下腿；可切切法、方向、板条数、转轴放在哪一层，可拖拽旋转',
    kicker: '实验 3-1 / 项目三',
    title: '背板怎么抬',
    sub: { mid: '第一版 · 两条斜线从髋的中点出发', edge: '两条斜线从骨盆外缘出发，在下背交叉', slats: '骨盆外缘 · 座板远侧切成板条，往膝一级级降到 0' },
    hint: '拖拽旋转 · 右键平移 · 滚轮缩放（放大后）',
    dir: { 1: '向右侧翻转', [-1]: '向左侧翻转' } as Record<number, string>,
    axis: { deck: '转轴在床板面', inner: '转轴高出床板 195（选定）', top: '转轴在床垫顶面' },
    corner: '远侧髋角',
    up: '高',
    fwd: '往脚',
    slatEnds: '板条远端',
    trough: '沟宽',
    surplus: '床垫顶面多',
    noGl: '这台机器跑不了 3D',
  },
  en: {
    aria: 'Project III, the bed movement for waking: a 3D model of the bed boards, mattress, a person and the frame mechanism; the legs rise 10° with the knee rising, the upper body 30°, the bed tilts 20° to one side, then tilts back and lowers the upper body and the legs; the cut pattern, direction, number of slats and the layer the pivots sit on can be switched; drag to orbit',
    kicker: 'Lab 3-1 / Project III',
    title: 'How the backrest lifts',
    sub: { mid: 'First draft · both diagonals start at the middle of the hip line', edge: 'Both diagonals start at the pelvis edges and cross at the lower back', slats: 'Pelvis edge · the far side of the seat cut into slats that step down to the knee' },
    hint: 'Drag to orbit · right-drag to pan · wheel zooms when expanded',
    dir: { 1: 'Tilts to the right', [-1]: 'Tilts to the left' } as Record<number, string>,
    axis: { deck: 'Pivots on the boards', inner: 'Pivots 195 above the boards (chosen)', top: 'Pivots at the mattress top' },
    corner: 'Far hip corner',
    up: 'up',
    fwd: 'toward feet',
    slatEnds: 'Slat ends',
    trough: 'gap',
    surplus: 'mattress top longer by',
    noGl: '3D is not available on this device',
  },
} as const;

export function BackrestBench({
  active = true,
  controls = true,
  onLight = false,
  lang: explicitLang,
  drive,
  bare = false,
  view: viewProp,
}: {
  active?: boolean;
  controls?: boolean;
  onLight?: boolean;
  lang?: 'en' | 'zh';
  /** 外面给的床的状态（见 BedDrive）；给了就不再自己循环播放 */
  drive?: { readonly current: BedDrive };
  /** 只出画布，不出题栏和控制条（外面自己排版时用） */
  bare?: boolean;
  /** 外面指定的视角；变了就转过去 */
  view?: ViewKey;
}) {
  const lang = useBenchLang(explicitLang);
  const L = COPY[lang];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [scheme, setScheme] = useState<SchemeKey>('slats');
  const [side, setSide] = useState<1 | -1>(1);
  const [slatN, setSlatN] = useState<(typeof SLAT_COUNTS)[number]>(6);
  const [axis, setAxis] = useState<AxisKey>('inner');
  const [paused, setPaused] = useState(false);
  const [pose, setPose] = useState<Pose>({ knee: 0, back: 0, tip: 0 });
  const [stage, setStage] = useState(0);
  const [matt, setMatt] = useState(0.6);
  const [showBody, setShowBody] = useState(true);
  const [showAxes, setShowAxes] = useState(true);
  const [showFrame, setShowFrame] = useState(true);
  const [persp, setPersp] = useState(false);
  const [view, setView] = useState<ViewKey>('axon');
  const [read, setRead] = useState({ up: 0, fwd: 0, ends: [] as number[], trough: 0, surplus: 0 });
  const [note, setNote] = useState('');

  // 交给渲染循环的当前设定（主 effect 只建一次，按 ref 现读）
  const cfg = useRef({ scheme, side, slatN, axis, paused, matt, showBody, showAxes, showFrame });
  cfg.current = { scheme, side, slatN, axis, paused, matt, showBody, showAxes, showFrame };
  const manualRef = useRef<Pose | null>(null);
  const driveBox = useRef(drive);
  driveBox.current = drive;
  const apiRef = useRef<{ step: (dt: number) => void; restart: () => void; viewTo: (k: ViewKey) => void; viewHome: () => void; setPersp: (on: boolean) => void } | null>(null);

  // 深链：/lab#lab3-1-mid 之类
  useEffect(() => {
    if (driveBox.current) return;
    const k = planFromHash('3-1', BACKREST_SCHEMES.map((s) => s.key));
    if (k) setScheme(k);
  }, []);
  useEffect(() => {
    if (viewProp) apiRef.current?.viewTo(viewProp);
  }, [viewProp]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // 取景：自己播放时用 VIEWS 里的比例与 PIVOT；外面驱动时整体缩小、换枢轴
    const PV = driveBox.current ? DRIVE_VIEW.pivot : PIVOT;
    const sc = (k: ViewKey): number => VIEWS[k].scale * (driveBox.current ? DRIVE_VIEW.zoom : 1);
    const cam = new OrbitCamera({ cx: 350, cy: 260, pivot: PV, scale: sc('axon'), zoomMin: 0.5, zoomMax: 4, mode: 'turntable', upAxis: 'z' });
    const home = () => { cam.reset(); cam.retarget(PV, sc('axon')); cam.setOrientation(turntable(VIEWS.axon.yaw, VIEWS.axon.pitch)); };
    home();
    let R: FlatRenderer | null = null;
    try {
      R = new FlatRenderer(canvas, 700, 520, 1700);
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'WebGL');
      return;
    }
    const renderer = R;

    // 平面块与床垫的权重按（方案, 板条数, 转轴高度）缓存；板条几何按（板条数, 转轴高度）缓存
    // 床垫顶面、底面各一套权重：离转轴那一层越远，板缝处的过渡带越宽，见 mattress.ts 的 blendAt
    const planCache = new Map<string, { plan: BedPiece[]; sup: number[]; ref: V2[]; top: MattressSkin; bot: MattressSkin }>();
    // 床垫的网格对各种切法都一样：顶面、底面的顶点与法向各一份缓冲，人贴在顶面上的小片只裁一次
    const grid = mattressGrid();
    const NV = grid.nx * grid.ny;
    const topP = new Float64Array(NV * 3);
    const botP = new Float64Array(NV * 3);
    const topN = new Float32Array(NV * 3);
    const topData = new Float32Array((grid.nx - 1) * (grid.ny - 1) * 36);
    let bodyPatches: SurfacePatch[] | null = null;
    const geoCache = new Map<string, SlatGeom>();
    const geoOf = (bHip: number, n: number, zAxis: number) => {
      const key = `${bHip}:${n}:${zAxis}`;
      let G = geoCache.get(key);
      if (!G) { G = slatGeom(bHip, n, { back: GETUP.back, knee: GETUP.knee, tip: GETUP.tip, side: 1 }, zAxis); geoCache.set(key, G); }
      return G;
    };

    // 床架：几何按需建；刚性的件每个方向各上传一次（id = frame:方向:件的序号）
    let SCN: ReturnType<typeof createScene> | null = null;
    const flatDone = new Set<number>();
    let mech: { lever: number; pin: number; act: Act } = { lever: 0, pin: 0, act: '' };
    // 画面的明暗：自己播放时恒为 1；外面驱动时跟着床头灯走
    let lum = 1;
    const lit = (c: RGB): RGB => (lum === 1 ? c : [c[0] * lum, c[1] * lum, c[2] * lum]);
    const boxOf = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Float32Array => {
      const tr = new Tris();
      tr.prism([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]]);
      return tr.f32();
    };
    const quadOf = (...q: V3[][]): Float32Array => {
      const tr = new Tris();
      for (const [a, b, c2, d2] of q) { tr.tri(a, b, c2); tr.tri(a, c2, d2); }
      return tr.f32();
    };
    const HEAD_MESH = boxOf(-HALF - HEAD.over, HALF + HEAD.over, HEAD.y0, HEAD.y1, FRAME_FLOOR, HEAD.top);
    const LAMP_MESH = boxOf(-LAMP.half, LAMP.half, HEAD.y1, LAMP.y1, LAMP.z0, LAMP.z1);
    // 灯光：从灯的上下两条边到枕头上方的一条线，两片很淡的面
    const far: [V3, V3] = [[LAMP.half + 70, 650, T_MAT + 30], [-LAMP.half - 70, 650, T_MAT + 30]];
    const BEAM_MESH = quadOf(
      [[-LAMP.half, LAMP.y1, LAMP.z1], [LAMP.half, LAMP.y1, LAMP.z1], far[0], far[1]],
      [[-LAMP.half, LAMP.y1, LAMP.z0], [LAMP.half, LAMP.y1, LAMP.z0], far[0], far[1]],
    );
    // 起夜灯：床下地面上三层由大到小的琥珀色面，叠起来中间亮、四周淡
    const fz = FRAME_FLOOR + 1;
    const FLOOR_MESH = [[420, 150, 1650], [220, 300, 1500], [0, 420, 1380]].map(([out, y0, y1]) =>
      quadOf([[-HALF - out, y0, fz], [HALF + out, y0, fz], [HALF + out, y1, fz], [-HALF - out, y1, fz]]));
    const FLOOR_ALPHA = [0.1, 0.14, 0.2];
    const HEAD_EDGES: { a: Vec3; b: Vec3 }[] = (() => {
      const x = HALF + HEAD.over;
      const p = (sx2: number, y: number, z: number): Vec3 => ({ x: sx2 * x, y, z });
      const out: { a: Vec3; b: Vec3 }[] = [];
      for (const y of [HEAD.y0, HEAD.y1]) out.push({ a: p(-1, y, HEAD.top), b: p(1, y, HEAD.top) });
      for (const sx2 of [-1, 1]) {
        out.push({ a: p(sx2, HEAD.y0, HEAD.top), b: p(sx2, HEAD.y1, HEAD.top) });
        out.push({ a: p(sx2, HEAD.y1, HEAD.top), b: p(sx2, HEAD.y1, FRAME_FLOOR) });
      }
      return out;
    })();
    const drawFrame = (P: Pose, side: 1 | -1): void => {
      SCN ??= createScene(FRAME_PARAMS);
      const fp: FramePose = { knee: P.knee, back: P.back, tip: P.tip, lever: mech.lever, pin: mech.pin };
      const S = SCN.build(fp, mech.act, side, { only: isLiveGeom });
      if (!flatDone.has(side)) {
        const flat = SCN.build(FLAT_POSE, '', side);
        flat.parts.forEach((pt, k) => {
          if (isLiveGeom(pt.id, pt.body, pt.pin) || !pt.pieces.length) return;
          const arr: number[] = [];
          for (const pc of pt.pieces) emitPiece(arr, pc);
          renderer.addMesh(`frame:${side}:${k}`, new Float32Array(arr));
        });
        flatDone.add(side);
      }
      const frames = new Map<string, CellFrame>();
      const live = { fix: [] as number[], move: [] as number[], act: [] as number[] };
      S.parts.forEach((pt, k) => {
        const tone = pt.moving || pt.pin ? 'act' : pt.body === 'world' ? 'fix' : 'move';
        if (isLiveGeom(pt.id, pt.body, pt.pin)) {
          for (const pc of pt.pieces) emitPiece(live[tone], pc);
          return;
        }
        let fr = frames.get(pt.body);
        if (!fr) {
          fr = cellOf(S.bodyMap(pt.body));
          frames.set(pt.body, fr);
        }
        renderer.drawMesh(`frame:${side}:${k}`, fr, lit(FRAME_TONE[tone][0]), lit(FRAME_TONE[tone][1]));
      });
      for (const k of ['fix', 'move', 'act'] as const) if (live[k].length) renderer.drawDynamicMesh(new Float32Array(live[k]), lit(FRAME_TONE[k][0]), lit(FRAME_TONE[k][1]));
      const fv = (p: V3): Vec3 => ({ x: -p[0], y: p[1], z: p[2] });
      renderer.drawLines(S.lines.map((l) => ({ a: fv(l.a), b: fv(l.b) })), lit(C_CABLE), 0.004);
    };

    let t = 0;
    let viewAnim: { y0: number; p0: number; s0: number; y1: number; p1: number; s1: number; u: number } | null = null;
    let yawNow = VIEWS.axon.yaw;
    let pitchNow = VIEWS.axon.pitch;
    let scaleNow = sc('axon');
    let lastPose = '';
    let lastRead = '';
    // 外面驱动时：和上一次画的没有区别就不重画（画布保留上一帧）。床不动的时候这里不再占主线程，手机屏才顺
    let lastDrive = '';
    let sinceDraw = 1;
    const driveKey = (d: BedDrive): string => {
      const p = cam.pivotPoint;
      const q = [
        d.pose.knee * 50, d.pose.back * 50, d.pose.tip * 50, d.mech.lever * 500, d.mech.pin * 500, d.lamp * 250, d.floor * 250,
        cam.viewScale * 5e4, cam.zoom * 5e3, cam.pan.x * 10, cam.pan.y * 10, p.x, p.y, p.z, ...cam.matrix.map((m) => m * 5e3),
      ].map(Math.round);
      return `${d.mech.act}|${d.side}|${d.inBed ? 1 : 0}|${q.join()}`;
    };

    const draw = (P: Pose): void => {
      const drv = driveBox.current?.current ?? null;
      const c = drv
        ? { ...cfg.current, scheme: 'slats' as SchemeKey, slatN: 6 as const, axis: 'inner' as AxisKey, side: drv.side, showBody: drv.inBed, showAxes: false, showFrame: true, matt: DRIVE_MATT }
        : cfg.current;
      lum = drv ? DIM + (1 - DIM) * Math.max(0, Math.min(1, drv.lamp)) : 1;
      const sch = BACKREST_SCHEMES.find((s) => s.key === c.scheme)!;
      const b = sch.bHip;
      const Z = AXIS_Z[c.axis];
      const G = geoOf(b, c.slatN, Z);
      const planKey = `${c.scheme}:${c.slatN}:${Z}`;
      let pc0 = planCache.get(planKey);
      if (!pc0) {
        const plan0 = bedPieces(b, c.scheme === 'slats' ? G : null);
        const sup = plan0.map((pc, i) => (pc.carries ? i : -1)).filter((i) => i >= 0);
        const polys = sup.map((i) => plan0[i].poly);
        // 转轴在床板面或床垫顶面时与此前逐位相同（那两档原来是按「转轴那一层窄、另一层宽」两套互换取的）
        const [bot, top] = mattressSkins(polys, [blendAt(0, Z), blendAt(T_MAT, Z)]);
        pc0 = { plan: plan0, sup, ref: polys.map(polyCentre), top, bot };
        planCache.set(planKey, pc0);
      }
      const { plan, sup } = pc0;
      const skinTop = pc0.top;
      const skinBot = pc0.bot;
      const st: BedPose = { back: P.back, knee: P.knee, tip: P.tip, side: 1 };
      const S = slatState(st, G);
      const sx = -c.side; // 先按往 +X 翻算，再按方向取镜像；渲染器要的 x 再取一次反（文件头）
      const toR = (p: V3): V3 => [sx * p[0], p[1], p[2]];
      const vec = (p: V3): Vec3 => ({ x: sx * p[0], y: p[1], z: p[2] });
      const maps = plan.map((pc) => pieceMap(pc, st, b, Z, S));

      renderer.beginFrame(cam);
      const groups = { board: new Tris(), tip: new Tris(), slat: new Tris(), body: new Tris() };
      const edges: { a: Vec3; b: Vec3 }[] = [];
      const medges: { a: Vec3; b: Vec3 }[] = [];
      const matts: { data: Float32Array; depth: number; tone?: RGB; alpha?: number }[] = [];
      // 床板：按块画
      plan.forEach((pc, k) => {
        const f = maps[k];
        const top = pc.poly.map(([x, y]) => toR(f([x, y, 0])));
        const bot = pc.poly.map(([x, y]) => toR(f([x, y, -PLATE])));
        const g = pc.role === 'tip' ? groups.tip : pc.role === 'slat' ? groups.slat : groups.board;
        g.prism(top, bot);
        for (let i = 0; i < top.length; i++) {
          const j = (i + 1) % top.length;
          edges.push({ a: { x: top[i][0], y: top[i][1], z: top[i][2] }, b: { x: top[j][0], y: top[j][1], z: top[j][2] } });
        }
      });
      // 床垫：一整块。顶面、底面各按同一套权重跟着下面的板走（src/lib/sleep/mattress.ts）
      const showMatt = c.matt > 0.02;
      const nx = grid.nx;
      const ny = grid.ny;
      const at = (buf: Float64Array, v: number): V3 => [sx * buf[v * 3], buf[v * 3 + 1], buf[v * 3 + 2]];
      if (showMatt || c.showBody) {
        skinLayer(skinTop, sup.map((i, k) => layerFrame(maps[i], T_MAT, pc0.ref[k])), topP);
        // 顶面的顶点法向：沿网格两个方向取差分，折处读成圆的
        for (let j = 0; j < ny; j++) {
          for (let i = 0; i < nx; i++) {
            const v = j * nx + i;
            const a = (j * nx + Math.max(0, i - 1)) * 3;
            const e = (j * nx + Math.min(nx - 1, i + 1)) * 3;
            const d = (Math.max(0, j - 1) * nx + i) * 3;
            const u = (Math.min(ny - 1, j + 1) * nx + i) * 3;
            const ax = topP[e] - topP[a], ay = topP[e + 1] - topP[a + 1], az = topP[e + 2] - topP[a + 2];
            const bx = topP[u] - topP[d], by = topP[u + 1] - topP[d + 1], bz = topP[u + 2] - topP[d + 2];
            const qx = ay * bz - az * by;
            const qy = az * bx - ax * bz;
            const qz = ax * by - ay * bx;
            const l = Math.hypot(qx, qy, qz) || 1;
            topN[v * 3] = (sx * qx) / l;
            topN[v * 3 + 1] = qy / l;
            topN[v * 3 + 2] = qz / l;
          }
        }
      }
      if (showMatt) {
        skinLayer(skinBot, sup.map((i, k) => layerFrame(maps[i], 0, pc0.ref[k])), botP);
        // 半透明的面之间不排序，所以顶面按行从远的一头画到近的一头
        const headDepth = cam.project(vec([0, 0, T_MAT])).depth;
        const footDepth = cam.project(vec([0, LEN, T_MAT])).depth;
        const asc = headDepth <= footDepth;
        let o = 0;
        let cx = 0, cy = 0, cz = 0;
        for (let r = 0; r + 1 < ny; r++) {
          const j = asc ? r : ny - 2 - r;
          for (let i = 0; i + 1 < nx; i++) {
            for (const tri of cellTris(grid, i, j)) {
              for (const v of tri) {
                topData[o++] = sx * topP[v * 3];
                topData[o++] = topP[v * 3 + 1];
                topData[o++] = topP[v * 3 + 2];
                topData[o++] = topN[v * 3];
                topData[o++] = topN[v * 3 + 1];
                topData[o++] = topN[v * 3 + 2];
              }
            }
          }
        }
        for (let v = 0; v < NV; v++) { cx += sx * topP[v * 3]; cy += topP[v * 3 + 1]; cz += topP[v * 3 + 2]; }
        matts.push({ data: topData, depth: cam.project({ x: cx / NV, y: cy / NV, z: cz / NV - T_MAT / 2 }).depth });
        // 四周的侧面：床头、床尾、两条床边各一条带，从顶面的边到底面的边
        const rims: number[][] = [[], [], [], []];
        for (let i = 0; i < nx; i++) { rims[0].push(i); rims[1].push((ny - 1) * nx + i); }
        for (let j = 0; j < ny; j++) { rims[2].push(j * nx); rims[3].push(j * nx + nx - 1); }
        for (const rim of rims) {
          const mt = new Tris();
          let rx = 0, ry = 0, rz = 0;
          // 每个边上顶点一个法向（沿边的方向 × 厚度方向），侧面才不会一格一格地明暗相间
          const rn = rim.map((v, k): V3 => {
            const p = at(topP, rim[Math.max(0, k - 1)]);
            const q = at(topP, rim[Math.min(rim.length - 1, k + 1)]);
            const t = at(topP, v);
            const d = at(botP, v);
            const ax = q[0] - p[0], ay = q[1] - p[1], az = q[2] - p[2];
            const bx = t[0] - d[0], by = t[1] - d[1], bz = t[2] - d[2];
            const nx0 = ay * bz - az * by;
            const ny0 = az * bx - ax * bz;
            const nz0 = ax * by - ay * bx;
            const l = Math.hypot(nx0, ny0, nz0) || 1;
            return [nx0 / l, ny0 / l, nz0 / l];
          });
          for (let k = 0; k + 1 < rim.length; k++) {
            const t0 = at(topP, rim[k]);
            const t1 = at(topP, rim[k + 1]);
            const b0 = at(botP, rim[k]);
            const b1 = at(botP, rim[k + 1]);
            mt.tri3(t0, t1, b1, rn[k], rn[k + 1], rn[k + 1]);
            mt.tri3(t0, b1, b0, rn[k], rn[k + 1], rn[k]);
            medges.push({ a: { x: t0[0], y: t0[1], z: t0[2] }, b: { x: t1[0], y: t1[1], z: t1[2] } });
            medges.push({ a: { x: b0[0], y: b0[1], z: b0[2] }, b: { x: b1[0], y: b1[1], z: b1[2] } });
            rx += t0[0] + b0[0]; ry += t0[1] + b0[1]; rz += t0[2] + b0[2];
          }
          const n = 2 * (rim.length - 1);
          matts.push({ data: mt.f32(), depth: cam.project({ x: rx / n, y: ry / n, z: rz / n }).depth });
        }
        for (const v of [0, nx - 1, (ny - 1) * nx, NV - 1]) {
          const t0 = at(topP, v);
          const b0 = at(botP, v);
          medges.push({ a: { x: t0[0], y: t0[1], z: t0[2] }, b: { x: b0[0], y: b0[1], z: b0[2] } });
        }
      }
      // 人：平面轮廓按床垫的网格裁成小片，每一片贴在它所在的那个三角形上，抬高 2.5 mm（床垫半透明、后画，人要在它上面）
      if (c.showBody) {
        bodyPatches ??= drapeOnGrid(grid, bodyTris());
        const LIFT = 2.5;
        const nAt = (v: number): V3 => [topN[v * 3], topN[v * 3 + 1], topN[v * 3 + 2]];
        for (const pt of bodyPatches) {
          // 每个角先沿它自己的顶点法向抬高，再按重心坐标取：相邻的片共用顶点，抬起来以后仍然接得上
          const N = pt.v.map(nAt);
          const V = pt.v.map((v, k): V3 => { const p = at(topP, v); return [p[0] + N[k][0] * LIFT, p[1] + N[k][1] * LIFT, p[2] + N[k][2] * LIFT]; });
          const q: V3[] = [];
          const qn: V3[] = [];
          for (const [wa, wb, wc] of pt.poly) {
            q.push([wa * V[0][0] + wb * V[1][0] + wc * V[2][0], wa * V[0][1] + wb * V[1][1] + wc * V[2][1], wa * V[0][2] + wb * V[1][2] + wc * V[2][2]]);
            qn.push([wa * N[0][0] + wb * N[1][0] + wc * N[2][0], wa * N[0][1] + wb * N[1][1] + wc * N[2][1], wa * N[0][2] + wb * N[1][2] + wc * N[2][2]]);
          }
          for (let i = 1; i + 1 < q.length; i++) groups.body.tri3(q[0], q[i], q[i + 1], qn[0], qn[i], qn[i + 1]);
        }
      }
      renderer.drawDynamicMesh(groups.board.f32(), lit(BOARD[0]), lit(BOARD[1]));
      renderer.drawDynamicMesh(groups.tip.f32(), lit(TIP[0]), lit(TIP[1]));
      renderer.drawDynamicMesh(groups.slat.f32(), lit(SLAT[0]), lit(SLAT[1]));
      if (c.showBody) renderer.drawDynamicMesh(groups.body.f32(), lit(FIG[0]), lit(FIG[1]));
      renderer.drawLines(edges, lit(C_EDGE), 0.006);
      if (drv) {
        // 床头板、床头灯、起夜灯。灯自己的颜色不乘明暗；灯光与地上的光排进半透明那一批，与床垫一起从远到近画
        renderer.drawDynamicMesh(HEAD_MESH, lit(HEAD_TONE[0]), lit(HEAD_TONE[1]));
        renderer.drawLines(HEAD_EDGES, lit(C_EDGE), 0.006);
        const k = Math.pow(Math.max(0, Math.min(1, drv.lamp)), 0.6);
        const lc: RGB = [LAMP_OFF[0] + (LAMP_ON[0] - LAMP_OFF[0]) * k, LAMP_OFF[1] + (LAMP_ON[1] - LAMP_OFF[1]) * k, LAMP_OFF[2] + (LAMP_ON[2] - LAMP_OFF[2]) * k];
        renderer.drawDynamicMesh(LAMP_MESH, lc, lc);
        if (drv.lamp > 0.01) matts.push({ data: BEAM_MESH, depth: cam.project({ x: 0, y: 300, z: T_MAT + 300 }).depth, tone: LAMP_ON, alpha: 0.2 * k });
        if (drv.floor > 0.01) {
          const dep = cam.project({ x: 0, y: 900, z: FRAME_FLOOR }).depth;
          FLOOR_MESH.forEach((m, i) => matts.push({ data: m, depth: dep - 1e-3 * (3 - i), tone: AMBER, alpha: FLOOR_ALPHA[i] * drv.floor }));
        }
      }
      const frameOn = c.showFrame && frameFits(c.scheme, c.slatN, c.axis);
      if (frameOn) drawFrame(P, c.side);
      else {
        // 地面上放平时的床边（参照；画床架时床架自己有边梁和腿，不再画）
        const fz = -PLATE - 4;
        const foot: V3[] = [[-HALF, 0, fz], [HALF, 0, fz], [HALF, LEN, fz], [-HALF, LEN, fz]];
        renderer.drawLines(foot.map((p, i) => ({ a: vec(p), b: vec(foot[(i + 1) % 4]) })), lit(C_FLOOR));
      }
      if (c.showAxes) {
        const ax: { a: Vec3; b: Vec3 }[] = [];
        ax.push({ a: vec(xf([-HALF - 40, HIP, Z], 'seat', st, b, Z)), b: vec(xf([HALF + 40, HIP, Z], 'seat', st, b, Z)) });
        ax.push({ a: vec(xf([-HALF - 40, KNEE, 0], 'seat', st, b, Z)), b: vec(xf([HALF + 40, KNEE, 0], 'seat', st, b, Z)) }); // 膝：座板与小腿板的铰，在床板面
        ax.push({ a: vec(xf([-b, HIP, Z], 'Pp', st, b, Z)), b: vec(xf([A_HEAD, 0, Z], 'Pp', st, b, Z)) });
        if (c.scheme === 'slats') ax.push({ a: vec(xf([-b, HIP, Z], 'seat', st, b, Z)), b: vec(xf([-b, KNEE, Z], 'seat', st, b, Z)) });
        renderer.drawLines(ax, C_AXIS, 0.012);
      }
      // 半透明床垫最后画，从远到近
      if (c.matt > 0.02) {
        renderer.drawLines(medges, lit(C_MEDGE), 0.006);
        matts.sort((p, q) => p.depth - q.depth);
        const md = lit(MATT[0]);
        const ml = lit(MATT[1]);
        for (const m of matts) renderer.drawDynamicMesh(m.data, m.tone ?? md, m.tone ?? ml, m.alpha ?? c.matt);
      }
      if (drv) return;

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
        cam.retarget(PV, scaleNow);
        cam.setOrientation(turntable(yawNow, pitchNow));
        if (viewAnim.u >= 1) viewAnim = null;
      }
      let P: Pose;
      const drv = driveBox.current?.current;
      if (drv) {
        // 高刷屏上也最多每秒画六十次
        sinceDraw += dt;
        if (sinceDraw < (drv.calm ? 0.031 : 0.012)) return;
        const key = driveKey(drv);
        if (key === lastDrive) return;
        lastDrive = key;
        sinceDraw = 0;
        mech = drv.mech;
        draw(drv.pose);
        return;
      }
      if (manualRef.current) {
        P = manualRef.current;
        // 手动摆的姿态：翻着就是杠杆顶着、锥销拔着，平着就都退回
        const on = P.tip > 0.01 ? 1 : 0;
        mech = { lever: on, pin: on, act: '' };
      } else {
        if (!cfg.current.paused) t += dt;
        const at = poseAt(t);
        P = at.pose;
        mech = mechAt(at.stage, at.u);
        setStage((s) => (s === at.stage ? s : at.stage));
      }
      const pk = `${P.knee.toFixed(1)}/${P.back.toFixed(1)}/${P.tip.toFixed(1)}`;
      if (pk !== lastPose) { lastPose = pk; setPose(P); }
      draw(P);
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
        if (reduced) { yawNow = y1; pitchNow = v.pitch; scaleNow = sc(k); cam.retarget(PV, scaleNow); cam.setOrientation(turntable(y1, v.pitch)); viewAnim = null; return; }
        viewAnim = { y0: yawNow, p0: pitchNow, s0: scaleNow, y1, p1: v.pitch, s1: sc(k), u: 0 };
      },
      viewHome: () => { viewAnim = null; yawNow = VIEWS.axon.yaw; pitchNow = VIEWS.axon.pitch; scaleNow = sc('axon'); home(); },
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

  if (bare) {
    return (
      <>
        <canvas ref={canvasRef} width={1400} height={1040} aria-hidden="true" />
        {note ? <div className="lab-hud bl dim">{L.noGl}</div> : null}
      </>
    );
  }

  return (
    <div className={`lab-wrap${onLight ? ' on-light' : ''}`}>
      <div className="lab-fig">
        <canvas ref={canvasRef} width={1400} height={1040} aria-label={L.aria} />
        <div className="lab-hud tl">
          <div style={{ color: 'var(--slate)' }}>{L.kicker}</div>
          <div>{L.title}</div>
          <div className="dim">{L.sub[scheme]}</div>
          <div className="dim">{L.dir[side]} · {L.axis[axis]}</div>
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
                {tx2('切法', 'Cut pattern')}
              </LabControlLabel>
              {seg(scheme, BACKREST_SCHEMES.map((s) => ({ key: s.key, label: lang === 'zh' ? s.zh : s.en })), (k) => setScheme(k))}
            </div>
            <div className="grp">
              <LabControlLabel help={['向哪一侧翻转，按躺着的人说：那一侧的侧板不动，三角板和另一侧的侧板绕那一侧的斜线抬起。', 'Which side the bed tilts to, as the lying person’s left or right: the side piece on that side stays, the head triangle and the far side piece lift about that side’s diagonal.']} lang={lang}>
                {tx2('方向', 'Direction')}
              </LabControlLabel>
              {seg(side, [{ key: 1 as const, label: tx2('右侧', 'Right') }, { key: -1 as const, label: tx2('左侧', 'Left') }], (k) => setSide(k))}
            </div>
            <div className="grp">
              <LabControlLabel help={['座板远侧切几根板条：6 根每级 15 mm，8 根约 11，10 根约 9（远侧床边处）。只在「加板条」下有意义。', 'How many slats the far side of the seat is cut into: six give 15 mm steps, eight about 11, ten about 9 (at the far edge). Only with + Slats.']} lang={lang}>
                {tx2('板条', 'Slats')}
              </LabControlLabel>
              {seg(slatN, SLAT_COUNTS.map((n) => ({ key: n, label: String(n), disabled: scheme !== 'slats' })), (k) => setSlatN(k))}
            </div>
            <div className="grp">
              <LabControlLabel help={['髋与翻身的转轴放在哪一层。高出床板 195（12-10 选定的做法，默认）：转轴在床垫上面那层连续的层里，床垫顶面在髋处只被挤短 17 mm；板在下面绕一条看不见的轴转，髋处板与板在床垫底下张开约 133 mm，由床垫底面开的横槽吃掉（槽没画）。床垫顶面：顶面不挤，底下张开得更多。床板面：板直接用铰连起来，床垫顶面在折处被挤短，画面上叠出一道褶。三种放法下转轴那一层的动作完全一样；膝那道铰都在床板面。', 'Which layer the hip and tipping pivots sit in. 195 above the boards (the version chosen on 12-10, the default): the pivots sit in the continuous upper layer of the mattress, so its top is squeezed by only 17 mm at the hip; the boards turn about a pivot above them and open about 133 mm apart under the mattress at the hip, taken up by crosswise grooves cut in the mattress underside (not drawn). Mattress top: the top is not squeezed, and the gap underneath is wider. Boards: the boards are hinged directly and the top is squeezed at the folds, which shows as a crease. The motion at the pivot layer is the same in all three; the knee hinge is on the boards in each.']} lang={lang}>
                {tx2('转轴在', 'Pivots')}
              </LabControlLabel>
              {seg(axis, [{ key: 'inner' as const, label: tx2('高出床板 195', '195 up') }, { key: 'top' as const, label: tx2('床垫顶面', 'Mattress top') }, { key: 'deck' as const, label: tx2('床板面', 'Boards') }], (k) => setAxis(k))}
            </div>
          </div>
          <div className="lab-ctl__row">
            <div className="grp lab-play">
              <LabPause lang={lang} paused={paused} onChange={(p) => { if (!p) manualRef.current = null; setPaused(p); }} />
              <button type="button" onClick={() => { apiRef.current?.restart(); setPaused(false); }}>
                {tx2('从头播放', 'Play again')}
              </button>
            </div>
            {slider('knee', '腿', 'Legs', 20, ['大腿那一段（座板）绕髋线抬起的角度，膝往上拱，小腿板在膝处铰着、床尾那头落在床架上滑；动作先把腿抬到 10°，人不往床尾滑。拖动即停下自动播放。', 'Angle the thigh section (the seat) lifts about the hip line: the knee rises, and the calf board, hinged at the knee, rests on the frame at the foot end and slides. The movement starts with the legs at 10° so the person does not slide down. Dragging stops the playback.'])}
            {slider('back', '背', 'Back', 50, ['背板绕髋线抬起的角度；动作里抬到 30°。', 'Angle the backrest lifts about the hip line; 30° in the movement.'])}
            {slider('tip', '翻', 'Tip', 30, ['向一侧翻转的角度；动作里翻到 20°。板条的切法按 30° / 10° / 20° 这个姿态定，停在别的角度时可以看对不对得上。', 'Angle the bed tilts to one side; 20° in the movement. The slat cuts are set for the 30° / 10° / 20° pose, so other angles show how far they drift.'])}
            <LabFold>
              <div className="grp">
                <LabControlLabel help={['床垫的不透明度；调到 0 只看床板。床垫画成一整块，跟着下面的床板走，板缝处平滑过渡；座板远侧那块不抬的三角不带床垫。画的是形，没有算泡沫。', 'Mattress opacity; at 0 only the boards show. The mattress is drawn as one piece that follows the boards under it and is smoothed across the joints; the fixed triangle on the far side of the seat carries none of it. It is a drawn shape, not a foam calculation.']} lang={lang}>
                  {tx2('床垫', 'Mattress')} <b className="v">{Math.round(matt * 100)}%</b>
                </LabControlLabel>
                <input type="range" min={0} max={1} step={0.01} value={matt} style={{ width: 92 }} aria-label={tx2('床垫不透明度', 'Mattress opacity')} onChange={(e) => setMatt(Number(e.target.value))} />
              </div>
              <div className="grp">
                <label><input type="checkbox" checked={showBody} onChange={(e) => setShowBody(e.target.checked)} />{tx2('人', 'Person')}</label>
                <label><input type="checkbox" checked={showAxes} onChange={(e) => setShowAxes(e.target.checked)} />{tx2('转轴', 'Pivots')}</label>
                <label title={tx2('12-10 床架机构设计第七版的件：背推杆、腿推杆，髋处与两条斜线上的圆弧槽板和在槽里走的滚轮，四根锥销和拉它们的凸轮鼓，翻身杠杆，板条下每侧一根凸轮轴；这一步在动的件用项目色。床架在床板底下，用「仰视」看。只按选定的那一版（加板条、6 根、转轴高出床板 195）设计，别的切法下不画', 'The frame mechanism of the 12-10 design, seventh revision: back and leg actuators, curved slotted plates at the hip and along the two diagonals with rollers running in them, four taper pins and the drum that pulls them, the tipping lever, and a cam shaft under the slats on each side; the parts working in the current step are in the project colour. The frame sits under the boards: use From below. It is designed only for the chosen version (slats, 6, pivots 195 above the boards) and is not drawn for the others')}>
                  <input type="checkbox" checked={showFrame} disabled={!frameFits(scheme, slatN, axis)} onChange={(e) => setShowFrame(e.target.checked)} />{tx2('床架', 'Frame')}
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
