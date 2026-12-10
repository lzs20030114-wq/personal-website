'use client';

import { useEffect, useRef, useState } from 'react';
import type { Vec3 } from '../../src/lib/linkage/solver3d';
import { OrbitCamera } from '../../src/lib/linkage/camera3d';
import { FlatRenderer } from '../../src/lib/linkage/gl3d';
import {
  A_HEAD, GETUP, HALF, HIP, KNEE, LEN, PELVIS_EDGE, T_MAT, Z_PIVOT,
  bedPieces, bodyPolys, pieceMap, slatGeom, slatState, xf,
  type BedPiece, type BedPose, type SlatGeom, type V2, type V3,
} from '../../src/lib/sleep/backrest';
import type { Piece, Scene, SceneNums } from '../../src/lib/sleep/frame-scene';
import { WAKE_STEPS, ease, wakePoseAt, type WakeAct, type WakePose } from '../../src/lib/sleep/wake-sequence';
import { blendAt, cellTris, drapeOnGrid, layerFrame, mattressGrid, mattressSkins, polyCentre, skinLayer, type MattressSkin, type SurfacePatch } from '../../src/lib/sleep/mattress';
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
 * 转轴（髋线、翻身的斜线、板条的长铰），以及床板下面的床架机构。
 *
 * 床架机构（2026-12-10 夜里，课后清单 3-A5）：12-06 那根示意的直杆拿掉，换成设计出来的那一套
 * （项目三_床架机构设计.md 第八版）。几何不在这里写：src/lib/sleep/frame-scene.ts 的 createScene 给出每个件的凸块，
 * 参数取 src/lib/sleep/frame.data.json（scripts/sleep-backrest/frame.mjs --site 写出），与立体查看页、核对脚本是同一份。
 * 这两样在第一次要画机构时才载入（首页预览不画机构，不带这份代码）。机构只为默认那一种配置设计过
 * （骨盆外缘加板条、6 根、转轴高出床板 195），别的配置下不画。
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
type Pose = { knee: number; back: number; tip: number };
/** 滑条摆的姿态没有杠杆与锥销这两项：一翻起来就当它们已经到位 */
const fullPose = (p: Pose): WakePose => ({ ...p, lever: p.tip > 0.01 ? 1 : 0, pin: p.tip > 0.01 ? 1 : 0 });
type RGB = [number, number, number];

export const BACKREST_SCHEMES: readonly { key: SchemeKey; bHip: number; zh: string; en: string }[] = [
  { key: 'mid', bHip: 0, zh: '第一版', en: 'First draft' },
  { key: 'edge', bHip: PELVIS_EDGE, zh: '骨盆外缘', en: 'Pelvis edge' },
  { key: 'slats', bHip: PELVIS_EDGE, zh: '加板条', en: '+ Slats' },
];
const SLAT_COUNTS = [6, 8, 10] as const;
/**
 * 髋与翻身的转轴高出床板面多少（毫米）。2026-12-10 作者选了做法一：转轴在床垫上面那层连续层里，高出床板面 195，
 * 床垫底面在髋处开横槽（项目三_背板运动表.md §4、项目三_床架机构设计.md），默认就用它；另两档留着对照。
 */
const AXIS_Z: Record<AxisKey, number> = { deck: 0, inner: Z_PIVOT, top: T_MAT };
const PLATE = 25; // 床板厚（画图用）
/** 床架机构只为这一种配置设计过；开着时三根滑条只到设计的行程 */
const mechFits = (c: { scheme: SchemeKey; slatN: number; axis: AxisKey }) => c.scheme === 'slats' && c.slatN === 6 && c.axis === 'inner';
const FREE_MAX: Pose = { knee: 20, back: 50, tip: 30 };
const FLOOR_Z = -400; // 床架的脚落在哪（frame-scene.ts 的 FLOOR）

/**
 * 一遍床体动作：腿 10° → 上身 30° → 向一侧翻 20° → 停住 → 依次放平。动作的作用是唤醒，做完就放平，人一直躺着。
 * 步序与时长在 src/lib/sleep/wake-sequence.ts（与床架机构的立体模型共用）：翻之前有两小步（杠杆顶上、锥销拔出，板不动），
 * 放平按倒过来的顺序一步一步来。这里只配步名；mech = 画着机构时的写法（点出是哪个件在动）。
 */
const STEP_COPY: readonly { zh: string; en: string; mech?: { zh: string; en: string } }[] = [
  { zh: '平躺', en: 'Flat' },
  { zh: '1 · 腿抬起 10°', en: '1 · Legs raised 10°', mech: { zh: '1 · 腿推杆往床尾拉，腿抬起 10°', en: '1 · The leg actuator pulls, legs raised 10°' } },
  { zh: '2 · 上身抬起 30°', en: '2 · Upper body raised 30°', mech: { zh: '2 · 背推杆往床头推，上身抬起 30°', en: '2 · The back actuator pushes, upper body raised 30°' } },
  { zh: '翻之前先解锁', en: 'Unlocking the tilt', mech: { zh: '翻之前 · 杠杆顶到床头三角底下', en: 'Before the tilt · the lever comes up under the head triangle' } },
  { zh: '翻之前先解锁', en: 'Unlocking the tilt', mech: { zh: '翻之前 · 拔出这一侧斜线上的两根锥销', en: 'Before the tilt · two pins on this side’s diagonal are pulled' } },
  { zh: '3 · 向一侧翻转 20°', en: '3 · Tilted 20° to one side', mech: { zh: '3 · 杠杆顶起，向一侧翻转 20°，凸轮轴带着板条', en: '3 · The lever lifts, tilted 20°; the cam shaft carries the slats' } },
  { zh: '停住', en: 'Hold' },
  { zh: '4 · 翻回', en: '4 · Tilted back' },
  { zh: '锁上', en: 'Locked', mech: { zh: '锥销弹回去插上，杠杆退开', en: 'The pins spring back in, the lever drops away' } },
  { zh: '5 · 放下上身', en: '5 · Upper body lowered' },
  { zh: '6 · 放下腿', en: '6 · Legs lowered' },
];
if (STEP_COPY.length !== WAKE_STEPS.length) throw new Error('BackrestBench：步名与 wake-sequence.ts 的步数对不上');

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
  under: { yaw: 0.62, pitch: 0.5, scale: 0.25, zh: '仰视', en: 'From below' },
};
const PIVOT = { x: 0, y: 1000, z: 280 };
// 画着床架机构时画面往下多出约 400（床架的腿）：枢轴放低、整体缩一点，两种取景之间平滑过渡
const MECH_DROP = 170;
const MECH_SHRINK = 0.13;
const VIEW_ORDER: ViewKey[] = ['axon', 'foot', 'left', 'right', 'top', 'under'];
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
// 床架机构（与立体查看页同一套）：床架深灰 · 别的件中灰 · 这一步在出力、在动的件石板蓝 · 拔出的锥销琥珀
const M_FIX: [RGB, RGB] = [[0.07, 0.075, 0.08], [0.33, 0.35, 0.36]];
const M_MOVE: [RGB, RGB] = [[0.1, 0.1, 0.1], [0.66, 0.66, 0.63]];
const M_ACT: [RGB, RGB] = [[0.08, 0.13, 0.17], [0.6, 0.78, 0.92]];
const M_PIN: [RGB, RGB] = [[0.28, 0.16, 0.04], [0.99, 0.74, 0.3]];
const C_CABLE: RGB = [0.55, 0.55, 0.5];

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
  /** 床架机构的一块凸体（世界坐标）：面按扇形三角化，x 取反进渲染系（与立体查看页的 emit 同一写法） */
  piece(pc: Piece): void {
    const V = pc.V.map((p): V3 => [-p[0], p[1], p[2]]);
    for (const f of pc.F) for (let i = 1; i + 1 < f.length; i++) this.tri(V[f[0]], V[f[i]], V[f[i + 1]]);
  }
  f32(): Float32Array {
    return new Float32Array(this.a);
  }
}

const COPY = {
  zh: {
    aria: '项目三用于唤醒的床体动作：床板、床垫与人的立体模型，床板下面是床架机构；腿抬起 10°（膝往上拱）、上身抬起 30°、向一侧翻转 20°，然后翻回、放下上身、放下腿；可切切法、方向、板条数、转轴放在哪一层，可拖拽旋转',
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
    aria: 'Project III, the bed movement for waking: a 3D model of the bed boards, mattress and a person, with the frame mechanism under the boards; the legs rise 10° with the knee rising, the upper body 30°, the bed tilts 20° to one side, then tilts back and lowers the upper body and the legs; the cut pattern, direction, number of slats and the layer the pivots sit on can be switched; drag to orbit',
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
  mechanism,
  lang: explicitLang,
}: {
  active?: boolean;
  controls?: boolean;
  onLight?: boolean;
  /** 画不画床板下面的床架机构；省略 = 带控制条的台架画、不带的（首页预览）不画 */
  mechanism?: boolean;
  lang?: 'en' | 'zh';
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
  const [showMech, setShowMech] = useState(mechanism ?? controls);
  const [persp, setPersp] = useState(false);
  const [view, setView] = useState<ViewKey>('axon');
  const [read, setRead] = useState({ up: 0, fwd: 0, ends: [] as number[], trough: 0, surplus: 0, mech: null as null | { back: number; leg: number; tip: number; pins: boolean } });
  const [note, setNote] = useState('');

  // 交给渲染循环的当前设定（主 effect 只建一次，按 ref 现读）
  const cfg = useRef({ scheme, side, slatN, axis, paused, matt, showBody, showAxes, showMech });
  cfg.current = { scheme, side, slatN, axis, paused, matt, showBody, showAxes, showMech };
  const mechShown = showMech && mechFits({ scheme, slatN, axis });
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

    // 床架机构：第一次要画时才载入几何与参数（见文件头）；每一刻的凸块按（姿态, 方向, 哪一步）缓存，暂停时不重算
    let mech: { build: (P: WakePose, act: WakeAct, side: 1 | -1, opts: { hardware: boolean }) => Scene } | null = null;
    let mechAsked = false;
    let gone = false;
    const askMech = (): void => {
      if (mechAsked) return;
      mechAsked = true;
      Promise.all([import('../../src/lib/sleep/frame-scene'), import('../../src/lib/sleep/frame.data.json')])
        .then(([m, d]) => { if (!gone) mech = m.createScene(d.default); })
        .catch(() => { mechAsked = false; });
    };
    let mechKey = '';
    let mechBake: { fix: Float32Array; move: Float32Array; act: Float32Array; pin: Float32Array; lines: { a: Vec3; b: Vec3 }[]; nums: SceneNums } | null = null;
    const bakeMech = (P: WakePose, act: WakeAct, side: 1 | -1) => {
      const key = `${P.knee.toFixed(2)}/${P.back.toFixed(2)}/${P.tip.toFixed(2)}/${P.lever.toFixed(2)}/${P.pin.toFixed(2)}/${side}/${act}`;
      if (mechBake && key === mechKey) return mechBake;
      const S5 = mech!.build(P, act, side, { hardware: false });
      const g = { fix: new Tris(), move: new Tris(), act: new Tris(), pin: new Tris() };
      for (const pt of S5.parts) {
        const to = pt.pin ? g.pin : pt.moving ? g.act : pt.id === 0 ? g.fix : g.move;
        for (const pc of pt.pieces) to.piece(pc);
      }
      mechKey = key;
      mechBake = {
        fix: g.fix.f32(), move: g.move.f32(), act: g.act.f32(), pin: g.pin.f32(),
        lines: S5.lines.map((l) => ({ a: { x: -l.a[0], y: l.a[1], z: l.a[2] }, b: { x: -l.b[0], y: l.b[1], z: l.b[2] } })),
        nums: S5.nums,
      };
      return mechBake;
    };

    let t = 0;
    let frameK = cfg.current.showMech && mechFits(cfg.current) ? 1 : 0; // 0 = 只有床，1 = 连床架一起取景
    let viewAnim: { y0: number; p0: number; s0: number; y1: number; p1: number; s1: number; u: number } | null = null;
    let yawNow = VIEWS.axon.yaw;
    let pitchNow = VIEWS.axon.pitch;
    let scaleNow = VIEWS.axon.scale;
    let lastPose = '';
    let lastRead = '';
    /** 按当前视角的比例与「连不连床架」摆枢轴和比例（拖拽后的缩放、平移不动） */
    const frame = (): void => cam.retarget({ x: PIVOT.x, y: PIVOT.y, z: PIVOT.z - MECH_DROP * frameK }, scaleNow * (1 - MECH_SHRINK * frameK));

    const draw = (P: WakePose, act: WakeAct): void => {
      const c = cfg.current;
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
      const matts: { data: Float32Array; depth: number }[] = [];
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
      renderer.drawDynamicMesh(groups.board.f32(), BOARD[0], BOARD[1]);
      renderer.drawDynamicMesh(groups.tip.f32(), TIP[0], TIP[1]);
      renderer.drawDynamicMesh(groups.slat.f32(), SLAT[0], SLAT[1]);
      if (c.showBody) renderer.drawDynamicMesh(groups.body.f32(), FIG[0], FIG[1]);
      renderer.drawLines(edges, C_EDGE, 0.006);
      // 床架机构（画在床板与床垫之前算好，不透明）
      const wantMech = c.showMech && mechFits(c);
      if (wantMech) askMech();
      const MB = wantMech && mech ? bakeMech(P, act, c.side) : null;
      if (MB) {
        renderer.drawDynamicMesh(MB.fix, M_FIX[0], M_FIX[1]);
        renderer.drawDynamicMesh(MB.move, M_MOVE[0], M_MOVE[1]);
        if (MB.act.length) renderer.drawDynamicMesh(MB.act, M_ACT[0], M_ACT[1]);
        if (MB.pin.length) renderer.drawDynamicMesh(MB.pin, M_PIN[0], M_PIN[1]);
        renderer.drawLines(MB.lines, C_CABLE, 0.004);
      }
      // 参照：没有床架时是放平时的床边（贴着板底）；有床架时是地面上床架的外沿
      const fz = MB ? FLOOR_Z : -PLATE - 4;
      const foot: V3[] = MB ? [[-HALF, 0, fz], [HALF, 0, fz], [HALF, LEN + 40, fz], [-HALF, LEN + 40, fz]] : [[-HALF, 0, fz], [HALF, 0, fz], [HALF, LEN, fz], [-HALF, LEN, fz]];
      renderer.drawLines(foot.map((p, i) => ({ a: vec(p), b: vec(foot[(i + 1) % 4]) })), C_FLOOR);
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
        renderer.drawLines(medges, C_MEDGE, 0.006);
        matts.sort((p, q) => p.depth - q.depth);
        for (const m of matts) renderer.drawDynamicMesh(m.data, MATT[0], MATT[1], c.matt);
      }

      // 读数
      const ends = c.scheme === 'slats' ? S.ang.map((th) => Math.round((HALF - b) * Math.sin(th))) : [];
      const trough = c.scheme === 'slats' && P.tip > 0.2 ? Math.max(0, Math.round(G.F - S.a[1])) : 0;
      const surplus = c.scheme === 'slats' ? Math.max(0, Math.round(G.L0 - Math.hypot(G.L0 - S.a[1], S.a[2], S.a[0] + HALF))) : 0;
      const mr = MB ? { back: Math.round(MB.nums.backL), leg: Math.round(MB.nums.legL), tip: Math.round(MB.nums.tipL), pins: MB.nums.pinsOut } : null;
      const r = { up: Math.round(S.a[2]), fwd: Math.round(S.a[1]), ends, trough, surplus, mech: mr };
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
        frame();
        cam.setOrientation(turntable(yawNow, pitchNow));
        if (viewAnim.u >= 1) viewAnim = null;
      }
      // 开关床架机构时取景跟着换（连床架一起看要往下多留约 400）
      const k1 = cfg.current.showMech && mechFits(cfg.current) ? 1 : 0;
      if (Math.abs(k1 - frameK) > 1e-3) {
        frameK = reduced ? k1 : frameK + (k1 - frameK) * Math.min(1, dt * 6);
        if (Math.abs(k1 - frameK) <= 1e-3) frameK = k1;
        frame();
      }
      let P: WakePose;
      let act: WakeAct = '';
      if (manualRef.current) P = fullPose(manualRef.current);
      else {
        if (!cfg.current.paused) t += dt;
        const at = wakePoseAt(t, true);
        P = at.pose;
        act = WAKE_STEPS[at.stage].act;
        setStage((s) => (s === at.stage ? s : at.stage));
      }
      const pk = `${P.knee.toFixed(1)}/${P.back.toFixed(1)}/${P.tip.toFixed(1)}`;
      if (pk !== lastPose) { lastPose = pk; setPose({ knee: P.knee, back: P.back, tip: P.tip }); }
      draw(P, act);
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
        if (reduced) { yawNow = y1; pitchNow = v.pitch; scaleNow = v.scale; frame(); cam.setOrientation(turntable(y1, v.pitch)); viewAnim = null; return; }
        viewAnim = { y0: yawNow, p0: pitchNow, s0: scaleNow, y1, p1: v.pitch, s1: v.scale, u: 0 };
      },
      viewHome: () => { viewAnim = null; yawNow = VIEWS.axon.yaw; pitchNow = VIEWS.axon.pitch; scaleNow = VIEWS.axon.scale; home(); frame(); },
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
    frame();
    draw({ knee: 0, back: 0, tip: 0, lever: 0, pin: 0 }, '');
    return () => {
      gone = true;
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

  // 画着床架机构时，三根滑条只到设计的行程（腿 10°、背 30°、翻 20°）：再往上滚轮就出了槽
  const lim: Pose = mechShown ? GETUP : FREE_MAX;
  useEffect(() => {
    const m = manualRef.current;
    if (!mechShown || !m) return;
    const cl = { knee: Math.min(m.knee, GETUP.knee), back: Math.min(m.back, GETUP.back), tip: Math.min(m.tip, GETUP.tip) };
    manualRef.current = cl;
    setPose(cl);
  }, [mechShown]);
  const manual = (k: keyof Pose, v: number) => {
    const base = manualRef.current ?? pose;
    const next = { ...base, [k]: v };
    manualRef.current = next;
    setPose(next);
    setPaused(true);
  };
  const goView = (k: ViewKey) => { setView(k); apiRef.current?.viewTo(k); };
  const tx2 = (zh: string, en: string) => (lang === 'zh' ? zh : en);
  const slider = (k: keyof Pose, zh: string, en: string, help: [string, string]) => (
    <div className="grp">
      <LabControlLabel help={help} lang={lang}>
        {tx2(zh, en)} <b className="v">{pose[k].toFixed(0)}°</b>
      </LabControlLabel>
      <input type="range" min={0} max={lim[k]} step={0.5} value={Math.min(pose[k], lim[k])} style={{ width: 92 }} aria-label={tx2(zh, en)} onChange={(e) => manual(k, Number(e.target.value))} />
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
          {read.mech ? (
            <div className="dim">
              {tx2('推杆两铰距', 'Actuator lengths')} {tx2('背', 'back')} {read.mech.back} · {tx2('腿', 'leg')} {read.mech.leg} · {tx2('翻', 'tilt')} {read.mech.tip} · {read.mech.pins ? tx2('两根锥销拔出', 'two pins out') : tx2('四根锥销插着', 'four pins in')}
            </div>
          ) : null}
          <div className="dim">{manualRef.current ? tx2('手动', 'Manual') : tx2((read.mech && STEP_COPY[stage].mech ? STEP_COPY[stage].mech : STEP_COPY[stage]).zh, (read.mech && STEP_COPY[stage].mech ? STEP_COPY[stage].mech : STEP_COPY[stage]).en)}</div>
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
            {slider('knee', '腿', 'Legs', ['大腿那一段（座板）绕髋线抬起的角度，膝往上拱，小腿板在膝处铰着、床尾那头落在床架上滑；动作先把腿抬到 10°，人不往床尾滑。拖动即停下自动播放。', 'Angle the thigh section (the seat) lifts about the hip line: the knee rises, and the calf board, hinged at the knee, rests on the frame at the foot end and slides. The movement starts with the legs at 10° so the person does not slide down. Dragging stops the playback.'])}
            {slider('back', '背', 'Back', ['背板绕髋线抬起的角度；动作里抬到 30°。', 'Angle the backrest lifts about the hip line; 30° in the movement.'])}
            {slider('tip', '翻', 'Tip', ['向一侧翻转的角度；动作里翻到 20°。板条的切法按 30° / 10° / 20° 这个姿态定，停在别的角度时可以看对不对得上。', 'Angle the bed tilts to one side; 20° in the movement. The slat cuts are set for the 30° / 10° / 20° pose, so other angles show how far they drift.'])}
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
                <label title={tx2('12-10 设计的床架机构（第八版）：床架、随背转的托架、髋处与两条斜线上的圆弧槽板和滚轮、三根推杆、翻身杠杆、四根锥销与凸轮鼓、带板条的凸轮轴。只为默认那一种配置设计过（骨盆外缘加板条、6 根、转轴高出床板 195），别的配置下不画。开着时三根滑条只到设计的行程（腿 10°、背 30°、翻 20°）。梁与支架的截面是示意', 'The frame mechanism designed on 12-10 (eighth version): the frame, the carrier that turns with the back, the arc-slot plates and rollers at the hip and on both diagonals, three actuators, the tilt lever, four taper pins with their cam drum, and the cam shafts under the slats. It exists only for the default configuration (pelvis edge with six slats, pivots 195 up) and is not drawn for the others. While it is on, the three sliders stop at the designed travel (legs 10°, back 30°, tilt 20°). Beam and bracket sections are indicative')}>
                  <input type="checkbox" checked={mechShown} disabled={!mechFits({ scheme, slatN, axis })} onChange={(e) => setShowMech(e.target.checked)} />{tx2('床架机构', 'Frame')}
                </label>
                <label><input type="checkbox" checked={persp} onChange={(e) => { setPersp(e.target.checked); apiRef.current?.setPersp(e.target.checked); }} />{tx2('透视', 'Perspective')}</label>
              </div>
            </LabFold>
            <LabViewDock>
              <LabControlLabel help={['切换视角，不改变模型。左侧 / 右侧按躺着的人说；仰视是从床底下往上看床架机构。', 'Switch views without changing the model. Left and right are the lying person’s; From below looks up at the frame mechanism from under the bed.']} lang={lang}>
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
