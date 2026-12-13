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
// 床边按键：选型研究「床边，位置固定」；床上位置固定、又够得着枕头的只有床头板，取床头板 +X 那一角（取法，哪一侧没定）
const KEYS = { x: [430, 590], y: -HB_GAP };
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
