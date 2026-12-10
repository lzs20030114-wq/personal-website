// 床架机构立体模型的核对（2026-12-10）：用查看页同一份几何（scene.ts），沿整段动作逐个姿态算
// ① 不同跟随体之间的件有没有互相穿进去（凸块分离轴测试，穿进 > 0.5 mm 才算）；
// ② 每个吊到板底的支架，顶端是不是落在它跟着动的那块板上（平放时量）；
// ③ 凸轮顶板条、球顶钢垫这两处接触有没有离开或顶进去；④ 床板面往下最低到哪。
// 滚轮在不在槽里没有单独查：滚轮和弧板是不同跟随体，跑出槽就会在 ① 里撞上槽壁或端板。
// 用法：node scripts/sleep-backrest/frame-3d/check.mjs [--flat-tip] [--both] [--step 0.25]
//   --flat-tip 另加「背放平就翻」0…20°；--both 往 +X、往 −X 翻各扫一遍
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const STEP = Number(arg('--step', '0.25'));
const SIDES = process.argv.includes('--both') ? [1, -1] : [1];
const TOL = 0.5;

const tmp = mkdtempSync(join(tmpdir(), 'frame-chk-'));
execFileSync(process.execPath, [join(here, '../frame.mjs'), join(tmp, 'f.json')], { stdio: ['ignore', 'ignore', 'inherit'] });
const F = JSON.parse(readFileSync(join(tmp, 'f.json'), 'utf8'));
rmSync(tmp, { recursive: true, force: true });

const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const SCN = await server.ssrLoadModule('/scripts/sleep-backrest/frame-3d/scene.ts');
await server.close();
const { createScene, poseAt, seqT, SEQ } = SCN;
const SC = createScene(F);

// ───────── 凸块的分离轴测试 ─────────
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nrm = (a) => { const l = Math.hypot(...a); return l < 1e-9 ? null : [a[0] / l, a[1] / l, a[2] / l]; };
function prep(pc) {
  const V = pc.V;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of V) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); }
  const fn = [], ed = [];
  const addDir = (list, d) => { if (!d) return; for (const e of list) if (Math.abs(dot(e, d)) > 0.9999) return; list.push(d); };
  for (const f of pc.F) {
    // 纽维尔法求面法向（退化面跳过）
    let n = [0, 0, 0];
    for (let i = 0; i < f.length; i++) { const a = V[f[i]], b = V[f[(i + 1) % f.length]]; n = [n[0] + (a[1] - b[1]) * (a[2] + b[2]), n[1] + (a[2] - b[2]) * (a[0] + b[0]), n[2] + (a[0] - b[0]) * (a[1] + b[1])]; }
    addDir(fn, nrm(n));
    for (let i = 0; i < f.length; i++) addDir(ed, nrm(sub(V[f[(i + 1) % f.length]], V[f[i]])));
  }
  return { V, lo, hi, fn, ed };
}
const span = (V, d) => { let a = Infinity, b = -Infinity; for (const p of V) { const v = dot(p, d); if (v < a) a = v; if (v > b) b = v; } return [a, b]; };
/** 穿进多深（> 0）；分开时返回负数（沿测过的轴最大的那道缝，是两块之间距离的下界） */
function depth(A, B) {
  let best = Infinity;
  const test = (d) => {
    const [a0, a1] = span(A.V, d), [b0, b1] = span(B.V, d);
    const o = Math.min(a1 - b0, b1 - a0);
    if (o < best) best = o;
    return o;
  };
  for (const d of A.fn) if (test(d) < -TOL) return best;
  for (const d of B.fn) if (test(d) < -TOL) return best;
  for (const e of A.ed) for (const f of B.ed) { const d = nrm(crs(e, f)); if (d && test(d) < -TOL) return best; }
  return best;
}
const boxHit = (A, B, m = 1) => A.lo[0] <= B.hi[0] + m && B.lo[0] <= A.hi[0] + m && A.lo[1] <= B.hi[1] + m && B.lo[1] <= A.hi[1] + m && A.lo[2] <= B.hi[2] + m && B.lo[2] <= A.hi[2] + m;

const NAME = { 0: '床架', 1: '托架', 2: '髋处槽板/滚轮', 3: '背推杆', 4: '腿推杆', 5: '上半段弧板/滚轮', 6: '锥销', 7: '凸轮鼓', 8: '下半段弧板/滚轮', 9: '翻身杠杆组', 10: '板条弧板/滚轮', 11: '凸轮轴组', 12: '膝铰', 13: '床尾滚轮', 20: '座板框' };
const label = (it) => (it.board ? `板 ${it.board}` : `${it.id}·${NAME[it.id] ?? it.id}`) + `〔${it.body}〕`;

function items(scene) {
  const out = [];
  for (const pt of scene.parts) pt.pieces.forEach((pc, i) => out.push({ id: pt.id, body: pt.body, j: pc.j ?? [], k: i, P: prep(pc) }));
  for (const bd of scene.boards) out.push({ board: bd.key, body: bd.body, j: bd.piece.j ?? [], k: 0, P: prep(bd.piece) });
  return out;
}

// 允许贴着的：同一跟随体；共一个铰接标签；板与板（板缝另算）
const skip = (A, B) => A.body === B.body || (A.board && B.board) || A.j.some((t) => B.j.includes(t));

function collide(scene) {
  const L = items(scene);
  const hits = [];
  for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) {
    const A = L[i], B = L[k];
    if (skip(A, B) || !boxHit(A.P, B.P)) continue;
    const d = depth(A.P, B.P);
    if (d > TOL) hits.push({ a: label(A), b: label(B), d, at: [A, B].map((X) => X.P.V.reduce((c, p) => [c[0] + p[0] / X.P.V.length, c[1] + p[1] / X.P.V.length, c[2] + p[2] / X.P.V.length], [0, 0, 0]).map((v) => v.toFixed(0)).join(',')).join(' / ') });
  }
  return hits;
}

// ───────── ① 沿整段动作扫 ─────────
const poses = [];
for (let t = 0; t <= seqT + 1e-9; t += STEP) { const { pose, stage } = poseAt(t); poses.push({ t, pose, act: SEQ[stage].act, name: SEQ[stage].name }); }
if (process.argv.includes('--flat-tip')) for (let tip = 0; tip <= 20; tip += 1) poses.push({ t: -1, pose: { knee: 0, back: 0, tip, lever: 1, pin: 1 }, act: 'tip', name: `背放平就翻 ${tip}°` });
const runs = SIDES.flatMap((side) => poses.map((p) => ({ ...p, side })));

const worst = new Map(); // a|b → {d, t, pose}
for (const ps of runs) {
  const sc = SC.build(ps.pose, ps.act, ps.side);
  for (const h of collide(sc)) {
    const key = [h.a, h.b].sort().join(' ⟂ ');
    const w = worst.get(key);
    if (!w || h.d > w.d) worst.set(key, { d: h.d, at: h.at, side: ps.side, t: ps.t, pose: ps.pose, name: ps.name, first: w?.first ?? ps.t });
    else if (w.first === undefined) w.first = ps.t;
  }
}
const f1 = (v) => v.toFixed(1);
console.log(`\n## ① 互相穿进去的件（${runs.length} 个姿态，往 ${SIDES.map((x) => (x > 0 ? '+X' : '−X')).join(' 与 ')} 翻，穿进 > ${TOL} mm）\n`);
if (!worst.size) console.log('- 没有');
for (const [k, w] of [...worst].sort((a, b) => b[1].d - a[1].d)) console.log(`- ${k}：最深 ${f1(w.d)}，往 ${w.side > 0 ? '+X' : '−X'} 翻、t ${f1(w.t)}（腿 ${f1(w.pose.knee)}° 背 ${f1(w.pose.back)}° 翻 ${f1(w.pose.tip)}°），最早 t ${f1(w.first)}；两块的中心 ${w.at}`);

// ───────── ② 吊到板底的支架落在哪块板上 ─────────
const flat = SC.build({ knee: 0, back: 0, tip: 0, lever: 0, pin: 0 }, '');
const inPoly = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
console.log('\n## ② 吊到板底的支架：顶端落在哪块板上（平放时）\n');
let bad = 0;
for (const pt of flat.parts) for (const h of pt.hangs) {
  const under = flat.boards.filter((bd) => inPoly(bd.poly, h.p[0], h.p[1]));
  const ok = under.some((bd) => bd.body === h.body);
  if (!ok) { bad++; console.log(`- ✗ ${h.what}〔跟着 ${h.body}〕顶在 (${f1(h.p[0])}, ${f1(h.p[1])})，上面是 ${under.map((u) => `${u.key}〔${u.body}〕`).join('、') || '没有板'}`); }
}
console.log(bad ? `- 共 ${bad} 处对不上` : '- 全部落在自己那块板上');

// ───────── ③ 接触：凸轮—板条底，球—钢垫 ─────────
console.log('\n## ③ 两处接触（整段动作）\n');
let camWorst = { gap: -Infinity, pen: -Infinity };
let ballWorst = { gap: -Infinity, pen: -Infinity };
for (const ps of runs) {
  if (ps.pose.tip < 0.01 && ps.pose.lever < 0.99) continue;
  const sc = SC.build(ps.pose, ps.act, ps.side);
  const cams = sc.parts.find((p) => p.body === 'cam-far').pieces.filter((pc) => !(pc.j ?? []).includes('shaft'));
  cams.forEach((pc, i) => {
    const bd = sc.boards.find((x) => x.body === `slat${i + 1}`);
    const d = depth(prep(pc), prep(bd.piece));
    if (d > 0) camWorst.pen = Math.max(camWorst.pen, d); else camWorst.gap = Math.max(camWorst.gap, -d);
  });
  const ball = sc.parts.find((p) => p.body === 'lever').pieces.find((pc) => (pc.j ?? []).includes('ball') && pc.V.length > 20);
  const pad = sc.parts.find((p) => p.body === 'T' && p.id === 9).pieces[0];
  const d = depth(prep(ball), prep(pad));
  if (d > 0) ballWorst.pen = Math.max(ballWorst.pen, d); else ballWorst.gap = Math.max(ballWorst.gap, -d);
}
const fx = (v) => (Number.isFinite(v) ? f1(v) : '—');
console.log(`- 凸轮顶板条底：最大分开（下界）${fx(camWorst.gap)}、最大顶进 ${fx(camWorst.pen)}（凸轮轮廓按 100 点取凸包，弦比真实轮廓略往里，所以会有零点几的缝）`);
console.log(`- 万向球顶钢垫（球贴上以后）：最大分开 ${fx(ballWorst.gap)}、最大顶进 ${fx(ballWorst.pen)}（球按多面体画，略小于真球）`);

// ───────── ④ 床板面往下最低到哪（不算床架本身）─────────
console.log('\n## ④ 床板面往下最低到哪（整段动作，床架本身不算）\n');
const low = new Map();
for (const ps of runs) {
  const sc = SC.build(ps.pose, ps.act, ps.side);
  for (const pt of sc.parts) {
    if (pt.body === 'world') continue;
    for (const pc of pt.pieces) for (const p of pc.V) { const k = `${pt.id}·${NAME[pt.id]}〔${pt.body}〕`; const w = low.get(k); if (!w || p[2] < w.z) low.set(k, { z: p[2], t: ps.t, side: ps.side }); }
  }
}
for (const [k, w] of [...low].sort((a, b) => a[1].z - b[1].z).slice(0, 6)) console.log(`- ${k}：z ${f1(w.z)}（t ${f1(w.t)}，往 ${w.side > 0 ? '+X' : '−X'} 翻）`);
