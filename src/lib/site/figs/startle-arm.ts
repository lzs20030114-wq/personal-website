/**
 * 项目一 · 敲击以后臂的动作（2026-12-07）：由脊线的七个点画出臂的俯视轮廓，生成脚本与页面共用一份。
 * 六节方盒加梢端，每节一个六棱柱（端板的外形取自臂的网格），投影后取凸包；节与节之间是连杆。
 * 每节的朝向 = 前后两点的连线，绕臂的转角沿臂平移（筋膜把扭转压得很小，轮廓与网格的实际投影相差：伸直时 0.1 mm，卷起时 2 mm 左右）。
 * 图面毫米：x = 世界 −x（机器朝右），y = 世界 y（机器的右侧在图的下方）。只用四则与开方，各处算出来逐位相同。
 */
export type P3 = readonly [number, number, number];
export type P2 = [number, number];

/** 每节的长、宽、高 */
const SIZE: ReadonlyArray<P3> = [
  [54.6, 39.4, 35.1],
  [50.1, 35.2, 31.4],
  [46, 31.4, 28],
  [42.1, 27.8, 24.8],
  [38.6, 24.5, 21.9],
  [35.3, 21.5, 19.2],
  [27.4, 19.6, 17.2],
];
/** 端板：不规则六边形，占宽、高的几成 */
const HEX: ReadonlyArray<readonly [number, number]> = [
  [0.5, 0.085],
  [0.305, 0.46],
  [-0.305, 0.46],
  [-0.5, 0.085],
  [-0.18, -0.54],
  [0.18, -0.54],
];

/** 朝梢的那块端板小一点 */
const FAR = 0.92;

const unit = (a: P3): P3 => {
  const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** 把 v 随「u0 转到 u1」的最小转动带过去（两次镜像） */
const carry = (v: P3, u0: P3, u1: P3): P3 => {
  const h = unit([u0[0] + u1[0], u0[1] + u1[1], u0[2] + u1[2]]);
  const a = 2 * dot(v, u0);
  const w: P3 = [v[0] - a * u0[0], v[1] - a * u0[1], v[2] - a * u0[2]];
  const b = 2 * dot(w, h);
  return [w[0] - b * h[0], w[1] - b * h[1], w[2] - b * h[2]];
};

/** 凸包（单调链） */
const hull = (p: P2[]): P2[] => {
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const c = (o: P2, a: P2, b: P2): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (q: P2[]): P2[] => {
    const r: P2[] = [];
    for (const v of q) {
      while (r.length > 1 && c(r[r.length - 2], r[r.length - 1], v) <= 0) r.pop();
      r.push(v);
    }
    r.pop();
    return r;
  };
  return [...half(p), ...half([...p].reverse())];
};

/** spine = 世界坐标的八个点：臂根的固定点 + 六节与梢端的中心。cells 由根到梢 */
export function armShape(spine: ReadonlyArray<P3>): { cells: P2[][]; rod: P2[] } {
  let u0: P3 = [-1, 0, 0];
  let y: P3 = [0, 1, 0];
  let z: P3 = [0, 0, 1];
  const rod: P2[] = [[-spine[0][0], spine[0][1]]];
  const cells = SIZE.map(([L, W, H], i) => {
    const o = spine[i + 1];
    const u = unit(sub(spine[Math.min(7, i + 2)], spine[i]));
    y = carry(y, u0, u);
    z = carry(z, u0, u);
    u0 = u;
    rod.push([-o[0], o[1]]);
    const pts: P2[] = [];
    for (const [a, k] of [[-L / 2, 1], [L / 2, FAR]])
      for (const [p, q] of HEX) pts.push([-(o[0] + u[0] * a + (y[0] * p * W + z[0] * q * H) * k), o[1] + u[1] * a + (y[1] * p * W + z[1] * q * H) * k]);
    return hull(pts);
  });
  return { cells, rod };
}

const r1 = (v: number): number => Math.round(v * 10) / 10;
/** 折线 → 路径，坐标留一位小数 */
export const pathD = (pts: ReadonlyArray<P2>, close = false): string => {
  let s = '';
  pts.forEach((p, i) => (s += `${i ? 'L' : 'M'}${r1(p[0])} ${r1(p[1])}`));
  return close ? `${s}Z` : s;
};
