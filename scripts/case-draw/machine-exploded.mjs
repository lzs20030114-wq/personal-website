// 项目一「整机分解」：正面与侧面两张正投影线稿，同一组零件在两张图里移开同样的高度，左右同高。
//   node scripts/case-draw/machine-exploded.mjs
// 写出 public/work/reincarnation-machine/draw/machine-exploded.svg（只有线）与 src/lib/site/figs/machine-exploded.json（版面与标注落点）。
// 构件名、引线与中心线由 components/site/case/figs/MachineExploded.tsx 叠上去（中英两份）。
// 曲柄与连杆不画：实物 8 月改成了齿轮齿条（网页整机模型仍是曲柄版）。
// 模型里没有的件画成虚线，尺寸与位置照 scripts/handover/proxies.py 与 build_doc.py：四台 NEMA17、带轮、旋转台、齿轮（m = 1）与齿条。
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drawLines, pathOf } from './lines.mjs';
import { close, machineParts, root } from './machine-parts.mjs';

const raw = machineParts(0);
await close();

// —— 简单实体（示意件用）
const box = (lo, hi) => {
  const [x0, y0, z0] = lo, [x1, y1, z1] = hi;
  return { pos: [x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1], idx: [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7] };
};
/** 圆柱：轴向 a（0 x · 1 y · 2 z），从 c 起长 len */
const cyl = (c, a, r, len, n = 64) => {
  const b = (a + 1) % 3, d = (a + 2) % 3, pos = [], idx = [];
  for (const s of [0, len]) for (let i = 0; i < n; i++) { const p = [...c]; p[a] += s; p[b] += r * Math.cos((i / n) * 2 * Math.PI); p[d] += r * Math.sin((i / n) * 2 * Math.PI); pos.push(...p); }
  for (const s of [0, len]) { const p = [...c]; p[a] += s; pos.push(...p); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(i, j, n + j, i, n + j, n + i, 2 * n, j, i, 2 * n + 1, n + i, n + j); }
  return { pos, idx };
};
/** NEMA17 机身：端面中心 f，朝 dir（±1）沿轴 a 伸出 len */
const nema = (f, a, dir, len = 48) => {
  const lo = f.map((v) => v - 21.15), hi = f.map((v) => v + 21.15);
  lo[a] = Math.min(f[a], f[a] + dir * len); hi[a] = Math.max(f[a], f[a] + dir * len);
  return box(lo, hi);
};

// —— 网格按实体拆开：共边的三角算一件，三件以上共用的边是零件之间的接触线，不跨过去
function solids(p) {
  const n = p.idx.length / 3, par = Int32Array.from({ length: n }, (_, i) => i), e = new Map();
  const top = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
    const a = p.idx[t * 3 + k], b = p.idx[t * 3 + ((k + 1) % 3)], key = Math.min(a, b) * 4194304 + Math.max(a, b);
    if (!e.has(key)) e.set(key, []);
    e.get(key).push(t);
  }
  for (const l of e.values()) if (l.length === 2) par[top(l[1])] = top(l[0]);
  const m = new Map();
  for (let t = 0; t < n; t++) { const r = top(t); if (!m.has(r)) m.set(r, []); m.get(r).push(p.idx[t * 3], p.idx[t * 3 + 1], p.idx[t * 3 + 2]); }
  return [...m.values()].map((idx) => {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const i of idx) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p.pos[i * 3 + a]); hi[a] = Math.max(hi[a], p.pos[i * 3 + a]); }
    return { idx, lo, hi };
  });
}

// —— 分组。kind：body 实体 · ring 呼吸环 · sk 示意件 · so 示意件只画外形 · sm 小的示意件（短虚线，只画外形）；only = 只在这张图里画
const G = { ring: [], rail: [], drive: [], chassis: [], arm: [], feeler: [], motor: [], cage: [], table: [], base: [] };
const add = (g, kind, m, only) => G[g].push({ id: g, kind, pos: Float64Array.from(m.pos), idx: m.idx, only });
for (const p of raw) {
  if (p.kind === 'ring') add('ring', 'ring', p);
  else if (p.kind === 'feeler') add('feeler', 'body', p);
  else if (p.kind === 'arm' || p.kind === 'mount') add('arm', 'body', p, /^arm_(c[1-5]|j)/.test(p.id) ? 'side' : undefined); // 正面只看得到一圈套一圈的六边形，留头尾两节
  else if (p.kind === 'frame') {
    const rest = [];
    for (const s of solids(p)) if (s.hi[2] > 50) add('rail', 'body', { pos: p.pos, idx: s.idx }); else rest.push(...s.idx);
    add('chassis', 'body', { pos: p.pos, idx: rest });
  } else if (p.kind === 'base') {
    // ⌀60 × 45 的圆柱是旋转台占位，换成实物外形；−100 以上是支架，以下是底座
    for (const s of solids(p)) if (!(s.lo[2] < -144 && s.hi[2] > -101)) add(s.lo[2] > -101 ? 'cage' : 'base', 'body', { pos: p.pos, idx: s.idx });
  } else if (p.kind === 'shaft') for (const s of solids(p)) if (s.lo[2] < -60) add('motor', 'body', { pos: p.pos, idx: s.idx });
}
add('drive', 'body', cyl([-178, 0, 0], 0, 3, 370, 24)); // 中间轴 ⌀6 × 370
// 齿轮与齿条：每道环一个齿轮，上下两根齿条各接一只内侧拱脚（布置为示意）。正面只画最前一组，后面的与它重合
const TEETH = [32, 33, 32, 29, 25], FOOT = [157.1, 161.6, 147.6, 147.9, 127.5];
TEETH.forEach((z, i) => {
  const x = -174 + 85 * i, r = z / 2;
  const set = [cyl([x, 0, 0], 0, r, 8), ...[1, -1].map((s) => box([x, Math.min(s * FOOT[i], -s * 18), s > 0 ? r : -r - 5], [x + 8, Math.max(s * FOOT[i], -s * 18), s > 0 ? r + 5 : -r]))];
  for (const m of set) { add('drive', 'sm', m, 'side'); if (!i) add('drive', 'sk', m, 'front'); }
});
add('drive', 'sm', cyl([116.5, 0, 0], 0, 19.5, 8), 'side'); // 60 齿带轮
add('motor', 'sk', nema([127.4, -53.8, -54], 0, 1));
add('motor', 'sk', cyl([115.5, -53.8, -54], 0, 8, 8));
for (const [f, a, d] of [[[-122.5, 167.6, -53.8], 1, 1], [[-122.5, 50.5, -53.8], 1, -1], [[-74.8, 109, -75.5], 2, -1]]) add('arm', 'sk', nema(f, a, d));
for (const m of [box([-23.3, -30.3, -145], [68.7, 37.2, -104]), cyl([7, -0.2, -104], 2, 30, 4), box([68.7, -10.5, -137.5], [80.7, 17.5, -109.5]), nema([80.7, 3.5, -123.5], 0, 1, 43)]) add('table', 'so', m);

// —— 移开的距离（mm）：导轨不动，环往上，其余逐组往下
const span = (g) => { let lo = Infinity, hi = -Infinity; for (const p of G[g]) for (const i of p.idx) { lo = Math.min(lo, p.pos[i * 3 + 2]); hi = Math.max(hi, p.pos[i * 3 + 2]); } return [lo, hi]; };
const off = { rail: 0, ring: span('rail')[1] + 6 - span('ring')[0] };
let y = span('rail')[0];
for (const [gs, gap] of [[['drive'], 20], [['chassis'], 20], [['arm', 'feeler', 'motor'], 16], [['cage'], 18], [['table'], 16], [['base'], 12]]) {
  for (const g of gs) off[g] = y - gap - span(g)[1];
  y = Math.min(...gs.map((g) => span(g)[0] + off[g]));
}
const ARM_OUT = 22; // 臂沿自己的轴再抽出一点，不与触须叠在一起
const parts = Object.entries(G).flatMap(([g, l]) => l.map((p) => { const pos = Float64Array.from(p.pos); for (let i = 0; i < pos.length; i += 3) { pos[i + 2] += off[g]; if (g === 'arm') pos[i] -= ARM_OUT; } return { ...p, pos }; }));

// —— 画
const CSS = 'path{fill:none;stroke:#f0f1e1;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}.o{stroke-width:1.35}.s{stroke-width:.8;stroke-opacity:.8}.f{stroke-width:.5;stroke-opacity:.42}.r{stroke:#7cc293;stroke-opacity:1}.f.r{stroke-opacity:.6}.k{stroke-width:.9;stroke-dasharray:4 3;stroke-opacity:.85;stroke-linecap:butt}.q{stroke-width:.9;stroke-dasharray:2.4 1.9;stroke-opacity:.85;stroke-linecap:butt}';
const CLS = { sil: 'o', out: 's', in: 'f' };
const draw = (name, right) => {
  const r = drawLines(parts.filter((p) => !p.only || p.only === name), { right, up: [0, 0, 1] }, { minLen: 1.6, minInner: 4, tol: 0.16 });
  const [x0, , , y1] = r.box;
  let g = '';
  for (const c of ['in', 'out', 'sil']) for (const kind of ['body', 'ring', 'sk', 'so', 'sm']) {
    if ((kind === 'sk' && c === 'in') || ((kind === 'so' || kind === 'sm') && c !== 'sil')) continue;
    const d = pathOf(r.lines.filter((l) => l.cls === c && l.kind === kind), -x0, y1, 1);
    if (d) g += `<path class="${kind === 'sm' ? 'q' : kind[0] === 's' ? 'k' : CLS[c]}${kind === 'ring' ? ' r' : ''}" d="${d}"/>`;
  }
  console.log(name, r.box.map((q) => q.toFixed(0)).join(' '), (g.length / 1024).toFixed(0) + ' KB');
  return { ...r, g };
};
const front = draw('front', [0, -1, 0]);
const side = draw('side', [1, 0, 0]);

// —— 版面（像素，1072 宽）：正面在左，侧面在右，臂伸进中间写名字的一栏
const W = 1072, M = 34, TOP = 34, k = 0.745;
const top = side.box[3], H = Math.ceil((top - side.box[1]) * k + TOP + M);
front.x = M;
side.x = W - M - (side.box[2] - side.box[0]) * k;
const Y = (z) => TOP + (top - z) * k;
const X = (v, h) => v.x + (h - v.box[0]) * k; // h = 图面上的横坐标（mm）
const r1 = (v) => +v.toFixed(1);
/** 在高度 z 处从一侧往里找第一处有件的地方 */
const edge = (v, z, dir) => {
  const row = Math.floor((z - v.box[1] + v.PAD) * v.scale);
  for (let i = 0; i < v.W; i++) { const c = dir > 0 ? i : v.W - 1 - i; if (v.ids[row * v.W + c] >= 0) return r1(X(v, c / v.scale - v.PAD + v.box[0])); }
  return null;
};
/** 中心线只画在两组件之间：左右 5 mm 内有件的一段不画，环的高度里只留拱下面那一段空当，支架里面不画 */
const gaps = (v, h) => {
  const c = Math.floor((h - v.box[0] + v.PAD) * v.scale), w = Math.round(5 * v.scale), ringLo = span('ring')[0] + off.ring, cage = span('cage').map((q) => q + off.cage), out = [];
  let a = null;
  for (let row = v.H - 1; row >= 0; row--) {
    const z = row / v.scale - v.PAD + v.box[1];
    let empty = true;
    for (let i = -w; i <= w && empty; i++) empty = v.ids[row * v.W + c + i] < 0;
    if (empty && a === null) a = z;
    if ((!empty || row === 0) && a !== null) { if ((a - z) * k > 6 && z <= ringLo + 1 && row && !(a < cage[1] - 1 && a > cage[0] + 1)) out.push([r1(Y(a) + 2.5), r1(Y(z) - 2.5)]); a = null; }
  }
  return { x: r1(X(v, h)), seg: out };
};
// 每一行：[图上高度, 左边引线落在正面图的哪里, 右边落在侧面图的哪里]
const ROWS = { ring: ['ring', 62], guide: ['rail', 100], foot: ['rail', 0], drive: ['drive', 0], chassis: ['chassis', -15], arm: ['arm', -97], feeler: ['feeler', -132], cage: ['cage', -58], table: ['table', -126], base: ['base', -150] };
const rows = Object.fromEntries(Object.entries(ROWS).map(([n, [g, z]]) => [n, [r1(Y(z + off[g])), edge(front, z + off[g], -1), edge(side, z + off[g], 1)]]));

const dir = join(root, 'public/work/reincarnation-machine/draw');
mkdirSync(dir, { recursive: true });
const at = (v) => `<g transform="translate(${v.x.toFixed(2)} ${TOP}) scale(${k})">${v.g}</g>`;
writeFileSync(join(dir, 'machine-exploded.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><style>${CSS}</style>${at(front)}${at(side)}</svg>\n`);
// cx = 名字那一栏的中线（两张图的底座之间）；motor = 中间轴电机的中线
const data = { W, H, cx: r1((rows.base[1] + rows.base[2]) / 2), rows, axis: [gaps(front, 0), gaps(side, 7)], motor: r1(X(side, 144)) };
writeFileSync(join(root, 'src/lib/site/figs/machine-exploded.json'), JSON.stringify(data, null, 1) + '\n');
console.log(JSON.stringify(data));
