// 项目三 · 硬件落位与走线（课后清单 3-B3 余下的位置图、3-B4 接线与走线，2026-12-13 草案）。
//
// 两张平面图（出图原则：正投影，黑白为主，每张只有一样用点缀色 = 项目三的石板蓝 var(--slate)，与 frame-draw 同一个色值）：
//   hardware-plan  床的平面：床板分块，九件硬件与机构的执行器各在哪；点缀色只给触觉换能器
//   wiring         上半：控制器到每一件（供电 · 信号 · 线数）；下半：走线平面 + 髋线处剖面（平放 / 背 30°）；点缀色只给过活动处的线
// 文档：项目三_硬件落位与走线.md（数由本脚本打出来，照抄进去）。
//
// 几何从哪来（一个数不改）：
//   床板分块、转轴、各块怎么动 = src/lib/sleep/backrest.ts（bedPieces / xf / lineX / slatGeom，与 Lab 3-1、frame.mjs 同一份）
//   机构参数表 F = 现跑 scripts/sleep-backrest/frame.mjs 的输出（frame-draw 的做法）；跑不起来时读站上副本 src/lib/sleep/frame-params.json
//   床架的梁、托架、座板框（示意截面）与查干涉用的整套件 = src/lib/sleep/frame-scene.ts 的 createScene（只读，不改）
//   器件尺寸只取 reports/床体硬件选型研究.md 里写到的（BST-1 ⌀160 × 59、TT25-8 ⌀89 × 25 等），那里没有的写「选型研究里没有」。
// 全部是方案示意，没有做过样件。
//
// 用法：node scripts/sleep-backrest/wiring-draw.mjs [输出目录=项目三_床架机构]
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { createServer } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const OUT = resolve(process.argv[2] ?? join(root, '项目三_床架机构'));
mkdirSync(OUT, { recursive: true });

// ───────────── 参数表 F：现跑 frame.mjs（不改它）；跑不起来读站上副本 ─────────────
let F, F_FROM;
{
  const tmp = join(tmpdir(), `wiring-${process.pid}.json`);
  const run = spawnSync(process.execPath, [join(here, 'frame.mjs'), tmp], { stdio: 'pipe' });
  if (run.status === 0 && existsSync(tmp)) { F = JSON.parse(readFileSync(tmp, 'utf-8')); rmSync(tmp); F_FROM = 'frame.mjs（现跑）'; }
  else {
    F = JSON.parse(readFileSync(join(root, 'src/lib/sleep/frame-params.json'), 'utf-8'));
    F_FROM = 'src/lib/sleep/frame-params.json（frame.mjs 没跑起来，读站上副本）';
    console.log('frame.mjs 没跑起来：', String(run.stderr).slice(0, 300));
  }
}
const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const BR = await server.ssrLoadModule('/src/lib/sleep/backrest.ts');
const SCN = await server.ssrLoadModule('/src/lib/sleep/frame-scene.ts');
await server.close();
const { HIP, KNEE, LEN, HALF, A_HEAD, PELVIS_EDGE: b, lineX, yCross, slatGeom, bedPieces, xf, bodyPolys, pt, sub, dot, cross, norm } = BR;
const H = F.h, PLATE = 25;
const G = slatGeom(b, 6, { back: 30, knee: 10, tip: 20, side: 1 }, H); // 与 frame.mjs、frame-scene 同一个设计姿态
const PIECES = bedPieces(b, G);
const YC = yCross(b);
const SC = SCN.createScene(F);
const d2r = (d) => (d * Math.PI) / 180;
const len = (v) => Math.hypot(...v);
const dist = (p, q) => len(sub(p, q));
const f0 = (v) => (Math.abs(v) < 0.5 ? '0' : v.toFixed(0));
const f1 = (v) => (Math.abs(v) < 0.05 ? '0' : v.toFixed(1));
const range = (a, z, step) => { const r = []; for (let v = a; v <= z + 1e-9; v += step) r.push(+v.toFixed(6)); return r; };
const log = (...a) => console.log(...a);

// ───────────── 床架与托架的示意截面（抄自 src/lib/sleep/frame-scene.ts，2026-12-13 的版本；不在 frame.mjs 的参数表里）─────────────
const FR = {
  rail: [560, 600], railZ: [-175, -135], // 第 297、300 行：两侧纵梁 x ±560…600，z −175…−135，y 0…LEN + 40
  legsY: [0, 980, LEN], // 第 301–302 行：每侧三只脚，y 0 / 980 / LEN（各宽 40）
  cross: [[0, 25], [1142, 1172], [1340, 1370], [LEN - 10, LEN + 40]], // 第 311 行：四道横梁，z 同纵梁
  hipBlock: { x: [450, 600], y: [800, 1070], z: [-175, -129] }, // 第 309 行：托髋处弧板的块
  floor: -400, // 第 297 行
};
const CAR = {
  side: [420, 448], sideY: [40, 900], sideZ: [-75, -45], // 第 342–343 行：托架两根纵梁
  tail: [438, 448], tailY: [900, 1100], tailZ: [-115, -50], // 第 344–345 行：伸到座板下的那段
  crossY: [[40, 70], [165, 195], [790, 850]], crossZ: [-150, -125], // 第 349–351 行：三道横梁
  small: [30, 45], smallY: [165, 850], smallZ: [-150, -130], // 第 347 行：中线两侧的小纵梁
};
const HB_GAP = Math.ceil((F.clear?.head ?? 36.6) / 5) * 5 + 5; // 床头板离床板床头端（设计稿 §4：≥ 45）

// ───────────── 人：中间那个参照人体（1.67 m）与三个人的肩 ─────────────
const SH = pt('shoulder'); // [1.50 m, 1.67 m, 1.84 m] 三个人的肩离床头多远
const Y_SH = SH[1];
const Y_T = Math.round(Y_SH + (HIP - Y_SH) / 4); // 换能器对着的那一点：中间那个人肩到髋的前四分之一（胸背），取法见文档
const BODY = bodyPolys();

// ───────────── 器件（只取选型研究里写到的尺寸）─────────────
const DEV = {
  BST: { key: 'BST-1', d: 160, h: 59 }, // Dayton Audio BST-1：⌀160 × 59 mm，50 W，4 Ω，10–80 Hz
  TT: { key: 'TT25-8', d: 89, h: 25 }, // Dayton Audio TT25-8：⌀89 × 25 mm，15 W，8 Ω，20–80 Hz
};
const EDGE = 25; // 换能器外缘离板边（板缝）至少多少：取法
const KEEP = 10; // 平面上离别的件至少多少：取法
const CLR = 3; // 整段动作里离别的件至少多少（分离轴给的是距离下界）：取法

// ───────────── 几何小工具 ─────────────
const polyOf = (key) => PIECES.find((p) => p.key === key).poly;
const mirP = (poly) => poly.map(([x, y]) => [-x, y]).reverse();
function edgeDist(poly, p) { // 凸多边形：点到各边的有向距离的最小值（里面为正）
  let area = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], c = poly[(i + 1) % poly.length]; area += a[0] * c[1] - c[0] * a[1]; }
  const sg = Math.sign(area);
  let m = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], c = poly[(i + 1) % poly.length];
    const ex = c[0] - a[0], ey = c[1] - a[1], L = Math.hypot(ex, ey);
    m = Math.min(m, (sg * (ex * (p[1] - a[1]) - ey * (p[0] - a[0]))) / L);
  }
  return m;
}
function segDist(p, a, c) { const ex = c[0] - a[0], ey = c[1] - a[1]; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(p[0] - a[0] - t * ex, p[1] - a[1] - t * ey); }
function polyDist(poly, p) { // 点到凸多边形的距离（里面为负）
  const e = edgeDist(poly, p);
  if (e > 0) return -e;
  let m = Infinity; for (let i = 0; i < poly.length; i++) m = Math.min(m, segDist(p, poly[i], poly[(i + 1) % poly.length]));
  return m;
}
function hull2(pts) {
  const p = pts.map((q) => [q[0], q[1]]).sort((a, c) => a[0] - c[0] || a[1] - c[1]);
  if (p.length < 3) return p;
  const crs = (o, a, c) => (a[0] - o[0]) * (c[1] - o[1]) - (a[1] - o[1]) * (c[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && crs(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && crs(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
// 分离轴（抄 frame-3d/check.mjs 的做法）：两块凸体沿测过的轴最大的那道缝，是两块之间距离的下界；≤ 0 = 穿进去
const crs3 = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
const nrm3 = (a) => { const l = Math.hypot(...a); return l < 1e-9 ? null : [a[0] / l, a[1] / l, a[2] / l]; };
function prep(V, Fc) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of V) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); }
  const fn = [], ed = [];
  const addDir = (list, d) => { if (!d) return; for (const e of list) if (Math.abs(dot(e, d)) > 0.9999) return; list.push(d); };
  for (const f of Fc) {
    let n = [0, 0, 0];
    for (let i = 0; i < f.length; i++) { const a = V[f[i]], c = V[f[(i + 1) % f.length]]; n = [n[0] + (a[1] - c[1]) * (a[2] + c[2]), n[1] + (a[2] - c[2]) * (a[0] + c[0]), n[2] + (a[0] - c[0]) * (a[1] + c[1])]; }
    addDir(fn, nrm3(n));
    for (let i = 0; i < f.length; i++) addDir(ed, nrm3(sub(V[f[(i + 1) % f.length]], V[f[i]])));
  }
  return { V, lo, hi, fn, ed };
}
const spanOn = (V, d) => { let a = Infinity, c = -Infinity; for (const p of V) { const v = dot(p, d); if (v < a) a = v; if (v > c) c = v; } return [a, c]; };
function sepGap(A, B, enough) {
  let best = -Infinity;
  const test = (d) => { const [a0, a1] = spanOn(A.V, d), [b0, b1] = spanOn(B.V, d); const g = Math.max(b0 - a1, a0 - b1); if (g > best) best = g; return g >= enough; };
  for (const d of A.fn) if (test(d)) return best;
  for (const d of B.fn) if (test(d)) return best;
  for (const e of A.ed) for (const f of B.ed) { const d = nrm3(crs3(e, f)); if (d && test(d)) return best; }
  return best;
}
const near = (A, B, m) => A.lo[0] <= B.hi[0] + m && B.lo[0] <= A.hi[0] + m && A.lo[1] <= B.hi[1] + m && B.lo[1] <= A.hi[1] + m && A.lo[2] <= B.hi[2] + m && B.lo[2] <= A.hi[2] + m;
/** 换能器：圆柱（16 边），顶面贴板底（z = −25），在板坐标里 */
function puckLocal(c, dev, n = 16) {
  const r = dev.d / 2, top = [], bot = [];
  for (let i = 0; i < n; i++) { const a = (2 * Math.PI * i) / n; top.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), -PLATE]); bot.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), -PLATE - dev.h]); }
  const Fc = [Array.from({ length: n }, (_, i) => i), Array.from({ length: n }, (_, i) => n + i)];
  for (let i = 0; i < n; i++) { const k = (i + 1) % n; Fc.push([i, k, n + k, n + i]); }
  return { V: [...top, ...bot], F: Fc };
}

// ───────────── 1. 触觉换能器的位置 ─────────────
// 取法（文档 §1）：每块活动的背板（T、B、Pm、Pp）各一只，螺接在板底面（选型研究：装在背板底面、每块板一只）；
// 外缘离板缝 ≥ 25；平面上离别的件 ≥ 10（件 = 平放时 z 落在换能器那一层的立体模型里的件：滚轮站、弧板、杠杆、钢垫、下挡、凸轮鼓、托架的梁……）；
// 在这些里取离「对着胸背的那一点」最近的：中线上的板对 (0, Y_T)，侧板对 (∓180, Y_T)（骨盆外缘那条纵线，板的切法本来就以它为基准）；
// 只在躯干那一段（中间那个人的肩 Y_SH 到髋 935）里取；最后沿整段动作（两边翻、背放平就翻）逐个姿态查离别的件 ≥ 3。
const P0 = { knee: 0, back: 0, tip: 0, lever: 0, pin: 0 };
const flatParts = [];
for (const side of [1, -1]) for (const pt0 of SC.build(P0, '', side).parts) for (const pc of pt0.pieces) {
  let zl = Infinity, zh = -Infinity; for (const v of pc.V) { zl = Math.min(zl, v[2]); zh = Math.max(zh, v[2]); }
  flatParts.push({ id: pt0.id, body: pt0.body, zl, zh, hull: hull2(pc.V) });
}
function staticOk(c, dev) {
  const zb = -PLATE - dev.h;
  for (const q of flatParts) if (q.zh > zb - KEEP && q.zl < -PLATE - 0.5 && polyDist(q.hull, c) < dev.d / 2 + KEEP) return false;
  return true;
}
function candidates(poly, dev, target, yBand) {
  const out = [];
  const xs = poly.map((q) => q[0]), ys = poly.map((q) => q[1]);
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 5) for (let y = Math.max(Math.min(...ys), yBand[0]); y <= Math.min(Math.max(...ys), yBand[1]); y += 5) {
    const c = [x, y];
    if (edgeDist(poly, c) < dev.d / 2 + EDGE) continue;
    if (!staticOk(c, dev)) continue;
    out.push({ c, dT: Math.hypot(x - target[0], y - target[1]) });
  }
  return out.sort((a, c2) => a.dT - c2.dT);
}
const BAND = [Y_SH, HIP];
const SLOTS = [
  { piece: 'T', dev: DEV.TT, target: [0, Y_T] },
  { piece: 'B', dev: DEV.TT, target: [0, Y_T] },
  { piece: 'Pm', dev: DEV.BST, target: [-b, Y_T] },
];
for (const s of SLOTS) { s.cands = candidates(polyOf(s.piece), s.dev, s.target, BAND); s.pick = s.cands[0]; s.reject = []; }
// 整段动作的姿态（与 check.mjs 一样走查看页的步序，两边翻；另加背放平就翻）
const SWEEP_SCENE = [];
for (const side of [1, -1]) {
  for (const t of range(0, SCN.seqT, 0.5)) { const { pose, stage } = SCN.poseAt(t); SWEEP_SCENE.push({ P: pose, act: SCN.SEQ[stage].act, side }); }
  for (const tip of range(0, 20, 1)) SWEEP_SCENE.push({ P: { knee: 0, back: 0, tip, lever: 1, pin: 1 }, act: 'tip', side });
}
function placed() { // 四只：T、B、Pm，以及 Pm 的镜像在 Pp
  const o = [];
  for (const s of SLOTS) if (s.pick) { o.push({ piece: s.piece, dev: s.dev, c: s.pick.c, slot: s }); if (s.piece === 'Pm') o.push({ piece: 'Pp', dev: s.dev, c: [-s.pick.c[0], s.pick.c[1]], slot: s }); }
  return o;
}
function sweepCheck(list) {
  const worst = new Map();
  for (const { P, act, side } of SWEEP_SCENE) {
    const sc = SC.build(P, act, side);
    const pucks = list.map((u) => { const L = puckLocal(u.c, u.dev); const m = sc.bodyMap(u.piece); return { u, A: prep(L.V.map(m), L.F) }; });
    const others = [];
    for (const pt0 of sc.parts) for (const pc of pt0.pieces) others.push({ what: `件 ${pt0.id}〔${pt0.body}〕`, pc });
    for (const bd of sc.boards) others.push({ what: `板 ${bd.key}`, pc: bd.piece, board: bd.key });
    for (const { u, A } of pucks) {
      for (const o of others) {
        if (o.board === u.piece) continue;
        let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
        for (const p of o.pc.V) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); }
        if (!near(A, { lo, hi }, CLR)) continue;
        const g = sepGap(A, prep(o.pc.V, o.pc.F), CLR);
        if (g < CLR) { const w = worst.get(u.piece); if (!w || g < w.g) worst.set(u.piece, { g, what: o.what, P, side }); }
      }
      for (const { u: v, A: B2 } of pucks) if (v !== u && near(A, B2, CLR)) { const g = sepGap(A, B2, CLR); if (g < CLR) worst.set(u.piece, { g, what: `换能器 ${v.piece}`, P, side }); }
    }
  }
  return worst;
}
let rounds = 0, bad;
for (;;) {
  bad = sweepCheck(placed());
  rounds++;
  if (!bad.size || rounds >= 8) break;
  for (const s of SLOTS) {
    const w = bad.get(s.piece) ?? (s.piece === 'Pm' ? bad.get('Pp') : undefined);
    if (!w || !s.pick) continue;
    const c0 = s.pick.c;
    s.reject.push({ c: c0, why: w.what });
    s.cands = s.cands.filter((q) => Math.hypot(q.c[0] - c0[0], q.c[1] - c0[1]) > 15);
    s.pick = s.cands[0];
  }
}
const PUCKS = placed();
// 同一块板上两种器件放不放得下（只按平放时的件查，不扫动作）：给文档的对照表
const FEAS = [];
for (const piece of ['T', 'B', 'Pm']) for (const dev of [DEV.BST, DEV.TT]) {
  const tg = piece === 'Pm' ? [-b, Y_T] : [0, Y_T];
  const cs = candidates(polyOf(piece), dev, tg, BAND);
  FEAS.push({ piece, dev: dev.key, at: cs[0]?.c, dT: cs[0]?.dT });
}
// B 为什么放不下：B 上边缘够宽的点（离板缝 ≥ 25 + 半径）逐个看挡住它的是哪些件
const B_BLOCK = (() => {
  const dev = DEV.TT, poly = polyOf('B'), n = new Map();
  let pts = 0;
  const xs = poly.map((q) => q[0]), ys = poly.map((q) => q[1]);
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 5) for (let y = Math.min(...ys); y <= Math.max(...ys); y += 5) {
    const c = [x, y];
    if (edgeDist(poly, c) < dev.d / 2 + EDGE) continue;
    pts++;
    const zb = -PLATE - dev.h;
    const ids = new Set();
    for (const q of flatParts) if (q.zh > zb - KEEP && q.zl < -PLATE - 0.5 && polyDist(q.hull, c) < dev.d / 2 + KEEP) ids.add(`${q.id}〔${q.body}〕`);
    for (const id of ids) n.set(id, (n.get(id) ?? 0) + 1);
  }
  return { pts, ids: [...n.entries()].sort((a, c) => c[1] - a[1]) };
})();
const torsoPoly = BODY[0]; // 躯干连两腿一块，凹多边形
function inPoly(poly, p) { let k = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], c = poly[j]; if ((a[1] > p[1]) !== (c[1] > p[1]) && p[0] < ((c[0] - a[0]) * (p[1] - a[1])) / (c[1] - a[1]) + a[0]) k = !k; } return k; }
const torsoEdge = (c) => { let m = Infinity; for (let i = 0; i < torsoPoly.length; i++) m = Math.min(m, segDist(c, torsoPoly[i], torsoPoly[(i + 1) % torsoPoly.length])); return inPoly(torsoPoly, c) ? m : -m; }; // > 0 = 在中间那个人的轮廓里面多深

log(`\n参数表：${F_FROM}；转轴高出床板面 ${H}；对着的胸背点 y ${Y_T}（中间那个人肩 ${Y_SH}，三个人的肩 ${SH.join(' / ')}）`);
log(`\n## 1. 触觉换能器（查了 ${rounds} 轮，${bad.size ? '还有没过的：' + [...bad.entries()].map(([k, w]) => `${k} 离 ${w.what} ${f1(w.g)}`).join('；') : '整段动作两边翻都离别的件 ≥ ' + CLR}）`);
for (const u of PUCKS) {
  const poly = u.piece === 'Pp' ? mirP(polyOf('Pm')) : polyOf(u.piece);
  log(`- ${u.piece} · ${u.dev.key}：中心 (${f0(u.c[0])}, ${f0(u.c[1])})；离中线 ${f0(Math.abs(u.c[0]))}；离床头 ${f0(u.c[1])}；外缘离板缝 ${f0(edgeDist(poly, u.c) - u.dev.d / 2)}；离对着的点 ${f0(Math.hypot(u.c[0] - (u.piece === 'Pm' ? -b : u.piece === 'Pp' ? b : 0), u.c[1] - Y_T))}；中心${torsoEdge(u.c) > 0 ? '在中间那个人的轮廓里 ' + f0(torsoEdge(u.c)) : '在轮廓外 ' + f0(-torsoEdge(u.c))}；离人背（床垫顶面）${PLATE + 220}（板 25 + 床垫 220），装上后板底以下占到 z ${-PLATE - u.dev.h}`);
}
for (const s of SLOTS) if (s.reject.length) log(`  ${s.piece} 先试的点被挪开：${s.reject.map((r) => `(${f0(r.c[0])}, ${f0(r.c[1])}) 碰到 ${r.why}`).join('；')}`);
log('- 每块板两种器件放不放得下（平放查，躯干那一段里离对着的点最近的）：');
for (const q of FEAS) log(`  ${q.piece} · ${q.dev}：${q.at ? `(${f0(q.at[0])}, ${f0(q.at[1])})，离对着的点 ${f0(q.dT)}` : '放不下'}`);
log(`  B 上够宽的点 ${B_BLOCK.pts} 个，挡住它们的件（被挡的点数）：${B_BLOCK.ids.map(([k, v]) => `${k} ${v}`).join('；')}`);

// ───────────── 2. 别的几件放在哪 ─────────────
// 传感条（选型研究：床垫下、背板上、对着胸，按床宽分左中右三段，每段整段落在同一块板上）。
// 两条斜线在胸背那一段把背板切成 Pm | T | Pp，所以三段分别落在这三块上；那条线取中间那个人与最矮那个人的肩之间（取法）。
const Y_S = Math.round((SH[0] + SH[1]) / 2);
const nX = Math.abs(F.tipStations.perp[0]); // 斜线法向的 x 分量：板缝内收 EDGE 在 x 上要除以它
const halfT = (y) => (A_HEAD * (YC - y)) / YC; // T 在 y 处的半宽
const STRIP = { y: Y_S, mid: [-(halfT(Y_S) - EDGE / nX), halfT(Y_S) - EDGE / nX], side: [halfT(Y_S) + EDGE / nX, HALF - EDGE] };
const segLen = { mid: STRIP.mid[1] - STRIP.mid[0], side: STRIP.side[1] - STRIP.side[0] };
// 扬声器（选型研究：背板上端、朝枕位、留 0.2–0.5 L 密闭腔；2607 需求：跟随背板）：T 的床头端、中线上。⌀46 单元的中心离床头端 23（示意）
const SPK = { c: [0, 23], d: 46 };
// 床头灯：床头板，固定；发光面按选型研究估算时用的 1.2 × 0.4 m（横向 1200）。床头板离床板床头端 HB_GAP
// 床边按键：选型研究「床边，位置固定」；床上位置固定、又够得着枕头的只有床头板，取床头板 −X 那一角，和信号线同一侧（取法，哪一侧没定）
const KEYS = { x: [-590, -430], big: [-470, -HB_GAP - 20], y: -HB_GAP };
// 起夜光：床架下沿、朝地；两侧纵梁的外下沿（取法：两侧，床尾那段没画）
const FLOOR_LIGHT = { x: HALF - 4, y: [40, LEN - 40] };
// 控制器、电源、后备电池：一只控制箱，挂在座板那一段的两道横梁（y 1142–1172 与 1340–1370）之间、横梁以下（座板会动，箱子不挂在座板上）
const BOX = { x: [-170, 170], y: [1182, 1330], z: [-245, -180] };
// 床脚称重（可选）：四个角的脚下各一只（立体模型的床架每侧三只脚，中间那只要去掉或也加称重）
const CELLS = [[-580, 20], [580, 20], [-580, LEN + 20], [580, LEN + 20]];
// 床头处侧板翻起时最多伸出床宽多少（床头灯往两侧包时要让开）
const sideSwingHead = (() => { let m = 0; for (const side of [1, -1]) for (const t of range(0, 20, 0.5)) for (const back of [0, 30]) { const piece = side > 0 ? 'Pm' : 'Pp'; for (const y of [0, 100, 200, 300]) { const q = xf([-side * HALF, y, -PLATE], piece, { back, knee: back ? 10 : 0, tip: t, side }, b, H); m = Math.max(m, Math.abs(q[0]) - HALF); } } return m; })();
log(`\n## 2. 别的几件`);
log(`- 传感条：y ${Y_S}；中段（T）x ${f0(STRIP.mid[0])}…${f0(STRIP.mid[1])}，长 ${f0(segLen.mid)}；两侧（Pm / Pp）|x| ${f0(STRIP.side[0])}…${f0(STRIP.side[1])}，各长 ${f0(segLen.side)}；T 在这条线上宽 ${f0(2 * halfT(Y_S))}；换做 y ${SH[0]}（最矮那个人的肩）中段只剩 ${f0(2 * (halfT(SH[0]) - EDGE / nX))}，y ${Y_T} 时 ${f0(Math.max(0, 2 * (halfT(Y_T) - EDGE / nX)))}`);
log(`- 床头板离床板床头端 ${HB_GAP}（设计稿 §4）；侧板翻起时床头那一段板底最多伸出床宽 ${f1(sideSwingHead)}`);

// ───────────── 3. 过活动处的线：两端怎么挂，线长在整段动作里变多少 ─────────────
// 算法：线的一头挂在动的那块（托架 / 座板 / 侧板 / T / 推杆壳体）上的一点 M，另一头挂在不动（或另一块）上的一点 A。
// 沿整段动作（两边翻：腿 0→10、背 0→30、翻 0→20；另加背放平就翻），每 0.5° 用 backrest.ts 的 xf 把两点变到世界坐标，
// 量两点的直线距离 d；Δ = d 的最大 − 最小 = 这一段线要吃掉的长度变化（拖链、弹簧线或下垂的弯都按它定）。
// M、A 各给一组候选（都在真有的梁或板底上，截面抄自 frame-scene.ts），取 Δ 最小的一对。
// 两点都落在转轴上时 Δ = 0；这张床四类转轴都高出床板面 195、在床垫里，线够不着，所以 Δ 只能压小、压不到零。
const SWEEP_BED = [];
for (const side of [1, -1]) {
  for (const k of range(0, 10, 0.5)) SWEEP_BED.push({ back: 0, knee: k, tip: 0, side });
  for (const a of range(0.5, 30, 0.5)) SWEEP_BED.push({ back: a, knee: 10, tip: 0, side });
  for (const t of range(0.5, 20, 0.5)) SWEEP_BED.push({ back: 30, knee: 10, tip: t, side });
  for (const t of range(0.5, 20, 0.5)) SWEEP_BED.push({ back: 0, knee: 0, tip: t, side });
}
const S0 = { back: 0, knee: 0, tip: 0, side: 1 };
/** 推杆壳体绕尾铰摆：壳体上离尾铰 k、往下 o 的一点（电机挂在外管下面） */
function actPt(A, piece, k, o, s) {
  const head = xf(A.head, piece, s, b, H);
  const u = norm(sub(head, A.tail));
  const w = norm([0, -u[2], u[1]]);
  return [A.tail[0] + k * u[0] + o * w[0], A.tail[1] + k * u[1] + o * w[1], A.tail[2] + k * u[2] + o * w[2]];
}
function bodyPt(body, p, s) {
  if (body === 'world') return p;
  if (body === 'act:back') return actPt(F.backAct, 'B', p[0], p[1], s);
  if (body === 'act:leg') return actPt(F.legAct, 'seat', p[0], p[1], s);
  return xf(p, body, s, b, H);
}
function lengthOf(A, M) {
  const ds = SWEEP_BED.map((s) => dist(bodyPt(A.body, A.p, s), bodyPt(M.body, M.p, s)));
  return { d0: dist(bodyPt(A.body, A.p, S0), bodyPt(M.body, M.p, S0)), dmin: Math.min(...ds), dmax: Math.max(...ds) };
}
const hipR = (p) => Math.hypot(p[1] - HIP, p[2] - H);
const slantR = (p, side) => { const ax = BR.tipAxis(side, b, H); return len(cross(sub(p, ax.a), ax.u)); };
const grid = (xs, ys, zs) => { const o = []; for (const x of xs) for (const y of ys) for (const z of zs) o.push([x, y, z]); return o; };
const perpT = F.tipStations.perp; // 垂直于 +X 斜线、指向 Pm 那边
const YCR = 760; // 侧板过斜线的那一点：下半段滚轮站（y 796 / 844）与凸轮鼓（y 660–776，|x| ≤ 27）之间，取法
const cSl = [lineX(YCR, 1, b), YCR];
const CROSS = [];
// 候选只取真有的件上的点，且两点之间那段在平放时不穿过髋处托弧板的块与弧板（y 773–1097、|x| 450–490）
for (const sd of [1, -1]) { // 髋 · 托架 → 床架：+X 走动力线，−X 走信号线
  const X = sd * 434;
  CROSS.push({
    key: sd > 0 ? 'hip+' : 'hip-', name: `髋 · 托架 → 床架（${sd > 0 ? '+X 侧' : '−X 侧'}）`, where: '髋横缝', theta: 30,
    mov: { body: 'B', cand: [[X, 790, -150], [X, 820, -150], ...grid([X], range(700, 900, 20), [-75])] },
    fix: { body: 'world', cand: [...grid([sd * 560], range(600, 790, 10), [-135, -155, -175]), ...grid([X], [1142], range(-175, -135, 10))] },
    ok: (M, A) => (Math.abs(A[0]) < 500 ? true : M[1] <= 795 && A[1] <= 795), // 挂到纵梁上时整段在弧板的块的床头一侧
  });
}
for (const sd of [-1, 1]) { // 髋 · 座板 → 床架：两侧的板条电机（减速箱挂在座板框上）
  const m = (x) => (sd < 0 ? x : -x);
  CROSS.push({
    key: sd < 0 ? 'seat-' : 'seat+', name: `髋 · 座板 → 床架（板条电机，${sd < 0 ? '−X' : '+X'}）`, where: '髋横缝', theta: 10,
    mov: { body: 'seat', cand: [[m(-360), 956, -150]] }, // 减速箱底面
    fix: { body: 'world', cand: [...grid([-360, -326].map(m), [1142], [-135, -155, -175]), ...grid([m(-450)], range(960, 1070, 10), [-160, -175])] },
    ok: () => true,
  });
}
for (const sd of [1, -1]) { // 斜线 · 侧板 → 托架：Pm 过 +X 斜线的下半段（往 +X 翻时转），Pp 过 −X 斜线的下半段
  const m = (p) => (sd > 0 ? p : [-p[0], p[1], p[2]]);
  const piece = sd > 0 ? 'Pm' : 'Pp';
  const on = (s, z) => [cSl[0] + perpT[0] * s, cSl[1] + perpT[1] * s, z];
  CROSS.push({
    key: sd > 0 ? 'slantM' : 'slantP', name: `斜线 · ${piece} → 托架（${sd > 0 ? '+X' : '−X'} 斜线下半段）`, where: '斜线', theta: 20,
    mov: { body: piece, cand: [15, 25, 40, 60].map((s) => m(on(s, -40))) },
    fix: { body: 'B', cand: [...[15, 25, 40, 60].map((s) => m(on(-s, -40))), ...grid([-37.5].map((x) => sd * x), range(640, 790, 10), [-130]), ...grid([-80, -65, -50].map((x) => sd * x), [790], [-125, -150])] },
    ok: () => true, // 都在下半段那块弧板（y 796，垂直于斜线）的床头一侧，和它平行
  });
}
CROSS.push({ // 两条斜线的交点 · T → 托架：T 往哪边翻都绕这一点正上方的那条线转
  key: 'apex', name: 'T → 托架（两条斜线的交点）', where: '斜线交点', theta: 20,
  mov: { body: 'T', cand: [[0, 585, -40], [0, 570, -40], [0, 560, -40]] },
  fix: { body: 'B', cand: [...grid([0], [625, 640, 655], [-40]), ...grid([0], [552, 560, 572], [-117]), ...grid([-37.5, 37.5], range(560, 700, 20), [-130]), [0, 660, -74]] },
  ok: () => true,
});
for (const [key, nm, A, beam] of [['pushBack', '背推杆尾铰', F.backAct, [1340, 1370]], ['pushLeg', '腿推杆尾铰', F.legAct, [1142, 1172]]]) {
  CROSS.push({
    key, name: `${nm}（推杆壳体绕尾铰摆）`, where: '推杆尾铰', theta: NaN,
    mov: { body: key === 'pushBack' ? 'act:back' : 'act:leg', cand: [[70, 45]] },
    fix: { body: 'world', cand: grid([A.tail[0]], range(beam[0], beam[1], 15), [-135]) },
    ok: () => true,
  });
}
const R_REF = H + 40; // 两头挨着缝装在板底下 15 时离转轴多远
for (const c of CROSS) {
  let best = null;
  const all = [];
  for (const mp of c.mov.cand) for (const ap of c.fix.cand) {
    if (!c.ok(mp, ap)) continue;
    const M = { body: c.mov.body, p: mp }, A = { body: c.fix.body, p: ap };
    const L = lengthOf(A, M);
    const D = L.dmax - L.dmin;
    all.push([D, mp, ap, L.dmax]);
    if (!best || D < best.D - 0.05 || (Math.abs(D - best.D) <= 0.05 && L.dmax < best.dmax)) best = { M, A, D, ...L };
  }
  c.best = best;
  c.ref = Number.isFinite(c.theta) ? 2 * R_REF * Math.sin(d2r(c.theta) / 2) : NaN; // 对照：Δ ≈ 2 r sin(θ/2)
  if (process.env.DBG) { all.sort((a, z) => a[0] - z[0]); log(c.key, all.slice(0, 8).map((q) => `${f1(q[0])} M(${q[1].map(f0)}) A(${q[2].map(f0)}) L${f0(q[3])}`).join('\n   ')); }
}
log('\n## 3. 过活动处：两端挂在哪、线长变多少');
for (const c of CROSS) {
  const B0 = c.best;
  log(`- ${c.name}：动的一头 ${B0.M.body} (${B0.M.p.map(f0).join(', ')})，另一头 ${B0.A.body} (${B0.A.p.map(f0).join(', ')})；平放 ${f0(B0.d0)}，整段 ${f0(B0.dmin)}…${f0(B0.dmax)}，Δ ${f1(B0.D)}${Number.isFinite(c.ref) ? `；两头挨着缝装（离转轴 ${R_REF}）≈ ${f0(c.ref)}` : ''}`);
}
const CR = Object.fromEntries(CROSS.map((c) => [c.key, c]));
const SLACK = 15; // 过活动处的线比两端最远时再多留多少：取法
const Lc = (k) => CR[k].best.dmax + SLACK; // 这一段线的长度

// ───────────── 4. 每件怎么接、走哪、过哪几处活动的地方 ─────────────
// 线数只按选型研究写到的接法数；研究里没有的记 null（图上写「?」）。
// 开关的接法照选型研究写按键的那句（「每只键一根线加公共地，3.3 V」），每一组过活动处时带一根公共地：取法。
// 传感条每段过活动处按 3 根算（条旁边那块电荷放大器的供电、地、输出）：取法，选型研究只写了「屏蔽线 → 紧挨着的电荷放大」。
const PIN = (side, station) => F.lock.pins.find((q) => q.side === side && q.station === station).p;
const pinOn = (q) => (q.station === 'upper' ? (q.side > 0 ? 'Pp' : 'Pm') : 'B'); // 上半段的销装在侧板上的弧板里，下半段的在托架
const AMP = { T: [0, 405], Pm: [-140, 440], Pp: [140, 440] }; // 传感条三段的电荷放大器（板底，示意；尺寸选型研究里没有）
// 走线的折点（平放，世界坐标）：床架上的干线走纵梁下面（z −180，纵梁最低 −175），托架上的走横梁 y 790–850 的底面与中线两侧小纵梁
const WP = {
  boxP: [BOX.x[1], 1256, -200], boxS: [BOX.x[0], 1256, -200],
  railP: [580, 1256, -180], railS: [-580, 1256, -180], railP0: [580, 610, -180], railS0: [-580, 610, -180],
  cbP: [CR['hip+'].best.M.p[0], 820, -150], cbS: [CR['hip-'].best.M.p[0], 820, -150],
  sbP: [37.5, 820, -150], sbS: [-37.5, 820, -150],
};
const M_ = (k) => CR[k].best.M.p, A_ = (k) => CR[k].best.A.p;
const boardLine = (piece, pts) => pts.map((p) => (p.length === 2 ? [p[0], p[1], -40] : p)); // 板底下 15
// 每件一条路线（列出折点；过活动处那一段用 Lc 代替直线）
const ROUTE = {
  P_hip: [WP.boxP, WP.railP, WP.railP0, A_('hip+'), 'hip+', M_('hip+'), WP.cbP, WP.sbP],
  S_hip: [WP.boxS, WP.railS, WP.railS0, A_('hip-'), 'hip-', M_('hip-'), WP.cbS, WP.sbS],
};
function runLen(list) {
  let s = 0, prev = null, skip = false;
  for (const q of list) {
    if (typeof q === 'string') { s += Lc(q); skip = true; continue; }
    if (prev && !skip) s += dist(prev, q);
    prev = q; skip = false;
  }
  return s;
}
const cat = (...a) => a.flat(1);
const T_ITEMS = (end) => [[0, 552, -117], 'apex', M_('apex'), ...boardLine('T', [end])];
const ITEMS = [
  { key: 'back', name: '背推杆', grp: 'P', drv: 'H 桥（能测电流）', v: '24 V', sig: 'PWM + 霍尔', n: 6, cross: ['pushBack'], route: [WP.boxP, [40, 1340, -200], A_('pushBack'), 'pushBack', actPt(F.backAct, 'B', 70, 45, S0)], how: '跟着壳体摆的短余量' },
  { key: 'leg', name: '腿推杆', grp: 'P', drv: 'H 桥（能测电流）', v: '24 V', sig: 'PWM + 霍尔', n: 6, cross: ['pushLeg'], route: [WP.boxP, [-40, 1182, -200], A_('pushLeg'), 'pushLeg', actPt(F.legAct, 'seat', 70, 45, S0)], how: '跟着壳体摆的短余量' },
  { key: 'tip', name: '翻身推杆', grp: 'P', drv: 'H 桥（能测电流）', v: '24 V', sig: 'PWM + 霍尔', n: 6, cross: ['hip+'], route: cat(ROUTE.P_hip, [[37.5, 560, -150], F.tipLever.tail]) },
  { key: 'slatS', name: '板条电机（−X）', grp: 'P', drv: '小电机驱动', v: null, sig: '电机 + 绝对式编码器', n: 2, nUnk: '编码器', cross: ['seat-'], route: [[-100, 1182, -200], [-450, 1157, -185], A_('seat-'), 'seat-', M_('seat-')] },
  { key: 'slatP', name: '板条电机（+X）', grp: 'P', drv: '小电机驱动', v: null, sig: '电机 + 绝对式编码器', n: 2, nUnk: '编码器', cross: ['seat+'], route: [[100, 1182, -200], [450, 1157, -185], A_('seat+'), 'seat+', M_('seat+')] },
  { key: 'drum', name: '凸轮鼓电机', grp: 'P', drv: '小电机驱动', v: null, sig: '电机', n: 2, cross: ['hip+'], route: cat(ROUTE.P_hip, [[37.5, 700, -150], F.lock.drum]) },
  { key: 'drumE', name: '凸轮鼓编码器', grp: 'S', drv: '主控', v: null, sig: '位置编码器', n: null, cross: ['hip-'], route: cat(ROUTE.S_hip, [[-37.5, 700, -150], F.lock.drum]) },
  { key: 'hapT', name: '触觉换能器 T', grp: 'P', drv: '振动功放 TAS5805M', v: null, sig: '音箱线（18 号）', n: 2, cross: ['apex', 'hip+'], route: cat(ROUTE.P_hip, [[37.5, 560, -150]], T_ITEMS(PUCKS.find((u) => u.piece === 'T').c)) },
  { key: 'hapM', name: '触觉换能器 Pm', grp: 'P', drv: '振动功放 TAS5805M', v: null, sig: '音箱线（18 号）', n: 2, cross: ['slantM', 'hip+'], route: cat(ROUTE.P_hip, [WP.sbS, A_('slantM'), 'slantM', M_('slantM'), [...PUCKS.find((u) => u.piece === 'Pm').c, -40]]) },
  { key: 'hapP', name: '触觉换能器 Pp', grp: 'P', drv: '振动功放 TAS5805M', v: null, sig: '音箱线（18 号）', n: 2, cross: ['slantP', 'hip+'], route: cat(ROUTE.P_hip, [A_('slantP'), 'slantP', M_('slantP'), [...PUCKS.find((u) => u.piece === 'Pp').c, -40]]) },
  { key: 'spk', name: '扬声器', grp: 'P', drv: '扬声器功放 MAX98357A', v: '5 V', sig: '喇叭线', n: 2, cross: ['apex', 'hip+'], route: cat(ROUTE.P_hip, [[37.5, 560, -150]], T_ITEMS(SPK.c)) },
  { key: 'senT', name: '传感条中段（T）', grp: 'S', drv: '传感条采样（另一片小单片机）', v: null, sig: '电荷放大后的模拟量', n: 3, cross: ['apex', 'hip-'], route: cat(ROUTE.S_hip, [[-37.5, 560, -150]], T_ITEMS(AMP.T)) },
  { key: 'senM', name: '传感条 −X 段（Pm）', grp: 'S', drv: '传感条采样（另一片小单片机）', v: null, sig: '电荷放大后的模拟量', n: 3, cross: ['slantM', 'hip-'], route: cat(ROUTE.S_hip, [A_('slantM'), 'slantM', M_('slantM'), [...AMP.Pm, -40]]) },
  { key: 'senP', name: '传感条 +X 段（Pp）', grp: 'S', drv: '传感条采样（另一片小单片机）', v: null, sig: '电荷放大后的模拟量', n: 3, cross: ['slantP', 'hip-'], route: cat(ROUTE.S_hip, [WP.sbP, A_('slantP'), 'slantP', M_('slantP'), [...AMP.Pp, -40]]) },
  { key: 'pinU', name: '锥销开关 · 上半段 ×4', grp: 'S', drv: '开关输入', v: '3.3 V', sig: '通断', n: 4, cross: ['slantM', 'slantP', 'hip-'], per: { slantM: 2, slantP: 2 }, route: cat(ROUTE.S_hip, [A_('slantM'), 'slantM', M_('slantM'), [PIN(-1, 'upper')[0], PIN(-1, 'upper')[1], -40], PIN(-1, 'upper')]) },
  { key: 'pinL', name: '锥销开关 · 下半段 ×4', grp: 'S', drv: '开关输入', v: '3.3 V', sig: '通断', n: 4, cross: ['hip-'], route: cat(ROUTE.S_hip, [PIN(1, 'lowerA')]) },
  { key: 'gnd', name: '开关的公共地', grp: 'S', drv: '开关输入', v: '3.3 V', sig: '地', n: 1, cross: ['slantM', 'slantP', 'hip-'], per: { slantM: 1, slantP: 1 }, route: null },
  { key: 'lamp', name: '床头灯', grp: 'P', drv: '调光级 + 断路 MOSFET', v: '24 V', sig: '恒流调光', n: 4, nAlt: '1100 K 时 6', cross: [], route: [WP.boxP, WP.railP, [580, 0, -180], [590, -60, -180]] },
  { key: 'floor', name: '起夜光（两侧）', grp: 'P', drv: 'MOSFET', v: '24 V', sig: 'PWM', n: 4, cross: [], route: [WP.boxP, [596, 1256, -185]] },
  { key: 'keys', name: '床边按键', grp: 'S', drv: '按键输入', v: '3.3 V', sig: '通断', n: 7, cross: [], route: [WP.boxS, WP.railS, [-580, 0, -180], [KEYS.big[0], KEYS.big[1], -180]] },
  { key: 'cells', name: '床脚称重 ×4（可选）', grp: 'S', drv: 'HX711 ×4', v: null, sig: '两线串行', n: null, opt: true, cross: [], route: [WP.boxS, WP.railS, [-580, 20, -180], [-580, 20, -400]] },
];
// 每处活动的地方过几根
const AT = {};
for (const it of ITEMS) for (const k of it.cross) {
  const n = it.per?.[k] ?? it.n;
  AT[k] ??= { n: 0, unk: [] };
  if (n == null) AT[k].unk.push(it.name); else AT[k].n += n;
  if (it.nUnk) AT[k].unk.push(`${it.name}的${it.nUnk}`);
}
for (const it of ITEMS) it.len = it.route ? runLen(it.route) : NaN;
log('\n## 4. 每件的接法（线数 · 过哪 · 沿图上折线量的长度）');
for (const it of ITEMS) log(`- ${it.name}：${it.v ?? '电压选型研究里没有'} · ${it.sig} · ${it.n ?? '?'} 根${it.nUnk ? ` + ${it.nUnk}（根数选型研究里没有）` : ''}${it.nAlt ? `（${it.nAlt}）` : ''}；过 ${it.cross.length ? it.cross.map((k) => `${k} Δ${f1(CR[k].best.D)}`).join(' → ') : '不过活动处'}；约 ${Number.isFinite(it.len) ? (it.len / 1000).toFixed(2) + ' m' : '—'}`);
log('\n## 5. 每处活动的地方过几根（不含选型研究里没写根数的）');
// 两端最近时线垂下多少：按抛物线估，L ≈ d + 8h²/(3d) ⇒ h ≈ √(3d(L − d)/8)（只是量级，没算线的刚度）
const sagMax = (k) => { const c = CR[k].best; return Math.sqrt((3 * c.dmin * (Lc(k) - c.dmin)) / 8); };
for (const k of Object.keys(AT)) log(`- ${k}（${CR[k].name}）：${AT[k].n} 根${AT[k].unk.length ? ' + ' + AT[k].unk.join('、') : ''}；Δ ${f1(CR[k].best.D)}，线长 ${f0(Lc(k))}，两端最近时下垂约 ${f0(sagMax(k))}`);
const hipBack = (AT['hip+']?.n ?? 0) + (AT['hip-']?.n ?? 0);
const hipSeat = (AT['seat+']?.n ?? 0) + (AT['seat-']?.n ?? 0);
log(`- 过髋（托架那一层）共 ${hipBack} 根 + 凸轮鼓编码器；座板那一层另有 ${hipSeat} 根 + 两只编码器；选型研究按旧的锁算的是约 35 根`);
const NODE_BUS = 4; // 分线板之后的总线按供电 2 + 数据 2 算：取法（总线的种类与根数选型研究里没有）
log(`- 在托架上放分线板（选型研究的推断）：−X 那一束 ${AT['hip-'].n} 根 + 编码器 → 总线 ${NODE_BUS} 根（取法），托架那一层过髋 ${AT['hip+'].n + NODE_BUS} 根`);

// ═════════════════════════ 出图（画法照 frame-draw.mjs：纸色底、墨线、一样点缀色）═════════════════════════
const FONT = `font-family="'Noto Sans CJK SC','Microsoft YaHei','PingFang SC','Source Han Sans SC',sans-serif"`;
const PAPER = '#fbfaf7', INK = '#222', MUTE = '#8a847a', HAIR = '#cfc8ba', SOFT = '#e4dfd5', ACC = '#315b72', ACC_L = '#c9d8e2'; // ACC = 项目三的 --slate，与 frame-draw 同一个色值
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const T = (x, y, s, o = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${o.size ?? 11}" fill="${o.fill ?? INK}" text-anchor="${o.anchor ?? 'start'}" ${o.bold ? 'font-weight="700"' : ''} ${FONT}>${esc(s)}</text>`;
const L = (x1, y1, x2, y2, o = {}) => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 0.8}" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''} stroke-linecap="round"/>`;
const poly = (pts, o = {}) => (pts.length ? `<path d="M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}${o.open ? '' : 'Z'}" fill="${o.fill ?? 'none'}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 0.9}" stroke-linejoin="round" stroke-linecap="round" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''}/>` : '');
const C = (x, y, r, o = {}) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${o.fill ?? 'none'}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 0.9}" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''}/>`;
const tag = (x, y, n, o = {}) => C(x, y, 7.5, { fill: PAPER, stroke: o.stroke ?? INK, w: 0.8 }) + T(x, y + 3.5, String(n), { size: 9, anchor: 'middle', fill: o.stroke ?? INK });
const head = (W, Hh) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Hh}" viewBox="0 0 ${W} ${Hh}"><rect width="${W}" height="${Hh}" fill="${PAPER}"/>` +
  `<defs><pattern id="hx" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="${MUTE}" stroke-width="0.6"/></pattern></defs>`;
const DASH = '9 3 2 3'; // 点划线 = 转轴
const rect = (X, Y, x0, x1, y0, y1, o = {}) => poly([[X(x0), Y(y0)], [X(x1), Y(y0)], [X(x1), Y(y1)], [X(x0), Y(y1)]], o);
const files = [];
/** 把一侧的标签按 y 排开，彼此至少隔 gap，再画引线 */
function tagsSide(list, tx, gap, draw) {
  const o = list.slice().sort((a, c) => a.py - c.py);
  let last = -Infinity;
  for (const q of o) { q.ty = Math.max(q.py, last + gap); last = q.ty; }
  return o.map(draw).join('');
}
// 床的平面里共用的底子：床板分块（细）、转轴（点划）、床架纵梁与横梁、托架（虚线框）、机构件（灰）
function planBase(X, Y, s, o = {}) {
  let g = '';
  for (const pc of PIECES) g += poly(pc.poly.map(([x, y]) => [X(x), Y(y)]), { stroke: HAIR, w: 0.6 });
  g += rect(X, Y, -HALF, HALF, 0, LEN, { w: 1.0 });
  // 床架（不动）：两侧纵梁、四道横梁、髋处托弧板的块、六只脚
  for (const sd of [1, -1]) g += rect(X, Y, sd * FR.rail[0], sd * FR.rail[1], 0, LEN + 40, { fill: SOFT, stroke: MUTE, w: 0.5 });
  for (const [y0, y1] of FR.cross) g += rect(X, Y, -FR.rail[0], FR.rail[0], y0, y1, { fill: SOFT, stroke: MUTE, w: 0.5 });
  for (const sd of [1, -1]) g += rect(X, Y, sd * FR.hipBlock.x[0], sd * FR.hipBlock.x[1], FR.hipBlock.y[0], FR.hipBlock.y[1], { fill: 'url(#hx)', stroke: MUTE, w: 0.5 });
  // 托架（随背转）：虚线框
  for (const sd of [1, -1]) g += rect(X, Y, sd * CAR.side[0], sd * CAR.side[1], CAR.sideY[0], CAR.sideY[1], { stroke: MUTE, w: 0.7, dash: '5 3' });
  for (const [y0, y1] of CAR.crossY) g += rect(X, Y, -CAR.side[0], CAR.side[0], y0, y1, { stroke: MUTE, w: 0.6, dash: '5 3' });
  for (const sd of [1, -1]) g += rect(X, Y, sd * CAR.small[0], sd * CAR.small[1], CAR.smallY[0], CAR.smallY[1], { stroke: MUTE, w: 0.6, dash: '5 3' });
  // 转轴（都在床垫里）
  if (!o.noAxes) {
    g += L(X(-HALF - 20), Y(HIP), X(HALF + 20), Y(HIP), { stroke: MUTE, w: 0.9, dash: DASH });
    for (const sd of [1, -1]) g += L(X(-sd * b), Y(HIP), X(sd * lineX(0, 1, b)), Y(0), { stroke: MUTE, w: 0.9, dash: DASH });
    for (const sd of [1, -1]) g += L(X(sd * b), Y(HIP), X(sd * b), Y(KNEE), { stroke: MUTE, w: 0.8, dash: DASH });
  }
  return g;
}
// 机构的执行器与件（灰底黑线）
function planMech(X, Y, s, o = {}) {
  const ink = o.light ? MUTE : INK, fl = o.light ? PAPER : SOFT; // 走线图里机构件退成灰线，让线读得出来
  let g = '';
  const act = (A, w = 18) => poly([[X(A.tail[0] - w), Y(A.tail[1])], [X(A.tail[0] + w), Y(A.tail[1])], [X(A.head[0] + w), Y(A.head[1])], [X(A.head[0] - w), Y(A.head[1])]], { fill: fl, stroke: ink, w: 0.9 });
  g += act(F.backAct) + act(F.legAct);
  const Lv = F.tipLever;
  g += poly([[X(-14), Y(Lv.tail[1])], [X(14), Y(Lv.tail[1])], [X(14), Y(Lv.pivot[1])], [X(-14), Y(Lv.pivot[1])]], { fill: fl, stroke: ink, w: 0.9 });
  g += L(X(0), Y(Lv.pivot[1]), X(0), Y(Lv.pivot[1] + Lv.ballArm[1]), { stroke: ink, w: 1.8 }) + C(X(0), Y(Lv.pivot[1] + Lv.ballArm[1]), 20 * s, { fill: PAPER, stroke: ink });
  // 翻身的圆弧板（细）与锥销（黑点）
  const perp = F.tipStations.perp;
  for (const st of F.tipStations.rows) for (const sd of [1, -1]) {
    const x0 = st.x * sd, y0 = st.y, pp = [perp[0] * sd, perp[1]];
    const ends = [-21, 23].map((ph) => [x0 + pp[0] * 280 * Math.sin(d2r(ph)), y0 + pp[1] * 280 * Math.sin(d2r(ph))]);
    g += L(X(ends[0][0]), Y(ends[0][1]), X(ends[1][0]), Y(ends[1][1]), { w: 2.2, stroke: o.light ? HAIR : MUTE });
  }
  for (const q of F.lock.pins) g += C(X(q.p[0]), Y(q.p[1]), 3, { fill: INK, w: 0 });
  const D = F.lock.drum;
  g += rect(X, Y, D[0] - 45, D[0] + 45, D[1] - 22, D[1] + 22, { fill: PAPER, stroke: ink, w: 0.9 });
  // 板条的凸轮轴与减速电机（每侧一套）
  const Cm = F.slats.cam;
  for (const sd of [1, -1]) {
    g += L(X(sd * Cm.x), Y(Cm.y0), X(sd * Cm.x), Y(Cm.y1), { stroke: ink, w: o.light ? 1.0 : 1.8 });
    const m = Cm.motor; g += rect(X, Y, sd * (m[0] - 40), sd * (m[0] + 40), m[1] - 30, m[1] + 30, { fill: fl, stroke: ink, w: 0.9 });
  }
  return g;
}

// ───────────────────────── 图一：硬件落位 ─────────────────────────
{
  const W = 1200, Hh = 1100, s = 0.42;
  const ox = 170 + HALF * s, oy = 120 + 110 * s;
  const X = (x) => ox + x * s, Y = (y) => oy + y * s;
  let g = head(W, Hh);
  g += T(40, 38, '项目三 · 床上的硬件装在哪（平面）', { size: 15, bold: true });
  g += T(40, 58, '从上往下透过床垫看，床头在上，往 +X 翻。全部为示意，没有做过样件', { size: 10, fill: MUTE });
  // 中间那个参照人体（1.67 m）的轮廓，很淡
  for (const pl of BODY) g += poly(pl.map(([x, y]) => [X(x), Y(y)]), { stroke: '#d8d1c4', w: 0.8, dash: '2 3' });
  g += planBase(X, Y, s);
  g += rect(X, Y, BOX.x[0], BOX.x[1], BOX.y[0], BOX.y[1], { fill: PAPER, w: 1.2 }); // 控制箱在推杆下面（推杆 z −90 上下，箱子 z −180 以下）
  g += planMech(X, Y, s);
  // 床头板（不动，厚 40 为示意）与床头灯发光面（床头板正面，宽 1200）
  g += rect(X, Y, -HALF, HALF, -HB_GAP - 40, -HB_GAP, { w: 0.8 });
  g += L(X(-HALF), Y(-HB_GAP) + 1.5, X(HALF), Y(-HB_GAP) + 1.5, { w: 3.2 });
  // 床头灯往两侧包（可选）：要让开侧板翻起时伸出床宽的那一截
  const wx0 = HALF + Math.ceil(sideSwingHead) + 10;
  for (const sd of [1, -1]) g += rect(X, Y, sd * wx0, sd * (wx0 + 20), -HB_GAP, 300, { w: 0.9, dash: '5 3' });
  g += L(X(HALF), Y(290), X(wx0), Y(290), { stroke: MUTE, w: 0.6 }) + T(X(HALF) + 1, Y(300) + 10, `${Math.ceil(sideSwingHead)}+10`, { size: 9, fill: MUTE });
  // 床边按键（床头板 −X 一角）：大键 ⌀35、翘板、三只轻触
  g += C(X(KEYS.big[0]), Y(KEYS.big[1]), 17.5 * s, { w: 1.0 }) + rect(X, Y, -528, -516, -HB_GAP - 35, -HB_GAP - 5, { w: 0.9 });
  for (const x of [-585, -565, -545]) g += rect(X, Y, x - 6, x + 6, -HB_GAP - 26, -HB_GAP - 14, { fill: INK, w: 0 });
  // 扬声器（T 的床头端，中线）
  g += C(X(SPK.c[0]), Y(SPK.c[1]), (SPK.d / 2) * s, { w: 1.1 });
  // 传感条三段（板顶面、床垫下）与电荷放大器（板底，示意）
  for (const [x0, x1] of [STRIP.mid, [STRIP.side[0], STRIP.side[1]], [-STRIP.side[1], -STRIP.side[0]]]) g += L(X(x0), Y(STRIP.y), X(x1), Y(STRIP.y), { w: 2.6 });
  for (const a of Object.values(AMP)) g += rect(X, Y, a[0] - 14, a[0] + 14, a[1] - 9, a[1] + 9, { fill: INK, w: 0 });
  // 起夜光：两侧纵梁外下沿
  for (const sd of [1, -1]) g += L(X(sd * HALF), Y(FLOOR_LIGHT.y[0]), X(sd * HALF), Y(FLOOR_LIGHT.y[1]), { w: 2.6 });
  // 床脚：每侧三只；称重（可选）只画四个角
  for (const sd of [1, -1]) for (const y of FR.legsY) g += rect(X, Y, sd * 560, sd * 600, y, y + 40, { fill: INK, w: 0 });
  for (const [x, y] of CELLS) g += C(X(x), Y(y), 34 * s, { w: 0.9, dash: '4 2' });
  // 触觉换能器（点缀色）
  for (const u of PUCKS) {
    g += C(X(u.c[0]), Y(u.c[1]), (u.dev.d / 2) * s, { fill: ACC_L, stroke: ACC, w: 1.4 });
    g += C(X(u.c[0]), Y(u.c[1]), 1.6, { fill: ACC, stroke: ACC, w: 0 });
  }
  // 尺寸
  g += T(X(-HALF) + 4, Y(STRIP.y) - 5, `${STRIP.y}`, { size: 9, fill: MUTE });
  g += T(X(-445), Y(HIP) - 6, `髋 ${HIP}`, { size: 9, fill: MUTE }) + T(X(-555), Y(KNEE) - 5, `膝 ${KNEE}`, { size: 9, fill: MUTE });
  g += T(X(0), Y(LEN + 40) + 22, '1200', { size: 10, fill: MUTE, anchor: 'middle' });
  g += T(X(HALF - 70), Y(-HB_GAP / 2) + 3.5, `${HB_GAP}`, { size: 9, fill: MUTE, anchor: 'end' });
  // 编号
  const NAMES = ['传感条（三段，板顶面）', '电荷放大器（板底，示意）', '扬声器', '床头灯发光面（床头板）', '床头灯往两侧包（可选）', '床边按键', '起夜光（两侧，朝地）', '床脚称重（可选）', '控制箱（主控、驱动、功放、电源、电池）', '背推杆', '腿推杆', '翻身推杆与杠杆', '凸轮鼓（带电机）', '锥销（四根，各两只开关）', '板条电机与凸轮轴（每侧一套）'];
  const R = [], Lf = [];
  const put = (n, x, y, sd) => (sd > 0 ? R : Lf).push({ n, px: X(x), py: Y(y) });
  // 触觉换能器不编号，型号与中心坐标直接写在两边（点缀色）
  for (const u of PUCKS) {
    const sd = u.c[0] < -1 ? -1 : 1, r = u.dev.d / 2;
    const at = u.piece === 'T' ? [u.c[0], u.c[1] - r] : [u.c[0] + sd * r * 0.7, u.c[1] + r * 0.7]; // T 的引线从上沿出去，绕开电荷放大器与侧板那只
    (sd > 0 ? R : Lf).push({ txt: `${u.dev.key} (${f0(u.c[0])}, ${f0(u.c[1])})`, px: X(at[0]), py: Y(at[1]) });
  }
  put(1, 470, STRIP.y, 1); put(1, -470, STRIP.y, -1); put(2, AMP.Pp[0], AMP.Pp[1], 1);
  put(3, SPK.c[0] + 23, SPK.c[1], 1); put(4, 300, -HB_GAP, 1); put(5, wx0 + 20, 220, 1); put(6, -470, -HB_GAP - 20, -1);
  put(7, HALF, 1650, 1); put(7, -HALF, 1650, -1); put(8, 580, LEN + 20, 1); put(8, -580, LEN + 20, -1); put(9, BOX.x[1], 1300, 1);
  put(10, 58, 1250, 1); put(11, -58, 1040, -1); put(12, -14, 400, -1); put(13, 45, F.lock.drum[1], 1); put(14, PIN(1, 'upper')[0], PIN(1, 'upper')[1], 1); put(14, PIN(-1, 'upper')[0], PIN(-1, 'upper')[1], -1);
  put(15, 400, 955, 1); put(15, -400, 955, -1);
  const txR = X(HALF) + 56, txL = X(-HALF) - 56;
  const drawTag = (sd, tx) => (q) => q.txt
    ? L(q.px, q.py, tx - sd * 9, q.ty, { stroke: ACC, w: 0.6 }) + T(tx - sd * 7, q.ty + 3.5, q.txt, { size: 10, fill: ACC, anchor: sd > 0 ? 'start' : 'end' })
    : L(q.px, q.py, tx - sd * 8, q.ty, { stroke: MUTE, w: 0.5 }) + tag(tx, q.ty, q.n);
  g += tagsSide(R, txR, 19, drawTag(1, txR));
  g += tagsSide(Lf, txL, 19, drawTag(-1, txL));
  // 名称表（只写件名）
  const lx = 860;
  NAMES.forEach((nm, i) => { const y = 150 + i * 26; g += tag(lx, y - 4, i + 1) + T(lx + 14, y, nm, { size: 11 }); });
  // 图例
  const gy = Hh - 28;
  g += C(52, gy - 4, 7, { fill: ACC_L, stroke: ACC, w: 1.2 }) + T(64, gy, '触觉换能器', { size: 10, fill: MUTE });
  g += L(140, gy - 4, 168, gy - 4, { w: 2.6 }) + T(174, gy, '传感条 · 灯带', { size: 10, fill: MUTE });
  g += L(262, gy - 4, 290, gy - 4, { stroke: MUTE, w: 0.9, dash: DASH }) + T(296, gy, '转轴（在床垫里）', { size: 10, fill: MUTE });
  g += rect((x) => x, (y) => y, 404, 428, gy - 10, gy + 2, { stroke: MUTE, w: 0.7, dash: '5 3' }) + T(434, gy, '托架（随背转）', { size: 10, fill: MUTE });
  g += rect((x) => x, (y) => y, 530, 554, gy - 10, gy + 2, { fill: SOFT, stroke: MUTE, w: 0.5 }) + T(560, gy, '床架（不动）', { size: 10, fill: MUTE });
  g += L(650, gy - 4, 678, gy - 4, { w: 0.9, dash: '5 3' }) + T(684, gy, '可选 / 没定', { size: 10, fill: MUTE });
  files.push(['hardware-plan', { svg: g + '</svg>', W, H: Hh }]);
}

// ───────────────────────── 图二：接线与走线 ─────────────────────────
{
  const W = 1500, Hh = 1580;
  let g = head(W, Hh);
  const dl = (k) => `Δ${Math.round(CR[k].best.D)}`;
  g += T(40, 38, '项目三 · 每件怎么接到控制器、线在床里怎么走', { size: 15, bold: true });
  g += T(40, 58, `上：控制箱到每一件（电压 · 信号 · 根数）。下：走线平面与髋线处剖面。点缀色 = 过活动处的线；Δ = 整段动作里两端距离最大减最小（mm）。全部为示意`, { size: 10, fill: MUTE });
  // ── 上半：方块图 ──
  const ROWS = [
    { drv: 'H 桥 ×2', ann: '24 V · PWM + 霍尔 · 6 + 6', item: '背推杆 · 腿推杆（尾铰在床架）', cross: `尾铰 ${dl('pushBack')} / ${dl('pushLeg')}` },
    { drv: 'H 桥', ann: '24 V · PWM + 霍尔 · 6', item: '翻身推杆（托架）', cross: `髋 ${dl('hip+')}` },
    { drv: '电机驱动 ×2', ann: '? · 电机 2 + 编码器 ?（每侧）', item: '板条电机 ×2（座板框）', cross: `座板 ${dl('seat+')}` },
    { drv: '电机驱动', ann: '? · 电机 2 + 编码器 ?', item: '凸轮鼓（托架）', cross: `髋 ${dl('hip+')}` },
    { drv: '振动功放 TAS5805M', ann: '音箱线 2 ×3', item: '触觉换能器 ×3（T · Pm · Pp）', cross: `交点 ${dl('apex')} / 斜线 ${dl('slantP')} → 髋 ${dl('hip+')}` },
    { drv: '扬声器功放 MAX98357A', ann: '5 V · 喇叭线 2', item: '扬声器（T）', cross: `交点 ${dl('apex')} → 髋 ${dl('hip+')}` },
    { drv: '传感条采样（小单片机）', ann: '? · 3 ×3', item: '传感条三段 + 电荷放大器', cross: `交点 ${dl('apex')} / 斜线 ${dl('slantP')} → 髋 ${dl('hip-')}` },
    { drv: '开关输入', ann: '3.3 V · 通断 · 8 + 地 1', item: '锥销开关 ×8', cross: `斜线 ${dl('slantP')} → 髋 ${dl('hip-')}` },
    { drv: '调光级 + 断路 MOSFET', ann: '24 V · 恒流调光 · 4（1100 K 时 6）', item: '床头灯（床头板）', fixed: true },
    { drv: 'MOSFET', ann: '24 V · PWM · 2 ×2', item: '起夜光（两侧纵梁）', fixed: true },
    { drv: '按键输入', ann: '3.3 V · 通断 · 6 + 地 1', item: '床边按键（床头板）', fixed: true },
    { drv: 'HX711 ×4', ann: '两线串行 · ?', item: '床脚称重 ×4（可选）', fixed: true, opt: true },
  ];
  const y0 = 150, dy = 33, bx0 = 40, bx1 = 340, lx1 = 700;
  const yEnd = y0 + (ROWS.length - 1) * dy;
  g += poly([[bx0, 104], [bx1, 104], [bx1, yEnd + 22], [bx0, yEnd + 22]], { w: 1.2 });
  g += T(bx0 + 10, 122, '控制箱（示意）', { size: 11, bold: true });
  const blk = (y, a, c) => poly([[bx0 + 12, y], [bx0 + 118, y], [bx0 + 118, y + 44], [bx0 + 12, y + 44]], { fill: SOFT, w: 0.8 }) + T(bx0 + 65, y + 19, a, { size: 10, anchor: 'middle' }) + T(bx0 + 65, y + 34, c, { size: 9, fill: MUTE, anchor: 'middle' });
  g += blk(150, '24 V 电源', '无风扇 150–240 W') + blk(214, '后备电池', '只供主控与扬声器功放') + blk(278, '主控', 'ESP32 一类');
  g += L(6, 172, bx0 + 12, 172, { w: 1.2 }) + T(8, 166, '交流', { size: 9, fill: MUTE });
  g += T(bx1 + 14, y0 - 22, '电压 · 信号 · 根数（? = 选型研究里没有）', { size: 9, fill: MUTE }) + T(lx1 + 8, y0 - 22, '接到', { size: 9, fill: MUTE }) + T(980, y0 - 22, '过哪处活动的地方 · Δ（mm）', { size: 9, fill: MUTE });
  ROWS.forEach((r, i) => {
    const y = y0 + i * dy;
    const col = r.fixed ? INK : ACC;
    g += T(bx1 - 10, y + 4, r.drv, { size: 10, anchor: 'end' });
    g += C(bx1, y, 2.2, { fill: INK, w: 0 });
    g += L(bx1, y, lx1, y, { stroke: col, w: r.fixed ? 1.0 : 1.8, dash: r.opt ? '5 3' : null });
    g += T(bx1 + 14, y - 5, r.ann, { size: 9.5, fill: MUTE });
    g += poly([[lx1, y - 10], [lx1 + 262, y - 10], [lx1 + 262, y + 10], [lx1, y + 10]], { w: 0.8, dash: r.opt ? '4 2' : null });
    g += T(lx1 + 8, y + 4, r.item, { size: 10.5 });
    if (r.cross) g += T(980, y + 4, r.cross, { size: 10.5, fill: ACC });
    else g += T(980, y + 4, '不过活动处', { size: 10.5, fill: MUTE });
  });
  const hipP = AT['hip+'].n, hipS = AT['hip-'].n;
  g += T(980, yEnd + 44, `过髋（托架那一层）：+X ${hipP} 根，−X ${hipS} 根 + 凸轮鼓编码器；托架上加分线板后 −X 一束按 ${NODE_BUS} 根总线算`, { size: 10, fill: ACC });

  // ── 下半左：走线平面 ──
  const s = 0.38, oy = 670 + 110 * s;
  const X = (x) => 170 + (x + HALF) * s, Y = (y) => oy + y * s;
  g += T(40, 650, '走线平面（往 +X 翻；往 −X 翻取镜像）', { size: 12, bold: true });
  g += planBase(X, Y, s);
  g += rect(X, Y, BOX.x[0], BOX.x[1], BOX.y[0], BOX.y[1], { fill: PAPER, w: 1.2 }) + T(X(-95), Y(1290), '控制箱', { size: 10, anchor: 'middle' });
  g += planMech(X, Y, s, { light: true });
  g += rect(X, Y, -HALF, HALF, -HB_GAP - 40, -HB_GAP, { w: 0.8 }) + L(X(-HALF), Y(-HB_GAP) + 1, X(HALF), Y(-HB_GAP) + 1, { stroke: MUTE, w: 2.0 });
  for (const sd of [1, -1]) g += L(X(sd * HALF), Y(FLOOR_LIGHT.y[0]), X(sd * HALF), Y(FLOOR_LIGHT.y[1]), { stroke: MUTE, w: 1.2 });
  for (const [x, y] of CELLS) g += C(X(x), Y(y), 34 * s, { w: 0.8, dash: '4 2' });
  for (const u of PUCKS) g += C(X(u.c[0]), Y(u.c[1]), (u.dev.d / 2) * s, { w: 0.9, fill: PAPER });
  g += C(X(SPK.c[0]), Y(SPK.c[1]), (SPK.d / 2) * s, { w: 0.9 });
  for (const [x0, x1] of [STRIP.mid, [STRIP.side[0], STRIP.side[1]], [-STRIP.side[1], -STRIP.side[0]]]) g += L(X(x0), Y(STRIP.y), X(x1), Y(STRIP.y), { stroke: MUTE, w: 2.0 });
  for (const a of Object.values(AMP)) g += rect(X, Y, a[0] - 14, a[0] + 14, a[1] - 9, a[1] + 9, { fill: INK, w: 0 });
  g += C(X(KEYS.big[0]), Y(KEYS.big[1]), 17.5 * s, { w: 0.9 });
  const pl = (pts, o) => poly(pts.map((p) => [X(p[0]), Y(p[1])]), { open: true, ...o });
  // 床架上的干线（不动）：+X 动力、−X 信号，走纵梁下面
  g += pl([WP.boxP, WP.railP, WP.railP0, A_('hip+')], { w: 2.4 });
  g += pl([WP.boxS, WP.railS, WP.railS0, A_('hip-')], { w: 2.4 });
  g += pl([[580, 0], [590, -60]], { w: 1.2 }) + pl([[580, 0], WP.railP], { w: 2.4 }); // 床头灯：沿 +X 纵梁到床头
  g += pl([[-580, 0], KEYS.big], { w: 1.2 }) + pl([[-580, 0], WP.railS], { w: 2.4 }); // 按键：沿 −X 纵梁
  g += pl([[-100, 1182], [-450, 1157], A_('seat-')], { w: 1.2 }) + pl([[100, 1182], [450, 1157], A_('seat+')], { w: 1.2 }); // 板条电机：沿横梁进箱
  g += pl([[40, BOX.y[1]], A_('pushBack')], { w: 1.2 }) + pl([[-40, BOX.y[0]], A_('pushLeg')], { w: 1.2 });
  g += pl([WP.boxS, [-596, 1256]], { w: 1.0, dash: '3 2' }); // −X 起夜光的供电，沿横梁进箱
  for (const [x, y] of CELLS) g += pl([[x, y], [x > 0 ? 580 : -580, y > 1000 ? 1256 : 20]], { w: 0.9, dash: '4 2' });
  // 托架上的线（随背转）
  g += pl([M_('hip+'), WP.cbP, WP.sbP, [37.5, 560], [0, F.tipLever.tail[1]]], { w: 1.3 });
  g += pl([[37.5, 560], A_('apex')], { w: 1.3 }) + pl([WP.sbP, [37.5, 640], A_('slantP')], { w: 1.3 }) + pl([[37.5, 700], [F.lock.drum[0] + 45, F.lock.drum[1]]], { w: 1.3 });
  g += pl([M_('hip-'), WP.cbS, WP.sbS, [-37.5, 640], A_('slantM')], { w: 1.3 }) + pl([WP.sbS, WP.sbP], { w: 1.3 });
  for (const sd of [1, -1]) g += pl([sd > 0 ? WP.sbP : WP.sbS, PIN(-sd, 'lowerA')], { w: 1.0 });
  // 板底下的线（随板转）
  const pT = PUCKS.find((u) => u.piece === 'T').c;
  g += pl([M_('apex'), pT, AMP.T, SPK.c], { w: 0.9 });
  for (const [k, piece, sd] of [['slantP', 'Pp', 1], ['slantM', 'Pm', -1]]) g += pl([M_(k), PUCKS.find((u) => u.piece === piece).c, AMP[piece], PIN(sd, 'upper')], { w: 0.9 }); // 上半段那根销装在这块侧板上
  // 过活动处（点缀色）
  const Mw0 = (k) => bodyPt(CR[k].best.M.body, CR[k].best.M.p, S0); // 平放时动的那一头在哪（推杆壳体上的点要换算）
  for (const k of Object.keys(CR)) { const c = CR[k].best, m = Mw0(k); g += pl([c.A.p, m], { stroke: ACC, w: 3.2 }); g += C(X(c.A.p[0]), Y(c.A.p[1]), 2.4, { fill: ACC, stroke: ACC, w: 0 }) + C(X(m[0]), Y(m[1]), 2.4, { fill: ACC, stroke: ACC, w: 0 }); }
  // 标注：每处过几根、Δ
  const cnt = (k) => `${AT[k].n}${AT[k].unk.length ? ' + ?' : ''} 根`;
  const LBL = [
    ['hip+', '髋', 1], ['hip-', '髋', -1], ['seat+', '座板', 1], ['seat-', '座板', -1], ['slantP', '斜线', 1], ['slantM', '斜线', -1], ['apex', '交点', -1], ['pushBack', '尾铰', 1], ['pushLeg', '尾铰', -1],
  ];
  const Rr = [], Ll = [];
  for (const [k, nm, sd] of LBL) { const c = CR[k].best, w = Mw0(k); const m = [(c.A.p[0] + w[0]) / 2, (c.A.p[1] + w[1]) / 2]; (sd > 0 ? Rr : Ll).push({ px: X(m[0]), py: Y(m[1]), a: `${nm} · ${cnt(k)}`, b: `Δ ${f0(c.D)} · 线长 ${f0(Lc(k))}` }); }
  const txR = X(HALF) + 30, txL = X(-HALF) - 30;
  g += tagsSide(Rr, txR, 32, (q) => L(q.px, q.py, txR - 3, q.ty, { stroke: ACC, w: 0.5 }) + T(txR, q.ty - 1, q.a, { size: 10, fill: ACC }) + T(txR, q.ty + 12, q.b, { size: 9, fill: ACC }));
  g += tagsSide(Ll, txL, 32, (q) => L(q.px, q.py, txL + 3, q.ty, { stroke: ACC, w: 0.5 }) + T(txL, q.ty - 1, q.a, { size: 10, fill: ACC, anchor: 'end' }) + T(txL, q.ty + 12, q.b, { size: 9, fill: ACC, anchor: 'end' }));
  g += T(X(HALF) + 6, Y(1560), '动力', { size: 9, fill: MUTE }) + T(X(-HALF) - 6, Y(1560), '信号', { size: 9, fill: MUTE, anchor: 'end' });

  // ── 下半右：髋线处剖面（x = 托架那一束的位置），平放 / 背 30° · 腿 10° ──
  const xs = CR['hip+'].best.M.p[0];
  const s2 = 0.6, yA = 540, yB = 1190;
  const X2 = (y) => 830 + (y - yA) * s2;
  g += T(830, 650, `髋线处剖面：x ${f0(xs)}（+X 那一束），从 +X 往 −X 看`, { size: 12, bold: true });
  const panel = (pose, top, zTop, title, id) => {
    const oz = top + zTop * s2;
    const Z = (z) => oz - z * s2;
    const P = (y, z) => [X2(y), Z(z)];
    const at = (p, body) => { const q = bodyPt(body, p, pose); return P(q[1], q[2]); };
    const shape = (body, pts) => poly(pts.map(([y, z]) => at([xs, y, z], body)), {});
    let h = `<clipPath id="${id}"><rect x="${X2(yA)}" y="${Z(zTop)}" width="${(yB - yA) * s2}" height="${(zTop + 240) * s2}"/></clipPath>`;
    h += T(X2(yA), Z(zTop) - 8, title, { size: 11, bold: true });
    h += `<g clip-path="url(#${id})">`;
    // 床架（在 x 434 后面，投影，虚线）
    h += poly([P(yA, -175), P(yB, -175), P(yB, -135), P(yA, -135)], { stroke: MUTE, w: 0.7, dash: '4 3', fill: 'none' });
    h += poly([P(FR.hipBlock.y[0], FR.hipBlock.z[0]), P(FR.hipBlock.y[1], FR.hipBlock.z[0]), P(FR.hipBlock.y[1], FR.hipBlock.z[1]), P(FR.hipBlock.y[0], FR.hipBlock.z[1])], { stroke: MUTE, w: 0.7, dash: '4 3', fill: 'url(#hx)' });
    // 髋处内层圆弧槽板（x 455，床架上，紧挨着这一层）
    for (const R of [286, 314]) { const pts = []; for (let i = 0; i <= 40; i++) { const ph = d2r(-32.6 + (65.2 * i) / 40); pts.push(P(HIP - R * Math.sin(ph), H - R * Math.cos(ph))); } h += poly(pts, { open: true, stroke: MUTE, w: 0.8 }); }
    // 床垫（示意：按两块板分开画）、床板
    // 床垫只画顶面（示意）：髋以上跟背，髋以下跟座板
    const topPts = [...range(0, HIP, 25).map((y) => at([xs, y, 220], 'B')), ...range(HIP, KNEE, 25).map((y) => at([xs, y, 220], 'seat'))];
    h += poly(topPts, { open: true, stroke: HAIR, w: 1.0 });
    h += poly([[0, -PLATE], [HIP, -PLATE], [HIP, 0], [0, 0]].map(([y, z]) => at([xs, y, z], 'B')), { fill: SOFT, w: 0.9 });
    h += poly([[HIP, -PLATE], [KNEE, -PLATE], [KNEE, 0], [HIP, 0]].map(([y, z]) => at([xs, y, z], 'seat')), { fill: SOFT, w: 0.9 });
    // 托架纵梁（随背转）
    h += poly([[CAR.sideY[0], CAR.sideZ[0]], [CAR.sideY[1], CAR.sideZ[0]], [CAR.tailY[1], CAR.tailZ[0]], [CAR.tailY[1], CAR.tailZ[1]], [CAR.sideY[1], CAR.sideZ[1]], [CAR.sideY[0], CAR.sideZ[1]]].map(([y, z]) => at([xs, y, z], 'B')), { fill: PAPER, w: 1.0 });
    // 转轴
    h += C(...P(HIP, H), 3.5, { fill: MUTE, stroke: MUTE, w: 0 });
    h += '</g>';
    h += T(...P(HIP + 12, H - 22), '转轴', { size: 9.5, fill: MUTE });
    // 线：两端在 M（托架）与 A（床架），线长恒为 Lc，按重力往下垂（三维里求下垂量，再投影）
    const c = CR['hip+'].best;
    const Mw = bodyPt('B', c.M.p, pose), Aw = c.A.p;
    const Ltot = Lc('hip+');
    const curve = (hh) => { const o = []; for (let i = 0; i <= 60; i++) { const t = i / 60; o.push([Mw[0] + (Aw[0] - Mw[0]) * t, Mw[1] + (Aw[1] - Mw[1]) * t, Mw[2] + (Aw[2] - Mw[2]) * t - 4 * hh * t * (1 - t)]); } return o; };
    const arc = (pts) => { let sum = 0; for (let i = 1; i < pts.length; i++) sum += dist(pts[i], pts[i - 1]); return sum; };
    let lo = 0, hi = 400; for (let it = 0; it < 50; it++) { const mid = (lo + hi) / 2; if (arc(curve(mid)) < Ltot) lo = mid; else hi = mid; }
    const cv = curve(lo);
    h += poly(cv.map((q) => P(q[1], q[2])), { open: true, stroke: ACC, w: 2.4 });
    h += C(...P(Mw[1], Mw[2]), 3, { fill: ACC, stroke: ACC, w: 0 }) + C(...P(Aw[1], Aw[2]), 3, { fill: ACC, stroke: ACC, w: 0 });
    const dNow = dist(Mw, Aw);
    // 右边一列：件名（引线）与这一刻的数
    const rx = X2(yB) + 14;
    const lab = (zl, pt, txt, col = MUTE) => L(pt[0], pt[1], rx - 4, Z(zl) - 4, { stroke: col, w: 0.5 }) + T(rx, Z(zl), txt, { size: 10, fill: col });
    h += lab(60, at([xs, CAR.tailY[1] - 20, CAR.tailZ[1]], 'B'), '托架（随背转）');
    h += lab(-90, P(HIP - 314 * Math.sin(d2r(-25)), H - 314 * Math.cos(d2r(-25))), '圆弧槽板（床架）');
    h += lab(-140, P(yB - 30, -155), '纵梁（投影）');
    h += T(rx, Z(-185), `两端相距 ${f0(dNow)}`, { size: 10, fill: ACC }) + T(rx, Z(-185) + 14, `下垂 ${f0(lo)}`, { size: 10, fill: ACC });
    return h;
  };
  g += panel({ back: 0, knee: 0, tip: 0, side: 1 }, 712, 260, '平放', 'cp1');
  g += panel({ back: 30, knee: 10, tip: 0, side: 1 }, 1070, 420, '背 30° · 腿 10°', 'cp2');
  g += T(X2(yB) + 14, 712, `线长 ${f0(Lc('hip+'))}`, { size: 10, fill: ACC }) + T(X2(yB) + 14, 726, `（两端最远 ${f0(CR['hip+'].best.dmax)} + ${SLACK}）`, { size: 9, fill: MUTE });
  // 图例
  const gy = Hh - 22;
  g += L(40, gy - 4, 70, gy - 4, { w: 2.4 }) + T(76, gy, '床架上的干线（不动）', { size: 10, fill: MUTE });
  g += L(210, gy - 4, 240, gy - 4, { w: 1.3 }) + T(246, gy, '托架上、板底下的线', { size: 10, fill: MUTE });
  g += L(380, gy - 4, 410, gy - 4, { stroke: ACC, w: 3.2 }) + T(416, gy, '过活动处', { size: 10, fill: ACC });
  g += L(490, gy - 4, 520, gy - 4, { w: 1.0, dash: '4 2' }) + T(526, gy, '可选', { size: 10, fill: MUTE });
  g += L(570, gy - 4, 600, gy - 4, { stroke: MUTE, w: 0.9, dash: DASH }) + T(606, gy, '转轴（在床垫里）', { size: 10, fill: MUTE });
  files.push(['wiring', { svg: g + '</svg>', W, H: Hh }]);
}

mkdirSync(OUT, { recursive: true });
for (const [name, p] of files) writeFileSync(join(OUT, `${name}.svg`), p.svg);
const browsers = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'];
const exe = browsers.find((p) => existsSync(p));
if (!exe) log('（没有找到 Chrome / Edge，只出 SVG）');
else for (const [name, p] of files) {
  const html = join(OUT, `.${name}.html`);
  writeFileSync(html, `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;overflow:hidden}svg{display:block}</style></head><body>${p.svg}</body></html>`);
  const r = spawnSync(exe, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2', `--window-size=${Math.ceil(p.W)},${Math.ceil(p.H)}`, `--screenshot=${join(OUT, `${name}.png`)}`, pathToFileURL(html).href], { stdio: 'pipe' });
  if (r.status !== 0) log(name, 'PNG 失败', String(r.stderr).slice(0, 300));
  rmSync(html);
}
log('\n已出', files.map(([n]) => n).join(', '), '→', OUT);
