/**
 * 床架机构的干涉检查（2026-12-10）：凸块之间的分离轴测试。核对脚本（scripts/sleep-backrest/frame-3d/check.mjs，
 * 扫整段动作出报告）与守门测试（frame-scene.test.ts，抽几个姿态）共用这一份。
 *
 * 允许贴着的：跟着同一个件动的两块；同一处铰接里打了同一个 j 标签的两块；床板与床板（板缝另算）。
 * 其余任何两块穿进去超过 tol 才算相碰。
 */
import type { V3 } from './backrest';
import type { Piece, Scene } from './frame-scene';

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nrm = (a: V3): V3 | null => { const l = Math.hypot(...a); return l < 1e-9 ? null : [a[0] / l, a[1] / l, a[2] / l]; };

/** 一块凸体备好的：顶点、包围盒、面法向与棱的方向（各去重） */
export type Prepped = { V: V3[]; lo: V3; hi: V3; fn: V3[]; ed: V3[] };
export function prep(pc: Piece): Prepped {
  const V = pc.V;
  const lo: V3 = [Infinity, Infinity, Infinity], hi: V3 = [-Infinity, -Infinity, -Infinity];
  for (const p of V) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); }
  const fn: V3[] = [], ed: V3[] = [];
  const addDir = (list: V3[], d: V3 | null) => { if (!d) return; for (const e of list) if (Math.abs(dot(e, d)) > 0.9999) return; list.push(d); };
  for (const f of pc.F) {
    // 纽维尔法求面法向（退化面跳过）
    let n: V3 = [0, 0, 0];
    for (let i = 0; i < f.length; i++) { const a = V[f[i]], b = V[f[(i + 1) % f.length]]; n = [n[0] + (a[1] - b[1]) * (a[2] + b[2]), n[1] + (a[2] - b[2]) * (a[0] + b[0]), n[2] + (a[0] - b[0]) * (a[1] + b[1])]; }
    addDir(fn, nrm(n));
    for (let i = 0; i < f.length; i++) addDir(ed, nrm(sub(V[f[(i + 1) % f.length]], V[f[i]])));
  }
  return { V, lo, hi, fn, ed };
}
const span = (V: V3[], d: V3): [number, number] => { let a = Infinity, b = -Infinity; for (const p of V) { const v = dot(p, d); if (v < a) a = v; if (v > b) b = v; } return [a, b]; };

/** 穿进多深（> 0）；分开时返回负数（沿测过的轴最大的那道缝，是两块之间距离的下界）。分开超过 tol 就提前返回 */
export function depth(A: Prepped, B: Prepped, tol = 0.5): number {
  let best = Infinity;
  const test = (d: V3) => {
    const [a0, a1] = span(A.V, d), [b0, b1] = span(B.V, d);
    const o = Math.min(a1 - b0, b1 - a0);
    if (o < best) best = o;
    return o;
  };
  for (const d of A.fn) if (test(d) < -tol) return best;
  for (const d of B.fn) if (test(d) < -tol) return best;
  for (const e of A.ed) for (const f of B.ed) { const d = nrm(crs(e, f)); if (d && test(d) < -tol) return best; }
  return best;
}
const boxHit = (A: Prepped, B: Prepped, m = 1) => A.lo[0] <= B.hi[0] + m && B.lo[0] <= A.hi[0] + m && A.lo[1] <= B.hi[1] + m && B.lo[1] <= A.hi[1] + m && A.lo[2] <= B.hi[2] + m && B.lo[2] <= A.hi[2] + m;

/** 一块凸体连同它属于谁：id = 零件号（床板没有），board = 床板的名字，body = 跟着谁动，j = 铰接标签 */
export type CheckItem = { id?: number; board?: string; body: string; j: string[]; k: number; P: Prepped };
export function sceneItems(scene: Scene): CheckItem[] {
  const out: CheckItem[] = [];
  for (const pt of scene.parts) pt.pieces.forEach((pc, i) => out.push({ id: pt.id, body: pt.body, j: pc.j ?? [], k: i, P: prep(pc) }));
  for (const bd of scene.boards) out.push({ board: bd.key, body: bd.body, j: bd.piece.j ?? [], k: 0, P: prep(bd.piece) });
  return out;
}
const skip = (A: CheckItem, B: CheckItem) => A.body === B.body || (!!A.board && !!B.board) || A.j.some((t) => B.j.includes(t));

/** 这一刻互相穿进去超过 tol 的每一对：两块各是谁、穿进多深 */
export function sceneHits(scene: Scene, tol = 0.5): { a: CheckItem; b: CheckItem; d: number }[] {
  const L = sceneItems(scene);
  const hits: { a: CheckItem; b: CheckItem; d: number }[] = [];
  for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) {
    const A = L[i], B = L[k];
    if (skip(A, B) || !boxHit(A.P, B.P)) continue;
    const d = depth(A.P, B.P, tol);
    if (d > tol) hits.push({ a: A, b: B, d });
  }
  return hits;
}
