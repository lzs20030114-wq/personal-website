// 项目三 · 床架受力粗算（课后清单 3-A4，2026-12-10）。
//
// 机构取 frame.mjs 的参数表（现在是第八版；第七版的翻身站布置留在这里作对比，第八版就是按这里的结果改的）。这里只算力：
//   ① 载荷模型：人按分段质量摆在中间那个参照人体的位置上，床垫、床板按面积摊，各块板各自分到多少；
//   ② 背、腿、翻身三样的重力力矩，按 frame.mjs 给的力臂换成三根推杆的推力（体重做成一列，不替作者定设计体重）；
//   ③ 翻身那一组：两块在动的板（T、Pm）靠各站滚轮、一根插着的锥销、一颗万向球撑住，
//      按 12 个平衡方程解出每只滚轮、锥销、万向球各受多大的力（约束有富余时的取法见 ③ 的注释）；
//      ③b 另一块不动的侧板靠一站滚轮、床头外侧的座、髋外侧的平垫留在托架上，各受多大的力；
//   ④ 髋处两层圆弧槽的滚轮（托架 4 只、座板 4 只）；⑤ 板条凸轮轴的转矩。
// 全是静力、刚体、不计摩擦的粗算，人躺在床中间不动。没有做过样件。
//
// 用法：node scripts/sleep-backrest/loads.mjs [输出 JSON] [--kg 90] [--spread 14]
//   --kg 只打这一个体重的逐项表（缺省 90）；体重一列 40 / 50 / 60 / 70 / 80 / 90 总是打（作者 12-11 定：设计体重 40–90 kg）。
//   --spread 试改翻身站两只滚轮张开的角（只在这里试算，不改 frame.mjs）。
//   --rest xv,yv,xp,yp 试改侧板的座与平垫的位置（同上）。
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const flag = (k, d) => { const i = process.argv.indexOf(k); return i > 1 ? process.argv[i + 1] : d; };
const FLAGS = ['--kg', '--spread', '--rest'];
const OUT_JSON = process.argv.slice(2).find((a, i, all) => !a.startsWith('--') && !FLAGS.includes(all[i - 1]));
const KG = Number(flag('--kg', 90));
const TRY_SPREAD = flag('--spread', null);

const tmp = mkdtempSync(join(tmpdir(), 'frame-loads-'));
execFileSync(process.execPath, [join(here, 'frame.mjs'), join(tmp, 'f.json')], { stdio: ['ignore', 'ignore', 'inherit'] });
const F = JSON.parse(readFileSync(join(tmp, 'f.json'), 'utf8'));
rmSync(tmp, { recursive: true, force: true });

const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const BR = await server.ssrLoadModule('/src/lib/sleep/backrest.ts');
await server.close();
const { HIP, KNEE, LEN, HALF, A_HEAD, PELVIS_EDGE: b, bedPieces, pieceMap, slatGeom, slatState, clipPoly, xf, lineX, sub, add, mul, dot, cross, norm, pt } = BR;

const H = F.h; // 转轴高出床板面（195）
const PLATE = 25, PAD = F.tipLever.pad;
const g = 9.81;
const f0 = (v) => v.toFixed(0);
const f1 = (v) => (Math.abs(v) < 0.05 ? '0' : v.toFixed(1));
const kN = (v) => (v / 1000).toFixed(2);
const d2r = (d) => (d * Math.PI) / 180;
const pose = (back, knee, tip) => ({ back, knee, tip, side: 1 });
const out = { h: H };

// ───────────────────────── ① 载荷模型 ─────────────────────────
// 人：分段质量占体重的比例取 Winter《Biomechanics and Motor Control of Human Movement》的分段表（凭记忆写的常用数，没有打开原书核对）；
// 各段在床上占的位置取站上那个中间参照人体（身高 1668，髋关节对着髋线）：每段一个平面矩形，段内按面积均匀。
// 人的重心取在床垫顶面上方 80（躺着的躯干约 200 厚，压进床垫一些）。
// 床垫 30 kg、床板 15 kg/m²（25 厚多层板的量级）、托架与座板框各带一份机构的重量：都是假设，改这里的常数就行。
const TOP = pt('top')[1], SH = pt('shoulder')[1], ANK = pt('ankle')[1], SOLE = pt('sole')[1];
const SEGS = [
  { k: '头颈', f: 0.081, r: [-80, 80, TOP, SH - 30] },
  { k: '胸腹', f: 0.355, r: [-170, 170, SH - 30, 800] },
  { k: '骨盆', f: 0.142, r: [-170, 170, 800, 1010] },
  ...[1, -1].flatMap((s) => [
    { k: '上臂', f: 0.028, r: [s * 205, s * 275, SH, 740] },
    { k: '前臂与手', f: 0.022, r: [s * 213, s * 283, 740, 1060] },
    { k: '大腿', f: 0.1, r: [s * 20, s * 170, HIP, KNEE] },
    { k: '小腿', f: 0.0465, r: [s * 25, s * 115, KNEE, ANK] },
    { k: '足', f: 0.0145, r: [s * 22, s * 88, ANK, SOLE] },
  ]),
];
const Z_BODY = 220 + 80, Z_MAT = 110, Z_BOARD = -PLATE / 2;
const M_MATTRESS = 30, BOARD_KG_M2 = 15;
const LUMPS = [
  { piece: 'B', p: [0, 450, -90], m: 18, k: '托架与装在上面的件（弧板、杠杆、翻身推杆、凸轮鼓）' },
  { piece: 'seat', p: [0, 1150, -80], m: 12, k: '座板框与装在上面的件（板条弧板、两根凸轮轴、减速电机）' },
];
const G6 = slatGeom(b, 6, pose(30, 10, 20), H);
const PIECES = bedPieces(b, G6);
const areaC = (poly) => { let a = 0, cx = 0, cy = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; const w = p[0] * q[1] - q[0] * p[1]; a += w; cx += (p[0] + q[0]) * w; cy += (p[1] + q[1]) * w; } a /= 2; return Math.abs(a) < 1e-9 ? { a: 0, c: [0, 0] } : { a: Math.abs(a), c: [cx / (6 * a), cy / (6 * a)] }; };
const rectPoly = ([x0, x1, y0, y1]) => { const a = Math.min(x0, x1), c = Math.max(x0, x1); return [[a, y0], [c, y0], [c, y1], [a, y1]]; };

/** 体重 W（kg）时，每块板上的质点（板自己的平放坐标）：{ key 板, p, m, src } */
function massPoints(W) {
  const pts = [];
  const bedArea = 2 * HALF * LEN;
  for (const pc of PIECES) {
    const { a, c } = areaC(pc.poly);
    pts.push({ key: pc.key, p: [c[0], c[1], Z_BOARD], m: (a / 1e6) * BOARD_KG_M2, src: 'board' });
    pts.push({ key: pc.key, p: [c[0], c[1], Z_MAT], m: (a / bedArea) * M_MATTRESS, src: 'mattress' });
    for (const sg of SEGS) {
      const rp = rectPoly(sg.r);
      const cl = clipPoly(pc.poly, rp);
      if (cl.length < 3) continue;
      const q = areaC(cl);
      if (q.a < 1) continue;
      pts.push({ key: pc.key, p: [q.c[0], q.c[1], Z_BODY], m: W * sg.f * (q.a / areaC(rp).a), src: 'body', seg: sg.k });
    }
  }
  for (const l of LUMPS) pts.push({ key: l.piece, p: l.p, m: l.m, src: 'lump' });
  return pts;
}
const pcOf = Object.fromEntries(PIECES.map((pc) => [pc.key, pc]));
const mapOf = (key, st) => pieceMap(pcOf[key], st, b, H, slatState(st, G6));
const GROUP = { back: ['T', 'Pm', 'Pp', 'B'], tip: ['T', 'Pm'], seat: PIECES.filter((p) => p.role === 'seat' || p.role === 'slat').map((p) => p.key), leg: ['leg'] };

// 每块板上分到多少（体重 KG）
{
  const pts = massPoints(KG);
  const sum = (keys, src) => pts.filter((q) => keys.includes(q.key) && (!src || q.src === src)).reduce((a, q) => a + q.m, 0);
  const total = pts.filter((q) => q.src === 'body').reduce((a, q) => a + q.m, 0);
  out.share = { kg: KG, bodyTotal: total };
  console.log(`\n## ① 每块板上分到多少（人 ${KG} kg，床垫 ${M_MATTRESS} kg，床板 ${BOARD_KG_M2} kg/m²）\n`);
  console.log('| 板 | 人 | 床垫 | 床板 | 机构 | 合计 kg |');
  console.log('|---|---|---|---|---|---|');
  const rows = [['T（床头三角）', ['T']], ['Pm（远侧侧板）', ['Pm']], ['Pp（出口侧侧板）', ['Pp']], ['B（骨盆下三角，含托架）', ['B']], ['座板一组（中段、两侧板条、三角，含座板框）', GROUP.seat], ['小腿板', ['leg']]];
  out.share.rows = rows.map(([name, keys]) => ({ name, body: sum(keys, 'body'), mattress: sum(keys, 'mattress'), board: sum(keys, 'board'), lump: sum(keys, 'lump'), all: sum(keys) }));
  for (const r of out.share.rows) console.log(`| ${r.name} | ${f1(r.body)} | ${f1(r.mattress)} | ${f1(r.board)} | ${f1(r.lump)} | ${f1(r.all)} |`);
  console.log(`\n人的各段加起来 ${f1(total)} kg（应当等于体重；差的是伸出床板分块以外的部分）`);
}

// ───────────────────────── ② 三样的重力力矩与推杆推力 ─────────────────────────
const worldPts = (pts, keys, st) => pts.filter((q) => keys.includes(q.key)).map((q) => ({ ...q, w: mapOf(q.key, st)(q.p) }));
/** 背：托架一组（T、Pm、Pp、B）对髋横线的力矩，N·m，正 = 往放平的方向 */
const mBack = (pts, st) => worldPts(pts, GROUP.back, st).reduce((a, q) => a + q.m * g * (HIP - q.w[1]), 0) / 1000;
/** 小腿板一组：膝铰和床尾滚轮各担多少（按简支分），返回作用在座板膝铰上的力（N，竖直向下）列表 */
const kneeLoads = (pts, st) => pts.filter((q) => q.key === 'leg').map((q) => ({ x: q.p[0], N: q.m * g * ((LEN - q.p[1]) / (LEN - KNEE)), w: xf([q.p[0], KNEE, 0], 'seat', st, b, H) }));
/** 腿：座板一组对髋横线的力矩（含小腿板压在膝铰上的那一份），N·m，正 = 往放平的方向 */
const mLeg = (pts, st) => (worldPts(pts, GROUP.seat, st).reduce((a, q) => a + q.m * g * (q.w[1] - HIP), 0) + kneeLoads(pts, st).reduce((a, q) => a + q.N * (q.w[1] - HIP), 0)) / 1000;
/** 翻身那条斜线在这一刻的位置（世界）：过 aw、方向 uw */
const tipLine = (st) => { const s0 = { ...st, tip: 0 }; const aw = xf([-b, HIP, H], 'B', s0, b, H), ew = xf([A_HEAD, 0, H], 'B', s0, b, H); return { aw, uw: norm(sub(ew, aw)) }; };
/** 翻身：T + Pm 对斜线的重力力矩，N·m，正 = 往放平的方向 */
const mTip = (pts, st) => { const { aw, uw } = tipLine(st); return -worldPts(pts, GROUP.tip, st).reduce((a, q) => a + dot(cross(sub(q.w, aw), [0, 0, -q.m * g]), uw), 0) / 1000 * TIP_SIGN; };
// 转向的正负：翻 1° 时 T 的质点往上走，重力力矩取正
const TIP_SIGN = (() => { const st = pose(0, 0, 1); const { aw, uw } = tipLine(st); const w = xf([0, 200, 0], 'T', st, b, H); return Math.sign(-dot(cross(sub(w, aw), [0, 0, -1]), uw)) || 1; })();

const rowsAt = (rows, deg) => rows[Math.min(rows.length - 1, Math.round(deg / 0.25))];
function actuators(W) {
  const pts = massPoints(W);
  let Mb = 0, Fb = 0, Ml = 0, Fl = 0;
  for (let a = 0; a <= 30; a += 0.5) { const M = mBack(pts, pose(a, 10, 0)); const Fa = M / (rowsAt(F.backAct.rows, a).arm / 1000); if (Fa > Fb) Fb = Fa; if (M > Mb) Mb = M; }
  for (let k = 0; k <= 10; k += 0.5) { const M = mLeg(pts, pose(0, k, 0)); const Fa = M / (rowsAt(F.legAct.rows, k).arm / 1000); if (Fa > Fl) Fl = Fa; if (M > Ml) Ml = M; }
  // 翻身推杆：虚功，F = M·dθ / dL（杠杆与球的传动比由 frame.mjs 逐 0.25° 给）
  const tipF = (back, rows) => { let Fm = 0, Mm = 0; for (let i = 2; i < rows.length; i++) { const dL = rows[i].L - rows[i - 1].L; const M = mTip(pts, pose(back, back ? 10 : 0, rows[i].tip)); if (M > Mm) Mm = M; if (dL > 1e-6) Fm = Math.max(Fm, (M * d2r(0.25)) / (dL / 1000)); } return { F: Fm, M: Mm }; };
  const t30 = tipF(30, F.tipLever.rows30), t0 = tipF(0, F.tipLever.rows0);
  return { W, Mb, Fb, Ml, Fl, Mt30: t30.M, Ft30: t30.F, Mt0: t0.M, Ft0: t0.F };
}
const WEIGHTS = [40, 50, 60, 70, 80, 90];
out.actuators = WEIGHTS.map(actuators);
console.log('\n## ② 三样的重力力矩与推杆推力（体重一列）\n');
console.log('| 体重 kg | 背：力矩 N·m / 推力 kN | 腿：力矩 / 拉力 kN | 翻（背 30° 时）：力矩 / 推力 kN | 翻（背放平就翻）：力矩 / 推力 kN |');
console.log('|---|---|---|---|---|');
for (const r of out.actuators) console.log(`| ${r.W} | ${f0(r.Mb)} / ${kN(r.Fb)} | ${f0(r.Ml)} / ${kN(r.Fl)} | ${f0(r.Mt30)} / ${kN(r.Ft30)} | ${f0(r.Mt0)} / ${kN(r.Ft0)} |`);
console.log(`\nframe.mjs 里方案比较时的估算（120 kg）：背 482 N·m / ${kN(F.backAct.Fmax)} kN，腿 150 / ${kN(F.legAct.Fmax)}，翻 112 / ${kN(F.tipLever.F30)}（背 30°）、132 / ${kN(F.tipLever.F0)}（背放平）`);

// ───────────────────────── 线性方程组 ─────────────────────────
function gauss(A, rhs) {
  const n = rhs.length;
  const M = A.map((r, i) => [...r, rhs[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-9) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const k = M[r][c] / M[c][c]; if (k) for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
/**
 * bodies：名字列表；unknowns：{ on, against?, p, d, k }（力 f·d 作用在 on 上的 p 点，反力作用在 against 上）；loads：{ on, p, F }。
 * 未知力和方程一样多时直接解。未知力多（约束有富余、静不定）时取各力平方和最小的那一组解：
 * 相当于假设各处一样硬，只用来估量级。
 */
function statics(bodies, unknowns, loads) {
  const n = bodies.length * 6, m = unknowns.length;
  if (m < n) throw new Error(`未知力 ${m} 个，少于方程 ${n} 个`);
  const A = Array.from({ length: n }, () => new Array(m).fill(0));
  const rhs = new Array(n).fill(0);
  const put = (body, col, p, d, s) => { const i = bodies.indexOf(body); if (i < 0) return; const mo = cross(p, d); for (let k = 0; k < 3; k++) { A[i * 6 + k][col] += s * d[k]; A[i * 6 + 3 + k][col] += s * mo[k] / 1000; } };
  unknowns.forEach((u, j) => { put(u.on, j, u.p, u.d, 1); if (u.against) put(u.against, j, u.p, u.d, -1); });
  for (const l of loads) { const i = bodies.indexOf(l.on); const mo = cross(l.p, l.F); for (let k = 0; k < 3; k++) { rhs[i * 6 + k] -= l.F[k]; rhs[i * 6 + 3 + k] -= mo[k] / 1000; } }
  let f;
  if (m === n) f = gauss(A, rhs);
  else {
    const AAt = A.map((ri) => A.map((rj) => ri.reduce((a, v, k) => a + v * rj[k], 0)));
    const y = gauss(AAt, rhs);
    f = y && unknowns.map((_, j) => A.reduce((a, r, i) => a + r[j] * y[i], 0));
  }
  return f && unknowns.map((u, j) => ({ ...u, f: f[j] }));
}

// ───────────────────────── ③ 翻身那一组：滚轮、锥销、万向球 ─────────────────────────
// 往 +X 翻：T、Pm 在动，Pp 与托架不动。+X 斜线是转轴：上半段的站（弧板在 Pp，滚轮在 T）和下半段的站（弧板在托架，滚轮在 Pm）
// 管住这条轴；−X 斜线上半段的站（弧板在 Pm，滚轮在 T）这时不转，那条斜线上的锥销插着，把 T 和 Pm 连成一块。
// 万向球顶在 T 底面的钢垫上。每只滚轮一个径向力，带挡边的那只另加一个沿斜线方向的力，锥销一个切向力，球一个法向力。
// 往 −X 翻是镜像，只有挡边的位置不同，两种都算。
//
// 两种布置：
//   第七版 v7：每条斜线上半段一站（y 100）、下半段两站挨着（沿斜线相隔 56）。8 只滚轮 + 2 挡边 + 锥销 + 球 = 12，正好解出。
//   第八版 v8（frame.mjs 现在的）：每条斜线上半段两站拉开（y 100 与 y 340）、下半段一站。转轴这一侧三站在一条线上，
//     多出两个约束（和一扇门装三只合页一样）：按「各力平方和最小」分一遍，再按「上半段第二站在转轴这一侧正好不受力」解一遍，取大的。
const mirror = (p) => [-p[0], p[1], p[2]];
const mirrorU = (u) => [-u[0], u[1], u[2]];
const ROWS = F.tipStations.rows;
const R_TIP = F.tipStations.R, PERP = F.tipStations.perp, PHI0 = ROWS[0].rollers.map((r) => r.phi0);
const U_FLAT = norm([A_HEAD + b, -HIP, 0]); // +X 斜线的方向（平放），从髋往床头
const stationPt = (y, phi) => { const c = [lineX(y, 1, b), y, H]; const s = R_TIP * Math.sin(d2r(phi)); return [c[0] + PERP[0] * s, c[1] + PERP[1] * s, H - R_TIP * Math.cos(d2r(phi))]; };
const pinPt = (y) => { const q = stationPt(y, -9), c = [lineX(y, 1, b), y, H], k = (R_TIP - 19) / R_TIP; return [c[0] + (q[0] - c[0]) * k, c[1] + (q[1] - c[1]) * k, H - (R_TIP - 19) * Math.cos(d2r(-9))]; }; // 与 frame.mjs 同一个算法
const V8 = { name: '第八版', upper: ROWS.filter((r) => r.piece === 'T').map((r) => r.y), lower: ROWS.filter((r) => r.piece === 'Pm').map((r) => r.y), pinY: ROWS[0].y };
const V7 = { name: '第七版', upper: [100], lower: [820 - Math.abs(U_FLAT[1]) * 28, 820 + Math.abs(U_FLAT[1]) * 28], pinY: 100 };
/**
 * 翻身那一组在某个姿态下的受力。lay：{ upper: 上半段各站的 y, lower: 下半段各站的 y, pinY }；
 * opt.flange：'plusX'（往 +X 翻时的挡边位置）或 'minusX'（往 −X 翻取镜像后的挡边位置）；opt.idle：转轴这一侧上半段第几站不受力（从 1 数）；opt.phi：两只滚轮平放的角。
 */
function tipGroup(W, st, lay = V8, opt = {}) {
  const pts = massPoints(W);
  const phi = opt.phi ?? PHI0;
  const flange = opt.flange ?? 'plusX';
  const s0 = { ...st, tip: 0 };
  const carrier = (p) => xf(p, 'B', s0, b, H); // 托架与 Pp：不随翻身动
  const moving = (p) => xf(p, 'T', st, b, H); // T 与 Pm：一起绕 +X 斜线转
  const uw = norm(sub(carrier(U_FLAT), carrier([0, 0, 0])));
  const uMw = norm(sub(moving(mirrorU(U_FLAT)), moving([0, 0, 0]))); // −X 斜线，随 T、Pm 一起动
  const radial = (pw, cw, u) => { const d = sub(pw, cw); return norm(sub(d, mul(u, dot(d, u)))); };
  const un = [];
  const hinge = (name, y, on, withFlange) => {
    const cw = carrier([lineX(y, 1, b), y, H]);
    phi.forEach((ph, i) => {
      const pw = moving(stationPt(y, ph));
      un.push({ on, p: pw, d: radial(pw, cw, uw), k: `${name} · 滚轮 ${i + 1}`, kind: 'roller', station: name });
      if (withFlange && i === 0) un.push({ on, p: pw, d: uw, k: `${name} · 挡边`, kind: 'flange', station: name });
    });
  };
  const link = (name, y, withFlange) => {
    const cw = moving(mirror([lineX(y, 1, b), y, H]));
    phi.forEach((ph, i) => {
      const pw = moving(mirror(stationPt(y, ph)));
      un.push({ on: 'T', against: 'Pm', p: pw, d: radial(pw, cw, uMw), k: `${name} · 滚轮 ${i + 1}`, kind: 'roller', station: name });
      if (withFlange && i === 0) un.push({ on: 'T', against: 'Pm', p: pw, d: uMw, k: `${name} · 挡边`, kind: 'flange', station: name });
    });
  };
  const nth = (i, n) => (n > 1 ? `第 ${i + 1} 站` : '那站');
  lay.upper.forEach((y, i) => { if (opt.idle !== i + 1) hinge(`转轴上半段${nth(i, lay.upper.length)}（T 对不动的侧板）`, y, 'T', flange === 'minusX' && i === 0); });
  lay.lower.forEach((y, i) => hinge(`转轴下半段${nth(i, lay.lower.length)}（翻起的侧板对托架）`, y, 'Pm', i === 0));
  lay.upper.forEach((y, i) => link(`T 对翻起的侧板${nth(i, lay.upper.length)}`, y, flange === 'plusX' && i === 0));
  {
    const y = lay.pinY;
    const cw = moving(mirror([lineX(y, 1, b), y, H]));
    const pw = moving(mirror(pinPt(y)));
    un.push({ on: 'T', against: 'Pm', p: pw, d: norm(cross(uMw, radial(pw, cw, uMw))), k: 'T 对翻起的侧板 · 锥销', kind: 'pin', station: '锥销' });
  }
  {
    const rows = F.tipLever.contactRows;
    const t = Math.max(0, Math.min(20, st.tip)), i = Math.min(rows.length - 2, Math.floor(t)), k = t - i;
    const c = [rows[i].c[0] + (rows[i + 1].c[0] - rows[i].c[0]) * k, rows[i].c[1] + (rows[i + 1].c[1] - rows[i].c[1]) * k];
    const pw = moving([c[0], c[1], -PLATE - PAD]);
    un.push({ on: 'T', p: pw, d: norm(sub(moving([c[0], c[1], -PLATE - PAD + 1]), pw)), k: '万向球', kind: 'ball', station: '万向球' });
  }
  const loads = worldPts(pts, GROUP.tip, st).map((q) => ({ on: q.key, p: q.w, F: [0, 0, -q.m * g] }));
  return statics(['T', 'Pm'], un, loads);
}
function tipSweep(W, lay = V8, opt = {}) {
  const res = { roller: 0, rollerAt: '', ball: 0, pin: 0, flange: 0, byStation: {}, byBack: { 0: 0, 30: 0 } };
  const idles = lay.upper.length > 1 ? [undefined, 2] : [undefined];
  for (const idle of idles) for (const flange of ['plusX', 'minusX']) for (const back of [30, 0]) for (let t = 0.5; t <= 20; t += 0.5) {
    const r = tipGroup(W, pose(back, back ? 10 : 0, t), lay, { ...opt, flange, idle });
    if (!r) { res.singular = true; continue; }
    for (const u of r) {
      const v = Math.abs(u.f);
      if (u.kind === 'roller') { res.byStation[u.station] = Math.max(res.byStation[u.station] ?? 0, v); res.byBack[back] = Math.max(res.byBack[back], v); if (v > res.roller) { res.roller = v; res.rollerAt = `${u.k}，背 ${back}° 翻 ${t}°，${flange === 'plusX' ? '往 +X 翻' : '往 −X 翻（镜像）'}${idle ? '，上半段第 2 站在转轴这一侧不受力' : ''}`; } }
      else if (u.kind === 'ball') res.ball = Math.max(res.ball, v);
      else if (u.kind === 'pin') res.pin = Math.max(res.pin, v);
      else res.flange = Math.max(res.flange, v);
    }
  }
  return res;
}
// 校验：解出来的球的力对斜线的力矩应当等于重力力矩
{
  const st = pose(30, 10, 10);
  const r = tipGroup(KG, st);
  const { aw, uw } = tipLine(st);
  const ball = r.find((u) => u.kind === 'ball');
  const Mball = dot(cross(sub(ball.p, aw), mul(ball.d, ball.f)), uw) / 1000;
  out.check = { Mgravity: mTip(massPoints(KG), st), Mball: Math.abs(Mball) };
  console.log(`\n校验（${KG} kg，背 30° 翻 10°）：重力对斜线的力矩 ${f1(out.check.Mgravity)} N·m，解出的球的力对斜线的力矩 ${f1(out.check.Mball)} N·m`);
}
console.log(`\n## ③ 翻身那一组：单只滚轮、万向球、锥销最大受多大的力（整段翻身，背 30° 与背放平两种，往两边翻都算）\n`);
console.log(`现在的布置（${V8.name}）：每条斜线上半段 ${V8.upper.length} 站（y ${V8.upper.map(f0).join(' / ')}），下半段 ${V8.lower.length} 站（y ${V8.lower.map(f0).join(' / ')}）\n`);
console.log('| 体重 kg | 单只滚轮最大 kN | 出在哪 | 万向球 kN | 锥销切向 kN | 挡边 kN |');
console.log('|---|---|---|---|---|---|');
out.tip = WEIGHTS.map((W) => ({ W, ...tipSweep(W) }));
for (const r of out.tip) console.log(`| ${r.W} | ${kN(r.roller)} | ${r.rollerAt} | ${kN(r.ball)} | ${kN(r.pin)} | ${kN(r.flange)} |`);
{
  const r = out.tip.find((q) => q.W === KG) ?? tipSweep(KG);
  console.log(`\n${KG} kg 时各站单只滚轮最大：` + Object.entries(r.byStation).map(([k, v]) => `${k} ${kN(v)} kN`).join('；') + `。背 30° 时翻最大 ${kN(r.byBack[30])} kN，背放平就翻最大 ${kN(r.byBack[0])} kN`);
  const one = tipGroup(KG, pose(30, 10, 20), V8, { idle: V8.upper.length > 1 ? 2 : undefined });
  out.tipOne = one.map(({ k, f }) => ({ k, f }));
  console.log(`\n${KG} kg、背 30° 翻 20° 这一刻（往 +X 翻${V8.upper.length > 1 ? '，上半段第 2 站在转轴这一侧不受力' : ''}），逐个未知力（N，正负是方向）：`);
  for (const u of one) console.log(`- ${u.k}：${f0(u.f)}`);
}

// 布置对比：第七版（下半段两块弧板挨着）为什么不行，第二站放在哪
{
  console.log(`\n### 布置对比（${KG} kg）\n`);
  console.log('| 布置 | 单只滚轮最大 kN | 万向球 kN | 锥销 kN | 各站单只最大 kN |');
  console.log('|---|---|---|---|---|');
  const lays = [
    { ...V7, note: '第七版：上半段一站 y 100，下半段两站相隔 56' },
    { name: '', upper: [100], lower: [760, 880], pinY: 100, note: '第七版，下半段两站拉到 y 760 / 880（弧板会和镜像那组相碰，只作比较）' },
    ...[300, 320, 340, 360, 400, 480].map((y) => ({ name: '', upper: [100, y], lower: V8.lower, pinY: 100, note: `上半段两站 y 100 / ${y}，下半段一站${y === V8.upper[1] ? '（现在的）' : y > 400 ? '（弧板会伸过中线，只作比较）' : ''}` })),
  ];
  if (TRY_SPREAD) { const sp = Number(TRY_SPREAD); lays.push({ ...V8, phi: [-9 - sp / 2, -9 + sp / 2], note: `现在的布置，两只滚轮张开 ${sp}°` }); }
  out.layouts = lays.map((l) => ({ note: l.note, ...tipSweep(KG, l, l.phi ? { phi: l.phi } : {}) }));
  for (const t of out.layouts) console.log(`| ${t.note} | ${t.singular ? '解不出（约束不独立）' : kN(t.roller)} | ${kN(t.ball)} | ${kN(t.pin)} | ${Object.entries(t.byStation).map(([k, v]) => `${k} ${kN(v)}`).join('；')} |`);
}

// ───────────────────────── ③b 不动的那块侧板 ─────────────────────────
// 往 +X 翻时 Pp 不动，T 绕 +X 斜线转、它的滚轮压在 Pp 上半段两块弧板上（上面 ③ 解出的力反过来作用在 Pp 上）。
// Pp 靠什么留在托架上：自己那条斜线（−X 斜线）下半段的一站（两只滚轮 + 一只挡边，管住一个点）、
// 床头外侧的一只座（竖直 + 横向两个方向）、髋外侧的一只平垫（只管竖直）。3 + 2 + 1 = 6，正好解出。
// 垫只能往上顶：解出来是负的，就是那一头要被掀起来，由座上那根销拉住。
const REST_ARG = flag('--rest', null); // 试别的位置：--rest xv,yv,xp,yp
const REST = REST_ARG ? (([xv, yv, xp, yp]) => ({ seat: [xv, yv], pad: [xp, yp] }))(REST_ARG.split(',').map(Number)) : F.sideRest;
function stillPanel(W, st, opt = {}) {
  const r = tipGroup(W, st, V8, opt);
  if (!r) return null;
  const pts = massPoints(W);
  const s0 = { ...st, tip: 0 };
  const carrier = (p) => xf(p, 'B', s0, b, H);
  const up = norm(sub(carrier([0, 0, 1]), carrier([0, 0, 0])));
  const uM = norm(sub(carrier(mirrorU(U_FLAT)), carrier([0, 0, 0]))); // −X 斜线（Pp 自己的那条），不动
  const loads = worldPts(pts, ['Pp'], st).map((q) => ({ on: 'Pp', p: q.w, F: [0, 0, -q.m * g] }));
  for (const u of r) if (!u.against && u.on === 'T' && (u.kind === 'roller' || u.kind === 'flange')) loads.push({ on: 'Pp', p: u.p, F: mul(u.d, -u.f) });
  const un = [];
  const y = V8.lower[0];
  const cw = carrier(mirror([lineX(y, 1, b), y, H]));
  PHI0.forEach((ph, i) => {
    const pw = carrier(mirror(stationPt(y, ph)));
    const d = sub(pw, cw);
    un.push({ on: 'Pp', p: pw, d: norm(sub(d, mul(uM, dot(d, uM)))), k: `下半段那站 · 滚轮 ${i + 1}`, kind: 'roller' });
    if (i === 0) un.push({ on: 'Pp', p: pw, d: uM, k: '下半段那站 · 挡边', kind: 'flange' });
  });
  const seat = carrier([REST.seat[0], REST.seat[1], -PLATE]), pad = carrier([REST.pad[0], REST.pad[1], -PLATE]);
  // 座上的销平行于 Pp 自己那条斜线：它管竖直和垂直于斜线的横向
  un.push({ on: 'Pp', p: seat, d: up, k: '床头外侧的座 · 竖直', kind: 'seatZ' });
  un.push({ on: 'Pp', p: seat, d: norm(cross(up, uM)), k: '床头外侧的座 · 横向', kind: 'seatX' });
  un.push({ on: 'Pp', p: pad, d: up, k: '髋外侧的平垫', kind: 'pad' });
  return statics(['Pp'], un, loads);
}
if (REST) {
  console.log(`\n## ③b 不动的那块侧板（座在 (${REST.seat})，平垫在 (${REST.pad})；+X 侧板，−X 镜像）\n`);
  console.log('| 体重 kg | 座 · 竖直 最小 / 最大 kN | 座 · 横向 最大 kN | 平垫 最小 / 最大 kN | 下半段那站单只滚轮最大 kN |');
  console.log('|---|---|---|---|---|');
  out.still = [];
  for (const W of [0, ...WEIGHTS]) {
    const m = { W, seatMin: Infinity, seatMax: -Infinity, seatX: 0, padMin: Infinity, padMax: -Infinity, roller: 0, at: '' };
    for (const idle of [undefined, 2]) for (const flange of ['plusX', 'minusX']) for (const back of [30, 0]) for (let t = 0; t <= 20; t += 1) {
      const r = stillPanel(W, pose(back, back ? 10 : 0, Math.max(t, 0.5)), { flange, idle });
      if (!r) continue;
      for (const u of r) {
        if (u.kind === 'seatZ') { if (u.f < m.seatMin) { m.seatMin = u.f; m.at = `背 ${back}° 翻 ${t}°`; } m.seatMax = Math.max(m.seatMax, u.f); }
        else if (u.kind === 'seatX') m.seatX = Math.max(m.seatX, Math.abs(u.f));
        else if (u.kind === 'pad') { m.padMin = Math.min(m.padMin, u.f); m.padMax = Math.max(m.padMax, u.f); }
        else if (u.kind === 'roller') m.roller = Math.max(m.roller, Math.abs(u.f));
      }
    }
    out.still.push(m);
    console.log(`| ${W || '空床'} | ${kN(m.seatMin)} / ${kN(m.seatMax)}（最小在${m.at}） | ${kN(m.seatX)} | ${kN(m.padMin)} / ${kN(m.padMax)} | ${kN(m.roller)} |`);
  }
  console.log('\n负数 = 这一头要被往上掀，靠座上那根销拉住；正数 = 压在座 / 平垫上。');
}

// ───────────────────────── ④ 髋处的滚轮 ─────────────────────────
// 托架一组（T、Pm、Pp、B 连同上面的人与床垫）当一个刚体：四只滚轮的径向力 + +X 一侧一只的挡边（横向）+ 背推杆，6 个未知力。
// 座板一组同理：四只滚轮 + 一只挡边 + 腿推杆；小腿板压在膝铰上的那一份算作载荷。
function hipGroup(W, st, which) {
  const pts = massPoints(W);
  const piece = which === 'carrier' ? 'B' : 'seat';
  const s0 = which === 'carrier' ? { ...st, tip: 0 } : st;
  const body = (p) => xf(p, piece, s0, b, H);
  const un = [];
  for (const sx of [1, -1]) F.hip[which].rows.forEach((r, i) => {
    const pw = body([sx * r.p0[0], r.p0[1], r.p0[2]]);
    const d = sub(pw, [pw[0], HIP, H]);
    un.push({ on: 'g', p: pw, d: norm(d), k: `${sx > 0 ? '+X' : '−X'} 侧滚轮 ${i + 1}`, kind: 'roller' });
    if (sx > 0 && i === 0) un.push({ on: 'g', p: pw, d: [1, 0, 0], k: '挡边', kind: 'flange' });
  });
  const A = which === 'carrier' ? F.backAct : F.legAct;
  const hw = body(A.head);
  un.push({ on: 'g', p: hw, d: norm(sub(hw, A.tail)), k: which === 'carrier' ? '背推杆' : '腿推杆', kind: 'act' });
  const keys = which === 'carrier' ? GROUP.back : GROUP.seat;
  const loads = worldPts(pts, keys, st).map((q) => ({ on: 'g', p: q.w, F: [0, 0, -q.m * g] }));
  if (which === 'seat') for (const q of kneeLoads(pts, st)) loads.push({ on: 'g', p: q.w, F: [0, 0, -q.N] });
  return statics(['g'], un, loads);
}
function hipSweep(W) {
  const res = { carrier: 0, carrierAt: '', seat: 0, act: 0, legAct: 0 };
  for (let a = 0; a <= 30; a += 1) for (const t of [0, 20]) {
    if (t && a !== 30 && a !== 0) continue;
    const r = hipGroup(W, pose(a, a || t ? 10 : 0, t), 'carrier');
    if (!r) continue;
    for (const u of r) { const v = Math.abs(u.f); if (u.kind === 'roller' && v > res.carrier) { res.carrier = v; res.carrierAt = `${u.k}，背 ${a}° 翻 ${t}°`; } if (u.kind === 'act') res.act = Math.max(res.act, u.f); }
  }
  for (let k = 0; k <= 10; k += 1) {
    const r = hipGroup(W, pose(0, k, 0), 'seat');
    if (!r) continue;
    for (const u of r) { const v = Math.abs(u.f); if (u.kind === 'roller') res.seat = Math.max(res.seat, v); if (u.kind === 'act') res.legAct = Math.max(res.legAct, v); }
  }
  return res;
}
out.hip = WEIGHTS.map((W) => ({ W, ...hipSweep(W) }));
// 平放（夜里）：托架头端落在床架床头的两只托上时，背板这一段像两头托着的梁（髋处滚轮一头、床头的托一头），背推杆让开不受力
const nightOf = (W) => { const pts = massPoints(W); const st = pose(0, 0, 0); const M = mBack(pts, st); const Wt = worldPts(pts, GROUP.back, st).reduce((a, q) => a + q.m * g, 0); const span = (HIP - (F.headLedge.y[0] + F.headLedge.y[1]) / 2) / 1000; const ledge = M / span; return { W, ledge, hip: Wt - ledge }; };
out.night = WEIGHTS.map(nightOf);
console.log('\n## ④ 髋处两层圆弧槽的滚轮（单只最大）\n');
console.log('| 体重 kg | 托架的滚轮 kN | 出在哪 | 座板的滚轮 kN | 同一组方程解出的背推杆 kN / 腿推杆 kN |');
console.log('|---|---|---|---|---|');
for (const r of out.hip) console.log(`| ${r.W} | ${kN(r.carrier)} | ${r.carrierAt} | ${kN(r.seat)} | ${kN(r.act)} / ${kN(r.legAct)} |`);

console.log('\n平放时托架头端落在床架床头的两只托上（背推杆让开）：');
console.log('| 体重 kg | 床头两只托合计 kN | 髋处四只滚轮合计 kN |');
console.log('|---|---|---|');
for (const r of out.night) console.log(`| ${r.W} | ${kN(r.ledge)} | ${kN(r.hip)} |`);

// ───────────────────────── ⑤ 板条的凸轮轴 ─────────────────────────
// 每根远侧板条对自己那条纵线（x = −180，高 195）的重力力矩，凸轮在 x = −400 托着它（平底从动件，接触点偏离轴心最多 e）：
// 凸轮上的法向力 ≈ 力矩 / 力臂（220），轴上的转矩 ≤ Σ 法向力 × e。
{
  const e = Math.max(...F.slats.cams.map((c) => c.offset));
  const rows = WEIGHTS.map((W) => {
    const pts = massPoints(W);
    let T = 0, Nmax = 0;
    for (let k = 1; k <= 6; k++) {
      const key = `s-1${k}`;
      const M = pts.filter((q) => q.key === key).reduce((a, q) => a + q.m * g * (-b - q.p[0]), 0) / 1000; // 平放时最大
      const N = M / ((-b - F.slats.cam.x) / 1000);
      T += N * e / 1000; Nmax = Math.max(Nmax, N);
    }
    return { W, T, Nmax };
  });
  out.cam = { e, rows };
  console.log('\n## ⑤ 板条的凸轮轴\n');
  console.log(`接触点偏离轴心最多 ${f1(e)} mm。`);
  console.log('| 体重 kg | 单片凸轮法向力最大 N | 一根轴的转矩上限 N·m |');
  console.log('|---|---|---|');
  for (const r of rows) console.log(`| ${r.W} | ${f0(r.Nmax)} | ${f1(r.T)} |`);
}

if (OUT_JSON) { writeFileSync(OUT_JSON, JSON.stringify(out, null, 1)); console.log(`\n已写 ${OUT_JSON}`); }
