// 项目一「五道环一起张合」的数据：五道呼吸环从张开到折叠的 33 个位置（components/site/case/figs/BreathStroke.tsx 在浏览器里插值）。
//   node scripts/case-draw/breath-stroke.mjs   → src/lib/site/figs/breath-stroke.json
// 环的位置取站上的解算（shell3d.ts 的半圈，与 scripts/case-figures/ring-family.mjs 同一份，两端与五环参数族图相同）。
// 位置不按曲柄角等分，按内侧脚走过的距离等分：实物由齿条推内侧脚，一根轴转同一个角，五道环走到同一个比例。
// 左右两半在解算里差不到 0.4 mm，取平均后只存右半边（坐标单位 0.1 mm，y 向上，地线 y = 0）。
// 每块板在前层还是后层取整机模型（同一根销上总是一前一后），画的时候前层挡住后层。
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { close, load, machineParts, root } from './machine-parts.mjs';

const N = 32; // 段数，存 N + 1 个位置
const SUB = 4; // 每度 4 子步（同 ring-family.mjs）
const TEETH = [32, 33, 32, 29, 25]; // 齿数，模数 1（案例页技术参数）

try {
  const sh = await load('/src/lib/linkage/shell3d.ts');
  const mc = await load('/src/lib/linkage/machine.ts');
  const solids = machineParts(0);
  const rings = sh.createShell();
  const snap = () => rings.map((r) => r.solver.nodes.map((n) => [n.x, n.y]));
  const rec = [snap()];
  for (let i = 0; i < 180 * SUB; i++) {
    rings.forEach((r) => sh.stepRing(r, (mc.MACHINE_DIR * (Math.PI / 180)) / SUB));
    rec.push(snap());
  }

  let asym = 0;
  let lerpErr = 0;
  const out = rings.map((r, i) => {
    const d = r.data;
    const o = rec[0][i];
    const used = [...new Set(d.tris.flat())];
    const mirror = (n) => used.reduce((b, m) => (Math.hypot(o[m][0] + o[n][0], o[m][1] - o[n][1]) < Math.hypot(o[b][0] + o[n][0], o[b][1] - o[n][1]) ? m : b));
    const half = used.filter((n) => o[n][0] > -0.01).sort((a, b) => Math.atan2(o[b][1], o[b][0]) - Math.atan2(o[a][1], o[a][0]));
    const H = half.length;
    // 右半边的每个节点 = 它与左边镜像节点的平均
    const halfAt = (s) =>
      half.flatMap((n) => {
        const a = s[i][n];
        const b = s[i][mirror(n)];
        asym = Math.max(asym, Math.hypot(a[0] + b[0], a[1] - b[1]));
        return [(a[0] - b[0]) / 2, (a[1] + b[1]) / 2];
      });
    const all = rec.map(halfAt);
    const feet = d.feet.filter((f) => o[f][0] > 0).sort((a, b) => o[a][0] - o[b][0]);
    const [fin, fout] = feet.map((f) => half.indexOf(f));
    // 内侧脚走过的距离（S3 起步时先往外 0.03 mm，按不后退算）
    let far = 0;
    const run = all.map((q) => (far = Math.max(far, all[0][fin * 2] - q[fin * 2])));
    const travel = run[run.length - 1];
    const at = (u) => {
      if (u <= 0) return all[0];
      const s = u * travel;
      let j = run.findIndex((v) => v >= s - 1e-9);
      if (j < 1) j = run.length - 1;
      const t = run[j] > run[j - 1] ? (s - run[j - 1]) / (run[j] - run[j - 1]) : 1;
      return all[j].map((v, k) => all[j - 1][k] + (v - all[j - 1][k]) * t);
    };
    const p = Array.from({ length: N + 1 }, (_, n) => at(n / N).map((v) => Math.round(v * 10)));
    // 两个位置之间按直线插值，和解算差多少
    for (let n = 1; n < N; n++)
      for (const t of [0.25, 0.5, 0.75]) {
        const q = at((n + t) / N);
        q.forEach((v, k) => (lerpErr = Math.max(lerpErr, Math.abs(v - (p[n][k] + (p[n + 1][k] - p[n][k]) * t) / 10))));
      }
    const idx = (n) => (half.includes(n) ? half.indexOf(n) : H + half.indexOf(mirror(n)));
    // 张开时的外轮廓：右半边的上凸包，从拱顶到外侧脚
    const hull = [];
    for (const k of half.map((_, j) => j).sort((a, b) => p[0][a * 2] - p[0][b * 2] || p[0][b * 2 + 1] - p[0][a * 2 + 1])) {
      const X = (j) => p[0][j * 2];
      const Y = (j) => p[0][j * 2 + 1];
      while (hull.length > 1) {
        const [a, b] = hull.slice(-2);
        if ((X(b) - X(a)) * (Y(k) - Y(a)) - (Y(b) - Y(a)) * (X(k) - X(a)) < 0) break;
        hull.pop();
      }
      hull.push(k);
    }
    // 绕向统一成逆时针（板不翻面，张开时定一次就行），按前后层分开
    const tris = d.tris.map((t, j) => (d.signs[j] < 0 ? [t[0], t[2], t[1]] : [...t]).map(idx));
    const isFront = d.tris.map((_, j) => {
      const s = solids.find((q) => q.id === `p${i}_${j}`);
      return Math.min(...Array.from(s.idx, (v) => s.pos[v * 3])) - d.station < 2;
    });
    return { id: d.name.split('_')[0], st: d.station, z: TEETH[i], apex: half.indexOf(d.apex), in: fin, out: fout, back: tris.filter((_, j) => !isFront[j]), front: tris.filter((_, j) => isFront[j]), hull, p };
  });
  const file = join(root, 'src/lib/site/figs/breath-stroke.json');
  const body = `{\n"n":${N},\n"rings":[\n${out.map((r) => JSON.stringify(r)).join(',\n')}\n]\n}\n`;
  writeFileSync(file, body);
  const mm = (r, n, k, c) => r.p[n][k * 2 + c] / 10;
  for (const r of out) console.log(r.id, 'z', r.z, '拱顶', mm(r, 0, r.apex, 1), '→', mm(r, N, r.apex, 1), '宽', 2 * mm(r, 0, r.out, 0), '→', 2 * mm(r, N, r.out, 0), '内侧脚走', (mm(r, 0, r.in, 0) - mm(r, N, r.in, 0)).toFixed(1), '板', `${r.front.length} + ${r.back.length}`);
  console.log('左右差', asym.toFixed(2), '插值差', lerpErr.toFixed(2), 'mm', (body.length / 1024).toFixed(1), 'KB');
} finally {
  await close();
}
