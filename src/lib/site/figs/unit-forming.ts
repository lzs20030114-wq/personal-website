/**
 * 项目二 · 布带单元怎样成形：BandFold、RingForm、RoundSquare 三张图共用的几何（2026-12-07），纯数学，不带引擎。
 *
 * 起止的尺寸是引擎实测（unit-forming.json，由 scripts/case-draw/unit-forming.mjs 生成），中间过程是示意：
 * 布长不变，芯缩短多少，布带就多出多少，鼓成一瓣（|x/R|^p + |y/(m/2)|^p = 1），口越收越窄，形由圆到方，最后扣成台。
 * 做法与作者看过的成形过程图（scripts/unit-forming/draft.mjs 的 idealOf）相同，只是一条布带直接由芯的长度给出，
 * 并且往前接到布带完全拉直的那一刻（芯与布带等长）。
 *
 * 单位米。一条布带：x = 离自己站位多远（向外为正），y = 离单元下端多高。三档：0 四边中部 · 1 紧挨四角 · 2 四角。
 */
import D from './unit-forming.json';

export type Pt = [number, number];
/** 实测常数 */
export const UF = D;

const H = D.thick;
const R1 = D.reach[2];
/** 方台的半边长：由四角那档布带的实测长度定 */
export const HALF = (D.ring + R1) / Math.SQRT2;
/** 折成台面、端面、台底的那段布；其余贴着芯；台底以下那截占贴芯布的几成；单元刚降到位时这一瓣的口宽 */
const LOBE = 2 * R1 + H;
const FLAT = D.band - LOBE;
const LOW = (D.top - H) / (D.core1 - H);
const M0 = D.core0 - FLAT;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** 二十条布带：方位角（弧度，0 = 图右，每 18° 一条，四条正对四个角）与档 */
export const BANDS = Array.from({ length: 20 }, (_, i) => {
  const q = (9 + 18 * i) % 90;
  const off = Math.min(q, 90 - q);
  return { a: ((9 + 18 * i) * Math.PI) / 180, tier: off < 18 ? 0 : off < 36 ? 1 : 2 };
});
/** 剖面切在两条布带正中间，离最近的布带 9° */
export const CUT = Math.cos(Math.PI / 20);

const N = 24;
/** 一瓣的上半条（从上根到最外），y 相对瓣心 */
function quarter(R: number, m: number, p: number): Pt[] {
  const e = 2 / p;
  const q: Pt[] = [[0, m / 2]];
  for (let k = 1; k < N; k++) {
    const t = (k / N) * (Math.PI / 2);
    q.push([R * Math.pow(Math.sin(t), e), (m / 2) * Math.pow(Math.cos(t), e)]);
  }
  q.push([R, 0]);
  return q;
}
const lengthOf = (q: readonly Pt[]) => {
  let s = 0;
  for (let i = 1; i < q.length; i++) s += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
  return s;
};
/** 口宽 m、布长 L 时这一瓣伸出多远 */
function reachFor(m: number, p: number, L: number): number {
  let lo = 0;
  let hi = L / 2;
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2;
    if (2 * lengthOf(quarter(mid, m, p)) < L) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** 口宽与形状只由芯的长度定，三档相同 */
function mouth(core: number) {
  const m = Math.max(H, core - FLAT);
  const g = clamp01((M0 - m) / (M0 - H));
  return { m, p: 2 * Math.pow(20, g * g), yd: LOW * (core - m) };
}

/**
 * 俯视的外轮廓在方位角 a 处离芯多远：半边长 h，角点的半径是 h 的 q 倍（1 = 圆，√2 = 方），|x|^n + |y|^n = h^n。
 * 取法同实验 2-7「由圆到方」（skin-square 的 squareMorphExp）。
 */
function rimAt(h: number, q: number, a: number): number {
  const c = Math.abs(Math.cos(a));
  const s = Math.abs(Math.sin(a));
  const n = q >= Math.SQRT2 ? Infinity : 1 / Math.max(1e-9, 0.5 - Math.log2(Math.max(1, q)));
  return h / (Math.max(c, s) * Math.pow(1 + Math.pow(Math.min(c, s) / Math.max(c, s), n), 1 / n));
}

/** 成形途中的半边长：先和角点一起往外走（圆），到了方台的边就不再往外，角点接着往外推 */
function sideAt(corner: number): number {
  const f = (x: number) => x / Math.pow(1 + Math.pow(x, 8), 1 / 8);
  return Math.min(corner, (HALF * f(corner / HALF)) / f(Math.SQRT2));
}

/** 芯的长度为 core 时，某一档的布带伸出多远 */
export function reachAt(core: number, tier: number): number {
  const { m, p } = mouth(core);
  const corner = Math.min(R1, reachFor(m, p, LOBE));
  if (tier === 2) return corner;
  const h = sideAt(D.ring + corner);
  return rimAt(h, (D.ring + corner) / h, ((tier ? 27 : 9) * Math.PI) / 180) - D.ring;
}

export interface Band {
  core: number;
  /** 伸出多远、瓣的上根与下根的高度 */
  R: number;
  ya: number;
  yd: number;
  /** 扣上了没有 */
  locked: boolean;
  /** 整条布带：上端 → 下端 */
  line: Pt[];
  /** 布上的三段：台面 · 端面 · 台底 */
  top: Pt[];
  end: Pt[];
  bottom: Pt[];
  /** 十对扣子，由靠芯到靠外：[上面那颗, 下面那颗] */
  pairs: [Pt, Pt][];
}

/** 芯的长度为 core 时的一条布带 */
export function bandAt(core: number, tier = 2): Band {
  const { m, p, yd } = mouth(core);
  const R = reachAt(core, tier);
  const ym = yd + m / 2;
  const up = quarter(R, m, p);
  const pts: Pt[] = [...up, ...up.slice(0, -1).reverse().map(([x, y]): Pt => [x, -y])].map(([x, y]): Pt => [x, ym + y]);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = cum[cum.length - 1];
  const at = (s: number): Pt => {
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const f = clamp01((s - cum[i - 1]) / Math.max(1e-12, cum[i] - cum[i - 1]));
    return [lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f)];
  };
  /** 布上从 s0 到 s1 的一截（端点精确，中间取原折线的点） */
  const cut = (s0: number, s1: number): Pt[] => [at(s0), ...pts.filter((_, i) => cum[i] > s0 + 1e-6 && cum[i] < s1 - 1e-6), at(s1)];
  const face = (total - H) / 2;
  return {
    core,
    R,
    ya: yd + m,
    yd,
    locked: m <= H + 1e-9,
    line: [[0, core], ...pts, [0, 0]],
    top: cut(0, face),
    end: cut(face, total - face),
    bottom: cut(total - face, total),
    pairs: D.seats[tier].map((s) => {
      const t = (s * face) / D.reach[tier];
      return [at(t), at(total - t)] as [Pt, Pt];
    }),
  };
}

/** 俯视：二十条布带各伸出 reach[i]，外轮廓 = 相邻两条布带端点的连线（布在平面里是直的） */
export function planOf(reach: readonly number[]): { rim: Pt[]; strips: Pt[][] } {
  const w = D.bandW / 2;
  const r = reach.map((v) => D.ring + v);
  const at = (i: number, rad: number, off: number): Pt => {
    const { a } = BANDS[i];
    return [rad * Math.cos(a) - off * Math.sin(a), rad * Math.sin(a) + off * Math.cos(a)];
  };
  const step = Math.PI / 10;
  /** 布带端头顺着外轮廓斜切：边线与到邻带的连线相交在哪个半径 */
  const side = (i: number, j: number) => r[i] + (w / (r[j] * Math.sin(step))) * (r[j] * Math.cos(step) - r[i]);
  return {
    rim: r.map((v, i) => at(i, v, 0)),
    strips: r.map((v, i) => [at(i, D.ring, -w), at(i, side(i, (i + 19) % 20), -w), at(i, v, 0), at(i, side(i, (i + 1) % 20), w), at(i, D.ring, w)]),
  };
}

/** 由圆到方（u = 0 圆，1 方）：二十条布带各伸出多远。半边长不变，四角的半径按 u 匀速往外推；引擎折得出的长度离它最多差 4 mm（生成脚本里核对） */
export const roundToSquare = (u: number): number[] => BANDS.map(({ a }) => rimAt(HALF, 1 + u * (Math.SQRT2 - 1), a) - D.ring);

/** 折线 → SVG 路径；to 把米换成像素 */
export function pathOf(pts: readonly Pt[], to: (p: Pt) => Pt, close = false): string {
  return pts.map((p, i) => { const q = to(p); return `${i ? 'L' : 'M'}${+q[0].toFixed(1)} ${+q[1].toFixed(1)}`; }).join('') + (close ? 'Z' : '');
}
