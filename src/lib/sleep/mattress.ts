import { HALF, HIP, KNEE, LEN, PELVIS_EDGE, T_MAT, clipPoly, type V2, type V3 } from './backrest';

/**
 * 项目三 · 一整块床垫怎么铺在分块的床板上（纯函数，零 DOM；Lab 3-1 用）。
 *
 * 2026-12-09 作者：「床垫是一整块，不是现在这种和底板绑定的状态」。此前台架把床垫按床板的块切开，
 * 每块跟着自己那块板做刚体运动，所以座板远侧那块不抬的三角上面，床垫也跟着留在下面，读成「有一段没起来」。
 *
 * 画法（示意，不算泡沫受力）：
 * - 床垫是一张连续的面。面上每一点跟着它下面那块板走；离板缝 MATT_BLEND（半个床垫厚）以内，
 *   在两边的板之间过渡（以这一点为圆心画个圆，圆里每块板占多少面积就按多少跟它走），
 *   所以折处是圆的，板条的台阶抹成坡。
 *   取半个床垫厚的依据：比床垫厚度小的起伏会被泡沫抹平（reports/背板分割与重心唤醒研究.md）。
 * - 不带床垫的板不算在内（座板远侧髋线到第一刀之间那块三角，设计稿 §13.3：不抬）。
 *   它上面的床垫由旁边的板带过去，床垫底面在这里离开床板。
 * - 顶面（z = T_MAT）与底面（z = 0）各算一遍。转轴所在的那一层，各块板在折线上本来就对得上，过渡带取半个床垫厚；
 *   另一层离转轴一个床垫厚，折处要被挤短或拉长一百多毫米，过渡带加上这段距离（blendAt）——
 *   太窄的话这一层的面会折返到自己上面去。权重只跟平面位置有关，和姿态无关，每种宽度算一次。
 *
 * 没算的：泡沫哪里被压、哪里被拉；床垫在床板上滑不滑；多出来的面料鼓到哪里去（设计稿 §13.2 的 76 mm
 * 在这里画成那一条面料收窄成一条线）。
 */

/** 板缝两边各多宽以内过渡（转轴所在的那一层） */
export const MATT_BLEND = T_MAT / 2;
/** 高 z 的那一层的过渡带：离转轴那一层越远越宽 */
export const blendAt = (z: number, zAxis: number): number => MATT_BLEND + Math.abs(z - zAxis);
/** 网格格距（毫米，约数：髋线、膝线、骨盆外缘都落在格线上） */
export const MATT_CELL = 25;

export interface MattressGrid {
  xs: number[];
  ys: number[];
  nx: number;
  ny: number;
}

/** 床垫平面上的网格：顶点号 = j · nx + i（i 沿 x，j 沿 y） */
export function mattressGrid(cell: number = MATT_CELL): MattressGrid {
  const lines = (stops: number[]): number[] => {
    const out = [stops[0]];
    for (let s = 0; s + 1 < stops.length; s++) {
      const n = Math.max(1, Math.round((stops[s + 1] - stops[s]) / cell));
      for (let k = 1; k <= n; k++) out.push(stops[s] + ((stops[s + 1] - stops[s]) * k) / n);
    }
    return out;
  };
  const xs = lines([-HALF, -PELVIS_EDGE, PELVIS_EDGE, HALF]);
  const ys = lines([0, HIP, KNEE, LEN]);
  return { xs, ys, nx: xs.length, ny: ys.length };
}

/** 一格切成的两个三角形（顶点号）；铺人的时候用同一种切法，人才贴得住面 */
export function cellTris(G: MattressGrid, i: number, j: number): [[number, number, number], [number, number, number]] {
  const a = j * G.nx + i;
  const b = a + 1;
  const c = a + G.nx + 1;
  const d = a + G.nx;
  return [[a, b, c], [a, c, d]];
}

/** 点到多边形的距离，在里面或边上为 0 */
export function distToPoly(p: V2, poly: V2[]): number {
  let inside = false;
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j];
    const b = poly[i];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < a[0] + ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1])) inside = !inside;
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const l2 = ex * ex + ey * ey;
    const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / l2)) : 0;
    const d = Math.hypot(p[0] - a[0] - ex * t, p[1] - a[1] - ey * t);
    if (d < best) best = d;
  }
  return inside ? 0 : best;
}

export interface MattressSkin extends MattressGrid {
  /** 第 v 个顶点的（支撑号, 权重）在 idx / w 里从 off[v] 到 off[v + 1] */
  off: Int32Array;
  idx: Uint16Array;
  w: Float32Array;
}

/** 算权重时把床面分成多细的小格（毫米） */
const RASTER = 10;

/**
 * 每个网格顶点跟着哪几块板、各占多少。supports = 带着床垫的各块板的平面轮廓；blends 里每个宽度出一套。
 *
 * 以这一点为圆心、blend 为半径画一个圆，圆里每块板占多少面积，就按多少跟它走（离圆心近的算得重些：1 − r²/blend²）。
 * 按面积算，结果和板切成几块无关——按「离每块板多远」算的话，板条切得越细，它们加起来对旁边的影响越大。
 * 圆里不带床垫的那部分（不抬的三角、床外）不算。圆里一块板都没有的点（不该出现）跟最近的那块。
 */
export function mattressSkins(supports: V2[][], blends: number[], cell: number = MATT_CELL): MattressSkin[] {
  const G = mattressGrid(cell);
  // 床面按 RASTER 分成小格，每格记它的中心落在哪块板上（−1 = 不带床垫）
  const rx = Math.round((2 * HALF) / RASTER);
  const ry = Math.round(LEN / RASTER);
  const lab = new Int16Array(rx * ry).fill(-1);
  supports.forEach((poly, sIdx) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const i0 = Math.max(0, Math.floor((x0 + HALF) / RASTER));
    const i1 = Math.min(rx - 1, Math.ceil((x1 + HALF) / RASTER));
    const j0 = Math.max(0, Math.floor(y0 / RASTER));
    const j1 = Math.min(ry - 1, Math.ceil(y1 / RASTER));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        if (lab[j * rx + i] >= 0) continue;
        if (distToPoly([-HALF + (i + 0.5) * RASTER, (j + 0.5) * RASTER], poly) === 0) lab[j * rx + i] = sIdx;
      }
    }
  });
  const acc = new Float64Array(supports.length);
  return blends.map((blend) => {
    const step = blend > 200 ? 2 : 1; // 圆大了隔一格取一个样，样本数差不多
    const off = new Int32Array(G.nx * G.ny + 1);
    const idx: number[] = [];
    const w: number[] = [];
    for (let j = 0; j < G.ny; j++) {
      for (let i = 0; i < G.nx; i++) {
        const px = G.xs[i];
        const py = G.ys[j];
        const touched: number[] = [];
        let sum = 0;
        const a0 = Math.max(0, Math.floor((px - blend + HALF) / RASTER));
        const a1 = Math.min(rx - 1, Math.ceil((px + blend + HALF) / RASTER));
        const b0 = Math.max(0, Math.floor((py - blend) / RASTER));
        const b1 = Math.min(ry - 1, Math.ceil((py + blend) / RASTER));
        for (let b = b0 - (b0 % step); b <= b1; b += step) {
          if (b < 0) continue;
          const dy = (b + 0.5) * RASTER - py;
          for (let a = a0 - (a0 % step); a <= a1; a += step) {
            if (a < 0) continue;
            const sIdx = lab[b * rx + a];
            if (sIdx < 0) continue;
            const dx = -HALF + (a + 0.5) * RASTER - px;
            const k = 1 - (dx * dx + dy * dy) / (blend * blend);
            if (k <= 0) continue;
            if (acc[sIdx] === 0) touched.push(sIdx);
            acc[sIdx] += k;
            sum += k;
          }
        }
        if (!(sum > 0)) {
          let near = 0;
          let nearD = Infinity;
          for (let q = 0; q < supports.length; q++) { const d = distToPoly([px, py], supports[q]); if (d < nearD) { nearD = d; near = q; } }
          idx.push(near);
          w.push(1);
        } else {
          let kept = 0;
          const at = idx.length;
          for (const q of touched) {
            const v = acc[q] / sum;
            acc[q] = 0;
            if (v < 1e-4) continue;
            idx.push(q);
            w.push(v);
            kept += v;
          }
          for (let k = at; k < w.length; k++) w[k] /= kept;
        }
        off[j * G.nx + i + 1] = idx.length;
      }
    }
    return { ...G, off, idx: Uint16Array.from(idx), w: Float32Array.from(w) };
  });
}

/** 只要一套宽度时的简写 */
export const mattressSkin = (supports: V2[][], blend: number = MATT_BLEND, cell: number = MATT_CELL): MattressSkin => mattressSkins(supports, [blend], cell)[0];

/**
 * 一块板在某一层（z 固定）上的仿射框：[o, ex, ey]，这一层上的点 (x, y) 去到 o + x·ex + y·ey。
 * 各块板都是刚体；小腿板顶面那一层 legXf 另有一段过渡，但在它自己的范围里对固定的 z 仍是 (x, y) 的一次式——
 * 所以框要在这块板自己的范围里量：ref = 板上的一点（取轮廓各角的平均）。
 */
export function layerFrame(f: (p: V3) => V3, z: number, ref: V2 = [0, 0]): number[] {
  const c = f([ref[0], ref[1], z]);
  const a = f([ref[0] + 1, ref[1], z]);
  const b = f([ref[0], ref[1] + 1, z]);
  const ex = [a[0] - c[0], a[1] - c[1], a[2] - c[2]];
  const ey = [b[0] - c[0], b[1] - c[1], b[2] - c[2]];
  return [
    c[0] - ref[0] * ex[0] - ref[1] * ey[0], c[1] - ref[0] * ex[1] - ref[1] * ey[1], c[2] - ref[0] * ex[2] - ref[1] * ey[2],
    ex[0], ex[1], ex[2], ey[0], ey[1], ey[2],
  ];
}

/** 一块板轮廓各角的平均（凸多边形，落在板里） */
export const polyCentre = (poly: V2[]): V2 => [poly.reduce((a, q) => a + q[0], 0) / poly.length, poly.reduce((a, q) => a + q[1], 0) / poly.length];

/** 这一层上全部网格顶点的位置（每个顶点 3 个数）。frames 与 mattressSkin 的 supports 一一对应 */
export function skinLayer(S: MattressSkin, frames: number[][], out: Float64Array = new Float64Array(S.nx * S.ny * 3)): Float64Array {
  for (let j = 0; j < S.ny; j++) {
    const y = S.ys[j];
    for (let i = 0; i < S.nx; i++) {
      const x = S.xs[i];
      const v = j * S.nx + i;
      let px = 0, py = 0, pz = 0;
      for (let k = S.off[v]; k < S.off[v + 1]; k++) {
        const F = frames[S.idx[k]];
        const wk = S.w[k];
        px += wk * (F[0] + x * F[3] + y * F[6]);
        py += wk * (F[1] + x * F[4] + y * F[7]);
        pz += wk * (F[2] + x * F[5] + y * F[8]);
      }
      out[v * 3] = px;
      out[v * 3 + 1] = py;
      out[v * 3 + 2] = pz;
    }
  }
  return out;
}

/** 贴在床垫顶面上的一小片：落在网格的哪个三角形里，各角用这个三角形三个顶点的重心坐标写 */
export interface SurfacePatch {
  v: [number, number, number];
  poly: [number, number, number][];
}

/** 把平面上的一组三角形（人的轮廓）按网格的三角形裁开，裁出来的每一片都贴在一个网格三角形上 */
export function drapeOnGrid(G: MattressGrid, tris: [V2, V2, V2][]): SurfacePatch[] {
  const out: SurfacePatch[] = [];
  const lo = (arr: number[], v: number) => { let i = 0; while (i + 2 < arr.length && arr[i + 1] <= v) i++; return i; };
  const hi = (arr: number[], v: number) => { let i = arr.length - 2; while (i > 0 && arr[i] >= v) i--; return i; };
  for (const t of tris) {
    const x0 = Math.min(t[0][0], t[1][0], t[2][0]);
    const x1 = Math.max(t[0][0], t[1][0], t[2][0]);
    const y0 = Math.min(t[0][1], t[1][1], t[2][1]);
    const y1 = Math.max(t[0][1], t[1][1], t[2][1]);
    for (let j = lo(G.ys, y0); j <= hi(G.ys, y1); j++) {
      for (let i = lo(G.xs, x0); i <= hi(G.xs, x1); i++) {
        for (const v of cellTris(G, i, j)) {
          const P = v.map((n) => [G.xs[n % G.nx], G.ys[Math.floor(n / G.nx)]] as V2);
          const q = clipPoly(t, P);
          if (q.length < 3) continue;
          let area = 0;
          for (let k = 0; k < q.length; k++) { const a = q[k]; const b = q[(k + 1) % q.length]; area += a[0] * b[1] - b[0] * a[1]; }
          if (Math.abs(area) < 1e-3) continue;
          const [A, B, C] = P;
          const det = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
          out.push({
            v,
            poly: q.map(([x, y]) => {
              const wb = ((x - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y - A[1])) / det;
              const wc = ((B[0] - A[0]) * (y - A[1]) - (x - A[0]) * (B[1] - A[1])) / det;
              return [1 - wb - wc, wb, wc] as [number, number, number];
            }),
          });
        }
      }
    }
  }
  return out;
}
