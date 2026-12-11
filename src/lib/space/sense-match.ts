/**
 * 项目二 · 从画面上的点到「谁在哪」（2026-12-11，作者「如何能通过 4 张图像来算出人的具体位置的这个算法，确认一下我们是否做完」）。
 * sense-solve 的求位置从「这条视线属于哪个身体的哪个关节」已知算起，Lab 2-17 的 SenseObserver 就是这样喂它的。
 * 这里补上它前面的两步几何，纯数学零 DOM：
 *   - pixelRay：画面上的一个点 (u, v) → 房间里的一条视线（sense-view.camProject 的逆）；
 *   - matchViews：每台摄像头各自给出若干个人形（一组带关节名的画面点，不带「是谁」），把几台里属于同一个身体的归到一组。
 *     判据：同一个关节的两条视线在房间里几乎相交（两线最近距离），交点在两台镜头前面、离地高度合理；
 *   - solveGroup：归到一组以后逐个关节求最近点（sense-solve.triangulate，与台架同一个函数）。
 * 仍然当成已知的两步：标定（摄像头的位置、朝向、视场）和检测（从像素里找出人形和关节，同一幅画面里哪些点属于同一个人形）。
 * Lab 2-17 还没有接它，台架仍按已知身份喂视线。离线核对 = scripts/cohabit-sense/match-accuracy.mjs。
 */
import type { Camera } from './cohabit-sense';
import { triangulate, type Ray } from './sense-solve';
import { camAxes, camProject, type P3 } from './sense-view';

export const MATCH = {
  /** 归成同一个身体：共有关节的两线最近距离，平均不超过它（米）。5 像素的检测误差在 4–9 m 外合 2–5 cm */
  gate: 0.12,
  /** 至少共有这么多个关节才比 */
  minShared: { person: 3, cat: 2 },
  /** 一幅画面里至少检出这么多个关节才算检出了这个人形 */
  minJoints: { person: 3, cat: 2 },
  /** 交点要在镜头前面至少这么远、离地在这个范围里（米） */
  near: 0.3,
  zMin: -0.2,
  zMax: 2.3,
  /** 检测误差的建模假设：1920 像素宽的画面上偏 5 个像素（与 SOLVE.rayAng 同一个量级） */
  px: 5,
  width: 1920,
} as const;

export type BodyKind = 'person' | 'cat';

/** 一台摄像头里检出的一个人形：每个关节一个画面点（u、v ∈ [−1, 1]，与 camProject 同一约定），没检出为 null。不带身份 */
export interface Detection {
  cam: number;
  kind: BodyKind;
  uv: readonly (readonly [number, number] | null)[];
}

/** 画面上的点 → 从这台摄像头出发的视线（camProject 的逆） */
export function pixelRay(cam: Camera, u: number, v: number): Ray {
  const { f, r, u: up } = camAxes(cam);
  const a = u * Math.tan(cam.hfov / 2);
  const b = v * Math.tan(cam.vfov / 2);
  const d = [f[0] + a * r[0] + b * up[0], f[1] + a * r[1] + b * up[1], f[2] + a * r[2] + b * up[2]];
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  return { o: { x: cam.x, y: cam.y, z: cam.z }, d: { x: d[0] / l, y: d[1] / l, z: d[2] / l } };
}

/** 画面坐标里一个像素的检测误差合多少（u、v 两个方向；像素是方的，竖向的画面高按视场算） */
export function pixelSd(cam: Camera, px: number = MATCH.px, width: number = MATCH.width): readonly [number, number] {
  const su = px / (width / 2);
  return [su, (su * Math.tan(cam.hfov / 2)) / Math.tan(cam.vfov / 2)];
}

/**
 * 仿真里代替检测网络的那一步：把一个身体的真实关节投到这台摄像头的画面上。visible(k) 为假的关节当成没检出，
 * jitter(k) 是加在画面坐标上的检测误差。检出的关节不够 minJoints 返回 null（这幅画面里没有这个人形）。
 */
export function projectBody(cam: Camera, ci: number, kind: BodyKind, pts: readonly P3[], visible: (k: number) => boolean, jitter?: (k: number) => readonly [number, number]): Detection | null {
  let n = 0;
  const uv = pts.map((p, k) => {
    if (!visible(k)) return null;
    const q = camProject(cam, p);
    if (!q.front) return null;
    const j = jitter ? jitter(k) : ([0, 0] as const);
    n++;
    return [q.u + j[0], q.v + j[1]] as const;
  });
  return n >= MATCH.minJoints[kind] ? { cam: ci, kind, uv } : null;
}

/** 两条视线之间：最近距离、各自走到最近处的远近、最近处的中点（几乎平行时 mid 为 null） */
export function rayGap(a: Ray, b: Ray): { gap: number; ta: number; tb: number; mid: P3 | null } {
  const w = { x: a.o.x - b.o.x, y: a.o.y - b.o.y, z: a.o.z - b.o.z };
  const c = a.d.x * b.d.x + a.d.y * b.d.y + a.d.z * b.d.z;
  const d = a.d.x * w.x + a.d.y * w.y + a.d.z * w.z;
  const e = b.d.x * w.x + b.d.y * w.y + b.d.z * w.z;
  const den = 1 - c * c;
  if (den < 1e-9) {
    const px = w.x - d * a.d.x;
    const py = w.y - d * a.d.y;
    const pz = w.z - d * a.d.z;
    return { gap: Math.hypot(px, py, pz), ta: 0, tb: 0, mid: null };
  }
  const ta = (c * e - d) / den;
  const tb = (e - c * d) / den;
  const p = { x: a.o.x + ta * a.d.x, y: a.o.y + ta * a.d.y, z: a.o.z + ta * a.d.z };
  const q = { x: b.o.x + tb * b.d.x, y: b.o.y + tb * b.d.y, z: b.o.z + tb * b.d.z };
  return { gap: Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z), ta, tb, mid: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2 } };
}

/**
 * 两台摄像头里各一个人形，像不像同一个身体：共有关节的两线最近距离取平均（米）。
 * 交点落在镜头后面或离地高度不合理的关节按 3 × gate 记。共有的关节不够返回 null（比不了）。
 */
export function pairCost(cams: readonly Camera[], a: Detection, b: Detection, gate: number = MATCH.gate): number | null {
  if (a.kind !== b.kind || a.cam === b.cam) return null;
  let n = 0;
  let sum = 0;
  const K = Math.min(a.uv.length, b.uv.length);
  for (let k = 0; k < K; k++) {
    const p = a.uv[k];
    const q = b.uv[k];
    if (!p || !q) continue;
    const g = rayGap(pixelRay(cams[a.cam], p[0], p[1]), pixelRay(cams[b.cam], q[0], q[1]));
    const ok = g.mid !== null && g.ta >= MATCH.near && g.tb >= MATCH.near && g.mid.z >= MATCH.zMin && g.mid.z <= MATCH.zMax;
    sum += ok ? g.gap : 3 * gate;
    n++;
  }
  return n >= MATCH.minShared[a.kind] ? sum / n : null;
}

/**
 * 配对：把各台摄像头的人形归成组，一组 = 一个身体（返回每组里人形的下标，升序；只有一台看见的自成一组）。
 * 逐对合并，先合有第三台摄像头作证的，再按像的程度。两组能合并的条件：没有来自同一台摄像头的人形（一个身体在一幅画面里只出现一次），
 * 并且两组之间凡是比得了的每一对都在 gate 以内。结果与输入的先后无关（并列时按下标）。
 */
export function matchViews(cams: readonly Camera[], dets: readonly Detection[], gate: number = MATCH.gate): number[][] {
  const n = dets.length;
  const cost: (number | null)[][] = Array.from({ length: n }, () => new Array<number | null>(n).fill(null));
  const pairs: [number, number, number][] = [];
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const c = pairCost(cams, dets[i], dets[j], gate);
      cost[i][j] = cost[j][i] = c;
      if (c !== null && c <= gate) pairs.push([c, i, j]);
    }
  // 有第三台作证的一对排在前面：support = 另有几台摄像头里存在一个人形，和这一对的两头都对得上。
  // 两个人离两台摄像头的连线一样远、姿势一样时（并排坐在与墙平行的沙发上），甲在这台的人形和乙在那台的人形也能交上，
  // 交出一个房间里并不存在的身体；别的摄像头里没有人形对得上它，所以它排在后面，轮到它时两头已经各归各的组了。
  const near = (i: number, k: number) => {
    const c = cost[i][k];
    return c !== null && c <= gate;
  };
  const support = pairs.map(([, i, j]) => {
    const seen = new Set<number>();
    for (let k = 0; k < n; k++) if (k !== i && k !== j && near(i, k) && near(j, k)) seen.add(dets[k].cam);
    return seen.size;
  });
  const rank = pairs.map((_, p) => p).sort((p, q) => support[q] - support[p] || pairs[p][0] - pairs[q][0] || pairs[p][1] - pairs[q][1] || pairs[p][2] - pairs[q][2]);
  const ordered = rank.map((p) => pairs[p]);
  const of = dets.map((_, i) => i);
  const groups = new Map<number, number[]>(dets.map((_, i) => [i, [i]]));
  for (const [, i, j] of ordered) {
    const gi = of[i];
    const gj = of[j];
    if (gi === gj) continue;
    const A = groups.get(gi)!;
    const B = groups.get(gj)!;
    let ok = true;
    for (const a of A) {
      for (const b of B) {
        const c = cost[a][b];
        if (dets[a].cam === dets[b].cam || (c !== null && c > gate)) ok = false;
      }
      if (!ok) break;
    }
    if (!ok) continue;
    for (const b of B) of[b] = gi;
    A.push(...B);
    groups.delete(gj);
  }
  return [...groups.values()].map((g) => g.sort((p, q) => p - q)).sort((p, q) => p[0] - q[0]);
}

/** 一组人形逐个关节求位置：两台以上有这个关节就求最近点，否则 null。n = 每个关节用了几条视线 */
export function solveGroup(cams: readonly Camera[], dets: readonly Detection[], group: readonly number[]): { pts: (P3 | null)[]; n: number[] } {
  const K = Math.max(0, ...group.map((i) => dets[i].uv.length));
  const pts: (P3 | null)[] = [];
  const n: number[] = [];
  for (let k = 0; k < K; k++) {
    const rays: Ray[] = [];
    for (const i of group) {
      const p = dets[i].uv[k];
      if (p) rays.push(pixelRay(cams[dets[i].cam], p[0], p[1]));
    }
    n.push(rays.length);
    pts.push(rays.length >= 2 ? triangulate(rays) : null);
  }
  return { pts, n };
}
