// 项目三 · 床架粗算（课后清单 3-A4，2026-12-13）。所有数都是估算，没有做过样件。
//
// 算什么：三档体重下三根推杆的力随行程怎么变、翻身站每只滚轮压多大、锥销剪力、板条凸轮轴扭矩、平位下挡受力，
// 放平时机构占的厚度与间隙，以及翻身站滚轮几种只改布置的降法。文档是 项目三_床架粗算.md，文里每个数都由这里打出。
//
// 几何从哪来（一个数不改）：
//   - 床板分块、各块怎么动：src/lib/sleep/backrest.ts（与 Lab 3-1、frame.mjs、motion.mjs 同一份），用 vite 载入；
//   - 机构参数表：先跑 scripts/sleep-backrest/frame.mjs 写 JSON（和 frame-3d/check.mjs 的做法一样），frame.mjs 本身没改；
//   - JSON 里没有、只能照抄的常数，逐个注明抄自 frame.mjs 第几行（12-10 第七版）。
// 人体：Winter（2009）《Biomechanics and Motor Control of Human Movement》第 4 版表 4.1 的体段质量比与质心位置（数据源自 Dempster 1955），
//   体段长度比取同书图 4.1（Drillis & Contini）；人躺的位置取 case-sleep.ts 里中间那个参照人体（身高 1668，髋 935）。
//
// 用法：node scripts/sleep-backrest/loads.mjs [--check]
//   --check  另跑一遍 frame-3d/check.mjs（约 1 分钟），把它的 ① ④ 两节一起打出来（文档第 6 节用到）
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');

// ───────── 0. 取参数表与几何 ─────────
const tmp = mkdtempSync(join(tmpdir(), 'loads-'));
execFileSync(process.execPath, [join(here, 'frame.mjs'), join(tmp, 'f.json')], { stdio: ['ignore', 'ignore', 'inherit'] });
const F = JSON.parse(readFileSync(join(tmp, 'f.json'), 'utf8'));
rmSync(tmp, { recursive: true, force: true });

const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const BR = await server.ssrLoadModule('/src/lib/sleep/backrest.ts');
const CS = await server.ssrLoadModule('/src/lib/site/case-sleep.ts');
const SCN = await server.ssrLoadModule('/scripts/sleep-backrest/frame-3d/scene.ts'); // 立体模型同一份几何（check.mjs 用的那份）
await server.close();
const { HIP, KNEE, LEN, HALF, W: BED_W, T_MAT, PELVIS_EDGE: b, sub, add, mul, dot, cross, norm, rot, xf, tipAxis, lineX, slatGeom, slatState, slatPt, bedPieces, pt } = BR;

const H = F.h; // 195，转轴高出床板面
const PLATE = 25; // 床板厚，抄自 frame.mjs 第 37 行
const g = 9.81;
const d2r = (d) => (d * Math.PI) / 180;
const r2d = (r) => (r * 180) / Math.PI;
const len = (v) => Math.hypot(...v);
const dist = (p, q) => len(sub(p, q));
const f0 = (v) => (Math.abs(v) < 0.5 ? '0' : v.toFixed(0));
const f1 = (v) => (Math.abs(v) < 0.05 ? '0' : v.toFixed(1));
const f2 = (v) => v.toFixed(2);
const kN = (v) => (v / 1000).toFixed(2);
const pose = (back, knee, tip, side = 1) => ({ back, knee, tip, side });
const range = (a, z, step) => { const r = []; for (let v = a; v <= z + 1e-9; v += step) r.push(+v.toFixed(6)); return r; };
const pad = (s, n) => String(s).padEnd(n);

// ───────── 1. 载荷假设 ─────────
// 1a. 人：三档体重。60 / 80 / 120 kg；120 是设计稿 §7 第 3 条写的设计体重，80 在中间。身高都按中间参照人体 1668 取，只把质量按比例放大
//     （胖的人躯干占比更大、身体更宽，这里没算，见文档）。
const MASSES = [60, 80, 120];
const STATURE = CS.BODY_STATURES[1]; // 1668
const Y = (k) => pt(k)[1]; // 中间参照人体各点离床头端（mm）
// Winter 表 4.1：体段质量 / 全身质量；质心离近端的比例
const SEG = {
  headNeck: 0.081, // 质心在耳道（C7–T1 到耳道，近端 1.000）
  trunk: 0.497, // 大转子到肩关节，质心 0.50
  upperArm: 0.028, // 质心离肩 0.436
  forearm: 0.016, // 质心离肘 0.430
  hand: 0.006, // 质心离腕 0.506
  thigh: 0.100, // 质心离大转子 0.433
  shank: 0.0465, // 质心离膝 0.433
  foot: 0.0145, // 质心在踝到足底的一半（表里是踝到第二跖骨头的 0.50；仰卧时脚朝上，取踝与足底的中点）
};
// Winter 图 4.1（Drillis & Contini）：上臂 0.186 H、前臂 0.146 H、手 0.108 H
const L_UA = 0.186 * STATURE, L_FA = 0.146 * STATURE, L_HAND = 0.108 * STATURE;
const yEar = Y('eye'); // 耳道沿身长方向取和眼同一高度（差 1–2 cm，估算）
const yElbow = Y('shoulder') + L_UA, yWrist = yElbow + L_FA;
// 人身上各体段质心离床板面的高：躺在床垫顶面（220）上，躯干与头取 +100，四肢取 +60（估算；人陷进床垫和身体厚度相抵）
const Z_TRUNK = T_MAT + 100, Z_LIMB = T_MAT + 60;
// 躯干轮廓的半宽（backrest.ts 里 bodyPolys 的那几个点），用来把躯干横向铺开
const TORSO_HALF = [[388, 55], [405, 185], [450, 208], [520, 200], [620, 165], [700, 140], [800, 160], [900, 180], [985, 178]];
const torsoHalf = (y) => { for (let i = 1; i < TORSO_HALF.length; i++) { const [y0, w0] = TORSO_HALF[i - 1], [y1, w1] = TORSO_HALF[i]; if (y <= y1) return w0 + ((w1 - w0) * (y - y0)) / (y1 - y0); } return 178; };
/** 人：一组点质量（kg 按全身 1 kg 给，用时乘体重）。躯干沿肩到髋每一段等质量、每段在轮廓宽里横向均匀铺开（质心正好落在 0.50） */
function bodyPoints() {
  const P = [];
  P.push({ m: SEG.headNeck, p: [0, yEar, Z_TRUNK - 10], seg: 'headNeck' });
  const NY = 40, NX = 9, y0 = Y('shoulder'), y1 = HIP;
  for (let i = 0; i < NY; i++) {
    const y = y0 + ((i + 0.5) * (y1 - y0)) / NY, w = torsoHalf(y);
    for (let j = 0; j < NX; j++) P.push({ m: SEG.trunk / NY / NX, p: [-w + ((j + 0.5) * 2 * w) / NX, y, Z_TRUNK], seg: 'trunk' });
  }
  for (const sd of [-1, 1]) {
    P.push({ m: SEG.upperArm, p: [sd * 243, Y('shoulder') + 0.436 * L_UA, Z_LIMB], seg: 'upperArm' });
    P.push({ m: SEG.forearm, p: [sd * 249, yElbow + 0.43 * L_FA, Z_LIMB], seg: 'forearm' });
    P.push({ m: SEG.hand, p: [sd * 246, yWrist + 0.506 * L_HAND, Z_LIMB], seg: 'hand' });
    P.push({ m: SEG.thigh, p: [sd * 90, HIP + 0.433 * (Y('knee') - HIP), Z_LIMB], seg: 'thigh' });
    P.push({ m: SEG.shank, p: [sd * 70, Y('knee') + 0.433 * (Y('ankle') - Y('knee')), Z_LIMB], seg: 'shank' });
    P.push({ m: SEG.foot, p: [sd * 55, (Y('ankle') + Y('sole')) / 2, Z_LIMB + 20], seg: 'foot' });
  }
  return P;
}
const BODY = bodyPoints();
const bodySum = BODY.reduce((a, q) => a + q.m, 0);
const hatCom = (() => { const q = BODY.filter((r) => r.p[1] < HIP); const m = q.reduce((a, r) => a + r.m, 0); return { m, y: q.reduce((a, r) => a + r.m * r.p[1], 0) / m }; })();

// 1b. 床垫与床板（估算）
const RHO_MAT = 55; // kg/m³：常见聚氨酯泡沫 30–50、记忆棉 50–80，袋装弹簧床垫折算更重，取 55
const MAT_AREA = (T_MAT / 1000) * RHO_MAT; // kg/m²
const PLATE_AREA = (PLATE / 1000) * 600; // 25 厚多层板按 600 kg/m³
// 1c. 机构自重（估算，量级）：托架（钢管框、弧板、翻身推杆、杠杆、凸轮鼓、锥销）、座板框（框、两根凸轮轴、两只减速电机、24 片板条弧板）
const HW = [
  { name: '托架及上面的件', m: 15, piece: 'B', p: [0, 500, -100] },
  { name: 'T 底下的滚轮架与钢垫', m: 1.5, piece: 'T', p: [0, 150, -60] },
  { name: 'Pm 底下的滚轮架', m: 1, piece: 'Pm', p: [-110, 820, -80] },
  { name: 'Pp 底下的滚轮架', m: 1, piece: 'Pp', p: [110, 820, -80] },
  { name: '座板框、凸轮轴与电机', m: 18, piece: 'seat', p: [0, 1130, -70] },
  { name: '小腿板的床尾滚轮与膝铰', m: 2, piece: 'leg', p: [0, 1700, -30] },
];

// 1d. 每个质量点落在哪块板上（按往 +X 翻的分块；往 −X 翻整张取镜像）
const G = slatGeom(b, 6, pose(30, 10, 20), H); // 与 frame.mjs 第 227 行同一个
const PIECES = bedPieces(b, G);
const inPoly = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const pieceAt = (x, y) => PIECES.find((pc) => inPoly(pc.poly, x, y));
const GRID = 10; // 床垫、床板按 10 mm 一格铺点
function areaPoints(zc, perArea) {
  const out = [];
  for (let x = -HALF + GRID / 2; x < HALF; x += GRID) for (let y = GRID / 2 + 0.013; y < LEN; y += GRID) out.push({ m: perArea * (GRID * GRID) / 1e6, p: [x + 0.017, y, zc] });
  return out;
}
const MAT = areaPoints(T_MAT / 2, MAT_AREA);
const PLT = areaPoints(-PLATE / 2, PLATE_AREA);
/** 一个工况的全部质量点（kg），每个点带上所在的板 */
function loadSet(mass) {
  const pts = [];
  for (const q of BODY) { const pc = pieceAt(q.p[0], q.p[1]); pts.push({ m: q.m * mass, p: q.p, key: pc.key, role: pc.role, slat: pc.slat, what: 'body', seg: q.seg }); }
  for (const [list, what] of [[MAT, 'mat'], [PLT, 'plate']]) for (const q of list) { const pc = pieceAt(q.p[0], q.p[1]); pts.push({ m: q.m, p: q.p, key: pc.key, role: pc.role, slat: pc.slat, what }); }
  for (const h of HW) { const pc = PIECES.find((q) => q.key === h.piece); pts.push({ m: h.m, p: h.p, key: pc.key, role: pc.role, what: 'hw' }); }
  return pts;
}
/** 同一块板上同一类的质量点并成一个（板是刚体、重力方向一致，合到质心上力与力矩都不变，势能也不变） */
function lump(pts) {
  const M = new Map();
  for (const q of pts) {
    const k = `${q.key}|${q.what}`;
    const r = M.get(k) ?? { m: 0, s: [0, 0, 0], key: q.key, role: q.role, slat: q.slat, what: q.what };
    r.m += q.m; r.s = add(r.s, mul(q.p, q.m)); M.set(k, r);
  }
  return [...M.values()].map((r) => ({ m: r.m, p: mul(r.s, 1 / r.m), key: r.key, role: r.role, slat: r.slat, what: r.what }));
}
const SETS = MASSES.map((m) => ({ mass: m, pts: lump(loadSet(m)) }));
const sumM = (pts, f = () => true) => pts.filter(f).reduce((a, q) => a + q.m, 0);
const BACK_KEYS = new Set(['T', 'Pm', 'Pp', 'B']);
const isBack = (q) => BACK_KEYS.has(q.key);
const isSeat = (q) => q.role === 'seat' || q.role === 'slat';
const isLeg = (q) => q.role === 'leg';

console.log('\n## 1. 载荷假设（估算）\n');
console.log(`- 体段比例（Winter 2009 表 4.1，Dempster 数，每侧一份的四肢乘 2）：头颈 ${SEG.headNeck}、躯干 ${SEG.trunk}、上臂 ${SEG.upperArm}、前臂 ${SEG.forearm}、手 ${SEG.hand}、大腿 ${SEG.thigh}、小腿 ${SEG.shank}、足 ${SEG.foot}；身高 ${STATURE}（中间那个参照人体）`);
console.log(`- 人：体段比例之和 ${f2(bodySum)}；髋以上（头颈、躯干、两臂）占 ${f2(hatCom.m)}，质心离床头 ${f0(hatCom.y)}，在髋上方 ${f0(HIP - hatCom.y)}（= ${f2((HIP - hatCom.y) / STATURE)} × 身高；设计稿 §6 按 0.155 × 身高估 ${f0(0.155 * STATURE)}）`);
console.log(`- 上臂、前臂、手长 ${f0(L_UA)} / ${f0(L_FA)} / ${f0(L_HAND)}；肘、腕离床头 ${f0(yElbow)} / ${f0(yWrist)}；体段质心高：躯干与头 z ${Z_TRUNK}，四肢 ${Z_LIMB}`);
console.log(`- BMI（身高 ${STATURE}）：${MASSES.map((m) => `${m} kg → ${f1(m / (STATURE / 1000) ** 2)}`).join('，')}`);
console.log(`- 床垫 ${T_MAT} 厚 × ${RHO_MAT} kg/m³ = ${f1(MAT_AREA)} kg/m²，整张 ${f1(MAT_AREA * (BED_W * LEN) / 1e6)} kg；床板 ${PLATE} 厚 × 600 kg/m³ = ${f1(PLATE_AREA)} kg/m²，整张 ${f1(PLATE_AREA * (BED_W * LEN) / 1e6)} kg`);
console.log(`- 机构自重：${HW.map((h) => `${h.name} ${h.m} kg`).join('，')}`);
for (const S of SETS) {
  const P = S.pts;
  const by = (f) => f1(sumM(P, f));
  console.log(`- ${S.mass} kg：背板一组（T、Pm、Pp、B 与托架）${by(isBack)} kg，其中人 ${by((q) => isBack(q) && q.what === 'body')}；翻身一组（T + Pm）${by((q) => q.key === 'T' || q.key === 'Pm')} kg，其中人 ${by((q) => (q.key === 'T' || q.key === 'Pm') && q.what === 'body')}；座板一组 ${by(isSeat)} kg；小腿板 ${by(isLeg)} kg；远侧 6 根板条 ${by((q) => q.role === 'slat')} kg`);
}

// ───────── 2. 背推杆与腿推杆 ─────────
// 推杆两铰距与力臂的算法照 frame.mjs 第 45、103–107 行；推杆的尾铰、头铰取 JSON。
// 两种算法：A 静力 = 各质量点对髋轴的重力矩 ÷ 推杆力臂；B 虚功 = 势能对角度的差分 ÷ 两铰距对角度的差分（不经过力臂）。
const AX_HIP = { a: [0, HIP, H], u: [1, 0, 0] };
const armOf = (p, q, a, u) => { const v = norm(sub(q, p)); const n = cross(u, v); return Math.abs(dot(sub(p, a), n)) / len(n); }; // frame.mjs 第 45 行
const actLen = (A, s) => dist(A.tail, xf(A.head, A.piece, s, b, H));
const actArm = (A, s) => armOf(A.tail, xf(A.head, A.piece, s, b, H), AX_HIP.a, AX_HIP.u);
// frame.mjs 第 101–102 行的估算力矩（N·m，人 120 kg 假设），用来核对这里的推杆几何与 frame.mjs 一致
const M_BACK_FRAME = (deg) => 482 - (57 * deg) / 30;
const M_LEG_FRAME = 150;
{
  const bk = Math.max(...range(0, 30, 0.25).map((a) => M_BACK_FRAME(a) / (actArm(F.backAct, pose(a, 10, 0)) / 1000)));
  const lg = Math.max(...range(0, 10, 0.25).map((k) => M_LEG_FRAME / (actArm(F.legAct, pose(0, k, 0)) / 1000)));
  console.log(`\n## 2. 背推杆、腿推杆\n\n- 核对：用 frame.mjs 自己的估算力矩复算，背 ${f1(bk)} N、腿 ${f1(lg)} N（frame.mjs 印的是 ${f1(F.backAct.Fmax)} / ${f1(F.legAct.Fmax)}）`);
}
/** 一个质量点在这个姿态下去到哪（世界坐标）。板条跟着 slatState 转 */
function place(q, s) {
  if (q.role === 'slat') { const S = slatState(s, G); return slatPt(q.p, S.ang[q.slat - 1], s, b, H); }
  if (q.role === 'seat') return xf(q.p, 'seat', s, b, H);
  if (q.role === 'leg') return legRigid(q.p, s);
  return xf(q.p, q.key, s, b, H);
}
/** 小腿板上的点按刚体走（backrest.ts 的 legXf 对床垫顶面以上的点做了画图用的过渡，受力要按板本身算） */
function legRigid(p, s) {
  const K = xf([0, KNEE, 0], 'seat', s, b, H);
  const sn = Math.max(-1, Math.min(1, K[2] / (LEN - KNEE))), cs = Math.sqrt(1 - sn * sn);
  return add(xf([p[0], p[1], 0], 'leg', s, b, H), [0, p[2] * sn, p[2] * cs]);
}
const potential = (pts, s) => pts.reduce((a, q) => a + q.m * g * place(q, s)[2] / 1000, 0); // J
/** 背：A 静力。背板一组对髋轴的重力矩（N·m，正 = 往放平的方向压） */
const backMoment = (pts, s) => pts.filter(isBack).reduce((a, q) => a + q.m * g * (HIP - place(q, s)[1]) / 1000, 0);
/** 腿：A 静力。座板一组 + 小腿板经膝铰压在座板上的那一份（床尾滚轮在导轨上只受竖直力，膝铰力也就只有竖直分量） */
function legMoment(pts, s) {
  const K = xf([0, KNEE, 0], 'seat', s, b, H);
  const foot = xf([0, LEN, 0], 'leg', s, b, H);
  const legPts = pts.filter(isLeg).map((q) => ({ m: q.m, y: place(q, s)[1] }));
  const W = legPts.reduce((a, q) => a + q.m * g, 0);
  const Rfoot = legPts.reduce((a, q) => a + q.m * g * (q.y - K[1]), 0) / (foot[1] - K[1]);
  const Rknee = W - Rfoot; // 膝铰把小腿板托起来的力；反过来压在座板上
  const seat = pts.filter(isSeat).reduce((a, q) => a + q.m * g * (place(q, s)[1] - HIP) / 1000, 0);
  return { M: seat + (Rknee * (K[1] - HIP)) / 1000, Rknee, Rfoot };
}
const DA = 0.05; // 虚功差分的步长（°）
function actRows(pts, which) {
  const rows = [];
  const grid = which === 'back' ? range(0, 30, 0.5) : range(0, 10, 0.25);
  for (const ang of grid) {
    const s = which === 'back' ? pose(ang, 10, 0) : pose(0, ang, 0);
    const A = which === 'back' ? F.backAct : F.legAct;
    const L = actLen(A, s), arm = actArm(A, s);
    const M = which === 'back' ? backMoment(pts, s) : legMoment(pts, s).M;
    const sp = which === 'back' ? pose(ang + DA, 10, 0) : pose(0, ang + DA, 0);
    const sm = which === 'back' ? pose(Math.max(0, ang - DA), 10, 0) : pose(0, Math.max(0, ang - DA), 0);
    const ptsMoving = pts.filter(which === 'back' ? isBack : (q) => isSeat(q) || isLeg(q));
    const dU = potential(ptsMoving, sp) - potential(ptsMoving, sm);
    const dL = (actLen(A, sp) - actLen(A, sm)) / 1000;
    rows.push({ ang, L, arm, M, F: M / (arm / 1000), Fvw: Math.abs(dU / dL) });
  }
  return rows;
}
const ACT = SETS.map((S) => ({ mass: S.mass, back: actRows(S.pts, 'back'), leg: actRows(S.pts, 'leg') }));
const peak = (rows, k = 'F') => rows.reduce((a, r) => (r[k] > a[k] ? r : a));
for (const A of ACT) {
  const pb = peak(A.back), pl = peak(A.leg);
  const at = (rows, angs) => angs.map((x) => rows.find((r) => Math.abs(r.ang - x) < 1e-6));
  console.log(`- ${A.mass} kg 背推杆（推）：背 0/10/20/30° 力矩 ${at(A.back, [0, 10, 20, 30]).map((r) => f0(r.M)).join(' / ')} N·m，推力 ${at(A.back, [0, 10, 20, 30]).map((r) => f0(r.F)).join(' / ')} N；最大 ${f0(pb.F)} N（背 ${pb.ang}°，两铰距 ${f1(pb.L)}）；虚功算 ${f0(pb.Fvw)} N，差 ${f2(Math.max(...A.back.map((r) => Math.abs(r.F - r.Fvw) / r.F * 100)))}%`);
  console.log(`  ${A.mass} kg 腿推杆（拉）：腿 0/5/10° 力矩 ${at(A.leg, [0, 5, 10]).map((r) => f0(r.M)).join(' / ')} N·m，拉力 ${at(A.leg, [0, 5, 10]).map((r) => f0(r.F)).join(' / ')} N；最大 ${f0(pl.F)} N；虚功算 ${f0(pl.Fvw)} N，差 ${f2(Math.max(...A.leg.map((r) => Math.abs(r.F - r.Fvw) / r.F * 100)))}%`);
}
{
  const S = SETS[2], s0 = pose(0, 10, 0);
  const part = (f) => S.pts.filter((q) => isBack(q) && f(q)).reduce((a, q) => a + q.m * g * (HIP - place(q, s0)[1]) / 1000, 0);
  console.log(`- 120 kg、背 0° 时背推杆力矩分项：人 ${f0(part((q) => q.what === 'body'))}、床垫 ${f0(part((q) => q.what === 'mat'))}、床板 ${f0(part((q) => q.what === 'plate'))}、机构 ${f0(part((q) => q.what === 'hw'))} N·m`);
  const lm = legMoment(S.pts, pose(0, 0, 0));
  console.log(`- 120 kg、腿 0° 时：小腿板一组 ${f0(lm.Rknee + lm.Rfoot)} N，压在膝铰 ${f0(lm.Rknee)} N、床尾滚轮 ${f0(lm.Rfoot)} N`);
}
console.log(`- 行程（几何，与体重无关）：背 ${f1(F.backAct.stroke)}（两铰距 ${f1(F.backAct.Lmin)} → ${f1(F.backAct.Lmax)}），腿 ${f1(F.legAct.stroke)}（${f1(F.legAct.Lmax)} → ${f1(F.legAct.Lmin)}）`);

// ───────── 3. 翻身：杠杆、翻起那一组的静力（每只滚轮、挡边、锥销、万向球各一个未知力）─────────
// 在托架坐标里算（= 背放平时的世界坐标）：翻起那一组相对托架怎么动与背角无关，背角只改重力在托架里的方向。
const gIn = (back) => rot([0, 0, -1], [0, 0, 0], [1, 0, 0], d2r(back)); // 托架坐标里的重力方向（背抬起时往床尾偏）
// 杠杆几何照 frame.mjs 第 171–203 行（leverState），参数全取 JSON 的 tipLever
const LV = F.tipLever;
const ballAt = (psi) => { const c = Math.cos(psi), sn = Math.sin(psi); const [, y, z] = LV.ballArm; return [0, LV.pivot[1] + y * c - z * sn, LV.pivot[2] + y * sn + z * c]; };
const armEnd = (psi) => [0, LV.pivot[1] + LV.down * Math.sin(psi), LV.pivot[2] - LV.down * Math.cos(psi)];
const leverL = (psi) => dist(LV.tail, armEnd(psi));
function padFrame(tip, side) { // T 底面钢垫：原点与法向（指向 T 里面）
  const s = pose(0, 0, tip, side), zPad = -PLATE - LV.pad;
  const o = xf([0, 200, zPad], 'T', s, b, H);
  return { o, n: norm(cross(sub(xf([1, 200, zPad], 'T', s, b, H), o), sub(xf([0, 201, zPad], 'T', s, b, H), o))) };
}
function leverPsi(tip, side) {
  const { o, n } = padFrame(tip, side);
  const gq = (psi) => dot(sub(o, ballAt(psi)), n) - LV.ballR;
  let lo = 0.05, hi = -1.2;
  for (let i = 0; i < 90; i++) { const m = (lo + hi) / 2; if (gq(lo) * gq(m) <= 0) hi = m; else lo = m; }
  return (lo + hi) / 2;
}
// 核对：照 frame.mjs 第 204–209 行，用它的估算力矩（人 120 kg 假设）复算翻身推杆推力
const M_TIP_FRAME = { back30: (t) => 112 - (19 * t) / 20, back0: () => 132 }; // frame.mjs 第 204 行
{
  const tips = range(0, 20, 0.25);
  const Ls = tips.map((t) => leverL(t === 0 ? 0 : leverPsi(t, 1)));
  const tf = (M) => { let Fm = 0; for (let i = 2; i < tips.length; i++) { const dL = Ls[i] - Ls[i - 1]; if (dL > 1e-6) Fm = Math.max(Fm, (M(tips[i]) * d2r(0.25)) / (dL / 1000)); } return Fm; };
  console.log(`\n## 3. 翻身\n\n- 核对：两铰距 ${f1(Ls[0])} → ${f1(Ls[Ls.length - 1])}；用 frame.mjs 的估算力矩复算推力 ${f1(tf(M_TIP_FRAME.back30))} / ${f1(tf(M_TIP_FRAME.back0))} N（frame.mjs 印的是 ${f1(F.tipLever.F30)} / ${f1(F.tipLever.F0)}）`);
}

const TS = F.tipStations; // +X 那条斜线上的三站（upper / lowerA / lowerB），滚轮平放位置 p0
const mirP = (p) => [-p[0], p[1], p[2]];
const perpTo = (v, u) => sub(v, mul(u, dot(v, u)));
/**
 * 一种布置：往 side 那边翻时，翻起那一组（T + 远侧板）受的每个约束。
 * 每个约束 = 一个未知力的作用点（板坐标、平放）、方向类型、装在谁身上：
 *   axis：转轴那条斜线上的站（滚轮在动的板上，弧板在不动的那边），只给径向；挡边给沿斜线的力
 *   inner：另一条斜线上半段那站（滚轮在 T，弧板在远侧板），T 与远侧板之间的内力；外加锥销（切向）
 *   ball：万向球顶钢垫
 * opts 可改：滚轮的角（phis）、下半段两块的中点与间距（lowerY / lowerGap）、多加的站（extra）、球的作用点挪多少（ballShift）
 */
function layout(side, opts = {}) {
  const far = side > 0 ? 'Pm' : 'Pp';
  const ax = tipAxis(side, b, H), axo = tipAxis(-side, b, H);
  const R = TS.R;
  const phis = opts.phis ?? TS.rows[0].rollers.map((r) => r.phi0);
  const lowerY = opts.lowerY ?? (TS.rows[1].y + TS.rows[2].y) / 2;
  const lowerGap = opts.lowerGap ?? Math.hypot(TS.rows[2].x - TS.rows[1].x, TS.rows[2].y - TS.rows[1].y);
  const dyAlong = Math.abs(ax.u[1]) * (lowerGap / 2);
  // +X 斜线上 y 处、φ 角的滚轮中心（板坐标，平放）：与 frame.mjs 第 133–134 行 perp / stationPt 同式；−X 那条取镜像
  const perp1 = norm(cross(tipAxis(1, b, H).u, [0, 0, 1]));
  const stPt = (y, phi) => { const c = [lineX(y, 1, b), y, H]; const s = R * Math.sin(d2r(phi)); return [c[0] + perp1[0] * s, c[1] + perp1[1] * s, H - R * Math.cos(d2r(phi))]; };
  const C = [];
  const station = (sd, y, piece, flangeFirst, kind, tag) => phis.forEach((phi, i) => {
    const p = sd > 0 ? stPt(y, phi) : mirP(stPt(y, phi));
    C.push({ kind, type: 'radial', p, piece, line: sd, tag: `${tag}·φ${phi}` });
    if (flangeFirst && i === 0) C.push({ kind, type: 'axial', p, piece, line: sd, tag: `${tag}·挡边` });
  });
  // 转轴那条斜线：上半段（滚轮在 T）、下半段两块（滚轮在远侧板），靠床头那块一只带挡边；挡边只在 −X 斜线上半段（frame.mjs 第 120–125 行）
  station(side, 100, 'T', side < 0, 'axis', '上半段');
  station(side, lowerY - dyAlong, far, true, 'axis', '下半段靠床头');
  if (!opts.dropLowerB) station(side, lowerY + dyAlong, far, false, 'axis', '下半段靠髋');
  for (const ex of opts.extra ?? []) station(ex.line * side, ex.y, ex.piece === 'far' ? far : ex.piece, false, ex.line > 0 ? 'axis' : 'inner', ex.tag);
  // 另一条斜线上半段：滚轮在 T、弧板在远侧板；锥销插着（切向）
  station(-side, 100, 'T', -side < 0, 'inner', '另一条上半段');
  const pin = F.lock.pins.find((q) => q.side === -side && q.station === 'upper').p;
  C.push({ kind: 'inner', type: 'tan', p: pin, piece: 'T', line: -side, tag: '另一条上半段·锥销' });
  if (opts.stop) C.push({ kind: 'ball', type: 'stop', piece: 'T', tag: '下挡' });
  else C.push({ kind: 'ball', type: 'ball', piece: 'T', tag: '万向球' });
  return { side, far, ax, axo, C, opts };
}
/** 解一个姿态：返回每个约束的力（N，正负按方向）。L 为布置，tip 为翻身角，back 为背角，pts 为质量点 */
function solveTip(Lay, tip, back, pts, extraLoads = [], k) {
  const s = pose(0, 0, tip, Lay.side);
  const mv = (p, key) => xf(p, key, s, b, H);
  const axisAt = (sd) => (sd === Lay.side ? { a: Lay.ax.a, u: Lay.ax.u } : (() => { const a = mv(Lay.axo.a, 'T'); return { a, u: norm(sub(mv(add(Lay.axo.a, mul(Lay.axo.u, 1000)), 'T'), a)) }; })());
  const psi = leverPsi(tip, Lay.side);
  const pf = padFrame(tip, Lay.side);
  const B = ballAt(psi), Cn = add(B, mul(pf.n, LV.ballR));
  const cols = [], meta = [];
  for (const c of Lay.C) {
    let p, d;
    if (c.type === 'ball') { p = Cn; d = pf.n; }
    else if (c.type === 'stop') { p = mv(LV.flatStop, 'T'); d = norm(sub(mv(add(LV.flatStop, [0, 0, 1]), 'T'), p)); }
    else {
      p = mv(c.p, c.piece);
      const A = axisAt(c.line);
      const r = perpTo(sub(p, A.a), A.u);
      d = c.type === 'radial' ? norm(r) : c.type === 'axial' ? A.u : norm(cross(A.u, r));
    }
    const col = new Array(12).fill(0);
    const onT = c.kind === 'inner' || c.piece === 'T' || c.type === 'ball' || c.type === 'stop';
    const sgnT = onT ? 1 : 0, sgnF = c.kind === 'inner' ? -1 : onT ? 0 : 1;
    const m = cross(p, d);
    for (let i = 0; i < 3; i++) { col[i] += sgnT * d[i]; col[3 + i] += sgnT * m[i]; col[6 + i] += sgnF * d[i]; col[9 + i] += sgnF * m[i]; }
    cols.push(col); meta.push({ ...c, pw: p, d });
  }
  const gv = gIn(back);
  const rhs = new Array(12).fill(0);
  const addLoad = (body, p, f) => { const m = cross(p, f); const o = body === 'T' ? 0 : 6; for (let i = 0; i < 3; i++) { rhs[o + i] -= f[i]; rhs[o + 3 + i] -= m[i]; } };
  let W = 0;
  for (const q of pts) if (q.key === 'T' || q.key === Lay.far) { const p = mv(q.p, q.key); addLoad(q.key === 'T' ? 'T' : 'F', p, mul(gv, q.m * g)); W += q.m * g; }
  for (const e of extraLoads) addLoad(e.body, mv(e.p, e.body === 'T' ? 'T' : Lay.far), e.f);
  const f = lsq(cols, rhs, k);
  // 推杆：杠杆绕铰（x 轴）的力矩平衡；球给杠杆的力 = −f·n，作用线过球心
  const fb = f[meta.findIndex((q) => q.type === 'ball' || q.type === 'stop')];
  const mBall = cross(sub(B, LV.pivot), mul(pf.n, -fb))[0];
  const A0 = armEnd(psi), e = norm(sub(A0, LV.tail));
  const Fact = -mBall / cross(sub(A0, LV.pivot), e)[0];
  return { f, meta, W, psi, L: leverL(psi), fb, Fact, B, Cn, cols, rhs };
}
/**
 * 解约束力。恰好 12 个未知时就是 12 个平衡方程（力法，高斯消元）。
 * 多于 12 个（多余约束，加站的方案）时用刚度法：每个约束换成一根弹簧，解位移再求弹簧力；k 省略时各约束一样硬（粗估）。
 * 刚度法对恰好 12 个的情形也能用，结果与 k 无关，第 7 节拿它复核力法。
 */
function lsq(cols, rhs, k) {
  if (cols.length === rhs.length && !k) return gauss(cols[0].map((_, i) => cols.map((c) => c[i])), rhs);
  return stiff(cols, rhs, k ?? cols.map(() => 1));
}
function stiff(cols, rhs, k) {
  const n = rhs.length;
  const K = Array.from({ length: n }, () => new Array(n).fill(0));
  cols.forEach((c, j) => { for (let a = 0; a < n; a++) for (let bb = 0; bb < n; bb++) K[a][bb] += k[j] * c[a] * c[bb]; });
  const y = gauss(K, rhs); // y = K⁻¹·rhs；约束力 f = k ∘ (Aᵀ y)
  return cols.map((c, j) => k[j] * c.reduce((a, v, i) => a + v * y[i], 0));
}
function gauss(M0, r0) {
  const n = r0.length, M = M0.map((r, i) => [...r, r0[i]]);
  let minPiv = Infinity;
  for (let c = 0; c < n; c++) {
    let p = c; for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i;
    [M[c], M[p]] = [M[p], M[c]];
    minPiv = Math.min(minPiv, Math.abs(M[c][c]));
    if (Math.abs(M[c][c]) < 1e-12) throw new Error('翻身一组的约束不够，方程奇异');
    for (let i = 0; i < n; i++) if (i !== c) { const k = M[i][c] / M[c][c]; for (let j = c; j <= n; j++) M[i][j] -= k * M[c][j]; }
  }
  gauss.minPiv = minPiv;
  return M.map((r, i) => r[n] / r[i]);
}

// 核对 1：平放时滚轮中心与 frame.mjs 的 p0 逐个对上
{
  const Lay = layout(1);
  const got = Lay.C.filter((c) => c.kind === 'axis' && c.type === 'radial').map((c) => c.p);
  const want = TS.rows.flatMap((r) => r.rollers.map((q) => q.p0));
  console.log(`- 核对：转轴那条斜线上 ${got.length} 只滚轮的平放位置与 frame.mjs 最大差 ${Math.max(...got.map((p, i) => dist(p, want[i]))).toExponential(1)} mm`);
}
// 核对 2：托架坐标里的重力（gIn）与世界坐标里直接算的势能一致
{
  const S = SETS[2], s1 = pose(30, 0, 10, 1);
  const grp = S.pts.filter((q) => q.key === 'T' || q.key === 'Pm');
  const Uw = (tip) => grp.reduce((a, q) => a + q.m * g * xf(q.p, q.key, pose(30, 0, tip, 1), b, H)[2], 0);
  const Uc = (tip) => grp.reduce((a, q) => a - q.m * g * dot(gIn(30), xf(q.p, q.key, pose(0, 0, tip, 1), b, H)), 0);
  console.log(`- 核对：背 30° 时翻 10°→12° 的势能增量，世界坐标 ${f2((Uw(12) - Uw(10)) / 1000)} J，托架坐标 ${f2((Uc(12) - Uc(10)) / 1000)} J`);
  void s1;
}
const TIPS = range(0, 20, 0.5);
/** 一种布置、一档体重、一种背角、往一边翻：整段扫，记每个约束的最大绝对值与推杆推力 */
function sweepTip(Lay, pts, back) {
  const rows = TIPS.map((t) => solveTip(Lay, t, back, pts));
  const meta = rows[0].meta;
  const maxF = meta.map((_, j) => Math.max(...rows.map((r) => Math.abs(r.f[j]))));
  const at = meta.map((_, j) => TIPS[rows.findIndex((r) => Math.abs(r.f[j]) === maxF[j])]);
  return { rows, meta, maxF, at, Fact: Math.max(...rows.map((r) => r.Fact)), fb: Math.max(...rows.map((r) => r.fb)), W: rows[0].W };
}
const rollerMax = (sw, pred = () => true) => Math.max(...sw.meta.map((c, j) => (c.type === 'radial' && pred(c) ? sw.maxF[j] : 0)));
// 虚功复核：推杆推力 = 翻起那一组势能对两铰距的差分
function tipVW(pts, back, side, tip) {
  const grp = pts.filter((q) => q.key === 'T' || q.key === (side > 0 ? 'Pm' : 'Pp'));
  const U = (t) => grp.reduce((a, q) => a - q.m * g * dot(gIn(back), xf(q.p, q.key, pose(0, 0, t, side), b, H)), 0) / 1000;
  const dt = 0.05, t0 = Math.max(0, tip - dt), t1 = tip + dt;
  return (U(t1) - U(t0)) / ((leverL(leverPsi(t1, side)) - leverL(leverPsi(t0, side))) / 1000);
}
const TIPRES = {};
for (const S of SETS) for (const side of [1, -1]) for (const back of [30, 0]) {
  const sw = sweepTip(layout(side), S.pts, back);
  TIPRES[`${S.mass}|${side}|${back}`] = sw;
}
const stMax = (sw, key) => Math.max(0, ...sw.meta.map((c, j) => (c.type === 'radial' && c.tag.split('·')[0] === key ? sw.maxF[j] : 0)));
const typMax = (sw, type) => Math.max(0, ...sw.meta.map((c, j) => (c.type === type ? sw.maxF[j] : 0)));
const vwPeak = (pts, back, side) => Math.max(...TIPS.filter((t) => t > 0).map((t) => tipVW(pts, back, side, t)));
console.log('\n现行布置，整段翻 0→20° 每 0.5° 一解，取最大（N）：\n');
console.log('| 体重 | 往哪翻 | 背 | 翻起那一组重 | 推杆（静力 / 虚功） | 球 | 上半段 | 下半段靠床头 | 下半段靠髋 | 另一条上半段 | 锥销 | 挡边 | 单只最大 ÷ 组重 |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const S of SETS) for (const side of [1, -1]) for (const back of [30, 0]) {
  const sw = TIPRES[`${S.mass}|${side}|${back}`];
  const fbMin = Math.min(...sw.rows.map((r) => r.fb));
  if (fbMin < 0) throw new Error('球的力出现负值：翻起那一组会离开球');
  console.log(`| ${S.mass} | ${side > 0 ? '+X' : '−X'} | ${back}° | ${f0(sw.W)} | ${f0(sw.Fact)} / ${f0(vwPeak(S.pts, back, side))} | ${f0(sw.fb)} | ${f0(stMax(sw, '上半段'))} | ${f0(stMax(sw, '下半段靠床头'))} | ${f0(stMax(sw, '下半段靠髋'))} | ${f0(stMax(sw, '另一条上半段'))} | ${f0(typMax(sw, 'tan'))} | ${f0(typMax(sw, 'axial'))} | ${f1(rollerMax(sw) / sw.W)} |`);
}
// 翻起那一组对斜线的重力矩（N·m）= 势能对翻身角的导数；和 frame.mjs 第 204 行假设的 112→93（背 30°）/ 132（背 0°）对照
for (const S of SETS) {
  const Mt = (back, t) => { const grp = S.pts.filter((q) => q.key === 'T' || q.key === 'Pm'); const U = (tt) => grp.reduce((a, q) => a - q.m * g * dot(gIn(back), xf(q.p, q.key, pose(0, 0, tt, 1), b, H)), 0) / 1000; return (U(t + 0.05) - U(Math.max(0, t - 0.05))) / d2r(t + 0.05 - Math.max(0, t - 0.05)); };
  console.log(`- ${S.mass} kg 翻起那一组对斜线的重力矩：背 30° 翻 0 / 20° ${f0(Mt(30, 0))} / ${f0(Mt(30, 20))} N·m，背 0° ${f0(Mt(0, 0))} / ${f0(Mt(0, 20))} N·m`);
}
for (const back of [30, 0]) {
  const sw = TIPRES[`120|1|${back}`];
  const pick = [0, 5, 10, 15, 20].map((t) => sw.rows[TIPS.indexOf(t)]);
  console.log(`- 120 kg 往 +X、背 ${back}°：翻 0/5/10/15/20° 时两铰距 ${pick.map((r) => f1(r.L)).join(' / ')}，推力 ${pick.map((r) => f0(r.Fact)).join(' / ')} N`);
}
// 放大从哪来：最重那一刻，每站两只滚轮的合力有多大，两只各自又是合力的几倍
console.log('\n放大从哪来（120 kg，背 30°，翻到 20°）：');
for (const side of [1, -1]) {
  const r = solveTip(layout(side), 20, 30, SETS[2].pts);
  const st = {};
  r.meta.forEach((c, j) => { if (c.type !== 'radial') return; const k = c.tag.split('·')[0]; (st[k] ??= { R: [0, 0, 0], max: 0 }); st[k].R = add(st[k].R, mul(c.d, r.f[j])); st[k].max = Math.max(st[k].max, Math.abs(r.f[j])); });
  console.log(`- 往 ${side > 0 ? '+X' : '−X'}：${Object.entries(st).map(([k, v]) => `${k} 合力 ${f0(len(v.R))}（组重的 ${f1(len(v.R) / r.W)} 倍）、单只最大 ${f0(v.max)}（合力的 ${f1(v.max / len(v.R))} 倍）`).join('；')}；组重 ${f0(r.W)}`);
}
{
  // 每站两只滚轮张开 Δφ：在槽底附近，一个沿切向的力 Ft 要两只各出约 Ft / sin Δφ、方向相反
  const dphi = TS.rows[0].rollers[1].phi0 - TS.rows[0].rollers[0].phi0;
  console.log(`- 张角 ${dphi}°：1 / sin ${dphi}° = ${f2(1 / Math.sin(d2r(dphi)))}；背 30° 时重力在板面里沿床长的分量 = sin 30° = 0.5 倍重`);
}

// ───────── 4. 翻身站滚轮：只改布置的几种降法 ─────────
// 运动不变（各块绕哪条轴转、转多少都不动），只改每站滚轮的角、下半段两块的位置，或多加一站。
// 判据照 frame.mjs：槽壁上沿离板底多少（第 56–61 行 slot）、弧板靠中线那头离推杆头与镜像那组多远（第 150–157 行）。
const RR_TIP = 13; // frame.mjs 第 127 行
function slotClear(R, phisRange, rr = RR_TIP, wall = 10, gap = 1) { // frame.mjs 第 56–61 行
  const cap = r2d((rr + gap + wall) / R);
  const pm = Math.max(...phisRange.map(Math.abs)) + cap;
  const zTop = H - (R - rr - gap - wall) * Math.cos(d2r(pm));
  return { zTop, clear: -PLATE - zTop, zBottom: H - (R + rr + gap + wall) - 10 };
}
/** 某一站弧板在平面上两端的位置（+X 斜线），照 frame.mjs 第 150 行 plateEnds；phis 为平放时两只滚轮的角 */
function plateEnds(y, phis, R = TS.R) {
  const cap = r2d((RR_TIP + 1 + 10) / R);
  const perp1 = norm(cross(tipAxis(1, b, H).u, [0, 0, 1]));
  return [Math.min(...phis) - cap, Math.max(...phis) + 20 + cap].map((ph) => { const s = R * Math.sin(d2r(ph)); return [lineX(y, 1, b) + perp1[0] * s, y + perp1[1] * s]; });
}
const innerEnd = (ends) => ends.reduce((a, q) => (q[0] > a[0] ? q : a));
const HEADS = [[40, HIP], [-40, HIP]]; // 背、腿推杆头（frame.mjs 第 154–155 行，x ±40）
function planOf(opts = {}) {
  const phis = opts.phis ?? TS.rows[0].rollers.map((r) => r.phi0);
  const lowerY = opts.lowerY ?? 820, gap = opts.lowerGap ?? 56;
  const dy = Math.abs(tipAxis(1, b, H).u[1]) * (gap / 2);
  const lows = (opts.dropLowerB ? [lowerY - dy] : [lowerY - dy, lowerY + dy]).map((y) => innerEnd(plateEnds(y, phis)));
  const clrHead = Math.min(...lows.map((q) => Math.min(...HEADS.map((h) => Math.hypot(q[0] - h[0], q[1] - h[1])))));
  const clrMirror = Math.min(...lows.map((q) => -2 * q[0])); // 负数 = 越过中线、和镜像那组叠在一起
  return { slot: slotClear(TS.R, [Math.min(...phis), Math.max(...phis) + 20]), clrHead, clrMirror };
}
const EXTRA = (y) => [{ line: 1, y, piece: 'T', tag: `加站 y${y}` }, { line: -1, y, piece: 'T', tag: `另一条加站 y${y}` }];
const VARIANTS = [
  { key: '现行', opts: {} },
  { key: 'A 张角 14° → 20°', opts: { phis: [-20, 0] } },
  { key: 'A 张角 14° → 24°', opts: { phis: [-22, 2] } },
  { key: 'B 下半段两块隔 56 → 100', opts: { lowerGap: 100, lowerY: 820 + Math.abs(tipAxis(1, b, H).u[1]) * 22 } },
  { key: 'C 两条斜线各在 y 350 加一站', opts: { extra: EXTRA(350) } },
  { key: 'C′ 同上，去掉下半段靠髋那块', opts: { extra: EXTRA(350), dropLowerB: true } },
  { key: 'C 加在 y 250', opts: { extra: EXTRA(250) } },
];
// 多余约束（C 一类）时各约束分到多少取决于各处的配合与刚度：等刚度算一遍，再把每个约束的刚度在 0.3–3 倍之间随机取 40 组，取最大
let seed = 12345;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
console.log('\n## 4. 翻身站滚轮的降法（120 kg，单只滚轮最大，N；四格依次为 往 +X 背 30° / 背 0° · 往 −X 背 30° / 背 0°）\n');
console.log('| 布置 | 未知数 | 单只最大（等刚度） | 刚度随机 0.3–3 倍时最大 | 槽壁离板底 | 弧板最低 z | 靠中线那头离推杆头 / 镜像那组 |');
console.log('|---|---|---|---|---|---|---|');
const VAR_RES = [];
for (const V of VARIANTS) {
  const cells = [], cellsR = [];
  let nUnk = 0;
  for (const side of [1, -1]) for (const back of [30, 0]) {
    const Lay = layout(side, V.opts);
    nUnk = Lay.C.length;
    const sw = sweepTip(Lay, SETS[2].pts, back);
    cells.push(rollerMax(sw));
    if (nUnk > 12) {
      let worst = 0;
      for (let i = 0; i < 40; i++) { const k = Lay.C.map(() => 0.3 * Math.pow(10, rnd())); worst = Math.max(worst, ...TIPS.filter((_, j) => j % 4 === 0).map((t) => { const r = solveTip(Lay, t, back, SETS[2].pts, [], k); return Math.max(...r.meta.map((c, j) => (c.type === 'radial' ? Math.abs(r.f[j]) : 0))); })); }
      cellsR.push(worst);
    }
  }
  const pl = planOf(V.opts);
  VAR_RES.push({ key: V.key, cells, cellsR, pl, nUnk });
  console.log(`| ${V.key} | ${nUnk} | ${cells.map(f0).join(' / ')} | ${cellsR.length ? cellsR.map(f0).join(' / ') : '（恰好 12 个，与刚度无关）'} | ${f1(pl.slot.clear)} | ${f0(pl.slot.zBottom)} | ${f1(pl.clrHead)} / ${f1(pl.clrMirror)} |`);
}
for (const y of [250, 350]) {
  // 上半段（斜线在中线 +X 那边）的弧板，靠中线的是 x 小的那头；弧板最低点 z 按槽的外缘
  const ends = plateEnds(y, TS.rows[0].rollers.map((r) => r.phi0));
  const q = ends.reduce((a, e) => (e[0] < a[0] ? e : a));
  const phEnd = TS.rows[0].rollers[1].phi0 + 20 + r2d((RR_TIP + 1 + 10) / TS.R);
  console.log(`- 加在 y ${y} 的那站（+X 那条，−X 镜像）：弧板在平面上占 y ${f0(Math.min(...ends.map((e) => e[1])))}–${f0(Math.max(...ends.map((e) => e[1])))}，靠中线那头在 x ${f1(q[0])}、那一头弧板外缘高 z ${f0(H - (TS.R + RR_TIP + 11) * Math.cos(d2r(phEnd)))}；斜线在这里离中线 ${f1(lineX(y, 1, b))}`);
}
{
  // A 的另一种加法：靠中线那只滚轮不动（−16°），只把另一只往外加
  const sc = slotClear(TS.R, [-16, 8 + 20]);
  console.log(`- A 另一种加法：靠中线那只不动、另一只从 −2° 挪到 +8°（张角 24°）：槽壁上沿 z ${f1(sc.zTop)}，离板底 ${f1(sc.clear)}（负 = 顶进板里）`);
}

// ───────── 5. 髋处滚轮、锥销、下挡、板条凸轮轴 ─────────
console.log('\n## 5. 髋处滚轮、锥销、下挡、凸轮轴\n');
/** 髋处：托架（或座板）在 y–z 平面里的力平衡。两只滚轮的径向力都过髋轴，力矩只由推杆平衡；剩下两个方向的力由两只滚轮分（两侧各一半，估算） */
function hipRollers(which, pts, ang) {
  const s = which === 'back' ? pose(ang, 10, 0) : pose(0, ang, 0);
  const rows = which === 'back' ? F.hip.carrier.rows : F.hip.seat.rows;
  const piece = which === 'back' ? 'B' : 'seat';
  const ds = rows.map((r) => { const c = xf(r.p0, piece, s, b, H); return norm([0, c[1] - HIP, c[2] - H]); });
  let Fy = 0, Fz = 0;
  const grp = pts.filter(which === 'back' ? isBack : isSeat);
  Fz -= grp.reduce((a, q) => a + q.m * g, 0);
  const A = which === 'back' ? F.backAct : F.legAct;
  const head = xf(A.head, A.piece, s, b, H);
  const act = which === 'back' ? actRows(pts, 'back').find((r) => Math.abs(r.ang - ang) < 1e-6) : actRows(pts, 'leg').find((r) => Math.abs(r.ang - ang) < 1e-6);
  const e = which === 'back' ? norm(sub(head, A.tail)) : norm(sub(A.tail, head));
  Fy += act.F * e[1]; Fz += act.F * e[2];
  if (which === 'leg') Fz -= legMoment(pts, s).Rknee;
  // R1 d1 + R2 d2 = −(Fy, Fz)
  const [a, c] = [ds[0][1], ds[0][2]], [bb, d] = [ds[1][1], ds[1][2]];
  const det = a * d - bb * c;
  const R1 = (-Fy * d + Fz * bb) / det, R2 = (-Fz * a + Fy * c) / det;
  return { R1, R2, per: Math.max(Math.abs(R1), Math.abs(R2)) / 2, res: Math.hypot(Fy, Fz) / 2 };
}
for (const S of SETS) {
  const hb = Math.max(...[0, 10, 20, 30].map((a) => hipRollers('back', S.pts, a).per));
  const hl = Math.max(...[0, 5, 10].map((a) => hipRollers('leg', S.pts, a).per));
  const rb = Math.max(...[0, 10, 20, 30].map((a) => hipRollers('back', S.pts, a).res));
  console.log(`- ${S.mass} kg 髋处滚轮（每侧两只里大的那只）：托架 ${f0(hb)} N（每侧合力 ${f0(rb)}），座板 ${f0(hl)} N`);
}
console.log(`- 髋处每侧两只滚轮的张角：托架 ${F.hip.carrier.rows[1].phi0 - F.hip.carrier.rows[0].phi0}°、座板 ${F.hip.seat.rows[0].phi0 - F.hip.seat.rows[1].phi0}°`);

/** 不动那块侧板（往 +X 翻时是 Pp）：自重、T 在转轴上半段那站压给它的力、可选的手肘；由另一条斜线下半段两块弧板（5 个约束）和那根锥销平衡 */
function solveNear(side, tip, back, pts, elbow, opts = {}) {
  const near = side > 0 ? 'Pp' : 'Pm';
  const ao = tipAxis(-side, b, H);
  const Lay = layout(side, opts.layout ?? {});
  const r = solveTip(Lay, tip, back, pts);
  const cols = [], tags = [];
  // 不动那块侧板的弧板 = 往另一边翻时转轴那条斜线下半段那两块（滚轮在这块侧板上），布置跟着 opts.layout 一起改
  for (const c of layout(-side, opts.layout ?? {}).C) {
    if (c.kind !== 'axis' || c.piece !== near) continue;
    const d = c.type === 'radial' ? norm(perpTo(sub(c.p, ao.a), ao.u)) : ao.u;
    cols.push([...d, ...cross(c.p, d)]); tags.push(c.type === 'radial' ? c.tag : '挡边');
  }
  const pin = F.lock.pins.find((q) => q.side === -side && q.station === 'lowerA').p;
  const tdir = norm(cross(ao.u, perpTo(sub(pin, ao.a), ao.u)));
  cols.push([...tdir, ...cross(pin, tdir)]); tags.push('锥销');
  if (opts.sideStop) { const p = [side * opts.sideStop[0], opts.sideStop[1], -PLATE]; cols.push([0, 0, 1, ...cross(p, [0, 0, 1])]); tags.push('侧板下挡'); }
  const rhs = new Array(6).fill(0);
  const addLoad = (p, f) => { const m = cross(p, f); for (let i = 0; i < 3; i++) { rhs[i] -= f[i]; rhs[3 + i] -= m[i]; } };
  const gv = gIn(back);
  for (const q of pts) if (q.key === near) addLoad(q.p, mul(gv, q.m * g));
  r.meta.forEach((c, j) => { if (c.kind === 'axis' && c.piece === 'T') addLoad(c.pw, mul(c.d, -r.f[j])); });
  if (elbow) addLoad(elbow.p, mul(gv, elbow.N));
  const f = cols.length === 6 ? gauss(cols[0].map((_, i) => cols.map((c) => c[i])), rhs) : stiff(cols, rhs, cols.map(() => 1));
  return Object.fromEntries(tags.map((t, i) => [t, f[i]]));
}
const ELBOW = 0.4; // 撑起时手肘压在出口那侧侧板上的力 = 0.4 倍体重（假设，没查到数）
for (const S of SETS) {
  const inner = Math.max(...[1, -1].flatMap((sd) => [30, 0].map((bk) => typMax(TIPRES[`${S.mass}|${sd}|${bk}`], 'tan'))));
  const near0 = Math.max(...[1, -1].flatMap((sd) => [30, 0].flatMap((bk) => [0, 10, 20].map((t) => Math.abs(solveNear(sd, t, bk, S.pts)['锥销'])))));
  const nearE = Math.max(...[1, -1].flatMap((sd) => [30, 0].map((bk) => Math.abs(solveNear(sd, 20, bk, S.pts, { p: [sd * 250, yElbow, T_MAT], N: ELBOW * S.mass * g })['锥销']))));
  const rollE = Math.max(...[1, -1].flatMap((sd) => [30, 0].map((bk) => { const o = solveNear(sd, 20, bk, S.pts, { p: [sd * 250, yElbow, T_MAT], N: ELBOW * S.mass * g }); return Math.max(...Object.entries(o).filter(([k]) => k.includes('φ')).map(([, v]) => Math.abs(v))); })));
  console.log(`- ${S.mass} kg 锥销剪力：T 与远侧板之间那根（翻的时候）最大 ${f0(inner)} N；不动那块侧板与托架之间那根 ${f0(near0)} N，人用手肘撑在侧板上（${ELBOW} 倍体重，作用在 (±250, ${f0(yElbow)})）时 ${f0(nearE)} N，这时那两块弧板的滚轮最大 ${f0(rollE)} N`);
}
{
  const PIN_D = 10, area = (Math.PI * PIN_D * PIN_D) / 4;
  console.log(`- Ø${PIN_D} 销单剪面积 ${f1(area)} mm²；按许用剪应力 100 MPa（与选型研究同一算法）单剪可承 ${f1((area * 100) / 1000)} kN`);
}
// 下挡：翻回、T 落到下挡上、转轴那条斜线上的两根销还没插回的那一刻；球已退开
for (const S of SETS) {
  const v = [1, -1].flatMap((sd) => [30, 0].map((bk) => solveTip(layout(sd, { stop: true }), 0, bk, S.pts).fb));
  console.log(`- ${S.mass} kg 下挡（T 落回、销未插）：往 +X 背 30° / 背 0° · 往 −X 背 30° / 背 0°：${v.map(f0).join(' / ')} N`);
}

// 板条凸轮轴：轴转 ψ，第 1 根板条转 θ1 = θmax·ψ/90（frame.mjs 第 249 行），第 k 根 sin θk = c_k sin θ1
const SL = F.slats, TH_MAX = d2r(SL.thMax);
const ck = SL.cams.map((c) => Math.sin(d2r(c.thMax)) / Math.sin(TH_MAX));
const slatAng = (psi) => { const th1 = (TH_MAX * psi) / SL.cam.travel; return ck.map((c) => Math.asin(c * Math.sin(th1))); };
function camTorque(pts, back, knee, psi, extra) {
  const s = pose(back, knee, 0);
  const grp = pts.filter((q) => q.role === 'slat');
  const U = (ps) => { const th = slatAng(ps); let u = grp.reduce((a, q) => a + q.m * g * slatPt(q.p, th[q.slat - 1], s, b, H)[2], 0); if (extra) u += extra.N * slatPt(extra.p, th[extra.slat - 1], s, b, H)[2]; return u / 1000; };
  const dp = 0.2;
  return (U(psi + dp) - U(Math.max(0, psi - dp))) / d2r(psi + dp - Math.max(0, psi - dp)); // N·m
}
const slatEdge = (() => { const c0 = G.cut(0), c1 = G.cut(1); return [-HALF + 10, HIP + (c0.far + c1.far) / 2, T_MAT]; })();
for (const S of SETS) {
  const ps = range(0, SL.cam.travel, 2);
  const t0 = Math.max(...ps.map((p) => camTorque(S.pts, 0, 0, p)));
  const t30 = Math.max(...ps.map((p) => camTorque(S.pts, 30, 10, p)));
  const tH = Math.max(...ps.map((p) => camTorque(S.pts, 0, 0, p, { p: slatEdge, slat: 1, N: 300 })));
  const per = [1, 2, 3, 4, 5, 6].map((k) => sumM(S.pts, (q) => q.role === 'slat' && q.slat === k));
  console.log(`- ${S.mass} kg 凸轮轴扭矩（每侧一根，最大）：背腿放平就翻 ${f1(t0)} N·m，背 30° 腿 10° 时 ${f1(t30)} N·m；有人一只手 300 N 压在第 1 根板条外缘 ${f1(tH)} N·m；六根板条上的质量 ${per.map(f1).join(' / ')} kg`);
}
{
  const w = d2r(SL.cam.travel) / 7; // 7 s 转完 90°
  const S = SETS[2];
  const tH = Math.max(...range(0, SL.cam.travel, 2).map((p) => camTorque(S.pts, 0, 0, p, { p: slatEdge, slat: 1, N: 300 })));
  console.log(`- 轴的转速 ${f2(w)} rad/s（90° / 7 s）；按最大扭矩 ${f1(tH)} N·m 算输出功率 ${f1(tH * w)} W，蜗杆减速效率按 0.4 算电机侧 ${f1((tH * w) / 0.4)} W`);
  // 凸轮顶板条的接触力（上限）：第 1 根板条对它自己转轴的重力矩 ÷（凸轮轴心到板条转轴的横向距离 220 − 接触点偏离轴心最多 30）
  const s0 = pose(0, 0, 0);
  const M1 = S.pts.filter((q) => q.role === 'slat' && q.slat === 1).reduce((a, q) => a + q.m * g * (-180 - slatPt(q.p, 0, s0, b, H)[0]), 0) / 1000 + (300 * (-180 - slatEdge[0])) / 1000;
  const lever = (-180 - SL.cam.x) - Math.max(...SL.cams.map((c) => c.offset));
  const Fc = M1 / (lever / 1000);
  const Es = 1 / (2 * (1 - 0.3 * 0.3) / 210000), Ep = 1 / ((1 - 0.3 * 0.3) / 210000 + (1 - 0.35 * 0.35) / 3000);
  const hz = (E) => Math.sqrt((Fc * E) / (Math.PI * SL.cam.width * SL.cams.reduce((a, c) => Math.min(a, c.rhoMin), Infinity)));
  console.log(`- 第 1 片凸轮顶板条的力（上限，含 300 N 手压）约 ${f0(Fc)} N；线接触最大压应力：钢对钢 ${f0(hz(Es))} MPa，钢对塑料条 ${f0(hz(Ep))} MPa（凸轮宽 ${SL.cam.width}、最小曲率半径 ${f1(Math.min(...SL.cams.map((c) => c.rhoMin)))}）`);
}

// ───────── 5b. 平放、四根销都插着（夜里，或背抬起还没拔销）：T、Pm、Pp 三块一起解 ─────────
// 每块侧板对托架只有另一条斜线下半段两块弧板（相隔 56）和一根销；T 靠下挡。约束 20 个、自由度 18，多出 2 个，按刚度法粗估。
// 锥销切向留约 1 的间隙（设计稿 §3 第 6 号）：先算「销不受力」那一种，看三块板缺不缺约束。
function flatSystem(back, pts, opts = {}) {
  const BOD = { T: 0, Pm: 6, Pp: 12 };
  const cons = [];
  const axisOf = (sd) => tipAxis(sd, b, H);
  const add1 = (a, bb, p, d, tag) => cons.push({ a, b: bb, p, d, tag });
  const radial = (sd, p) => norm(perpTo(sub(p, axisOf(sd).a), axisOf(sd).u));
  const tang = (sd, p) => norm(cross(axisOf(sd).u, perpTo(sub(p, axisOf(sd).a), axisOf(sd).u)));
  const ys = [{ k: 'upper', y: 100 }, ...(opts.extra ? [{ k: `y${opts.extra}`, y: opts.extra }] : [])];
  for (const sd of [1, -1]) {
    const P = sd > 0 ? 'Pp' : 'Pm', Q = sd > 0 ? 'Pm' : 'Pp'; // 斜线 sd：上半段是 T 对 P，下半段是 Q 对托架
    const mp = (p) => (sd > 0 ? p : mirP(p));
    const perp1 = norm(cross(tipAxis(1, b, H).u, [0, 0, 1]));
    const stPt = (y, phi) => { const c = [lineX(y, 1, b), y, H]; const s2 = TS.R * Math.sin(d2r(phi)); return [c[0] + perp1[0] * s2, c[1] + perp1[1] * s2, H - TS.R * Math.cos(d2r(phi))]; };
    for (const st of ys) TS.rows[0].rollers.forEach((r, i) => {
      const p = mp(stPt(st.y, r.phi0));
      add1('T', P, p, radial(sd, p), `${sd > 0 ? '+X' : '−X'} ${st.k === 'upper' ? '上半段' : '加站'}`);
      if (st.k === 'upper' && sd < 0 && i === 0) add1('T', P, p, axisOf(sd).u, '−X 上半段挡边');
    });
    TS.rows.filter((q) => q.k !== 'upper').forEach((row, ri) => row.rollers.forEach((r, i) => {
      const p = mp(r.p0);
      add1(Q, null, p, radial(sd, p), `${sd > 0 ? '+X' : '−X'} 下半段${ri === 0 ? '靠床头' : '靠髋'}`);
      if (ri === 0 && i === 0) add1(Q, null, p, axisOf(sd).u, `${sd > 0 ? '+X' : '−X'} 下半段挡边`);
    }));
    if (opts.pins) for (const pq of F.lock.pins.filter((q) => q.side === sd)) add1(pq.station === 'upper' ? 'T' : Q, pq.station === 'upper' ? P : null, pq.p, tang(sd, pq.p), `${sd > 0 ? '+X' : '−X'} 锥销·${pq.station === 'upper' ? '上半段' : '下半段'}`);
  }
  add1('T', null, LV.flatStop, [0, 0, 1], '下挡');
  if (opts.sideStop) for (const sd of [1, -1]) add1(sd > 0 ? 'Pp' : 'Pm', null, [sd * opts.sideStop[0], opts.sideStop[1], -PLATE], [0, 0, 1], '侧板下挡');
  const cols = cons.map((c) => {
    const col = new Array(18).fill(0), m = cross(c.p, c.d);
    for (let i = 0; i < 3; i++) { col[BOD[c.a] + i] += c.d[i]; col[BOD[c.a] + 3 + i] += m[i]; if (c.b) { col[BOD[c.b] + i] -= c.d[i]; col[BOD[c.b] + 3 + i] -= m[i]; } }
    return col;
  });
  const rhs = new Array(18).fill(0), gv = gIn(back);
  for (const q of pts) if (BOD[q.key] !== undefined) { const f = mul(gv, q.m * g), m = cross(q.p, f); for (let i = 0; i < 3; i++) { rhs[BOD[q.key] + i] -= f[i]; rhs[BOD[q.key] + 3 + i] -= m[i]; } }
  for (const e of opts.loads ?? []) { const m = cross(e.p, e.f); for (let i = 0; i < 3; i++) { rhs[BOD[e.body] + i] -= e.f[i]; rhs[BOD[e.body] + 3 + i] -= m[i]; } }
  return { cons, cols, rhs };
}
function flatSolve(back, pts, opts = {}, k) {
  const sys = flatSystem(back, pts, opts);
  let f;
  try { f = stiff(sys.cols, sys.rhs, k ?? sys.cols.map(() => 1)); } catch { return null; }
  const by = {};
  sys.cons.forEach((c, j) => { const key = c.tag; by[key] = Math.max(by[key] ?? 0, Math.abs(f[j])); });
  // 检查：解出来的力真的平衡（不是奇异矩阵算出来的噪声）
  const res = sys.rhs.map((r, i) => sys.cols.reduce((a, c, j) => a + c[i] * f[j], 0) - r);
  return { by, f, cons: sys.cons, n: sys.cons.length, resid: Math.max(...res.map(Math.abs)) };
}
const rollMaxOf = (o) => Math.max(...Object.entries(o.by).filter(([k]) => !k.includes('锥销') && !k.includes('挡')).map(([, v]) => v));
const pinMaxOf = (o) => Math.max(0, ...Object.entries(o.by).filter(([k]) => k.includes('锥销')).map(([, v]) => v));
/** 约束矩阵的秩（力矩那几行换成米，各列归一，相对容差）：自由度 = 行数 − 秩 */
function rankOf(cols) {
  const n = cols[0].length;
  const M = Array.from({ length: n }, (_, i) => cols.map((c) => { const sc = c.map((v, r) => (r % 6 >= 3 ? v / 1000 : v)); const l = Math.hypot(...sc); return sc[i] / l; }));
  let r = 0;
  for (let c = 0; c < cols.length && r < n; c++) {
    let p = r; for (let i = r + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i;
    if (Math.abs(M[p][c]) < 1e-9) continue;
    [M[r], M[p]] = [M[p], M[r]];
    for (let i = r + 1; i < n; i++) { const k = M[i][c] / M[r][c]; for (let j = c; j < cols.length; j++) M[i][j] -= k * M[r][j]; }
    r++;
  }
  return r;
}
{
  const dofOf = (opts) => { const sys = flatSystem(0, SETS[2].pts, opts); return 18 - rankOf(sys.cols); };
  console.log(`\n- 平放、销不受力（只靠下挡与滚轮）：三块板还剩 ${dofOf({})} 个能动的方向；四根销都受力时剩 ${dofOf({ pins: true })} 个；销不受力、两块侧板底下各加一个下挡时剩 ${dofOf({ sideStop: [434, 450] })} 个`);
  console.log(`- 核对：现行翻身那一组（12 个约束、两块板 12 个自由度）约束矩阵的秩：往 +X ${rankOf(solveTip(layout(1), 10, 30, SETS[2].pts).cols)}、往 −X ${rankOf(solveTip(layout(-1), 10, 30, SETS[2].pts).cols)}`);
  for (const S of SETS) for (const back of [0, 30]) {
    const o = flatSolve(back, S.pts, { pins: true });
    let worst = 0, pinW = 0;
    for (let i = 0; i < 40; i++) { const kk = o.cons.map(() => 0.3 * Math.pow(10, rnd())); const r = flatSolve(back, S.pts, { pins: true }, kk); worst = Math.max(worst, rollMaxOf(r)); pinW = Math.max(pinW, pinMaxOf(r)); }
    console.log(`- ${S.mass} kg 平放四根销插着、背 ${back}°：单只滚轮最大 ${f0(rollMaxOf(o))} N（刚度随机 ${f0(worst)}），锥销最大 ${f0(pinMaxOf(o))} N（${f0(pinW)}），下挡 ${f0(o.f[o.cons.findIndex((c) => c.tag === '下挡')])} N；约束 ${o.n} 个`);
  }
}
// 不动那块侧板：翻的时候它整块只吊在另一条斜线下半段两块弧板上
const nearRoll = (o) => Math.max(...Object.entries(o).filter(([k]) => k.includes('φ')).map(([, v]) => Math.abs(v)));
const nearWorst = (pts, opts = {}, elbow) => Math.max(...[1, -1].flatMap((sd) => [30, 0].flatMap((bk) => [0, 10, 20].map((t) => nearRoll(solveNear(sd, t, bk, pts, elbow ? { p: [sd * 250, yElbow, T_MAT], N: ELBOW * pts.reduce((a, q) => a + (q.what === 'body' ? q.m : 0), 0) * g } : null, opts))))));
for (const S of SETS) console.log(`- ${S.mass} kg 翻的时候不动那块侧板的滚轮（另一条斜线下半段）：单只最大 ${f0(nearWorst(S.pts))} N，加手肘 ${f0(nearWorst(S.pts, {}, true))} N`);

// ───────── 4b. 两块侧板底下各加一个下挡（装在托架外侧纵梁上，x ±434），与 C 合用 ─────────
const SIDE_STOPS = [[434, 300], [434, 450]];
console.log('\n## 4b. 侧板底下加下挡（120 kg）\n');
console.log('| 布置 | 平放四根销插着、背 30°：单只滚轮 / 锥销 / 侧板下挡 | 翻的时候不动那块侧板：单只滚轮（含手肘） | 翻起那一组：单只滚轮 |');
console.log('|---|---|---|---|');
for (const [name, ss, ex] of [['现行', null, null], ...SIDE_STOPS.map((q) => [`侧板下挡 (±${q[0]}, ${q[1]})`, q, null]), ['C y 350 + 侧板下挡 (±434, 300)', SIDE_STOPS[0], 350]]) {
  const o = flatSolve(30, SETS[2].pts, { pins: true, sideStop: ss ?? undefined, extra: ex ?? undefined });
  const ssF = ss ? Math.min(...o.cons.map((c, j) => (c.tag === '侧板下挡' ? o.f[j] : Infinity))) : null;
  const near = nearWorst(SETS[2].pts, { sideStop: ss ?? undefined, layout: ex ? { extra: EXTRA(ex) } : {} }, true);
  const mov = Math.max(...[1, -1].flatMap((sd) => [30, 0].map((bk) => rollerMax(sweepTip(layout(sd, ex ? { extra: EXTRA(ex) } : {}), SETS[2].pts, bk)))));
  console.log(`| ${name} | ${f0(rollMaxOf(o))} / ${f0(pinMaxOf(o))} / ${ss ? f0(ssF) + (ssF < 0 ? '（拉，下挡离开）' : '') : '—'} | ${f0(near)} | ${f0(mov)} |`);
}
{
  const rows = [['现行', {}], ['B 下半段两块隔 100', VARIANTS[3].opts], ['C y 350', { extra: EXTRA(350) }], ['C y 350 + B 隔 100', { ...VARIANTS[3].opts, extra: EXTRA(350) }]];
  for (const [name, lo] of rows) console.log(`- 翻的时候不动那块侧板（120 kg，含手肘）· ${name}：单只滚轮最大 ${f0(nearWorst(SETS[2].pts, { layout: lo }, true))} N；翻起那一组 ${f0(Math.max(...[1, -1].flatMap((sd) => [30, 0].map((bk) => rollerMax(sweepTip(layout(sd, lo), SETS[2].pts, bk))))))} N`);
}

// ───────── 6. 放平时机构占的厚度、与床架的间隙（取 frame.mjs 与立体模型已有的结果）─────────
console.log('\n## 6. 厚度与间隙\n');
{
  const NAME = { 0: '床架（示意）', 1: '托架', 2: '髋处槽板与滚轮', 3: '背推杆', 4: '腿推杆', 5: '上半段弧板与滚轮', 6: '锥销', 7: '凸轮鼓', 8: '下半段弧板与滚轮', 9: '翻身杠杆组', 10: '板条弧板与滚轮', 11: '凸轮轴组', 12: '膝铰', 13: '床尾滚轮', 20: '座板框' };
  const sc = SCN.createScene(F).build({ knee: 0, back: 0, tip: 0, lever: 0, pin: 0 }, '', 1);
  const low = new Map();
  for (const p of sc.parts) for (const pc of p.pieces) for (const v of pc.V) { const k = NAME[p.id] ?? p.id; const w = low.get(k); low.set(k, { z: Math.min(w?.z ?? Infinity, v[2]), zt: Math.max(w?.zt ?? -Infinity, v[2]) }); }
  const rows = [...low].sort((a, c) => a[1].z - c[1].z);
  console.log(`- 放平时（立体模型同一份几何）各件最低 z（床板面 = 0，床板底 = −${PLATE}）：${rows.map(([k, w]) => `${k} ${f0(w.z)}`).join('，')}`);
  const mech = rows.filter(([k]) => k !== '床架（示意）');
  console.log(`- 不算床架，机构最低到 z ${f0(mech[0][1].z)}（${mech[0][0]}）：床板面往下 ${f0(-mech[0][1].z)}，其中床板 ${PLATE}、板底以下 ${f0(-mech[0][1].z - PLATE)}；床架本身（立体模型里是示意）的纵梁在 z −175…−135（frame-scene.ts 的 RZ0 / RZ1），调平脚到 z ${f0(low.get('床架（示意）').z)}`);
  console.log(`- 槽壁上沿离板底：髋 ${f1(F.hip.carrier.slot.clear)}、翻身站 ${f1(F.tipStations.rows[0].slot.clear)}、板条 ${f1(F.slats.slot.clear)}；槽板最低 z：髋 ${f0(F.hip.carrier.slot.zBottom)}、翻身站 ${f0(F.tipStations.rows[0].slot.zBottom)}、板条 ${f0(F.slats.slot.zBottom)}`);
  console.log(`- 托架伸到座板下的那根臂离座板底 ${f1(F.hip.armUnderSeat.clear)}；下半段弧板靠中线那头离推杆头 ${f1(F.tipPlan.clrHead)}、离镜像那组 ${f1(F.tipPlan.clrMirror)}；凸轮最外到 x ${f1(F.slats.cam.outerX)}、最低 z ${f1(F.slats.cam.bottom)}`);
  console.log(`- 整段动作：床头越过原位 ${f1(F.clear.head)}（只抬背 ${f1(F.clear.headBackOnly)}）；远侧板伸出床宽 ${f1(F.clear.sidePm)}、第 1 根板条 ${f1(F.clear.sideSlat)}；床尾滑 ${f1(F.clear.foot)}；膝处板底相挤 ${f1(F.clear.kneeOverlap)}；第一刀顶 / 底 ${f1(F.clear.firstCut.top)} / ${f1(F.clear.firstCut.bottom)}`);
}
if (process.argv.includes('--check')) {
  const out = execFileSync(process.execPath, [join(here, 'frame-3d/check.mjs'), '--both', '--flat-tip'], { encoding: 'utf8' });
  const keep = out.split('\n').filter((l) => /^## |^- /.test(l));
  console.log('- frame-3d/check.mjs --both --flat-tip：\n' + keep.map((l) => `  ${l}`).join('\n'));
}

// ───────── 7. 复核小结 ─────────
console.log('\n## 7. 复核\n');
{
  // 翻起那一组：力法（12 个平衡方程）对刚度法（每个约束换成弹簧、刚度随机），恰好 12 个约束时两者应逐位相同
  let worst = 0;
  for (const side of [1, -1]) for (const t of [0, 7, 14, 20]) {
    const r = solveTip(layout(side), t, 30, SETS[2].pts);
    for (let i = 0; i < 5; i++) { const k = r.cols.map(() => 0.1 * Math.pow(100, rnd())); const f2s = stiff(r.cols, r.rhs, k); worst = Math.max(worst, ...f2s.map((v, j) => Math.abs(v - r.f[j]))); }
  }
  console.log(`- 翻身站滚轮：力法与刚度法（每个约束刚度在 0.1–10 倍之间随机，20 组）最大差 ${worst.toExponential(1)} N`);
  const b120 = ACT[2].back, l120 = ACT[2].leg;
  console.log(`- 背推杆（120 kg）：静力 ${f1(peak(b120).F)} N，虚功 ${f1(peak(b120, 'Fvw').Fvw)} N；腿推杆：静力 ${f1(peak(l120).F)} N，虚功 ${f1(peak(l120, 'Fvw').Fvw)} N`);
  const sw = TIPRES['120|1|30'];
  console.log(`- 翻身推杆（120 kg，往 +X，背 30°）：杠杆力矩平衡 ${f1(sw.Fact)} N，虚功 ${f1(vwPeak(SETS[2].pts, 30, 1))} N`);
}

// ───────── 8. 和现成器件的额定值对照 ─────────
// 额定值抄自 reports/床体硬件选型研究.md 与 research_notes/床体硬件选型研究/推杆_插销_控制器.md（数据手册）；滚轮抄自经销商列的 Schaeffler 数（搜索摘要，未核原厂样本）
console.log('\n## 8. 额定值对照（需要的取三档体重里最大的那一档）\n');
{
  const need = {
    back: Math.max(...ACT.map((a) => peak(a.back).F)),
    leg: Math.max(...ACT.map((a) => peak(a.leg).F)),
    tip: Math.max(...Object.values(TIPRES).map((sw) => sw.Fact)),
  };
  // v = 带载速度 mm/s（数据手册，选型研究笔记第 2 节表）；null = 手册里是曲线图、没读出
  const RATED = [
    { act: 'back', name: 'LINAK LA27 螺距 4 mm', F: 6000, v: null, base: 170 },
    { act: 'back', name: 'LINAK LA27 螺距 6 mm', F: 2500, v: null, base: 170 },
    { act: 'back', name: 'TiMOTION TA10 D 型', F: 6000, v: 3.3, base: 188 },
    { act: 'back', name: 'TiMOTION TA10 L 型', F: 6000, v: 4.2, base: 188 },
    { act: 'back', name: 'TiMOTION TA26 B 型', F: 3000, v: 7.5, base: 120 },
    { act: 'back', name: 'TiMOTION TA16 G 型', F: 3500, v: 6.2, base: 112 },
    { act: 'leg', name: 'TiMOTION TA26 A 型（拉）', F: 2000, v: 6.1, base: 120 },
    { act: 'leg', name: 'TiMOTION TA26 C 型（拉）', F: 2000, v: 12.8, base: 120 },
    { act: 'leg', name: 'LINAK LA20（拉）', F: 800, v: null, base: 170 },
    { act: 'tip', name: 'LINAK LA23 螺距 6 mm', F: 1500, v: 5.5, base: 110 },
    { act: 'tip', name: 'TiMOTION TA16 K 型', F: 1500, v: 14.2, base: 112 },
    { act: 'tip', name: 'LINAK LA23 螺距 5 mm', F: 1800, v: 4.5, base: 110 },
    { act: 'tip', name: 'LINAK LA23 螺距 3 mm', F: 2500, v: 2.6, base: 110 },
    { act: 'tip', name: 'TiMOTION TA16 A 型', F: 2500, v: 3.0, base: 112 },
    { act: 'tip', name: 'TiMOTION TA16 G 型', F: 3500, v: 6.2, base: 112 },
  ];
  // 运动表的时长：背 7 s、腿 5 s、翻 7 s（设计稿 §8 第 5 条）
  const geo = {
    back: { stroke: F.backAct.stroke, Lmin: F.backAct.Lmin, t: 7 },
    leg: { stroke: F.legAct.stroke, Lmin: F.legAct.Lmin, t: 5 },
    tip: { stroke: F.tipLever.stroke, Lmin: F.tipLever.Lrest, t: 7 },
  };
  const NAME = { back: '背', leg: '腿', tip: '翻身' };
  for (const k of ['back', 'leg', 'tip']) console.log(`- ${NAME[k]}推杆：行程 ${f1(geo[k].stroke)}，运动表 ${geo[k].t} s 走完要 ${f1(geo[k].stroke / geo[k].t)} mm/s；收缩时两铰距 ${f1(geo[k].Lmin)}；需要 ${f0(need[k])} N`);
  console.log('');
  console.log('| 推杆 | 型号 | 额定（N） | 额定 ÷ 需要 | 带载速度（mm/s） | 走完行程（s） | 最短安装长度（行程取整到 5） |');
  console.log('|---|---|---|---|---|---|---|');
  for (const r of RATED) {
    const st = Math.ceil(geo[r.act].stroke / 5) * 5;
    console.log(`| ${NAME[r.act]} | ${r.name} | ${r.F} | ${f2(r.F / need[r.act])} | ${r.v ?? '没读出'} | ${r.v ? f1(geo[r.act].stroke / r.v) : '—'} | ${f0(r.base + st)} |`);
  }
  const rollNeed = { moving: Math.max(...Object.values(TIPRES).map((sw) => rollerMax(sw))), near: Math.max(...SETS.map((S) => nearWorst(S.pts, {}, true))), hip: Math.max(...SETS.map((S) => Math.max(...[0, 10, 20, 30].map((a) => hipRollers('back', S.pts, a).per)))) };
  const KR26 = { Cw: 5100, C0w: 6500 }, KRV26 = { C0w: 11600 }; // KR26-PP-A：RS 经销商列表（uk.rs-online.com 1371551）；KRV26-PP：Schaeffler medias 产品页
  console.log(`- 滚轮：KR26（Ø26）额定动载 ${KR26.Cw}、静载 ${KR26.C0w} N（经销商列表）；满装滚针的 KRV26 静载 ${KRV26.C0w} N。需要：髋处托架 ${f0(rollNeed.hip)}（静载的 ${f2(rollNeed.hip / KR26.C0w)} 倍），翻起那一组 ${f0(rollNeed.moving)}（${f2(rollNeed.moving / KR26.C0w)} 倍），不动那块侧板含手肘 ${f0(rollNeed.near)}（${f2(rollNeed.near / KR26.C0w)} 倍；对 KRV26 ${f2(rollNeed.near / KRV26.C0w)} 倍）`);
}
