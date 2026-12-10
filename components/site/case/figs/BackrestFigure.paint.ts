import { GETUP, HALF, HIP, KNEE, LEN, PELVIS_EDGE, T_MAT, Z_PIVOT, moving, pieces, xf, type BedPose, type V2, type V3 } from '../../../../src/lib/sleep/backrest';

/**
 * 实验 3-1 放进正文时的画法（2026-12-07）：几何与实验室、出图脚本同一份（src/lib/sleep/backrest.ts）；转轴高出床板 195（2026-12-10 床架设计选定的做法一，与实验 3-1 的默认档相同），
 * 线和底色照项目三那几张图：人是粗线轮廓，床板平涂细线，床垫只画外形、透出下面的床板。
 * 项目色给这一步在动的床板，以及翻起的一侧与髋部以下错开的那道高差。
 */
export type Cut = 'mid' | 'edge';
export type Part = 'legs' | 'body' | 'tilt' | 'flat';
export interface BedFrame {
  cut: Cut;
  pose: Required<BedPose>;
  /** 正在做哪一步 */
  part: Part;
  /** 从哪边看：az = 0 在人的右手边，往床尾转为正；el = 高出水平多少 */
  az: number;
  el: number;
  ink: string;
  accent: string;
}
export const BED_VIEW = { az: 0.62, el: 0.52 };

const PLATE = 25;
const BOARD = 'oklch(0.285 0.026 216)';
const SIDE = 'oklch(0.225 0.027 220)';
const SKIN = 'oklch(0.2 0.03 224)';
const EDGE = 'oklch(0.72 0.025 180 / 0.8)';
const DIM = 'oklch(0.5 0.025 200)';
const ZERO: Required<BedPose> = { knee: 0, back: 0, tip: 0, side: 1 };

interface Pt { x: number; y: number; d: number }
interface Piece { key: string; poly: V2[] }
interface Spot { key: string; p: V2 }

const bHipOf = (c: Cut) => (c === 'edge' ? PELVIS_EDGE : 0);

/**
 * 仰卧的人从上往下看的轮廓（右半边，毫米，1.67 m 的参照人体：头顶 130、肩 428、髋 935、膝 1334、踝 1721、足底 1786）。
 * 纵向位置取自 case-sleep 的人体点，宽度是示意；两手放在腹部，不跨过髋线。
 */
const TRUNK: V2[] = [
  [0, 130], [48, 138], [80, 170], [89, 214], [83, 262], [63, 305], [50, 334], [54, 364], [94, 394], [150, 412], [190, 436], [204, 478],
  [178, 540], [160, 620], [143, 705], [138, 775], [154, 852], [172, 925], [177, 990], [168, 1090], [150, 1210], [131, 1334], [130, 1420], [124, 1505], [107, 1620], [95, 1712],
  [106, 1756], [112, 1786], [88, 1798], [62, 1786], [50, 1745], [46, 1690], [41, 1590], [38, 1480], [44, 1380], [43, 1300], [30, 1190], [14, 1095], [0, 1046],
];
const UPPER: V2[] = [[204, 452], [226, 500], [258, 610], [293, 712], [302, 764], [280, 790], [246, 776], [224, 722], [190, 630], [160, 540], [158, 480]];
const FORE: V2[] = [[300, 752], [292, 786], [262, 806], [184, 842], [112, 872], [66, 892], [26, 896], [12, 876], [22, 850], [56, 832], [96, 820], [170, 780], [234, 736], [276, 728]];

/** 闭合的 Catmull-Rom 曲线，每段取 6 点 */
function smooth(ps: readonly V2[]): V2[] {
  const n = ps.length;
  return ps.flatMap((b, i) => {
    const a = ps[(i + n - 1) % n];
    const c = ps[(i + 1) % n];
    const d = ps[(i + 2) % n];
    return Array.from({ length: 6 }, (_, k): V2 => {
      const t = k / 6;
      const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      return [f(0), f(1)];
    });
  });
}
const flip = (ps: readonly V2[]): V2[] => ps.map(([x, y]) => [-x, y]);

const inside = (q: V2, poly: readonly V2[]): boolean => {
  let sg = 0;
  return poly.every((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const s = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
    if (Math.abs(s) < 1e-6) return true;
    sg ||= Math.sign(s);
    return Math.sign(s) === sg;
  });
};

const cache = new Map<Cut, { parts: Piece[]; under: Spot[][]; over: Spot[][] }>();
/** 一种切法的几块床板，以及人的轮廓上每个点躺在哪一块上 */
function plan(cut: Cut) {
  let c = cache.get(cut);
  if (c) return c;
  const P = pieces(bHipOf(cut));
  const parts: Piece[] = [];
  for (const k of ['T', 'Pm', 'Pp', 'B', 'seat'] as const) if (P[k]) parts.push({ key: k, poly: P[k]! });
  parts.push({ key: 'leg', poly: [[-HALF, KNEE], [HALF, KNEE], [HALF, LEN], [-HALF, LEN]] });
  const lay = (ps: V2[]): Spot[] => ps.map((p) => ({ key: parts.find((q) => inside(p, q.poly))?.key ?? 'leg', p }));
  const trunk = smooth([...TRUNK, ...flip(TRUNK.slice(1, -1)).reverse()]);
  c = { parts, under: [trunk, smooth(UPPER), smooth(flip(UPPER))].map(lay), over: [smooth(FORE), smooth(flip(FORE))].map(lay) };
  cache.set(cut, c);
  return c;
}

/** 从 az、el 看过去的正投影（毫米；d = 离看的人多近） */
function eye(az: number, el: number) {
  const [ca, sa, ce, se] = [Math.cos(az), Math.sin(az), Math.cos(el), Math.sin(el)];
  return ([x, y, z]: V3): Pt => ({ x: -sa * x + ca * (y - HIP), y: ca * se * x + sa * se * (y - HIP) - ce * z, d: ca * ce * x + sa * ce * (y - HIP) + se * z });
}

/** 默认视角下，放平与两个方向翻到位时整张床占多大 */
let box: { x0: number; x1: number; y0: number; y1: number } | null = null;
function extent() {
  if (box) return box;
  const E = eye(BED_VIEW.az, BED_VIEW.el);
  const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
  for (const cut of ['mid', 'edge'] as const)
    for (const pose of [ZERO, { ...GETUP, side: 1 as const }, { ...GETUP, side: -1 as const }])
      for (const q of plan(cut).parts)
        for (const p of q.poly)
          for (const z of [-PLATE, T_MAT]) {
            const r = E(xf([p[0], p[1], z], q.key, pose, bHipOf(cut), Z_PIVOT));
            b.x0 = Math.min(b.x0, r.x);
            b.x1 = Math.max(b.x1, r.x);
            b.y0 = Math.min(b.y0, r.y);
            b.y1 = Math.max(b.y1, r.y);
          }
  return (box = b);
}

function path(ctx: CanvasRenderingContext2D, pts: readonly Pt[], close = true) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  if (close) ctx.closePath();
}

/** 平面上的这条边是不是床的外边 */
const rim = (p: V2, q: V2) => (p[0] === q[0] && Math.abs(p[0]) === HALF) || (p[1] === q[1] && (p[1] === 0 || p[1] === LEN));

export function paintBed(ctx: CanvasRenderingContext2D, w: number, h: number, f: BedFrame): void {
  const b = bHipOf(f.cut);
  const { parts, under, over } = plan(f.cut);
  const e = extent();
  const sc = Math.min((w - 4) / (e.x1 - e.x0), (h - 4) / (e.y1 - e.y0));
  const E = eye(f.az, f.el);
  const P = (v: V3): Pt => {
    const q = E(v);
    return { x: w / 2 + (q.x - (e.x0 + e.x1) / 2) * sc, y: h / 2 + (q.y - (e.y0 + e.y1) / 2) * sc, d: q.d };
  };
  const at = (key: string, p: V2, z: number) => P(xf([p[0], p[1], z], key, f.pose, b, Z_PIVOT));
  const low = (key: string) => key === 'seat' || key === 'leg';
  const hot = (key: string) => (f.part === 'legs' ? low(key) : f.part === 'body' ? !low(key) : f.part === 'tilt' && moving(key, f.pose.side));
  ctx.clearRect(0, 0, w, h);
  ctx.lineJoin = ctx.lineCap = 'round';

  // 平放时床板的位置
  path(ctx, ([[-HALF, 0], [HALF, 0], [HALF, LEN], [-HALF, LEN]] as V2[]).map(([x, y]) => P([x, y, -PLATE])));
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = DIM;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.setLineDash([]);

  // 床板，从远到近
  const mean = (ps: readonly Pt[]) => ps.reduce((s, p) => s + p.d, 0) / ps.length;
  const boards = parts.map((q) => ({ key: q.key, top: q.poly.map((p) => at(q.key, p, 0)), bot: q.poly.map((p) => at(q.key, p, -PLATE)) })).sort((m, n) => mean(m.top) - mean(n.top));
  for (const q of boards) {
    const on = hot(q.key);
    ctx.strokeStyle = on ? f.accent : EDGE;
    ctx.lineWidth = 0.8;
    q.top.forEach((p, i) => {
      const j = (i + 1) % q.top.length;
      path(ctx, [p, q.top[j], q.bot[j], q.bot[i]]);
      ctx.fillStyle = SIDE;
      ctx.fill();
      ctx.stroke();
    });
    path(ctx, q.top);
    ctx.fillStyle = BOARD;
    ctx.fill();
    if (on) {
      ctx.globalAlpha = 0.46;
      ctx.fillStyle = f.accent;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 床垫只画外形：四周的面，顶上一圈，四角与髋部的竖边
  ctx.strokeStyle = f.ink;
  ctx.lineWidth = 0.9;
  for (const q of parts)
    q.poly.forEach((p, i) => {
      const n = q.poly[(i + 1) % q.poly.length];
      if (!rim(p, n)) return;
      const [a, c, d, g] = [at(q.key, p, T_MAT), at(q.key, n, T_MAT), at(q.key, n, 0), at(q.key, p, 0)];
      const front = (p[0] === n[0] ? Math.sign(p[0]) * Math.cos(f.az) : (p[1] ? 1 : -1) * Math.sin(f.az)) > 0;
      if (front) {
        path(ctx, [a, c, d, g]);
        ctx.fillStyle = 'oklch(0.95 0.032 120 / 0.07)';
        ctx.fill();
      }
      ctx.globalAlpha = front ? 0.55 : 0.26;
      path(ctx, [a, c], false);
      ctx.stroke();
      for (const [v, t, u] of [[p, a, g], [n, c, d]] as [V2, Pt, Pt][])
        if (Math.abs(v[0]) === HALF && (v[1] === 0 || v[1] === LEN || v[1] === HIP)) {
          path(ctx, [t, u], false);
          ctx.stroke();
        }
      ctx.globalAlpha = 1;
    });
  for (const q of parts) {
    path(ctx, q.poly.map((p) => at(q.key, p, T_MAT)));
    ctx.fillStyle = hot(q.key) ? f.accent : f.ink;
    ctx.globalAlpha = hot(q.key) ? 0.16 : 0.06;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // 人：先描线再填，重叠处的线就盖掉了
  for (const layer of [under, over])
    for (const pass of ['stroke', 'fill'] as const)
      for (const ring of layer) {
        path(ctx, ring.map((q) => at(q.key, q.p, T_MAT)));
        if (pass === 'stroke') {
          ctx.strokeStyle = f.ink;
          ctx.lineWidth = 3;
          ctx.stroke();
        } else {
          ctx.fillStyle = SKIN;
          ctx.fill();
        }
      }

  // 翻起的一侧在髋部错开的高差：从斜线的起点到床边
  if (f.pose.tip > 0.05) {
    const s = -f.pose.side;
    path(ctx, [at('seat', [s * b, HIP], T_MAT), at(s < 0 ? 'Pm' : 'Pp', [s * HALF, HIP], T_MAT), at('seat', [s * HALF, HIP], T_MAT)]);
    ctx.fillStyle = f.accent;
    ctx.fill();
  }
}
