// 项目一「外形与尺寸」：整机三视图（正投影线稿，同一比例，上下左右对位）。
//   node scripts/case-draw/machine-views.mjs
// 写出 public/work/reincarnation-machine/draw/views.svg（只有线）与 src/lib/site/figs/machine-views.json（版面与标注落点）。
// 页面上的尺寸线、构件名由 components/site/case/figs/MachineViews.tsx 叠上去（中英两份）。
// 曲柄与连杆不画：实物 8 月改成了齿条（网页整机模型仍是曲柄版）。
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drawLines, pathOf } from './lines.mjs';
import { close, machineParts, root } from './machine-parts.mjs';

const parts = machineParts(0).filter((p) => p.kind !== 'drive');
await close();
const bounds = (sel) => {
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const p of parts.filter(sel)) for (const i of p.idx) for (let a = 0; a < 3; a++) { const v = p.pos[i * 3 + a]; if (v < b[a]) b[a] = v; if (v > b[a + 3]) b[a + 3] = v; }
  return b.map((v) => +v.toFixed(1));
};
const all = bounds(() => true), body = bounds((p) => p.kind !== 'arm'), arm = bounds((p) => p.kind === 'arm'), rings = bounds((p) => p.kind === 'ring');
const base = bounds((p) => p.kind === 'base'), feeler = bounds((p) => p.kind === 'feeler');
console.log({ all, body, arm, rings, base, feeler });

// 版面（像素，1072 宽）：侧面在左上，正面在右上同高，俯视在侧面正下方同长
const W = 1072, L = 34, GAPX = 78, GAPY = 62, TOP = 34, R = 34;
const len = all[3] - all[0], wid = all[4] - all[1], hei = all[5] - all[2];
const k = (W - L - R - GAPX) / (len + wid);
const side = [L, TOP, len * k, hei * k];
const front = [L + len * k + GAPX, TOP, wid * k, hei * k];
const top = [L, TOP + hei * k + GAPY, len * k, wid * k];
const H = Math.ceil(top[1] + top[3] + 32);
const V = {
  side: { box: side, right: [1, 0, 0], up: [0, 0, 1] },
  front: { box: front, right: [0, -1, 0], up: [0, 0, 1] },
  top: { box: top, right: [1, 0, 0], up: [0, 1, 0] },
};
const CSS = 'path{fill:none;stroke:#f0f1e1;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}.o{stroke-width:1.35}.s{stroke-width:.8;stroke-opacity:.8}.f{stroke-width:.5;stroke-opacity:.42}.r{stroke:#7cc293;stroke-opacity:1}.f.r{stroke-opacity:.6}';
const CLS = { sil: 'o', out: 's', in: 'f' };
let out = '';
for (const [n, v] of Object.entries(V)) {
  const r = drawLines(parts, v, { minLen: 1.6, minInner: 4, tol: 0.16 });
  const [x0, , , y1] = r.box;
  let g = '';
  for (const c of ['in', 'out', 'sil'])
    for (const ring of [false, true]) {
      const d = pathOf(r.lines.filter((l) => l.cls === c && (l.kind === 'ring') === ring), -x0, y1, 1);
      if (d) g += `<path class="${CLS[c]}${ring ? ' r' : ''}" d="${d}"/>`;
    }
  out += `<g transform="translate(${v.box[0].toFixed(2)} ${v.box[1].toFixed(2)}) scale(${k.toFixed(5)})">${g}</g>`;
  console.log(n, r.box.map((q) => q.toFixed(0)).join(' '), (g.length / 1024).toFixed(0) + ' KB');
}
const dir = join(root, 'public/work/reincarnation-machine/draw');
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'views.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><style>${CSS}</style>${out}</svg>\n`);
/** 世界坐标 → 版面像素 */
const at = (view, p) => {
  const b = V[view].box;
  const r2 = (v) => +v.toFixed(1);
  if (view === 'side') return [r2(b[0] + (p[0] - all[0]) * k), r2(b[1] + (all[5] - p[2]) * k)];
  if (view === 'front') return [r2(b[0] + (all[4] - p[1]) * k), r2(b[1] + (all[5] - p[2]) * k)];
  return [r2(b[0] + (p[0] - all[0]) * k), r2(b[1] + (all[4] - p[1]) * k)];
};
const mid = (a, b) => (a + b) / 2;
writeFileSync(
  join(root, 'src/lib/site/figs/machine-views.json'),
  JSON.stringify(
    {
      W, H, k: +k.toFixed(5),
      side: side.map((v) => +v.toFixed(1)), front: front.map((v) => +v.toFixed(1)), top: top.map((v) => +v.toFixed(1)),
      size: { length: Math.round(len), body: Math.round(base[3] - base[0]), width: Math.round(wid), height: Math.round(hei) },
      baseX: [at('side', [base[0], 0, 0])[0], at('side', [base[3], 0, 0])[0]],
      tags: {
        rings: at('side', [mid(rings[0], rings[3]) - 4, 0, mid(rings[2], rings[5]) + 20]),
        arm: at('side', [mid(arm[0], arm[3]), 0, mid(arm[2], arm[5])]),
        feeler: at('side', [feeler[3] - 5, 0, feeler[2] + 24]),
      },
    },
    null,
    1,
  ) + '\n',
);
console.log({ W, H, k });
