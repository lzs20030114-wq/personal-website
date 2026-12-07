// 项目一「底盘怎样支撑」：两种支撑下的挠度曲线，底盘件减重前的俯视线稿（components/site/case/figs/ChassisSupport.tsx 用）。
//   node scripts/case-draw/chassis-support.mjs   → src/lib/site/figs/chassis-support.json
// 挠度现跑 scripts/model-extract/fea_chassis.py（长期模量，两件中较差的一件），线稿取 729新参考.3dm 骨架层的一件。
// 需要 python 装有 numpy 与 rhino3dm。减重后的一件是有限元里的候选 R3（弦杆 8 × 4、横撑 6 × 3、不要斜撑），只有参数没有模型，由页面按参数画。
// 图面毫米：x 从前端（S1）往后，y 向下。
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawLines, pathOf } from './lines.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const model = join(root, '模型求解器参考/729新参考.3dm');
const tmp = mkdtempSync(join(tmpdir(), 'chassis-'));
const py = (args) => execFileSync('python', args, { cwd: join(root, 'scripts/model-extract'), env: { ...process.env, PYTHONUTF8: '1' }, encoding: 'utf8', maxBuffer: 1 << 26 });

py(['fea_chassis.py', model, '--json', join(tmp, 'fea.json')]);
const fea = JSON.parse(readFileSync(join(tmp, 'fea.json'), 'utf8'));
py(['-c', `
import sys, json, rhino3dm as r
m = r.File3dm.Read(sys.argv[1])
name = {l.Index: l.FullPath for l in m.Layers}
g = next(o for o in m.Objects if name.get(o.Attributes.LayerIndex) == '骨架').Geometry
V, F = [], []
for i in range(len(g.Faces)):
    q = g.Faces[i].GetMesh(r.MeshType.Any)
    if q is None: continue
    n = len(V)
    V += [[q.Vertices[k].X, q.Vertices[k].Y, q.Vertices[k].Z] for k in range(len(q.Vertices))]
    for k in range(q.Faces.Count):
        a, b, c, d = q.Faces[k]
        F.append([a + n, b + n, c + n])
        if c != d: F.append([a + n, c + n, d + n])
json.dump({'v': V, 'f': F}, open(sys.argv[2], 'w'))
`, model, join(tmp, 'part.json')]);
const part = JSON.parse(readFileSync(join(tmp, 'part.json'), 'utf8'));

const r2 = (v) => Math.round(v * 100) / 100;
const { y0, y1 } = fea.truss;
const view = drawLines([{ id: 'truss', kind: 'frame', pos: Float64Array.from(part.v.flat()), idx: part.f.flat() }], { right: [0, -1, 0], up: [1, 0, 0] }, { minLen: 0.8, minInner: 2.5, tol: 0.1 });
const [bx0, by0, bx1, by1] = view.box;
// 斜撑根部的八个小三角孔只有两三毫米，画出来是碎点，不要
const speck = (l) => {
  const [p, q] = l.pts;
  return l.pts.length === 2 && Math.hypot(p[0] - q[0], p[1] - q[1]) < 4 && [p, q].every((v) => Math.min(v[1] - by0, by1 - v[1]) < 11.2);
};
const path = (c) => pathOf(view.lines.filter((l) => l.cls === c && !speck(l)), -bx0, by1, 1);
/** 各站的挠度用自然三次样条连起来，等分成 24 段取值（毫米，向下为正） */
const sag = (k) => {
  const p = fea.d0_profiles[k].profile.map(([y, d]) => [y1 - y, -d]).reverse(), n = p.length - 1;
  const h = p.slice(1).map((q, i) => q[0] - p[i][0]), m = Array(n + 1).fill(0), c = Array(n + 1).fill(0), d = Array(n + 1).fill(0);
  for (let i = 1; i < n; i++) {
    const w = 2 * (h[i - 1] + h[i]) - h[i - 1] * c[i - 1];
    c[i] = h[i] / w;
    d[i] = (6 * ((p[i + 1][1] - p[i][1]) / h[i] - (p[i][1] - p[i - 1][1]) / h[i - 1]) - h[i - 1] * d[i - 1]) / w;
  }
  for (let i = n - 1; i > 0; i--) m[i] = d[i] - c[i] * m[i + 1];
  return Array.from({ length: 25 }, (_, j) => {
    const x = (p[n][0] * j) / 24, f = p.findIndex((q) => q[0] > x), i = f < 0 ? n - 1 : f - 1, a = (p[i + 1][0] - x) / h[i], b = 1 - a;
    return r2(a * p[i][1] + b * p[i + 1][1] + (((a ** 3 - a) * m[i] + (b ** 3 - b) * m[i + 1]) * h[i] * h[i]) / 6);
  });
};
const out = {
  len: r2(bx1 - bx0),
  wid: r2(by1 - view.box[1]),
  thick: 8,
  mass: Math.round(fea.cands[0].mass),
  /** 四角支撑时的下垂，从前端起等分 24 段 */
  corner: sag('corner'),
  max: { corner: r2(fea.d0_profiles.corner.dz_max), rail: r2(fea.d0_profiles.rungs.dz_max) },
  /** 横撑中心离前端多远 */
  // 有限元多算了 S1 站位那根单独的散横撑（6.8 mm），不属于这一件，图上不画
  rungs: fea.rung_y.map((y) => r2(y1 - y)).sort((a, b) => a - b).filter((x) => x > 20),
  part: { o: path('sil'), s: path('out'), f: path('in') },
};
writeFileSync(join(root, 'src/lib/site/figs/chassis-support.json'), JSON.stringify(out).replace(/,"(\w+)":/g, ',\n"$1":') + '\n');
console.log({ len: out.len, wid: out.wid, mass: out.mass, max: out.max, rungs: out.rungs.join(' '), kb: r2(JSON.stringify(out).length / 1024) }, fea.cands.map((c) => `${Math.round(c.mass)} g rails ${c.dzmax.rungs.toFixed(3)}`).join(' | '));
console.log(out.corner.join(' '));
