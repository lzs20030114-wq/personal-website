import type { OrbitCamera } from '../../../../src/lib/linkage/camera3d';
import { CAM, type Camera, type OBox } from '../../../../src/lib/space/cohabit-sense';
import type { ObservedBody, SenseObserver } from '../../../../src/lib/space/sense-observer';
import { CAT_LINKS, PERSON_LINKS, camProject, type P3 } from '../../../../src/lib/space/sense-view';

/**
 * 实验 2-17 放进正文时的画法（2026-12-07）。一格对应房间的一个上角，右边（手机上在下面）是整间房。
 *   摄像头：每格是那台摄像头的画面，只画它拍得到的关节点；房间里画由这些读数重建的人和猫，几条视线交在同一个关节点上。
 *   胸牌与项圈：每格是平面图上那个角量到的一段距离；房间里几段弧线交在胸牌或项圈上，淡线是人和猫的身体。
 * 项目色只给此刻点名的那一个。读数、误差与解算都是实验室那一份（sense-observer）。
 */
export interface Rect { x: number; y: number; w: number; h: number }
export interface SenseFrame {
  view: 'camera' | 'tag';
  obs: SenseObserver;
  roomM: number;
  /** 场景里的块先是家具（这么多块），再是落下的单元 */
  furn: number;
  /** cx = cy = 0，画到房间那块的中心 */
  orbit: OrbitCamera;
  focus: ObservedBody | null;
  name: string;
  ink: string;
  accent: string;
}

/** 摄像头装在墙角，100° × 70° 的画面左右两边总是空的，各裁掉两成 */
const CROP = 0.8;
const ASPECT = (Math.tan(CAM.HFOV / 2) / Math.tan(CAM.VFOV / 2)) * CROP;
/** 房间绕着转的点离地多高 */
export const SENSE_PIVOT = { x: 0, y: 0, z: 1.5 };
const NEAR = 0.15;
const TAU = Math.PI * 2;
const CELL = 'oklch(0.19 0.028 224)';
const FLOOR = 'oklch(0.225 0.027 220)';
const SOFT = 'oklch(0.285 0.026 212)';
const PLATE = 'oklch(0.37 0.026 205)';
const EDGE = 'oklch(0.68 0.025 180)';
const DIM = 'oklch(0.5 0.025 200)';
const MONO = "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, monospace";
const SANS = "'Archivo Variable', Archivo, 'PingFang SC', 'Microsoft YaHei', sans-serif";

/** 画布分成四格加一间房：宽的时候四格在左边竖排，手机上两排两列在上面 */
export function senseRects(w: number, h: number): { cells: Rect[]; room: Rect } {
  if (h > w) {
    const g = w * 0.031;
    const cw = (w - g) / 2;
    const ch = cw / ASPECT;
    const top = ch * 2 + g + w * 0.04;
    return { cells: [0, 1, 2, 3].map((i) => ({ x: (i % 2) * (cw + g), y: (i >> 1) * (ch + g), w: cw, h: ch })), room: { x: 0, y: top, w, h: h - top } };
  }
  const cw = w * 0.224;
  const ch = cw / ASPECT;
  const g = (h - ch * 4) / 3;
  return { cells: [0, 1, 2, 3].map((i) => ({ x: 0, y: i * (ch + g), w: cw, h: ch })), room: { x: cw + w * 0.034, y: 0, w: w - cw - w * 0.034, h } };
}

const lerp = (a: P3, b: P3, t: number): P3 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
const corners = (b: OBox, z: number): P3[] =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => ({ x: b.cx + u * b.hx * b.c + v * b.hy * b.s, y: b.cy - u * b.hx * b.s + v * b.hy * b.c, z }));
const linksOf = (b: ObservedBody) => (b.kind === 'person' ? PERSON_LINKS : CAT_LINKS);

interface Pt { x: number; y: number }
function poly(ctx: CanvasRenderingContext2D, pts: readonly Pt[], fill?: string, stroke?: string, w = 1) {
  if (pts.length < 2) return;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = w;
    ctx.stroke();
  }
}
function seg(ctx: CanvasRenderingContext2D, a: Pt, b: Pt) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}
function dot(ctx: CanvasRenderingContext2D, p: Pt, r: number) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, TAU);
  ctx.fill();
}
function ring(ctx: CanvasRenderingContext2D, p: Pt, r: number) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, TAU);
  ctx.stroke();
}

/** 点和线画成的人或猫：on 里没有的点不画，头的点大一些 */
function figure(ctx: CanvasRenderingContext2D, b: ObservedBody, pts: readonly Pt[], on: (k: number) => boolean, color: string, line: number, r: number, head: number) {
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = line;
  for (const [a, c] of linksOf(b)) if (on(a) && on(c)) seg(ctx, pts[a], pts[c]);
  pts.forEach((p, k) => {
    if (on(k) && !(b.kind === 'person' && k === 1)) dot(ctx, p, k === 0 ? head : r);
  });
}

/** 一台摄像头的画面 */
function image(ctx: CanvasRenderingContext2D, f: SenseFrame, i: number, r: Rect) {
  const cam: Camera = f.obs.cams[i];
  const to = (p: P3): Pt => {
    const q = camProject(cam, p);
    return { x: r.x + ((q.u / CROP + 1) / 2) * r.w, y: r.y + ((1 - q.v) / 2) * r.h };
  };
  const depth = (p: P3) => camProject(cam, p).depth;
  /** 镜头后面的那一截裁掉 */
  const clip = (ps: readonly P3[]): Pt[] => {
    const out: P3[] = [];
    ps.forEach((a, k) => {
      const c = ps[(k + 1) % ps.length];
      const da = depth(a) - NEAR;
      const dc = depth(c) - NEAR;
      if (da >= 0) out.push(a);
      if (da * dc < 0) out.push(lerp(a, c, da / (da - dc)));
    });
    return out.map(to);
  };
  const R = f.roomM / 2;
  poly(ctx, clip([{ x: -R, y: -R, z: 0 }, { x: R, y: -R, z: 0 }, { x: R, y: R, z: 0 }, { x: -R, y: R, z: 0 }]), FLOOR, EDGE, 0.7);
  // 家具画落在地面上的轮廓，单元画在台面的高度
  const { boxes } = f.obs.scene;
  for (const b of boxes.slice(0, f.furn)) poly(ctx, clip(corners(b, 0)), SOFT, DIM, 0.7);
  for (const t of boxes.slice(f.furn).map((b) => ({ b, d: depth({ x: b.cx, y: b.cy, z: b.z1 }) })).sort((a, b) => b.d - a.d)) poly(ctx, clip(corners(t.b, t.b.z1)), PLATE, EDGE, 0.7);
  for (const b of [...f.obs.bodies].sort((a) => (a === f.focus ? 1 : -1))) {
    const hot = b === f.focus;
    const pts = b.truth.map(to);
    const on = (k: number) => b.seen.by[k].includes(i);
    figure(ctx, b, pts, on, hot ? f.accent : f.ink, hot ? 1.7 : 1.1, hot ? 1.8 : 1.3, hot ? 3 : 2.3);
    if (hot && on(0)) {
      ctx.strokeStyle = f.accent;
      ctx.lineWidth = 1.2;
      ring(ctx, pts[0], 7);
    }
  }
}

/** 一个角量到的距离：平面图上的一段弧 */
function range(ctx: CanvasRenderingContext2D, f: SenseFrame, i: number, r: Rect) {
  // 左边留给编号，右边留给距离
  const s = Math.min(r.h * 0.76, r.w - 66);
  const x = r.x + 22 + (r.w - 66 - s) / 2;
  const y = r.y + (r.h - s) / 2;
  ctx.fillStyle = FLOOR;
  ctx.fillRect(x, y, s, s);
  ctx.strokeStyle = DIM;
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, s, s);
  const b = f.focus;
  const a = f.obs.anchors[i];
  const at = { x: x + (a.x / f.roomM + 0.5) * s, y: y + (a.y / f.roomM + 0.5) * s };
  if (b) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, s, s);
    ctx.clip();
    ctx.strokeStyle = f.accent;
    ctx.lineWidth = 1.5;
    ring(ctx, at, (flat(b, i, a) / f.roomM) * s);
    ctx.restore();
    ctx.font = `400 11px ${MONO}`;
    ctx.fillStyle = f.ink;
    ctx.textAlign = 'right';
    ctx.fillText(`${b.ranges[i].toFixed(1)} m`, r.x + r.w - 5, y + s);
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = f.ink;
  dot(ctx, at, 3);
}

/** 量到的是斜距，换成解出那一高度上的平面距离 */
const flat = (b: ObservedBody, i: number, a: P3) => Math.sqrt(Math.max(0, b.ranges[i] ** 2 - (b.tagEst.z - a.z) ** 2));

function room(ctx: CanvasRenderingContext2D, f: SenseFrame, r: Rect) {
  const cx = r.x + r.w / 2;
  // 屋顶那头比地面那头高一点，往下挪一点居中
  const cy = r.y + r.h / 2 + 0.15 * f.orbit.viewScale;
  const P = (p: P3) => {
    const q = f.orbit.project(p);
    return { x: cx + q.x, y: cy + q.y, d: q.depth };
  };
  const R = f.roomM / 2;
  const H = CAM.H;
  const base = [[-R, -R], [R, -R], [R, R], [-R, R]].map(([x, y]) => ({ x, y, z: 0 }));
  poly(ctx, base.map(P), FLOOR, EDGE, 1);
  // 地面一米一格
  ctx.strokeStyle = 'oklch(0.95 0.032 120 / 0.07)';
  ctx.lineWidth = 1;
  for (let k = Math.ceil(-R); k < R; k++) {
    seg(ctx, P({ x: k, y: -R, z: 0 }), P({ x: k, y: R, z: 0 }));
    seg(ctx, P({ x: -R, y: k, z: 0 }), P({ x: R, y: k, z: 0 }));
  }
  ctx.strokeStyle = DIM;
  ctx.setLineDash([3, 4]);
  base.forEach((p, k) => {
    const q = base[(k + 1) % 4];
    seg(ctx, P(p), P({ ...p, z: H }));
    seg(ctx, P({ ...p, z: H }), P({ ...q, z: H }));
  });
  ctx.setLineDash([]);

  const { boxes } = f.obs.scene;
  for (const b of boxes.slice(0, f.furn)) poly(ctx, corners(b, 0).map(P), SOFT, DIM, 0.9);
  for (const t of boxes.slice(f.furn).map((b) => ({ b, d: P({ x: b.cx, y: b.cy, z: 0 }).d })).sort((a, b) => a.d - b.d)) {
    poly(ctx, corners(t.b, t.b.z1).map(P), PLATE, EDGE, 1);
    ctx.strokeStyle = 'oklch(0.68 0.025 180 / 0.45)';
    ctx.lineWidth = 1;
    seg(ctx, P({ x: t.b.cx, y: t.b.cy, z: t.b.z1 }), P({ x: t.b.cx, y: t.b.cy, z: H }));
  }

  const hot = f.focus;
  const spots = f.view === 'camera' ? f.obs.cams : f.obs.anchors;
  /** 地面上的位置：从那个关节点垂下来一根线，落点一个圈 */
  const spot = (p: P3) => {
    ctx.strokeStyle = f.accent;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    seg(ctx, P(p), P({ ...p, z: 0 }));
    ctx.setLineDash([]);
    poly(ctx, Array.from({ length: 28 }, (_, k) => P({ x: p.x + 0.26 * Math.cos((k / 28) * TAU), y: p.y + 0.26 * Math.sin((k / 28) * TAU), z: 0 })), undefined, f.accent, 1.4);
  };

  if (f.view === 'camera') {
    const solid = (b: ObservedBody) => (k: number) => b.fix[k] !== 'none';
    for (const b of f.obs.bodies) if (b !== hot) figure(ctx, b, b.est.map(P), solid(b), f.ink, 1.3, 1.8, 3.4);
    if (hot) {
      spot(hot.est[0]);
      ctx.strokeStyle = f.accent;
      ctx.lineWidth = 1;
      for (const i of hot.seen.by[0]) seg(ctx, P(f.obs.cams[i]), P(hot.est[0]));
      figure(ctx, hot, hot.est.map(P), solid(hot), f.accent, 2, 2.3, 4);
      ctx.strokeStyle = f.accent;
      ctx.lineWidth = 1.3;
      ring(ctx, P(hot.est[0]), 9);
    }
  } else {
    for (const b of f.obs.bodies) {
      figure(ctx, b, b.truth.map(P), () => true, 'oklch(0.95 0.032 120 / 0.26)', 1.2, 0.6, 3);
      if (b === hot) continue;
      ctx.fillStyle = f.ink;
      dot(ctx, P(b.tagEst), 3);
    }
    if (hot) {
      const e = hot.tagEst;
      // 四段距离画成地面上的弧（与左边四格同一份），出了房间的一截不画
      ctx.strokeStyle = f.accent;
      f.obs.anchors.forEach((a, i) => {
        const q = flat(hot, i, a);
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        let on = false;
        for (let k = 0; k <= 60; k++) {
          const th = (k / 60) * (Math.PI / 2);
          const x = a.x - Math.sign(a.x) * Math.cos(th) * q;
          const y = a.y - Math.sign(a.y) * Math.sin(th) * q;
          if (Math.abs(x) > R || Math.abs(y) > R) {
            on = false;
            continue;
          }
          const p = P({ x, y, z: 0 });
          if (on) ctx.lineTo(p.x, p.y);
          else ctx.moveTo(p.x, p.y);
          on = true;
        }
        ctx.stroke();
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1;
        seg(ctx, P(a), P(e));
        ctx.globalAlpha = 1;
      });
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.2;
      seg(ctx, P(e), P({ ...e, z: 0 }));
      ctx.setLineDash([]);
      ctx.fillStyle = f.accent;
      dot(ctx, P({ ...e, z: 0 }), 2.6);
      dot(ctx, P(e), 4.4);
    }
  }

  spots.forEach((s, i) => {
    const p = P(s);
    ctx.fillStyle = f.ink;
    dot(ctx, p, 3.6);
    ctx.font = `500 11px ${MONO}`;
    const left = p.x < cx;
    ctx.textAlign = left ? 'right' : 'left';
    ctx.fillText(String(i + 1), p.x + (left ? -8 : 8), p.y + 4);
    ctx.textAlign = 'left';
  });
  if (hot) {
    const p = P(f.view === 'camera' ? hot.est[0] : hot.tagEst);
    ctx.font = `500 12.5px ${SANS}`;
    const w = ctx.measureText(f.name).width;
    // 右边放不下，或压着角上的点，就写在左边
    const full = p.x + 15 + w > r.x + r.w || spots.some((s) => {
      const q = P(s);
      return q.x > p.x && q.x < p.x + 37 + w && Math.abs(q.y - p.y + 9) < 17;
    });
    const x = full ? p.x - 15 - w : p.x + 15;
    ctx.fillStyle = 'oklch(0.155 0.03 226 / 0.78)';
    ctx.fillRect(x - 4, p.y - 18, w + 8, 18);
    ctx.fillStyle = f.ink;
    ctx.fillText(f.name, x, p.y - 5);
  }
}

export function paintSense(ctx: CanvasRenderingContext2D, w: number, h: number, f: SenseFrame): void {
  ctx.clearRect(0, 0, w, h);
  ctx.lineJoin = ctx.lineCap = 'round';
  const { cells, room: r } = senseRects(w, h);
  cells.forEach((c, i) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(c.x, c.y, c.w, c.h);
    ctx.clip();
    ctx.fillStyle = CELL;
    ctx.fillRect(c.x, c.y, c.w, c.h);
    if (f.view === 'camera') image(ctx, f, i, c);
    else range(ctx, f, i, c);
    ctx.font = `500 11px ${MONO}`;
    ctx.fillStyle = f.ink;
    ctx.fillText(String(i + 1), c.x + 9, c.y + 17);
    ctx.restore();
  });
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x - w * 0.026, r.y, r.w + w * 0.026, r.h);
  ctx.clip();
  room(ctx, f, r);
  ctx.restore();
}
