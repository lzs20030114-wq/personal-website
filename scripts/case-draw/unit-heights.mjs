// 项目二「台面的高度」剖面图的线稿（案例页 UnitHeights，2026-12-07）。
//   node scripts/case-draw/unit-heights.mjs [试看.png]
// 正对着看的一排：沙发前的茶几 · 供猫使用的两层台（主角）· 餐桌，天花下挂着收起的单元，同一比例。
// 几何全取站上那一份：单元 = 预烘的布带轨迹（public/cohabit-bake，与实验 2-15 同一份布带、夹环、吊杆），
// 人和猫 = figure.ts，家具 = furnitureBoxes（靠近看图人的那只扶手不画，剖开能看见坐着的人）。
// 单元的间隔是真的 0.83 m；三组座位从房间里各取一组排成一排，左右间隔是排版。
// 写出 public/work/letting-agent/draw/unit-heights.svg（底色与线）和 src/lib/site/figs/unit-heights.json（标注用的点）。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { drawLines, pathOf, simplify } from './lines.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
const load = (p) => server.ssrLoadModule(p);
const solid = await load('/src/lib/space/cohabit-solid.ts');
const { unpackTrajectories } = await load('/src/lib/space/cohabit-bake-format.ts');
const { planLayout } = await load('/src/lib/space/unit-activation.ts');
const { RING } = await load('/src/lib/space/skin-ring.ts');
const { SQUARE } = await load('/src/lib/space/skin-square.ts');
const { ROOM, FIGURE } = await load('/src/lib/space/skin-grid.ts');
const { squarePlanLayout, bandAngle, furnRect } = await load('/src/lib/space/cohabit.ts');
const { unitMechMesh, hangerMesh, concatParts } = await load('/src/lib/space/unit-mechanism.ts');
const { rotateVertsY } = await load('/src/lib/space/skin-solid.ts');
const { seatPoints } = await load('/src/lib/space/cohabit-vignette.ts');
const { figureParts, catParts } = await load('/src/lib/space/figure.ts');
await server.close();

const { UNITS_PER_M: UPM, UNIT_TIERS, UNIT_DUAL_DEFS, UNIT_DUAL_OPTS, UNIT_ORDER, FRAMES, STEADY, TABLE_TOP, SHELTER, DUAL_RISE, PLATE } = solid;

// ---------------------------------------------------------------- 布带的轨迹（预烘的那份；对不上就现算）
const read = (name) => { const b = readFileSync(join(root, 'public/cohabit-bake', name)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const flat = unpackTrajectories(read('tiers.bin'), solid.bakedKey(UNIT_TIERS)) ?? new solid.UnitBaker().runAll();
const dual = unpackTrajectories(read('dual.bin'), solid.bakedKey(UNIT_DUAL_DEFS)) ?? new solid.UnitBaker(UNIT_DUAL_DEFS, FRAMES, UNIT_DUAL_OPTS).runAll();
const layout = squarePlanLayout(planLayout(8, RING.RADIUS_DEF, 'room'));
const rig = solid.rigFor(layout, flat[0]);

// ---------------------------------------------------------------- 一排里谁在哪（米；x = 0 是左边沙发的背面，看图人在 +z 那侧）
const PITCH = layout.pitchM;
const col = (k) => 0.695 + k * PITCH; // 第 k 列单元的芯
const COLS = 8, TEA = 1, MAIN = 4, DINE = 6; // 落下的三台在第几列
const SLAB = 0.065; // 台厚
const TOP = { tea: TABLE_TOP.sofaFront, teaUp: TABLE_TOP.sofaFront + DUAL_RISE, low: SHELTER.lowerTop, up: SHELTER.lowerTop + DUAL_RISE, dine: TABLE_TOP.chair };
const SEATS = {
  a: { kind: 'sofa', x: 0.4, face: [1, 0], lean: true, style: { hair: 'short', top: 'tee' } },
  b: { kind: 'armchair', x: col(MAIN) - 1.2 + 0.08, face: [1, 0], lean: false, style: { hair: 'ponytail' } }, // 座位点离台心 1.2 m
  c: { kind: 'chair', x: col(DINE) + PITCH, face: [-1, 0], lean: false, style: { hair: 'short', hat: 'cap' } },
};

// ---------------------------------------------------------------- 画面：1 m = S px；lines.mjs 的输入 y 向上（离地高）、z 朝看图人
const S = 150, W = 1072, H = 648, FLOOR = 596;
const PADX = (W - (SEATS.c.x + 0.26) * S) / 2;
const px = (X) => PADX + (X / UPM) * S;
const up = (Y) => ((ROOM.FLOOR_Y - Y) / UPM) * S;
const parts = [];
/** 世界坐标的网格收进来；g = 哪一组（a 茶几 · b 主角 · c 餐桌 · s 收起），kind = 画法 */
function add(g, kind, verts, idx) {
  const pos = new Float64Array(verts.length);
  for (let i = 0; i < pos.length; i += 3) { pos[i] = px(verts[i]); pos[i + 1] = up(verts[i + 1]); pos[i + 2] = (verts[i + 2] / UPM) * S; }
  parts.push({ id: String(parts.length), kind: `${g}.${kind}`, pos, idx });
}
/** 装置单位 → 世界：缩放 rig.s，芯在 (X, 0)，原点高 y0 */
const place = (verts, X, y0) => {
  const v = new Float32Array(verts.length);
  for (let i = 0; i < v.length; i += 3) { v[i] = X + verts[i] * rig.s; v[i + 1] = y0 + verts[i + 1] * rig.s; v[i + 2] = verts[i + 2] * rig.s; }
  return v;
};

// ---------------------------------------------------------------- 单元
const seams = []; // 相邻两条布带之间的中线（画面坐标，带深度）：布带的竖线由它画，一道缝一条
/** 一整圈布：二十片，每片从一条布带铺到下一条（按布的中线，不加台架里外皮与布厚那几毫米，台厚正好 6.5 cm） */
function skin(g, tracks, order, frame, X, y0) {
  const N = order.length;
  const m = concatParts(order.map((t, j) => {
    const q = solid.membraneVerts(tracks[t], frame, tracks[order[(j + 1) % N]], frame, N);
    const verts = place(rotateVertsY(Float32Array.from(q.verts), { radius: 0, angle: bandAngle(j) }), X, y0), n = verts.length / 6;
    seams.push({ g, mid: Array.from({ length: n }, (_, i) => { const c = [0, 1, 2].map((k) => (verts[i * 3 + k] + verts[(n + i) * 3 + k]) / 2); return [px(c[0]), up(c[1]), (c[2] / UPM) * S]; }) });
    return { verts, idx: Uint32Array.from(q.idx) };
  }));
  add(g, 'skin', m.verts, m.idx);
}
function clamps(g, traj, frame, X, y0) {
  const f = traj.frames[frame], n = traj.n;
  const top = -f[n] * 100, foot = -f[2 * n - 1] * 100;
  const m = unitMechMesh(SQUARE.RADIUS, SQUARE.THICK, top, foot, 48);
  add(g, 'clamp', place(m.alu.verts, X, y0), m.alu.idx);
  add(g, 'mech', place(m.dark.verts, X, y0), m.dark.idx);
  return { top: y0 + top * rig.s, foot: y0 + foot * rig.s };
}
/** 落下的一台：台面离地 topM；toward 给了就是两层，上层盖背向 toward 的半圈 */
function unit(g, k, topM, toward) {
  const X = col(k) * UPM;
  const bands = toward === undefined ? null : solid.shelterBands(toward);
  const tracks = bands ? dual : flat;
  const y0 = solid.rigYForTop(rig, tracks[0], topM);
  skin(g, tracks, UNIT_ORDER.map((t, j) => (bands && !bands[j] ? 3 : 0) + t), STEADY.formed, X, y0);
  const c = clamps(g, tracks[0], STEADY.formed, X, y0);
  const h = hangerMesh(), v = new Float32Array(h.verts.length), yTop = c.top - 5 * rig.s; // 吊杆：天花 → 上夹环的法兰
  for (let i = 0; i < v.length; i += 3) { v[i] = X + h.verts[i] * rig.s; v[i + 1] = h.verts[i + 1] * yTop; v[i + 2] = h.verts[i + 2] * rig.s; }
  add(g, 'rod', v, h.idx);
  return { x: px(X), top: up(c.top), foot: up(c.foot) };
}

// ---------------------------------------------------------------- 家具、人、猫
const SKIP = new Set(['eye', 'shine', 'nose', 'iris', 'iris2', 'frame', 'inner', 'stripe']);
const eyeOf = (fig) => {
  const b = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { mesh } of fig.filter((q) => q.tone === 'eye')) for (let i = 0; i < mesh.verts.length; i += 3) { b[0] = Math.min(b[0], mesh.verts[i]); b[1] = Math.max(b[1], mesh.verts[i]); b[2] = Math.min(b[2], mesh.verts[i + 1]); b[3] = Math.max(b[3], mesh.verts[i + 1]); }
  const Y = (b[2] + b[3]) / 2;
  return { x0: px(b[0]), x1: px(b[1]), y: up(Y), m: (ROOM.FLOOR_Y - Y) / UPM };
};
function seat(g) {
  const s = SEATS[g], spec = { kind: s.kind, x: s.x, y: 0, face: s.face, ergo: true }, r = furnRect(spec);
  solid.furnitureBoxes([r]).forEach((b, i) => {
    const arm = s.kind !== 'chair' && (i === 1 || i === 2);
    if (arm && b.cz > 0) return; // 剖开：近处的扶手不画
    const m = solid.boxesMesh([b]);
    add(g, arm ? 'arm' : 'furn', m.verts, m.idx);
  });
  const p = seatPoints([spec]).reduce((a, b) => (b.y > a.y ? b : a));
  const u = solid.seatSpecOf(r, p), q = Object.fromEntries(Object.entries(u).map(([k, v]) => [k, v * UPM]));
  const fig = figureParts({ x: p.x * UPM, z: p.y * UPM, footY: ROOM.FLOOR_Y, height: FIGURE.HEIGHT, yaw: solid.figureYaw(Math.atan2(s.face[1], s.face[0])), pose: 'sit', seat: q, lean: s.lean, style: s.style });
  for (const { tone, mesh } of fig) if (!SKIP.has(tone)) add(g, `man-${tone}`, mesh.verts, mesh.idx);
  return { x: px(p.x * UPM), eye: eyeOf(fig) };
}
/** 猫坐在台面靠近看图人的那一边（布筒前面），身子顺着台边、画直（台架里绕着芯弯）；dx = 离台心多远，face = 朝左 −1 / 朝右 1 */
const ringR = solid.platformBand(rig, flat).R;
function cat(g, k, dx, topM, face) {
  const fig = catParts({ x: (col(k) + dx) * UPM, z: ringR * UPM, footY: ROOM.FLOOR_Y - topM * UPM, unit: UPM, yaw: (-face * Math.PI) / 2, pose: 'sit', coat: 'ginger' });
  for (const { tone, mesh } of fig) if (!SKIP.has(tone)) add(g, `cat-${tone}`, mesh.verts, mesh.idx);
  return { eye: eyeOf(fig) };
}

const U = { a: unit('a', TEA, TOP.tea, Math.PI), b: unit('b', MAIN, TOP.low, Math.PI), c: unit('c', DINE, TOP.dine) };
// 收起的单元只算最左边那一台，其余平移
skin('s', flat, UNIT_ORDER, STEADY.stowed, col(0) * UPM, rig.stowY);
const ST = clamps('s', flat[0], STEADY.stowed, col(0) * UPM, rig.stowY);
const V = { a: seat('a'), b: seat('b'), c: seat('c') };
const C = { a: cat('a', TEA, 0.16, TOP.teaUp, 1), b: cat('b', MAIN, 0.1, TOP.low, -1) };

// ---------------------------------------------------------------- 深度图与线
const D = drawLines(parts, { right: [1, 0, 0], up: [0, 1, 0] }, { scale: 8, crease: 40, gap: 3, spacing: 0.4, innerSpacing: 1.2, minLen: 1.2, minInner: 3, eps: 0.5, tol: 0.08 });
const idAt = (x, y) => { const X = Math.floor((x - D.box[0] + D.PAD) * D.scale), Y = Math.floor((y - D.box[1] + D.PAD) * D.scale); return X < 0 || Y < 0 || X >= D.W || Y >= D.H ? -1 : D.ids[Y * D.W + X]; };
const zAt = (x, y) => { const X = Math.floor((x - D.box[0] + D.PAD) * D.scale), Y = Math.floor((y - D.box[1] + D.PAD) * D.scale); return X < 0 || Y < 0 || X >= D.W || Y >= D.H ? -Infinity : D.z[Y * D.W + X]; };

/** 看得见的那一片 → 闭合折线（px，y 向上）。test 按件的 kind 选；lo / hi 只取离地这段高度；pick(x, y, z) 再按画面位置与深度挑 */
function region(test, { lo = -1e9, hi = 1e9, pick } = {}) {
  const { W: w, H: h, ids, z, scale: s, PAD: pad, box } = D, K = w + 1;
  const on = parts.map((p) => test(p.kind));
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  parts.forEach((p, i) => { if (on[i]) for (let k = 0; k < p.pos.length; k += 3) { const x = (p.pos[k] - box[0] + pad) * s, y = (p.pos[k + 1] - box[1] + pad) * s; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
  x0 = Math.floor(x0) - 1; x1 = Math.ceil(x1) + 1;
  y0 = Math.max(Math.floor(y0) - 1, Math.round((lo - box[1] + pad) * s)); y1 = Math.min(Math.ceil(y1) + 1, Math.round((hi - box[1] + pad) * s));
  const inn = (x, y) => { if (x < x0 || x >= x1 || y < y0 || y >= y1) return false; const k = y * w + x; return ids[k] >= 0 && on[ids[k]] && (!pick || pick((x + 0.5) / s + box[0] - pad, (y + 0.5) / s + box[1] - pad, z[k])); };
  const next = new Map(), edge = (a, b) => { const q = next.get(a); if (q) q.push(b); else next.set(a, [b]); };
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      if (!inn(x, y)) continue;
      const v = y * K + x;
      if (!inn(x, y - 1)) edge(v, v + 1);
      if (!inn(x + 1, y)) edge(v + 1, v + 1 + K);
      if (!inn(x, y + 1)) edge(v + 1 + K, v + K);
      if (!inn(x - 1, y)) edge(v + K, v);
    }
  const loops = [];
  for (const a0 of next.keys())
    while (next.get(a0).length) {
      let b = next.get(a0).pop(), d = b - a0;
      const v = [a0];
      while (b !== a0) {
        v.push(b);
        const q = next.get(b), left = d === 1 ? K : d === K ? -1 : d === -1 ? -K : 1;
        const c = q.splice(Math.max(0, q.findIndex((e) => e - b === left)), 1)[0]; // 岔口左转：只靠一个角相接的两块分开
        d = c - b; b = c;
      }
      const pts = v.map((k) => [(k % K) / s + box[0] - pad, Math.floor(k / K) / s + box[1] - pad]);
      let area = 0;
      pts.forEach(([x, y], i) => { const [u, t] = pts[(i + 1) % pts.length]; area += (x * t - u * y) / 2; });
      if (Math.abs(area) < 3) continue;
      // 从最左下角与离它最远的点断开，两半各自化简
      let i0 = 0; pts.forEach((p, i) => { if (p[0] + p[1] < pts[i0][0] + pts[i0][1]) i0 = i; });
      const r = [...pts.slice(i0), ...pts.slice(0, i0)];
      let m = 0; r.forEach((p, i) => { if (Math.hypot(p[0] - r[0][0], p[1] - r[0][1]) > Math.hypot(r[m][0] - r[0][0], r[m][1] - r[0][1])) m = i; });
      loops.push([...simplify(r.slice(0, m + 1), 0.2).slice(0, -1), ...simplify([...r.slice(m), r[0]], 0.2).slice(0, -1)]);
    }
  return loops;
}
const n2 = (v) => String(Math.round(v * 100) / 100).replace(/^(-?)0\./, '$1.');
const closed = (loops) => loops.map((l) => 'M' + l.map(([x, y]) => `${n2(x)} ${n2(FLOOR - y)}`).join('L') + 'Z').join('');
const open = (lines) => pathOf(lines, 0, FLOOR, 2);

/** 高度在某一层台的台边那一条里（上下各放宽 m px） */
const inSlab = (y, tops, m) => tops.some((t) => y < t * S + m && y > (t - SLAB) * S - m);
/** 布带之间的缝：接缝片中线里看得见的几段。布筒上的竖线画到台面为止，贴着台面平走的那段不画，台边再各画一小道；靠近两侧的太密，不画 */
function seamLines(g, tops) {
  const out = [];
  for (const s of seams) {
    if (s.g !== g) continue;
    let run = [];
    const flush = () => { if (run.length > 1 && Math.abs(run[run.length - 1][1] - run[0][1]) > 4) out.push({ pts: simplify(run, 0.1) }); run = []; };
    s.mid.forEach(([u, v, d], i) => {
      const [u1, v1] = s.mid[Math.min(i + 1, s.mid.length - 1)], [u0, v0] = s.mid[Math.max(i - 1, 0)];
      const edge = inSlab(v, tops, 0) && d > 30 && Math.abs(v1 - v0) > Math.abs(u1 - u0);
      const tube = (!inSlab(v, tops, 0.3) || d < 21) && d > 8;
      const id = idAt(u, v);
      if ((edge || tube) && id >= 0 && parts[id].kind === `${g}.skin` && Math.abs(zAt(u, v) - d) < (tube && inSlab(v, tops, 9) ? 5 : 1.5)) run.push([u, v]);
      else flush();
    });
    flush();
  }
  return out;
}
/** 一件东西自己身上的线：两侧都还是它 */
const innerLines = (pre, min = 4) => D.lines.filter((l) => {
  if (!l.kind.startsWith(pre)) return false;
  let len = 0, good = 0, all = 0;
  for (let i = 1; i < l.pts.length; i++) {
    const [a, b] = [l.pts[i - 1], l.pts[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    len += d;
    const nx = -(b[1] - a[1]) / (d || 1), ny = (b[0] - a[0]) / (d || 1);
    for (const t of [0.2, 0.5, 0.8]) { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; all++; if ([-1, 1].every((k) => { const j = idAt(x + nx * k * 0.6, y + ny * k * 0.6); return j >= 0 && parts[j].kind.startsWith(pre); })) good++; }
  }
  return len >= min && good / all > 0.7;
});
const linesOf = (kinds, cls = ['sil', 'out']) => D.lines.filter((l) => kinds.includes(l.kind) && cls.includes(l.cls));

// ---------------------------------------------------------------- 写 SVG：粗细按线的性质分（剖到的最粗），主角那台用项目色
const INK = '#ebf2da', VIO = '#a49adc', VHI = '#c7bbf0';
const el = (d, c) => (d ? `<path class="${c}" d="${d}"/>` : '');
/** 一层台的台边：圆角照引擎，上下两条边拉平到标称高度（引擎里各档差不到 1 px） */
const slab = (g, top) => region((k) => k === `${g}.skin`, { lo: (top - SLAB) * S - 1, hi: top * S + 1, pick: (x, y, z) => z > 30 }).map((l) => {
  const q = l.map(([x, y]) => [x, y > top * S - 1 ? top * S : y < (top - SLAB) * S + 1 ? (top - SLAB) * S : y]);
  return q.filter((p, i) => { const a = q[(i + q.length - 1) % q.length], b = q[(i + 1) % q.length]; return !(a[1] === p[1] && b[1] === p[1]); });
});
/** 布筒连着翻到台面上去的那一小段弯（台边那一条由 slab 画） */
const tube = (g, tops) => region((k) => k === `${g}.skin`, { pick: (u, v, z) => z < 30 || !inSlab(v, tops, 0.3) });
/** 一片的轮廓里，外侧是空白的那几段 */
const outline = (loops) => loops.flatMap((l) => {
  const out = [];
  let run = null;
  for (let i = 0; i <= l.length; i++) {
    const a = l[i % l.length], b = l[(i + 1) % l.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (b[1] - a[1]) / d, ny = -(b[0] - a[0]) / d; // 逆时针一圈，右手边是外面
    const open = i < l.length && [0.2, 0.5, 0.8].filter((t) => idAt(a[0] + (b[0] - a[0]) * t + nx * 0.5, a[1] + (b[1] - a[1]) * t + ny * 0.5) < 0).length > 1;
    if (open) { if (!run) run = [a]; run.push(b); } else if (run) { out.push({ pts: run }); run = null; }
  }
  return out;
}).filter((l) => Math.abs(l.pts[0][1] - l.pts[l.pts.length - 1][1]) > 3);
const joints = (g) => D.lines.filter((l) => l.kind === `${g}.rod` && l.pts.every((p) => Math.abs(p[1] - l.pts[0][1]) < 0.3));
const unitSvg = (g, tops, v) => {
  const t = (c) => `${c}${v ? ' v' : ''}`, cloth = tube(g, tops);
  return [
    el(closed(cloth), t('tube')),
    el(open(seamLines(g, tops)), t('f')),
    el(open(outline(cloth)), t('s')),
    // 上夹环连法兰，下夹环只画夹圈
    el(closed(region((k) => k === `${g}.clamp` || k === `${g}.mech`, { lo: tops[0] * S })) + closed(region((k) => k === `${g}.clamp`, { hi: tops[0] * S })), t('s')),
    el(closed(region((k) => k === `${g}.rod`)), t('s')),
    el(open(joints(g)), t('f')),
    ...tops.map((h) => el(closed(slab(g, h)), t('slab'))),
  ].join('');
};
/** 坐着的人：整个人一圈轮廓，头发与帽子另铺一档平色，身上只留手臂那几条线 */
const man = (g) => el(closed(region((k) => k.startsWith(`${g}.man-`))), 'man') + el(closed(region((k) => k === `${g}.man-hair` || k === `${g}.man-hat`)), 'hair') + el(open(innerLines(`${g}.man-`, 11).filter((l) => /-(shirt|skin)$/.test(l.kind))), 'i');
const puss = (g) => el(closed(region((k) => k.startsWith(`${g}.cat-`))), 'cat');
const seatSvg = (g) => el(open(linesOf([`${g}.furn`])), 'o') + el(open(linesOf([`${g}.arm`])), 's') + el(open(innerLines(`${g}.furn`, 6)), 's');
const ceil = FLOOR - up(0);
const plateW = ((SQUARE.RADIUS + PLATE.outer) * rig.s * S) / UPM, plateH = (-(PLATE.y - PLATE.halfT) * S) / UPM;

const css = `path{fill:none;stroke:${INK};stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}.c{stroke-width:1.8;stroke-linecap:butt}.o{stroke-width:1.15}.s{stroke-width:.85;stroke-opacity:.75}.f{stroke-width:.5;stroke-opacity:.42}.i{stroke-width:.6;stroke-opacity:.5}.tube{stroke:none;fill:${INK};fill-opacity:.035}.stow{stroke-width:.9;stroke-opacity:.8;fill:${INK};fill-opacity:.05}.slab{stroke-width:1.6;fill:${INK};fill-opacity:.12}.man{stroke-width:1.15;fill:${INK};fill-opacity:.1}.hair{stroke:none;fill:${INK};fill-opacity:.12}.cat{stroke-width:1.1;fill:${INK};fill-opacity:.2}.hero .man{stroke-width:1.3;fill-opacity:.22}.hero .hair{fill-opacity:.2}.hero .cat{stroke-width:1.2;fill-opacity:.52}.v{stroke:${VIO}}.s.v{stroke-opacity:1;stroke-width:1}.f.v{stroke-opacity:.6}.tube.v{stroke:none;fill:${VIO};fill-opacity:.1}.slab.v{stroke:${VHI};stroke-width:1.8;fill:${VIO};fill-opacity:.42}.side{opacity:.88}`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><style>${css}</style>
<defs><g id="s">${el(closed(region((k) => k === 's.skin' || k === 's.clamp')), 'stow')}${el(open(seamLines('s', [])), 'f')}</g></defs>
${[0, 2, 3, 5, 7].map((k) => `<use href="#s" x="${n2(k * PITCH * S)}"/>`).join('')}
${el(Array.from({ length: COLS }, (_, k) => `M${n2(px(col(k) * UPM) - plateW)} ${n2(ceil)}v${n2(-plateH)}h${n2(2 * plateW)}v${n2(plateH)}`).join(''), 'f')}
<g class="side">${unitSvg('a', [TOP.tea, TOP.teaUp])}${seatSvg('a')}${man('a')}${puss('a')}</g>
<g class="side">${unitSvg('c', [TOP.dine])}${seatSvg('c')}${man('c')}</g>
<g class="side">${seatSvg('b')}</g>
<g class="hero">${unitSvg('b', [TOP.low, TOP.up], true)}${man('b')}${puss('b')}</g>
${el(`M${n2(PADX)} ${FLOOR}H${n2(W - PADX)}M${n2(PADX)} ${n2(ceil)}H${n2(W - PADX)}`, 'c')}
</svg>
`;
const r1 = (v) => Math.round(v * 10) / 10;
const out = {
  W, H, S, floor: FLOOR, ceil: r1(ceil), x0: r1(PADX), x1: r1(W - PADX), room: r1(((ROOM.FLOOR_Y / UPM) * 100)) / 100,
  half: r1((solid.platformSide(rig) / 2) * S),
  unit: { tea: r1(U.a.x), main: r1(U.b.x), dine: r1(U.c.x) },
  top: TOP,
  stowed: { x: [0, 2, 3, 5, 7].map((k) => r1(px(col(k) * UPM))), y: r1(FLOOR - up(ST.foot)) },
  eye: { x0: r1(V.b.eye.x1), x1: r1(C.b.eye.x0), y: r1(FLOOR - (V.b.eye.y + C.b.eye.y) / 2), m: [V.b.eye.m, C.b.eye.m].map((v) => Math.round(v * 1000) / 1000) },
};
mkdirSync(join(root, 'public/work/letting-agent/draw'), { recursive: true });
writeFileSync(join(root, 'public/work/letting-agent/draw/unit-heights.svg'), svg);
writeFileSync(join(root, 'src/lib/site/figs/unit-heights.json'), JSON.stringify(out, null, 1) + '\n');
console.log('svg', (svg.length / 1024).toFixed(1), 'KB', JSON.stringify(out));
if (process.argv[2]) {
  const { default: sharp } = await import('sharp');
  await sharp(Buffer.from(svg.replace('<defs>', `<rect width="${W}" height="${H}" fill="#01141b"/><defs>`)), { density: 144 }).png().toFile(process.argv[2]);
}
