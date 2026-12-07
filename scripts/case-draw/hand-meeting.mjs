// 项目一「同一只手，两种回应」的几何与静止画面（components/site/case/figs/HandMeeting.tsx 用）。
//   node scripts/case-draw/hand-meeting.mjs   → src/lib/site/figs/hand-meeting.json
// 俯视，毫米，原点 = 转台轴心，y 向下（图面），机器静止时朝左。
//   base    固定的底座（X 形四足），线稿取整机网格
//   rails   机身：五条拱脚导轨、两条纵梁、中间轴、臂座、主电机、触须座，矩形取自网格的外包尺寸
//   rings   五道环：站位、厚度、张合行程 s = 0…1 每 0.05 一个半宽（整机解算）
//   cells   臂的六节方盒与梢端在自己坐标里的外包盒 [半长, 下, 上, 半宽]
//   hand    手的平面轮廓（配图共用件 kit.tsx 的 Hand 同一组线，合成一条外轮廓；原点 = 指针落点，在手指中段；前臂开口）
//   rest    第一帧：两台都静止，臂伸直
//   still   减少动态效果时的静止画面：脚本走到热情型握住手的那一刻，四种性格各一份，引擎与求解器现跑
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drawLines, pathOf, simplify } from './lines.mjs';
import { close, load, machineParts, mods, root } from './machine-parts.mjs';

const OUT = join(root, 'src/lib/site/figs/hand-meeting.json');
const MB = await load('/src/lib/linkage/machine-behavior.ts');
const AX = MB.YAW_AXIS.x, AY = MB.YAW_AXIS.y;
const r1 = (v) => Math.round(v * 10) / 10;
const save = (d) => writeFileSync(OUT, JSON.stringify(d).replace(/,"(\w+)":/g, ',\n"$1":') + '\n');

const parts = machineParts(0);
const b = drawLines(parts.filter((p) => p.kind === 'base'), { right: [1, 0, 0], up: [0, 1, 0] }, { minLen: 8, minInner: 1e9, tol: 0.3 });
const base = pathOf(b.lines.filter((l) => l.cls === 'sil'), -AX, AY, 1);

/** 世界 [x0, x1, y0, y1] → 图面 [x, y, w, h] */
const box = ([x0, x1, y0, y1]) => [r1(x0 - AX), r1(AY - y1), r1(x1 - x0), r1(y1 - y0)];
const rails = {
  rail: [[-162.4, -156.1, -174, 174], [-77.4, -71.1, -175, 175], [7.6, 13.9, -168, 168], [92.6, 98.9, -165, 165], [177.6, 183.2, -149, 149]].map(box),
  beam: [[-161.6, 183.5, 90.3, 96.3], [-161.6, 183.5, -96.3, -90.3], [-178, 192, -3.1, 3]].map(box),
  part: [[-147.8, -97.9, 40.3, 177.5], [-99.9, -50.2, 84, 133.8], [112.3, 175.4, -119.1, -27.3], [-57.7, -13.3, -152, -67.2], [-52.7, -18.3, -173.6, -152], [27.3, 71.7, 56.3, 141.2], [32.3, 66.7, 141.2, 162.7]].map(box),
};

const half = (u) => {
  const q = machineParts(u).filter((p) => p.kind === 'ring');
  return [0, 1, 2, 3, 4].map((r) => {
    let w = 0;
    for (const p of q.filter((k) => k.ring === r)) for (const i of p.idx) w = Math.max(w, Math.abs(p.pos[i * 3 + 1]));
    return r1(w);
  });
};
const steps = Array.from({ length: 21 }, (_, i) => half(Math.abs(MB.strokeToTheta(i / 20) - mods.M.MACHINE_THETA0) / Math.PI));
const rings = [-170, -85, 0, 85, 170].map((x, i) => ({ x: r1(x - AX), t: 7.4, w: steps.map((s) => s[i]) }));

const cells = mods.TS.MESH_GROUPS.filter((g) => g.name[0] === 'c').map((g) => {
  const raw = readFileSync(join(root, 'public/mesh/tentacle3d-mesh.bin'));
  const v = new Float32Array(raw.buffer.slice(raw.byteOffset + g.vOff, raw.byteOffset + g.vOff + g.verts * 12));
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  v.forEach((x, i) => { lo[i % 3] = Math.min(lo[i % 3], x); hi[i % 3] = Math.max(hi[i % 3], x); });
  return [hi[0], lo[1], hi[1], hi[2]].map(r1);
});

// 手：每根粗线是一个胶囊，掌是圆角多边形，取并集的零等值线（1 mm 格子，线性插值）。前臂往肘部渐宽
const seg = (px, py, ax, ay, bx, by) => {
  const vx = bx - ax, vy = by - ay, u = Math.min(1, Math.max(0, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(px - ax - u * vx, py - ay - u * vy);
};
const PALM = [[-16, 16], [-22, 84], [24, 78], [17, 16]];
const LIMBS = [[-28, 92, -35, 160, 8.75], [-9, 96, -10.5, 174, 9], [10.5, 92, 14, 165, 8.5], [28.5, 82, 38, 138, 7.5], [-24, 26, -52, 62, 10], [-52, 62, -64, 94, 10]];
const ELBOW = -330;
const sdf = (x, y) => {
  let d = Infinity, inside = true;
  PALM.forEach((a, i) => {
    const q = PALM[(i + 1) % 4];
    d = Math.min(d, seg(x, y, a[0], a[1], q[0], q[1]));
    if ((q[0] - a[0]) * (y - a[1]) - (q[1] - a[1]) * (x - a[0]) > 0) inside = false;
  });
  d = (inside ? -d : d) - 16;
  for (const [ax, ay, bx, by, r] of LIMBS) d = Math.min(d, seg(x, y, ax, ay, bx, by) - r);
  // 前臂与掌平滑相接
  const t = Math.min(1, Math.max(0, (30 - y) / 330)), f = Math.max(y - 34, Math.abs(x) - (26.5 + 17 * t * t * (3 - 2 * t)));
  const h = Math.max(0, 30 - Math.abs(d - f)) / 30;
  return Math.min(d, f) - h * h * 7.5;
};
const HOT = [-4, 128]; // 指针落点：手指中段
const contour = () => {
  // 从前臂左缘末端出发，沿等值线走到右缘末端
  const segs = new Map();
  const key = (p) => `${Math.round(p[0] * 50)},${Math.round(p[1] * 50)}`;
  for (let x = -90; x < 70; x++)
    for (let y = ELBOW; y < 200; y++) {
      const c = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]], v = c.map((p) => sdf(...p)), hit = [];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        if (v[i] < 0 !== v[j] < 0) { const t = v[i] / (v[i] - v[j]); hit.push([c[i][0] + (c[j][0] - c[i][0]) * t, c[i][1] + (c[j][1] - c[i][1]) * t]); }
      }
      for (let i = 0; i + 1 < hit.length; i += 2) for (const [a, q] of [[hit[i], hit[i + 1]], [hit[i + 1], hit[i]]]) { if (!segs.has(key(a))) segs.set(key(a), []); segs.get(key(a)).push(q); }
    }
  let at = null;
  for (const [k, q] of segs) if (q.length === 1 && +k.split(',')[0] < 0) at = k;
  const pts = [], used = new Set();
  let p = segs.get(at)[0], from = at;
  pts.push(at.split(',').map((v) => v / 50));
  for (;;) {
    pts.push(p);
    used.add(from);
    const next = (segs.get(key(p)) ?? []).find((q) => !used.has(key(q)));
    if (!next) break;
    from = key(p);
    p = next;
  }
  return pts;
};
const handPts = simplify(contour(), 0.12);
const hand = pathOf([{ pts: handPts }], -HOT[0], HOT[1], 1);
console.log('hand', handPts.length, 'points');

const geo = { base, rails, rings, cells, hand };
save(geo);

const HM = await load('/src/lib/site/figs/hand-meeting.ts');
const look = (m) => { const p = m.pose(); return { yaw: Math.round((p.yaw * 1800) / Math.PI) / 10, arm: HM.armPath(p), rod: HM.rodPath(p), rings: HM.ringsPath(p.breath), st: m.status() }; };
const STILL = 7; // 秒
const rest = {}, still = {};
let at;
for (const t of ['A', 'B', 'C', 'D']) {
  const m = new HM.Meeting(t, HM.SEEDS[t][0]);
  rest[t] = look(m);
  for (let i = 0; i < STILL * 60; i++) { at = HM.handAt(HM.KEYS, (i + 1) / 60); m.step(at && HM.toWorld(at)); }
  still[t] = look(m);
  console.log(t, rest[t].yaw, rest[t].st, '→', still[t].yaw, still[t].st);
}
save({ ...geo, rest, still, at: [at.x, at.y] });
await close();
