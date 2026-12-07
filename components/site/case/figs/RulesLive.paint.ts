import { COHABIT, bandAngle, type CohabitSim, type FurnRect, type Visitor } from '../../../../src/lib/space/cohabit';
import type { ReadoutLabels } from '../../../../src/lib/space/cohabit-readout';
import { PLAN } from '../../../../src/lib/space/unit-activation';

/**
 * 实验 2-14 放进正文时的平面图（2026-12-07）：照规则图 FIG.03–08 里平面图的画法，细线、灰底方块、公共标识那种小人和猫头。
 * 点 = 收在天花板下的单元，方块 = 落下的单元，▼▲ = 正在落下 / 收回，虚线 = 将要去，点线框 = 座位前方留给猫的那台。
 * 项目色只给这一刻在动作的单元（右边清单最上面那一条），或读者点的、指着的那几台。
 */
const BANDS = COHABIT.FACES.BANDS;

/** 公共标识那种小人（24 × 28）与猫头（24 × 24），与 rule-figures.data.json 的 icons 同一套线 */
export const SIGNS = {
  stand: { head: [12, 4, 3.4], d: 'M8.6 8.6h6.8a2.4 2.4 0 0 1 2.4 2.4v6.6h-2v-5.4h-.7V27.4h-2.5v-8.6h-1.2v8.6H8.9V12.2h-.7v5.4h-2V11a2.4 2.4 0 0 1 2.4-2.4z' },
  walk: { head: [12.6, 4, 3.4], d: 'M9.4 8.6h5.6a2 2 0 0 1 1.9 1.3l2.6 6-1.8.9-2-4.2v4.6l3.6 9.6-2.5.9-3.6-8.6-3.3 8.8-2.5-.9 3-9.4v-5.2l-2.6 4.4-1.8-1 3.4-6.2a2 2 0 0 1 2-1z' },
  sit: { head: [9.4, 4.4, 3.3], d: 'M7.4 8.8h4a2.2 2.2 0 0 1 2.2 2.2v4h4.6a2 2 0 0 1 2 2v10.4h-2.8v-8.6H8.6a2 2 0 0 1-2-2V11a2.2 2.2 0 0 1 .8-2.2z' },
  cat: { d: 'M4.4 12.6 5.2 2.6 11 7.2a8 8 0 0 1 2 0L18.8 2.6l.8 10a7.9 7.9 0 1 1-15.2 0z' },
} as const;

type Pose = 'stand' | 'walk' | 'sit';
let paths: Record<'stand' | 'walk' | 'sit' | 'cat', Path2D> | null = null;
function signs() {
  if (paths) return paths;
  const person = (p: Pose) => {
    const out = new Path2D();
    const [x, y, r] = SIGNS[p].head;
    out.arc(x, y, r, 0, Math.PI * 2);
    out.closePath();
    out.addPath(new Path2D(SIGNS[p].d));
    return out;
  };
  paths = { stand: person('stand'), walk: person('walk'), sit: person('sit'), cat: new Path2D(SIGNS.cat.d) };
  return paths;
}

export const poseOf = (p: Visitor): Pose => (p.seated ? 'sit' : p.walker.state === 'walk' && p.moving ? 'walk' : 'stand');

export interface RulesFocus {
  people: ReadonlySet<number>;
  cats: ReadonlySet<number>;
  units: ReadonlySet<number>;
  /** 指着清单的一行时，其余的压暗 */
  solo: boolean;
}

export interface RulesView {
  sim: CohabitSim;
  labels: ReadoutLabels;
  /** 画面上的位置（两步之间插值） */
  at: (id: number) => { x: number; y: number };
  /** 每台此刻的动向：1 落下 · −1 收回 · 0 不动 */
  dir: Int8Array;
  focus: RulesFocus;
  picked: number | null;
  ink: string;
  accent: string;
}

const BG = 'oklch(0.158 0.03 224)';
const FILL = 'oklch(0.27 0.026 212)';
const EDGE = 'oklch(0.68 0.025 180)';
const DIM = 'oklch(0.52 0.025 200)';

/** 房间坐标（米，原点在房间中心）→ 画布像素 */
export function roomFrame(roomM: number, w: number) {
  const pad = 1;
  const sc = (w - pad * 2) / roomM;
  return { sc, X: (x: number) => pad + (x + roomM / 2) * sc, Y: (y: number) => pad + (y + roomM / 2) * sc };
}

function furniture(ctx: CanvasRenderingContext2D, r: FurnRect, sc: number, X: (x: number) => number, Y: (y: number) => number) {
  const ang = Math.atan2(r.face[1], r.face[0]) - Math.PI / 2; // 本地 +y = 朝向
  const along = Math.abs(r.face[0]) > Math.abs(r.face[1]);
  const hu = r.tilted ? r.hu! : (along ? r.y1 - r.y0 : r.x1 - r.x0) / 2;
  const hv = r.tilted ? r.hv! : (along ? r.x1 - r.x0 : r.y1 - r.y0) / 2;
  ctx.save();
  ctx.translate(X((r.x0 + r.x1) / 2), Y((r.y0 + r.y1) / 2));
  ctx.rotate(ang);
  const U = hu * sc;
  const V = hv * sc;
  ctx.beginPath();
  ctx.roundRect(-U, -V, U * 2, V * 2, Math.min(4, U * 0.2));
  // 靠背在朝向的反侧；沙发再画两边扶手与两座之间的缝
  const back = r.kind === 'chair' ? 0.06 * sc : 0.16 * sc;
  ctx.moveTo(-U, -V + back);
  ctx.lineTo(U, -V + back);
  if (r.kind !== 'chair') {
    const arm = 0.12 * sc;
    ctx.moveTo(-U + arm, -V + back);
    ctx.lineTo(-U + arm, V);
    ctx.moveTo(U - arm, -V + back);
    ctx.lineTo(U - arm, V);
    if (r.kind === 'sofa') {
      ctx.moveTo(0, -V + back);
      ctx.lineTo(0, V);
    }
  }
  ctx.stroke();
  ctx.restore();
}

/** 一台落下的单元：二十条带的外缘连成一圈；收起的带在这里是缺口 */
function unitPath(ctx: CanvasRenderingContext2D, sim: CohabitSim, u: number, sc: number, X: (x: number) => number, Y: (y: number) => number, grow = 0) {
  const L = sim.layout;
  const U = L.units[u];
  const d = sim.act.degree[u];
  ctx.beginPath();
  for (let j = 0; j < BANDS; j++) {
    const a = bandAngle(j);
    // 按理想的正方形画（实物每条带的外缘离它不到 1 px）
    const full = L.platR / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const r = (L.mastR + d * (full - L.mastR) * (1 - sim.bandOpen[u * BANDS + j])) * sc + grow;
    const x = X(U.x) + Math.cos(a) * r;
    const y = Y(U.y) + Math.sin(a) * r;
    if (j) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

function arrow(ctx: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, s: number) {
  const a = Math.atan2(by - ay, bx - ax);
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx - Math.cos(a - 0.45) * s, by - Math.sin(a - 0.45) * s);
  ctx.lineTo(bx - Math.cos(a + 0.45) * s, by - Math.sin(a + 0.45) * s);
  ctx.closePath();
  ctx.fill();
}

function dashed(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[], tip: number) {
  if (pts.length < 2) return;
  ctx.setLineDash([4, 3.2]);
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
  ctx.setLineDash([]);
  const b = pts[pts.length - 1];
  const a = pts[pts.length - 2];
  if (tip && Math.hypot(b.x - a.x, b.y - a.y) > tip) arrow(ctx, a.x, a.y, b.x, b.y, tip);
}

export function paintRules(ctx: CanvasRenderingContext2D, w: number, v: RulesView): void {
  const { sim, focus, ink, accent } = v;
  const L = sim.layout;
  const { sc, X, Y } = roomFrame(L.roomM, w);
  const on = (hot: boolean) => (hot ? 1 : focus.solo ? 0.28 : 0.74);
  const R = L.roomM / 2;
  ctx.clearRect(0, 0, w, w);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';

  // 房间：两扇门是左右墙上的缺口
  const door = (PLAN.DOOR_W / 2) * sc;
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(X(-R), Y(0) - door);
  ctx.lineTo(X(-R), Y(-R));
  ctx.lineTo(X(R), Y(-R));
  ctx.lineTo(X(R), Y(0) - door);
  ctx.moveTo(X(R), Y(0) + door);
  ctx.lineTo(X(R), Y(R));
  ctx.lineTo(X(-R), Y(R));
  ctx.lineTo(X(-R), Y(0) + door);
  ctx.stroke();

  // 家具
  ctx.strokeStyle = EDGE;
  ctx.globalAlpha = focus.solo ? 0.26 : 0.46;
  ctx.lineWidth = 0.8;
  if (sim.furn) for (const r of sim.furn.rects) furniture(ctx, r, sc, X, Y);

  // 单元：点 = 收着，方块 = 落下
  for (const U of L.units) {
    const d = sim.act.degree[U.i];
    const hot = focus.units.has(U.i);
    if (d < 0.02) {
      ctx.globalAlpha = hot ? 1 : 0.8;
      ctx.fillStyle = hot ? accent : DIM;
      ctx.beginPath();
      ctx.arc(X(U.x), Y(U.y), hot ? 2.6 : 1.4, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.globalAlpha = focus.solo && !hot ? 0.45 : 1;
    unitPath(ctx, sim, U.i, sc, X, Y);
    ctx.fillStyle = FILL;
    ctx.fill();
    if (hot) {
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = hot ? accent : EDGE;
    ctx.lineWidth = hot ? 2 : 0.9;
    ctx.stroke();
  }

  // 引导：座位前方留给猫的那台画点线框，虚线从猫连过去；访客往哪走也是虚线
  for (const g of sim.guides) {
    const hot = focus.people.has(g.person) && focus.cats.has(g.cat);
    const c = sim.cats.find((q) => q.id === g.cat);
    if (!c) continue;
    const end = L.units[g.path[g.path.length - 1]];
    const there = !!c.unit && c.unit.i === end.i && !c.transfer;
    ctx.globalAlpha = hot ? 1 : focus.solo ? 0.16 : 0.4;
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.lineWidth = hot ? 1.3 : 0.9;
    if (there) continue;
    const r = L.platR * sc;
    if (sim.act.degree[end.i] < 0.5) {
      ctx.setLineDash([1.4, 3]);
      ctx.strokeRect(X(end.x) - r, Y(end.y) - r, r * 2, r * 2);
      ctx.setLineDash([]);
    }
    const p = v.at(c.id);
    const pts = [{ x: X(p.x), y: Y(p.y) }];
    for (const u of g.path) if (!c.unit || u !== c.unit.i) pts.push({ x: X(L.units[u].x), y: Y(L.units[u].y) });
    dashed(ctx, pts, hot ? 8 : 7);
  }
  for (const p of sim.people) {
    if (!p.walker.present || p.walker.state !== 'walk' || !p.walker.route.length) continue;
    const hot = focus.people.has(p.id);
    const q = v.at(p.id);
    ctx.globalAlpha = hot ? 1 : focus.solo ? 0.16 : 0.5;
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.lineWidth = hot ? 1.3 : 0.9;
    dashed(ctx, [{ x: X(q.x), y: Y(q.y) }, ...p.walker.route.map((r) => ({ x: X(r.x), y: Y(r.y) }))], hot ? 8 : 6);
  }

  // 正在落下 ▼ / 收回 ▲
  for (const U of L.units) {
    const k = v.dir[U.i];
    if (!k || sim.act.degree[U.i] < 0.08 || sim.cats.some((c) => c.unit?.i === U.i)) continue;
    const s = Math.max(4, 0.075 * sc);
    ctx.globalAlpha = focus.solo && !focus.units.has(U.i) ? 0.3 : 0.95;
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(X(U.x), Y(U.y) + s * k);
    ctx.lineTo(X(U.x) - s, Y(U.y) - s * 0.75 * k);
    ctx.lineTo(X(U.x) + s, Y(U.y) - s * 0.75 * k);
    ctx.closePath();
    ctx.fill();
  }

  // 人和猫，号在右上角
  const P = signs();
  const H = Math.min(34, Math.max(21, 0.43 * sc));
  const font = `500 ${w < 400 ? 10.5 : 11.5}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.font = font;
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  const draw = (path: Path2D, x: number, y: number, size: number, box: [number, number], flip: boolean, alpha: number) => {
    const k = size / box[1];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? -k : k, k);
    ctx.translate(-box[0] / 2, -box[1] / 2);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = BG;
    ctx.lineWidth = 4.5 / k;
    ctx.stroke(path);
    ctx.fillStyle = BG;
    ctx.fill(path);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = ink;
    ctx.fill(path);
    ctx.restore();
  };
  const tag = (s: string, x: number, y: number, alpha: number) => {
    ctx.globalAlpha = 1;
    ctx.strokeStyle = BG;
    ctx.lineWidth = 3.5;
    ctx.strokeText(s, x, y);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = ink;
    ctx.fillText(s, x, y);
  };
  // 号最后一起写，不被旁边的人挡住
  const tags: Parameters<typeof tag>[] = [];
  for (const c of sim.cats) {
    const p = v.at(c.id);
    const a = on(focus.cats.has(c.id));
    const s = H * 0.66;
    draw(P.cat, X(p.x), Y(p.y), s, [24, 24], false, a);
    tags.push([v.labels.catLetter(c.id), X(p.x) + s * 0.5, Y(p.y) - s * 0.34, a]);
  }
  for (const p of sim.people) {
    if (!p.walker.present) continue;
    const q = v.at(p.id);
    const pose = poseOf(p);
    const a = on(focus.people.has(p.id));
    const fx = p.seated && p.seat !== null ? sim.seats[p.seat].face[0] : Math.cos(p.walker.heading);
    draw(P[pose], X(q.x), Y(q.y), H, [24, 28], fx < -0.2, a);
    tags.push([String(v.labels.personNo(p.id)), X(q.x) + H * 0.36, Y(q.y) - H * 0.3, a]);
  }
  for (const t of tags) tag(...t);

  // 相遇：人与猫的距离
  for (const g of sim.guides) {
    if (g.kind !== 'sit' || !focus.people.has(g.person) || !focus.cats.has(g.cat)) continue;
    const c = sim.cats.find((q) => q.id === g.cat);
    if (!c?.unit || c.unit.i !== g.path[g.path.length - 1] || c.transfer) continue;
    const a = v.at(g.person);
    const b = v.at(g.cat);
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    const ux = (b.x - a.x) / dist;
    const uy = (b.y - a.y) / dist;
    const i0 = 0.27;
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(X(a.x + ux * i0), Y(a.y + uy * i0));
    ctx.lineTo(X(b.x - ux * 0.2), Y(b.y - uy * 0.2));
    ctx.stroke();
    const mx = X((a.x + b.x) / 2 + uy * 0.12);
    const my = Y((a.y + b.y) / 2 - ux * 0.12);
    ctx.textAlign = uy >= 0 ? 'left' : 'right';
    tag(`${dist.toFixed(1)} m`, mx, my + 4, 1);
    ctx.textAlign = 'left';
  }

  // 点中的那台
  if (v.picked !== null) {
    const U = L.units[v.picked];
    const r = L.platR * sc + 2.5;
    ctx.globalAlpha = 1;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(X(U.x) - r, Y(U.y) - r, r * 2, r * 2);
    ctx.setLineDash([]);
  }
  ctx.globalAlpha = 1;
}
