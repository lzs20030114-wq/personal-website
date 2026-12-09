import { describe, expect, it } from 'vitest';
import {
  GETUP, HALF, HIP, KNEE, LEN, PELVIS_EDGE, T_MAT,
  bedPieces, bodyPolys, pieceMap, slatGeom, slatState, xf, type BedPose, type V2, type V3,
} from './backrest';
import {
  MATT_BLEND, blendAt, cellTris, distToPoly, drapeOnGrid, layerFrame, mattressGrid, mattressSkins, polyCentre, skinLayer, type MattressSkin,
} from './mattress';

/**
 * 一整块床垫的守门（Lab 3-1；2026-12-09 作者：「床垫是一整块，不是和底板绑定的状态」）。
 * 卡的是画法的几条性质：放平时就是一块平板；离板缝远的地方跟着自己那块板；整张面连着、设计姿态下不折返；
 * 不抬的那块三角不带床垫，它上面的床垫由两边带起来。
 */
const END: BedPose = { back: GETUP.back, knee: GETUP.knee, tip: GETUP.tip, side: 1 };

function setup(bHip: number, slats: boolean, Z: number = T_MAT) {
  const G = slatGeom(bHip, 6, END, Z);
  const plan = bedPieces(bHip, slats ? G : null);
  const sup = plan.filter((p) => p.carries);
  const [near, far] = mattressSkins(sup.map((p) => p.poly), [blendAt(Z, Z), blendAt(Z === T_MAT ? 0 : T_MAT, Z)]);
  const layer = (st: BedPose, z: number): { S: MattressSkin; P: Float64Array } => {
    const S = z === Z ? near : far;
    const SS = slatState(st, G);
    return { S, P: skinLayer(S, sup.map((p) => layerFrame(pieceMap(p, st, bHip, Z, SS), z, polyCentre(p.poly)))) };
  };
  return { G, plan, sup, near, far, layer };
}
const SLATS = setup(PELVIS_EDGE, true);
const at = (P: Float64Array, v: number): V3 => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
/** 折返的三角形：折前朝上（+z），折后朝下 */
function flipped(S: MattressSkin, P: Float64Array): number {
  let area = 0;
  for (let j = 0; j + 1 < S.ny; j++) {
    for (let i = 0; i + 1 < S.nx; i++) {
      for (const v of cellTris(S, i, j)) {
        const [a, b, c] = v.map((n) => at(P, n));
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        const nz = ux * vy - uy * vx;
        if (nz < 0) area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, nz) / 2;
      }
    }
  }
  return area;
}

describe('一整块床垫', () => {
  it('网格盖满床面，髋线、膝线、骨盆外缘都在格线上', () => {
    const G = mattressGrid();
    expect(G.xs[0]).toBe(-HALF);
    expect(G.xs[G.nx - 1]).toBe(HALF);
    expect(G.ys[0]).toBe(0);
    expect(G.ys[G.ny - 1]).toBe(LEN);
    for (const x of [-PELVIS_EDGE, PELVIS_EDGE]) expect(G.xs).toContain(x);
    for (const y of [HIP, KNEE]) expect(G.ys).toContain(y);
    expect(distToPoly([0, 0], [[-1, -1], [1, -1], [1, 1], [-1, 1]])).toBe(0);
    expect(distToPoly([4, 5], [[-1, -1], [1, -1], [1, 1], [-1, 1]])).toBe(5);
  });

  it('权重非负、每个顶点加起来是 1；不抬的那块三角不在支撑里', () => {
    const { near, far, plan, sup } = SLATS;
    expect(plan.filter((p) => !p.carries).map((p) => p.key)).toEqual(['lip-1']);
    expect(sup.length).toBe(plan.length - 1);
    for (const S of [near, far]) {
      for (let v = 0; v < S.nx * S.ny; v++) {
        let sum = 0;
        expect(S.off[v + 1]).toBeGreaterThan(S.off[v]);
        for (let k = S.off[v]; k < S.off[v + 1]; k++) { expect(S.w[k]).toBeGreaterThan(0); sum += S.w[k]; }
        expect(sum).toBeCloseTo(1, 5);
      }
    }
  });

  it('放平时顶面是 z = 床垫厚的一块平板，底面贴着床板，哪一点都不挪', () => {
    for (const [b, slats] of [[0, false], [PELVIS_EDGE, false], [PELVIS_EDGE, true]] as const) {
      const M = b === PELVIS_EDGE && slats ? SLATS : setup(b, slats);
      for (const z of [T_MAT, 0]) {
        const { S, P } = M.layer({ side: 1 }, z);
        let worst = 0;
        for (let j = 0; j < S.ny; j++) for (let i = 0; i < S.nx; i++) {
          const p = at(P, j * S.nx + i);
          worst = Math.max(worst, Math.abs(p[0] - S.xs[i]), Math.abs(p[1] - S.ys[j]), Math.abs(p[2] - z));
        }
        expect(worst).toBeLessThan(1e-4);
      }
    }
  });

  it('离板缝比过渡带远的地方，床垫就跟着它下面那块板', () => {
    const { layer } = SLATS;
    const { S, P } = layer(END, T_MAT);
    const near = (arr: number[], v: number) => arr.reduce((b, x, i) => (Math.abs(x - v) < Math.abs(arr[b] - v) ? i : b), 0);
    // 远侧侧板中间、近侧侧板中间、小腿板中间：周围 MATT_BLEND 以内只有它自己
    for (const [x, y, piece] of [[-440, 300, 'Pm'], [460, 500, 'Pp'], [0, 1700, 'leg']] as const) {
      const i = near(S.xs, x);
      const j = near(S.ys, y);
      const want = xf([S.xs[i], S.ys[j], T_MAT], piece, END, PELVIS_EDGE, T_MAT);
      const got = at(P, j * S.nx + i);
      for (let k = 0; k < 3; k++) expect(got[k]).toBeCloseTo(want[k], 3);
    }
    expect(MATT_BLEND).toBe(T_MAT / 2);
  });

  it('整张面连着：相邻顶点最多拉开到格距的两倍；设计姿态下顶面不折返', () => {
    for (const [b, slats] of [[0, false], [PELVIS_EDGE, false], [PELVIS_EDGE, true]] as const) {
      for (const Z of [T_MAT, 0]) {
        const M = b === PELVIS_EDGE && slats && Z === T_MAT ? SLATS : setup(b, slats, Z);
        for (const st of [{ knee: 10, back: 0, tip: 0 }, { knee: 10, back: 30, tip: 0 }, { knee: 10, back: 30, tip: 10 }, END]) {
          const { S, P } = M.layer({ ...st, side: 1 }, T_MAT);
          let longest = 0;
          for (let j = 0; j < S.ny; j++) for (let i = 0; i < S.nx; i++) {
            const p = at(P, j * S.nx + i);
            if (i + 1 < S.nx) { const q = at(P, j * S.nx + i + 1); longest = Math.max(longest, Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])); }
            if (j + 1 < S.ny) { const q = at(P, (j + 1) * S.nx + i); longest = Math.max(longest, Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])); }
          }
          expect(longest).toBeLessThan(52);
          // 折返的面积：加板条做到底时，髋线到第一刀那一条面料收成一条线，会有几平方厘米翻过去，别处是 0
          expect(flipped(S, P) / 100).toBeLessThan(6);
        }
      }
    }
  });

  it('那块三角不抬：做到底时它上面的床垫被两边带起来，底面离开这块板 60 mm 以上，顶面接在背板和第一根板条之间', () => {
    const { layer, G } = SLATS;
    const top = layer(END, T_MAT);
    const bot = layer(END, 0);
    const S = top.S;
    const i = 0; // 远侧床边
    const jHip = S.ys.indexOf(HIP);
    const js = S.ys.map((y, j) => (y > HIP + 5 && y < HIP + G.F - 5 ? j : -1)).filter((j) => j >= 0);
    expect(js.length).toBeGreaterThan(1);
    for (const j of js) {
      const board = xf([S.xs[i], S.ys[j], 0], 'seat', END, PELVIS_EDGE, T_MAT); // 三角板的板面
      const b = at(bot.P, j * bot.S.nx + i);
      expect(b[2] - board[2]).toBeGreaterThan(60);
      const t = at(top.P, j * S.nx + i);
      const back = at(top.P, (jHip - 4) * S.nx + i);
      const slat = at(top.P, (js[js.length - 1] + 4) * S.nx + i);
      expect(t[2]).toBeGreaterThan(Math.min(back[2], slat[2]) - 30);
      expect(t[2]).toBeLessThan(Math.max(back[2], slat[2]) + 1);
    }
    // 放平时这一条床垫就贴在三角板上
    const flat = layer({ side: 1 }, 0);
    for (const j of js) expect(Math.abs(at(flat.P, j * flat.S.nx + i)[2])).toBeLessThan(1e-4);
  });

  it('人贴在床垫顶面上：裁开以后面积不变，每一片都落在一个网格三角形里', () => {
    const G = mattressGrid();
    const sq = (p: V2[]) => p.reduce((a, q, k) => { const r = p[(k + 1) % p.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0) / 2;
    // 一个不贴格线的三角形，再加人的头（凸多边形，扇形三角化）
    const head = bodyPolys()[1];
    const tris: [V2, V2, V2][] = [[[-333, 123], [217, 456], [-48, 1777]]];
    for (let k = 1; k + 1 < head.length; k++) tris.push([head[0], head[k], head[k + 1]]);
    const want = tris.reduce((a, t) => a + Math.abs(sq(t)), 0);
    const patches = drapeOnGrid(G, tris);
    let got = 0;
    for (const pt of patches) {
      const V = pt.v.map((n) => [G.xs[n % G.nx], G.ys[Math.floor(n / G.nx)]] as V2);
      const poly = pt.poly.map(([a, b, c]) => {
        expect(Math.min(a, b, c)).toBeGreaterThan(-1e-9);
        expect(a + b + c).toBeCloseTo(1, 9);
        return [a * V[0][0] + b * V[1][0] + c * V[2][0], a * V[0][1] + b * V[1][1] + c * V[2][1]] as V2;
      });
      got += Math.abs(sq(poly));
    }
    expect(got).toBeCloseTo(want, 3);
  });
});
