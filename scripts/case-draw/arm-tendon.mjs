// 项目一「臂里的鱼线」：整条臂的侧面、两节的纵剖面（×3）、一节的端面（×3），三张图共用一条轴线方向，剖面与端面同高。
//   node scripts/case-draw/arm-tendon.mjs
// 写出 public/work/reincarnation-machine/draw/arm-tendon.svg（臂的线）与 src/lib/site/figs/arm-tendon.json（鱼线走法与标注落点）。
// 鱼线、箭头与构件名由 components/site/case/figs/ArmTendon.tsx 叠上去（中英两份）。
// 形体取站上臂的网格（与 815.3dm 同一份）；剖面是网格在臂轴竖直面上的真剖切；弯曲的形状是实验 1-3 的求解器收紧上面那根线的结果。
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drawLines, pathOf } from './lines.mjs';
import { close, machineParts, mods, root } from './machine-parts.mjs';

const { T3, TR, ARM } = mods;
const AY = 108.99, AZ = -46.78, RX = -162.27; // 臂轴的 y、z；臂上的位置 s = RX − x（从根部量起）
// 一根鱼线（上面那根）的走法：[s, 离轴高度]。scripts/handover/extract_815.py 的 arm_route 逐件量出
const PLATES = [[23.11, 11.53], [70.67, 10.86], [97.27, 10.31], [140.92, 9.71], [166, 9.19], [206.02, 8.66], [229.55, 8.15], [266.22, 7.68], [288.14, 7.19], [321.73, 6.77], [342.02, 6.31], [372.77, 5.94]];
const SLOTS = [[46.89, 10.35], [119.09, 9.25], [186.01, 8.24], [247.88, 7.3], [304.94, 6.43], [357.39, 5.64]];
const ROOT = [-3, 13.9], TIP = [[392.93, 4.57], [401.7, 6.2]];
// 每一节：端板窗口 → 越过轴线 → 贴着导块下缘（肩 · 槽口 · 肩，量自剖面）→ 下一块端板的窗口
const CELL = SLOTS.map(([s, r], i) => { const k = PLATES[2 * i][1] / 11.53; return [PLATES[2 * i], [s - 5.5 * k, -7.8 * k], [s - 0.4 * k, -r - 0.35], [s + 1.3 * k, -r - 0.2], [s + 6 * k, -7.8 * k], PLATES[2 * i + 1]]; }).concat([TIP]);

// —— 弯曲：3 秒里把上面那根线收到 PULL，再等 12 秒停稳
const PULL = 0.54;
const straight = T3.createTentacle3().solver.nodes;
const { solver, tendons } = T3.createTentacle3();
for (let i = 0; i < 1800; i++) { T3.applyContraction3(solver, tendons[0], PULL * Math.min(1, i / 360)); solver.step(1 / 120, T3.TENTACLE3D.sweeps); }
const bent = solver.nodes;
const rest = machineParts(0).filter((p) => p.kind === 'arm');
await close();
/** 伸直时第 i 节上的一点，到弯曲后的位置 */
const move = (i, [s, r]) => {
  const a = ARM.armFrame(TR.tentacleCellFrame(straight, i)), b = ARM.armFrame(TR.tentacleCellFrame(bent, i));
  const d = [RX - s - a.o.x, AY - a.o.y, AZ + r - a.o.z];
  const u = d[0] * a.ux + d[1] * a.uy + d[2] * a.uz, v = d[0] * a.ex + d[1] * a.ey + d[2] * a.ez, w = d[0] * a.fx + d[1] * a.fy + d[2] * a.fz;
  return [b.o.x + b.ux * u + b.ex * v + b.fx * w, b.o.z + b.uz * u + b.ez * v + b.fz * w];
};

// —— 侧面外形 [s, r]：两头端板、中间盒身。比例量自第 1 节，逐节按窗口高度缩小；梢端单独量
const span = (id) => { let a = Infinity, b = -Infinity; const p = rest.find((q) => q.id === id); for (const i of p.idx) { const s = RX - p.pos[i * 3]; a = Math.min(a, s); b = Math.max(b, s); } return [a, b]; };
const BOX = SLOTS.map((_, i) => {
  const [a, b] = span(`arm_c${i}`), k = PLATES[2 * i][1] / 11.53, q = PLATES[2 * i + 1][1] / 11.53, t = 7.1 * k;
  return [[a, 16 * k], [a + t, 15.9 * k], [a + t, 12.9 * k], [b - t, 12.9 * q], [b - t, 16.1 * q], [b, 16 * q], [b, -18.6 * q], [b - t, -18.7 * q], [b - t, -15.6 * q], [a + t, -15.6 * k], [a + t, -18.9 * k], [a, -19.1 * k]];
});
BOX.push([[391.4, 8], [395.2, 8], [395.2, 6.1], [399, 6], [399.7, 8.1], [404.4, 8.1], [405.2, 5.9], [415, 5.9], [415, 7.5], [418.7, 7.5], [418.7, -8.4], [415, -8.4], [415, -7.7], [405.2, -7.8], [404.4, -8.9], [399.7, -8.9], [399, -7.9], [395.2, -7.9], [395.2, -9.1], [391.4, -9.1]]);
const GUIDE = SLOTS.map(([s], i) => { const k = PLATES[2 * i][1] / 11.53, h = 6.85 * k; return [[s - h, 6.9 * k], [s - h + 1.1 * k, 10.4 * k], [s + h - 1.1 * k, 10.4 * k], [s + h, 6.9 * k], [s + h, -5 * k], [s + h - 1.3 * k, -7.6 * k], [s, -SLOTS[i][1]], [s - h + 1.1 * k, -7.6 * k], [s - h, -5 * k]]; });

// —— 剖切：过臂轴的竖直面，留远处的一半
const cutBy = (p, d) => {
  const pos = [...p.pos], idx = [], seg = [];
  const P = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], put = (v) => pos.push(...v) / 3 - 1;
  for (let t = 0; t < p.idx.length; t += 3) {
    const f = [p.idx[t], p.idx[t + 1], p.idx[t + 2]], h = f.map((i) => pos[i * 3 + 1] - d);
    if (h.every((v) => v >= 0)) { idx.push(...f); continue; }
    if (h.every((v) => v < 0)) continue;
    const poly = [], on = [];
    for (let e = 0; e < 3; e++) {
      const a = h[e], b = h[(e + 1) % 3];
      if (a >= 0) poly.push(f[e]);
      if (a >= 0 !== b >= 0) { const A = P(f[e]), B = P(f[(e + 1) % 3]), u = a / (a - b), q = A.map((c, i) => c + (B[i] - c) * u); on.push(q); poly.push(put(q)); }
    }
    for (let i = 2; i < poly.length; i++) idx.push(poly[0], poly[i - 1], poly[i]);
    if (on.length === 2) seg.push(on.map((q) => [q[0], q[2]]));
  }
  return { part: { ...p, pos: Float64Array.from(pos), idx }, seg };
};
/** 线段接成闭合的剖面，去掉共线点与碎屑 */
const loops = (seg, tol = 0.3) => {
  const used = new Uint8Array(seg.length), out = [];
  const near = (p) => { let b = -1, bd = tol, e = 0; for (let i = 0; i < seg.length; i++) if (!used[i]) for (const k of [0, 1]) { const q = Math.hypot(seg[i][k][0] - p[0], seg[i][k][1] - p[1]); if (q < bd) { bd = q; b = i; e = k; } } return b < 0 ? null : [b, e]; };
  for (let i = 0; i < seg.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const l = [...seg[i]];
    for (let n; (n = near(l[l.length - 1])); ) { used[n[0]] = 1; l.push(seg[n[0]][1 - n[1]]); if (Math.hypot(l[0][0] - l[l.length - 1][0], l[0][1] - l[l.length - 1][1]) < 1e-3) break; }
    const s = l.filter((q, j) => Math.hypot(q[0] - l[(j + 1) % l.length][0], q[1] - l[(j + 1) % l.length][1]) > 0.05);
    for (let j = 0; j < s.length && s.length > 3; ) { const a = s[(j + s.length - 1) % s.length], b = s[j], c = s[(j + 1) % s.length], q = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; if (Math.abs((c[0] - a[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (c[1] - a[1])) / q < 0.04) s.splice(j, 1); else j++; }
    let A = 0;
    for (let j = 0; j < s.length; j++) { const a = s[j], b = s[(j + 1) % s.length]; A += a[0] * b[1] - b[0] * a[1]; }
    if (Math.abs(A) / 2 > 1.5) out.push(s);
  }
  return out;
};

/** 横剖：第 1 节在臂上 s 处的截面，[右, 上]，原点在臂轴（从梢端往根部看） */
const across = (s) => {
  const p = rest.find((q) => q.id === 'arm_c0'), seg = [], d = RX - s + 0.007;
  for (let t = 0; t < p.idx.length; t += 3) {
    const v = [0, 1, 2].map((k) => { const i = p.idx[t + k] * 3; return [p.pos[i], p.pos[i + 1], p.pos[i + 2]]; }), on = [];
    for (let e = 0; e < 3; e++) { const a = v[e], b = v[(e + 1) % 3]; if (a[0] > d !== b[0] > d) { const u = (a[0] - d) / (a[0] - b[0]); on.push([AY - a[1] - (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u - AZ]); } }
    if (on.length === 2) seg.push(on);
  }
  return loops(seg, 0.1);
};

// —— 版面（像素，1072 宽）
const W = 1072, M = 34, K = 1.62, K3 = K * 3;
const S0 = 8, S1 = 156; // 剖面取臂上 8–156 mm：第 1、2 节
const XR = M + (S1 - S0) * K3; // 剖面的右缘 = 侧面图上同一处
const r1 = (v) => +v.toFixed(1), r2 = (v) => +v.toFixed(2);
const top = Math.max(...BOX.flatMap((l, i) => l.map((p) => move(i, p)[1])));
const YA = M + (top - AZ) * K, YB = YA + 19.2 * K + 80 + 16 * K3; // 侧面与剖面的轴线高度
const xa = (x) => XR + (x - (RX - S0)) * K, ya = (z) => YA - (z - AZ) * K;
const xb = (x) => XR + (x - (RX - S0)) * K3, yb = (z) => YB - (z - AZ) * K3;
const H = Math.ceil(YB + 19.2 * K3 + M);

const cut = ['arm_c0', 'arm_c1', 'arm_jr', 'arm_j0', 'arm_j1'].map((id) => ({ rod: id[4] === 'j', ...cutBy(rest.find((p) => p.id === id), AY + 0.013) }));
const far = drawLines(cut.map((c) => c.part), { right: [1, 0, 0], up: [0, 0, 1] }, { minLen: 1, minInner: 2, tol: 0.05 });

// 线宽按线的性质：o 现在的臂 · g 收紧后的臂 · c 剖到的 · d 软杆 · v 剖面后面看得见的
const CSS = 'path{fill:none;stroke:#f0f1e1;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}.o{stroke-width:1.2;fill:#011319}.s{stroke-width:.7;stroke-opacity:.55}.g{stroke-width:.8;stroke-opacity:.62}.a{stroke:#c0dca5;stroke-width:1.1;stroke-opacity:.85}.v{stroke-width:.7;stroke-opacity:.42}.c{stroke-width:1.5;fill:#1d2d32}.d{stroke-width:1.2;fill:#011319}';
const P = ([x, y]) => `${r1(x)} ${r1(y)}`, pen = (l, end = 'Z') => l.map((p, i) => (i ? 'L' : 'M') + P(p)).join('') + end;
const still = (_, [s, r]) => [RX - s, AZ + r];
/** 一条臂：at(第几节, [s, r]) 给出那一点的位置，−1 = 根部（不动）；软杆按两头的朝向接成曲线；from = 从第几节画起 */
const arm = (at, from = 0) => {
  const p = (i, q) => { const v = (i < 0 ? still : at)(i, q); return [xa(v[0]), ya(v[1])]; };
  const bar = (r, i) => { const e = i < 0 ? 0.4 : BOX[i][5][0], f = BOX[i + 1][0][0], h = (f - e) / 3; return [[i, e], [i, e + h], [i + 1, f - h], [i + 1, f]].map(([j, s]) => P(p(j, [s, r]))); };
  return {
    box: BOX.map((l, i) => (i < from ? '' : pen(l.map((q) => p(i, q))))).join(''),
    guide: GUIDE.map((l, i) => pen(l.map((q) => p(i, q)))).join(''),
    rod: BOX.map((_, i) => { if (i < from) return ''; const u = bar(1.5, i - 1), d = bar(-1.5, i - 1).reverse(); return `M${u[0]}C${u[1]} ${u[2]} ${u[3]}L${d[0]}C${d[1]} ${d[2]} ${d[3]}`; }).join(''),
    line: pen([...(from ? CELL[0].slice(-2).map((q) => p(0, q)) : [p(-1, ROOT)]), ...CELL.flatMap((c, i) => (i < from ? [] : c.map((q) => p(i, q))))], ''),
  };
};
const now = arm(still), up = arm(move, 1); // 弯曲后的第 1 节几乎没动，不画，免得和伸直的叠成双线
// 根部：轴毂与上面那只线孔（量自臂的安装座）
const hub = pen([[0.3, 9.5], [0.3, -7.6], [-1.2, -9.6], [-4.2, -9.6], [-5.7, -7.6], [-5.7, 9.5]].map(([s, r]) => [xa(RX - s), ya(AZ + r)]));
const eye = pen([[-0.7, 16.5], [-0.7, 11.1], [-4.7, 11.1], [-4.7, 16.5]].map(([s, r]) => [xa(RX - s), ya(AZ + r)]));
let g = `<path class="g" d="${up.rod}${up.box}"/><path class="a" d="${up.line}"/><path class="o" d="${now.rod}${hub}${eye}"/><path class="o" d="${now.box}"/><path class="s" d="${now.guide}"/>`;
const poly = (l) => pen(l.map(([x, z]) => [xb(x), yb(z)]));
g += `<clipPath id="b"><rect x="${M}" y="${r1(YB - 120)}" width="${r1(XR - M)}" height="240"/></clipPath><g clip-path="url(#b)">`;
g += `<g transform="translate(${r2(xb(0))} ${r2(yb(0))}) scale(${K3})"><path class="v" d="${pathOf(far.lines, 0, 0, 2)}"/></g>`;
for (const rod of [false, true]) for (const c of cut) if (c.rod === rod) g += `<path class="${rod ? 'd' : 'c'}" d="${loops(c.seg).map(poly).join('')}"/>`;
g += '</g>';
const dir = join(root, 'public/work/reincarnation-machine/draw');
mkdirSync(dir, { recursive: true });
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><style>${CSS}</style>${g}</svg>\n`;
writeFileSync(join(dir, 'arm-tendon.svg'), svg);

const path = (l) => l.map(([x, z], i) => `${i ? 'L' : 'M'}${r1(x * K3)} ${r1(-z * K3)}`).join('') + 'Z';
// 端板外形：六边到轴心 16 / 19.1 mm 相间、圆角 3.5 mm（量自横剖），圆角画成圆弧
const outline = (() => {
  const E = [90, 30, -30, -90, -150, -210].map((d, i) => ({ c: Math.cos((d * Math.PI) / 180), s: Math.sin((d * Math.PI) / 180), h: i % 2 ? 19.1 : 16 }));
  const V = E.map((a, i) => { const b = E[(i + 1) % 6], q = a.c * b.s - b.c * a.s; return [(a.h * b.s - b.h * a.s) / q, (a.c * b.h - b.c * a.h) / q]; });
  const to = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = (3.5 * Math.tan(Math.PI / 6)) / l; return P([(a[0] + (b[0] - a[0]) * t) * K3, -(a[1] + (b[1] - a[1]) * t) * K3]); };
  return V.map((v, i) => `${i ? 'L' : 'M'}${to(v, V[(i + 5) % 6])}A${r1(3.5 * K3)} ${r1(3.5 * K3)} 0 0 1 ${to(v, V[(i + 1) % 6])}`).join('') + 'Z';
})();
const end = {
  plate: outline,
  window: path(across(23.1).find((l) => l.every(([x, z]) => z > 11 && Math.abs(x) < 8))),
  guide: path(across(48.4).find((l) => l.some(([, z]) => z > 8) && l.some(([, z]) => z < -8))),
  rw: r1(PLATES[0][1] * K3), rg: r1(SLOTS[0][1] * K3),
};
/** 鱼线在剖面左右两端出图的地方：两个窗口之间按直线取 */
const on = (s, a, b) => [s, a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0])];
const data = {
  W, H, M, S0, end, K3: r2(K3), XR: r1(XR), YA: r1(YA), YB: r1(YB),
  a: now.line, root: [r1(xa(RX - ROOT[0])), r1(ya(AZ + ROOT[1]))], zoom: [r1(xa(RX - S1)), r1(xa(RX - S0))],
  b: pen([on(S0, ROOT, PLATES[0]), ...CELL[0], ...CELL[1], on(S1, PLATES[3], PLATES[4])].map(([s, r]) => [xb(RX - s), yb(AZ + r)]), ''),
};
writeFileSync(join(root, 'src/lib/site/figs/arm-tendon.json'), JSON.stringify(data) + '\n');
console.log((svg.length / 1024).toFixed(0) + ' KB', JSON.stringify(data));
