// 项目三 · 灯、扬声器、触觉层、外壳的试做（2026-12-16）：把七条待定项先按建议假设下来，算出每一件试做的尺寸，
// 并拿「目的与痛点」那份里的判据逐条核对。文档：项目三_灯声振动与外壳_试做.md；图：shell-draw.mjs。
//
// 几何一个数不改：床板分块与各块怎么动 = src/lib/sleep/backrest.ts（xf / bedPieces / pieceMap / slatState），
// 转轴高度现跑 frame.mjs（做法一，高出床板面 195），床架的件 = src/lib/sleep/frame-scene.ts 的 createScene。
// 头、枕头、扬声器、灯面、按键的位置都是这次的假设，常量集中在 A（改一个数重跑即可）。
//
// 坐标与 backrest.ts 一致：x 横向（+X = 人仰卧时的右手边），y 从床头端 0 到床尾 2000，z 从床板面往上，单位 mm；地面 z = −400。
//
// 用法：node scripts/sleep-backrest/shell-trial.mjs [输出 JSON]
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { createServer } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');

export async function compute({ quiet = false } = {}) {
  const log = quiet ? () => {} : (...a) => console.log(...a);
  // ───── 参数表 F（现跑 frame.mjs，跑不起来读站上副本）─────
  let F;
  {
    const tmp = join(tmpdir(), `shell-${process.pid}.json`);
    const run = spawnSync(process.execPath, [join(here, 'frame.mjs'), tmp], { stdio: 'pipe' });
    if (run.status === 0 && existsSync(tmp)) { F = JSON.parse(readFileSync(tmp, 'utf-8')); rmSync(tmp); }
    else F = JSON.parse(readFileSync(join(root, 'src/lib/sleep/frame-params.json'), 'utf-8'));
  }
  const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
  const BR = await server.ssrLoadModule('/src/lib/sleep/backrest.ts');
  const SCN = await server.ssrLoadModule('/src/lib/sleep/frame-scene.ts');
  const CS = await server.ssrLoadModule('/src/lib/site/case-sleep.ts');
  await server.close();
  const { HIP, LEN, HALF, T_MAT, PELVIS_EDGE: b, slatGeom, slatState, bedPieces, pieceMap, rot, deg } = BR;
  const H = F.h, PLATE = 25, FLOOR = SCN.FRAME_FLOOR;
  const G = slatGeom(b, 6, { back: 30, knee: 10, tip: 20, side: 1 }, H);
  const PIECES = bedPieces(b, G);
  const SC = SCN.createScene(F);
  const at = (key, k) => CS.bodyAt(key, k);
  const f0 = (v) => (Math.abs(v) < 0.5 ? '0' : v.toFixed(0));
  const f1 = (v) => (Math.abs(v) < 0.05 ? '0' : v.toFixed(1));
  const range = (a, z, step) => { const r = []; for (let v = a; v <= z + 1e-9; v += step) r.push(+v.toFixed(6)); return r; };

  // ─────────────── A. 这次的假设（全部可改）───────────────
  const A = {
    // 头（仰卧）：耳在床垫顶面以上 100（与「目的与痛点」3.4 节同一个数），眼在 170；侧卧：头心与眼在 190、朝上那只耳在 265，眼离头心横向 85
    earUp: 100, eyeUp: 170, sideEye: 190, sideEar: 265, sideEyeX: 85, earX: 75,
    // 枕头：y 20…420、x ±300；压实后仰卧时高出床垫顶面 40，侧卧时 120
    pillow: { y: [20, 420], x: 300, supine: 40, side: 120 },
    // 床头板：正面离床板床头端 45（设计稿 §4 的 ≥ 45），厚 80；下段为了夹手往后让（算出来）
    hbFace: -45, hbThick: 80,
    // 靠坐时的两种眼：头靠在枕上（跟着背板转）、头竖直（颈椎点往前 60、往上 150）
    upright: [0, 60, 150],
    // 夹手的两个数（待查 GB/T 4706.122 / IEC 60335-2-116 正文）：缝始终 ≥ 25 或始终 ≤ 8
    pinchBig: 25, pinchSmall: 8,
    // 围板：外面与床板边齐平（x ±600），厚 18；下沿离地 100（扫地机器人一般高 80–100，推断）
    skirtT: 18, skirtFloorGap: 100,
    // 扬声器：放在床头板中线上，振膜离床头板正面 10
    spkY: -55,
    // 按键：床头板正面，离中线 ±430，高出床垫顶面 70
    key: [430, 70],
    // 肩关节：离中线 ±170，高出床垫顶面 60（推断）
    shoulder: [170, 60],
    reach: 712, // 上肢前伸长女 P5（GB/T 13547-1992，从背靠面量到中指尖，二手转录，项目二用过）
  };
  const persons = [0, 1, 2];
  const eyeY = persons.map((k) => at('eye', k));
  const earY = persons.map((k) => at('top', k) + 115); // 与 ear-speaker.mjs 同一个取法
  const shY = persons.map((k) => at('shoulder', k));
  const neckY = persons.map((k) => at('neck', k));

  // 背板动作（只抬背，腿 10°），床板坐标 → 世界；以及反过来
  const toW = (p, back, knee = 10) => BR.xf(p, 'T', { back, knee, tip: 0, side: 1 }, b, H);
  const toL = (p, back) => (back ? rot(p, [0, HIP, H], [1, 0, 0], deg(back)) : p);

  // 线段与盒子相交（slab）
  function segBox(p, q, lo, hi) {
    let t0 = 0, t1 = 1;
    for (let i = 0; i < 3; i++) {
      const d = q[i] - p[i];
      if (Math.abs(d) < 1e-12) { if (p[i] < lo[i] || p[i] > hi[i]) return false; continue; }
      let a = (lo[i] - p[i]) / d, c = (hi[i] - p[i]) / d;
      if (a > c) [a, c] = [c, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, c);
      if (t0 > t1) return false;
    }
    return t1 > 1e-6 && t0 < 1 - 1e-6;
  }
  // 床板坐标里的遮挡：床垫（连床板）与枕头
  const MAT = { lo: [-HALF, 0, -PLATE], hi: [HALF, LEN, T_MAT] };
  const pillowBox = (side) => ({ lo: [-A.pillow.x, A.pillow.y[0], T_MAT], hi: [A.pillow.x, A.pillow.y[1], T_MAT + (side ? A.pillow.side : A.pillow.supine)] });
  /** 世界坐标里的一点 q（不动的，比如床头板上的灯、扬声器）和床板坐标里的一点 eL（跟着背板走的眼、耳）之间，被床垫或枕头挡住没有 */
  function blocked(eL, qW, back, side = false) {
    const qL = toL(qW, back);
    const pb = pillowBox(side);
    return segBox(eL, qL, MAT.lo, MAT.hi) || segBox(eL, qL, pb.lo, pb.hi);
  }

  // ─────────────── 1. 床头：整段动作里板与床垫的床头端离床头板多近 ───────────────
  // 采样床头端那一面（y = 0）：z 从板底 −25 到床垫顶面 220，x 每 25；块按 x 落在 T（|x| ≤ 340）或侧板
  const SWEEP = [];
  for (const t of range(0, SCN.seqT, 0.25)) { const { pose } = SCN.poseAt(t); SWEEP.push({ back: pose.back, knee: pose.knee, tip: pose.tip, side: 1 }); }
  for (const tip of range(0, 20, 0.5)) SWEEP.push({ back: 0, knee: 0, tip, side: 1 });
  const headPiece = (x) => (Math.abs(x) <= BR.A_HEAD ? 'T' : x < 0 ? 'Pm' : 'Pp');
  // 分开记：板（z ≤ 0，硬的）与床垫（软的）；世界高每 10 一档，最靠床头板的 y
  const headEnv = { 床板: new Map(), 床垫: new Map() };
  for (const s of SWEEP) for (let x = -HALF; x <= HALF; x += 25) for (let z = -PLATE; z <= T_MAT; z += 5) {
    const w = BR.xf([x, 0, z], headPiece(x), s, b, H);
    const m = headEnv[z <= 0 ? '床板' : '床垫'];
    const k = Math.floor(w[2] / 10) * 10;
    if (!m.has(k) || w[1] < m.get(k)) m.set(k, w[1]);
  }
  const headRows = Object.fromEntries(Object.entries(headEnv).map(([src, m]) => [src, [...m.entries()].sort((a, c) => a[0] - c[0]).map(([z, y]) => ({ z, y, gap: y - A.hbFace }))]));
  const minOf = (rows) => rows.reduce((q, r) => (r.gap < q.gap ? r : q));
  const headMin = { 床板: minOf(headRows['床板']), 床垫: minOf(headRows['床垫']) };
  // 硬的板和床头板之间的缝落在 8…25：床头板正面在这一段往后让，让到缝 ≥ 25
  const pinchHead = headRows['床板'].filter((r) => r.gap < A.pinchBig && r.gap > A.pinchSmall);
  const hbRecessTop = pinchHead.length ? Math.max(...pinchHead.map((r) => r.z)) + 10 : null;
  const hbRecessBot = pinchHead.length ? Math.min(...pinchHead.map((r) => r.z)) : null;
  const hbRecessY = Math.floor(Math.min(...headRows['床板'].map((r) => r.y)) - A.pinchBig);
  const matPinch = headRows['床垫'].filter((r) => r.gap < A.pinchBig);
  log('## 1. 床头板离床头端多近（整段动作，往 +X 翻；往 −X 翻对称）\n');
  for (const src of ['床板', '床垫']) log(`- ${src}：最近在世界高 ${headMin[src].z}…${headMin[src].z + 10}，到 y ${f1(headMin[src].y)}，离床头板正面（y ${A.hbFace}）${f1(headMin[src].gap)}`);
  log(`- 床板和床头板的缝在 ${A.pinchSmall}…${A.pinchBig} 之间的高度：${pinchHead.length ? `${hbRecessBot}…${hbRecessTop}` : '没有'}；床头板正面在这一段往后让到 y ${hbRecessY}`);
  log(`- 床垫离床头板不到 ${A.pinchBig} 的高度：${matPinch.length ? `${Math.min(...matPinch.map((r) => r.z))}…${Math.max(...matPinch.map((r) => r.z)) + 10}，最近 ${f1(Math.min(...matPinch.map((r) => r.gap)))}` : '没有'}（床垫是软的，记下来不处理）`);

  // ─────────────── 2. 围板：两侧板底在整段动作里最低到哪、伸出多远 ───────────────
  const inPoly = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
  const skirtIn = HALF - A.skirtT; // 围板里面
  const edge = new Map(); // y（每 20）→ 板底在 |x| ≥ 围板里面那一带里最低的 z、最远伸出
  const edgePts = [];
  for (const pc of PIECES) for (const x of [-HALF + 0.5, -skirtIn, skirtIn, HALF - 0.5]) for (let y = 1; y < LEN; y += 10) if (inPoly(pc.poly, x, y)) edgePts.push({ pc, p: [x, y, -PLATE] });
  for (const s of SWEEP) {
    const S = slatState(s, G);
    for (const { pc, p } of edgePts) {
      const w = pieceMap(pc, s, b, H, S)(p);
      if (Math.abs(w[0]) < skirtIn - 0.5) continue;
      const k = Math.max(0, Math.min(LEN, Math.floor(w[1] / 20) * 20));
      const e = edge.get(k) ?? { z: Infinity, out: 0 };
      if (w[2] < e.z) e.z = w[2];
      e.out = Math.max(e.out, Math.abs(w[0]) - HALF);
      edge.set(k, e);
    }
  }
  const edgeRows = [...edge.entries()].sort((a, c) => a[0] - c[0]).map(([y, e]) => ({ y, z: e.z, out: e.out }));
  const edgeZmin = Math.min(...edgeRows.map((r) => r.z));
  const skirtTop = Math.floor(edgeZmin - A.pinchBig);
  log('\n## 2. 两侧围板\n');
  log(`- 板底在 |x| ≥ ${skirtIn} 那一带，整段动作里最低到 z ${f1(edgeZmin)}；最远伸出床宽 ${f1(Math.max(...edgeRows.map((r) => r.out)))}`);
  log(`- 围板顶面取 z ${skirtTop}（板底最低处往下 ${A.pinchBig}），平放时板底和围板顶面之间是 ${-PLATE - skirtTop} 的缝`);
  // 床架上和围板（x ${skirtIn}…${HALF}，z ${FLOOR + A.skirtFloorGap}…${skirtTop}）占同一处的件
  const skirtLo = [skirtIn, -40, FLOOR + A.skirtFloorGap], skirtHi = [HALF, LEN + 40, skirtTop];
  const clashStatic = new Map(), clashMoving = new Map();
  for (const s of SWEEP.filter((_, i) => i % 4 === 0)) {
    const sc = SC.build({ knee: s.knee, back: s.back, tip: s.tip, lever: s.tip > 0 ? 1 : 0, pin: s.tip > 0 ? 1 : 0 }, '', 1);
    for (const part of sc.parts) for (const pc of part.pieces) {
      let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      for (const v of pc.V) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], v[i]); hi[i] = Math.max(hi[i], v[i]); }
      for (const sg of [1, -1]) {
        const L0 = sg > 0 ? skirtLo : [-HALF, skirtLo[1], skirtLo[2]], H0 = sg > 0 ? skirtHi : [-skirtIn, skirtHi[1], skirtHi[2]];
        const hit = lo[0] < H0[0] - 0.1 && hi[0] > L0[0] + 0.1 && lo[1] < H0[1] && hi[1] > L0[1] && lo[2] < H0[2] && hi[2] > L0[2];
        if (!hit) continue;
        const m = part.body !== 'world' ? clashMoving : clashStatic;
        const key = `${part.id}〔${part.body}〕 x ${f0(Math.abs(sg > 0 ? lo[0] : hi[0]))}…${f0(Math.abs(sg > 0 ? hi[0] : lo[0]))} y ${f0(lo[1])}…${f0(hi[1])} z ${f0(lo[2])}…${f0(hi[2])}`;
        const xin = sg > 0 ? lo[0] : -hi[0];
        if (!m.has(key)) m.set(key, { xin, z: [lo[2], hi[2]], y: [lo[1], hi[1]] });
      }
    }
  }
  log(`- 和围板（x ${skirtIn}…${HALF}，z ${skirtLo[2]}…${skirtTop}）占同一处的不动的件：${[...clashStatic.keys()].join('；') || '没有'}`);
  log(`- 会动的件：${[...clashMoving.keys()].join('；') || '没有'}`);
  // 机构层里会动的件最靠外到哪（围板以里还剩多少）
  let movOut = 0, movOutWho = '';
  for (const s of SWEEP.filter((_, i) => i % 4 === 0)) {
    const sc = SC.build({ knee: s.knee, back: s.back, tip: s.tip, lever: s.tip > 0 ? 1 : 0, pin: s.tip > 0 ? 1 : 0 }, '', 1);
    for (const part of sc.parts) if (part.body !== 'world') for (const pc of part.pieces) for (const v of pc.V) if (v[2] < -PLATE - 1 && Math.abs(v[0]) > movOut) { movOut = Math.abs(v[0]); movOutWho = `${part.id}〔${part.body}〕`; }
  }
  log(`- 板底以下会动的件最靠外到 |x| ${f1(movOut)}（${movOutWho}），离围板里面 ${f1(skirtIn - movOut)}`);
  const legStroke = Math.max(...SWEEP.map((s) => BR.xf([0, LEN, 0], 'leg', s, b, H)[1])) - LEN;

  // ─────────────── 3. 床头灯 ───────────────
  // 3a 靠坐：背 θ 时，三人 × 两种眼（头靠枕 / 头竖直），床头板正面（y = hbFace）上哪些点被抬起的床垫挡住；求「整行都看不见」的最高 z
  const seatEyes = (back) => {
    const out = [];
    for (const k of persons) {
      out.push({ k, how: '头靠枕', eL: [0, eyeY[k], T_MAT + A.eyeUp] });
      const nW = toW([0, neckY[k], T_MAT + 60], back);
      out.push({ k, how: '头竖直', eL: toL([nW[0] + A.upright[0], nW[1] + A.upright[1], nW[2] + A.upright[2]], back) });
    }
    return out;
  };
  const panelTopLimit = (back) => {
    const eyes = seatEyes(back);
    for (let z = T_MAT; z <= 1200; z += 5) for (let x = -HALF; x <= HALF; x += 50) for (const e of eyes) if (!blocked(e.eL, [x, A.hbFace, z], back)) return { lim: z, who: e };
    return { lim: Infinity, who: null };
  };
  const SIT = [20, 30, 40, 45].map((back) => ({ back, ...panelTopLimit(back) }));
  // 3b 平躺时三种卧姿的眼。眉骨（推断）：在角膜靠头顶一侧 18、往脸的方向高出 10；从头顶方向来、和脸的方向夹角小于 atan(10/18) ≈ 29° 的光被它挡住
  const BROW = 10 / 18, CROWN = [0, -1, 0];
  const eyesLie = (k) => ({
    supine: { e: [0, eyeY[k], T_MAT + A.eyeUp], n: [0, 0, 1], side: false },
    left: { e: [-A.sideEyeX, eyeY[k], T_MAT + A.sideEye], n: [-1, 0, 0], side: true }, // 朝 −X 侧卧
    right: { e: [A.sideEyeX, eyeY[k], T_MAT + A.sideEye], n: [1, 0, 0], side: true },
  });
  /** 一块灯面（cells：每格 { p 世界, n 发光面法向, a 面积 mm² }）在眼位的照度系数：E = L × g（L cd/m²，E lux）。眼与 nL 在床板坐标里 */
  function gOf(cells, eL, nL, back = 0, side = false) {
    let g = 0;
    for (const c of cells) {
      const qL = toL(c.p, back), nq = back ? rot(c.n, [0, 0, 0], [1, 0, 0], deg(back)) : c.n;
      const d = [qL[0] - eL[0], qL[1] - eL[1], qL[2] - eL[2]];
      const r = Math.hypot(...d);
      const ce = (d[0] * nL[0] + d[1] * nL[1] + d[2] * nL[2]) / r;
      const cp = -(d[0] * nq[0] + d[1] * nq[1] + d[2] * nq[2]) / r;
      if (ce <= 0 || cp <= 0) continue;
      const cc = (d[0] * CROWN[0] + d[1] * CROWN[1] + d[2] * CROWN[2]) / r;
      if (cc > 0 && ce < BROW * cc) continue; // 眉骨
      if (blocked(eL, c.p, back, side)) continue;
      g += (ce * cp * c.a) / (r * r); // mm²/mm² 无量纲，× L(cd/m²) = lux
    }
    return g;
  }
  const gAll = (cells) => persons.map((k) => { const E = eyesLie(k); return { sup: gOf(cells, E.supine.e, E.supine.n), left: gOf(cells, E.left.e, E.left.n, 0, true), right: gOf(cells, E.right.e, E.right.n, 0, true) }; });
  const rect = (x0, x1, y, z0, z1, step = 20) => { const o = []; for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) o.push({ p: [x, y, z], n: [0, 1, 0], a: step * step }); return o; };
  // 竖的灯面：下沿 = 侧卧时越过枕头能看见（且在按键那一条以上）；上沿 = 背 30°（床架能抬到的最大）时三人两种眼都看不见，再让 10
  let z0 = T_MAT;
  for (; z0 < 700; z0 += 5) { let ok = true; for (const k of persons) for (const pose of ['left', 'right']) { const E = eyesLie(k)[pose]; if (blocked(E.e, [Math.sign(E.n[0]) * 300, A.hbFace, z0], 0, true)) ok = false; } if (ok) break; }
  const z1 = Math.floor((SIT.find((r) => r.back === 30).lim - 10) / 10) * 10;
  // 按键在床头板往后让的那一段以上、竖的灯面以下那一条里：灯面下沿再抬到让开那段以上 60
  const zKey = hbRecessTop === null ? T_MAT + A.key[1] : hbRecessTop + 30;
  if (hbRecessTop !== null) z0 = Math.max(z0, hbRecessTop + 60);
  const VPANEL = rect(-HALF, HALF, A.hbFace, z0, z1);
  const vG = gAll(VPANEL);
  // 顶上探出的一条（「上沿前探」）：底面在 zc，从床头板正面往床这边伸 w，底面发光，朝下、往床这边偏 30°；板厚 30
  const CAN_TH = 30, CAN_TILT = 30;
  const canopy = (w, zc) => { const o = []; const n = [0, Math.sin(deg(CAN_TILT)), -Math.cos(deg(CAN_TILT))]; for (let x = -HALF + 10; x < HALF; x += 20) for (let u = 10; u < w; u += 20) o.push({ p: [x, A.hbFace + u, zc], n, a: 400 }); return o; };
  const canBoxAt = (zc, w) => ({ lo: [-HALF, A.hbFace, zc], hi: [HALF, A.hbFace + w, zc + CAN_TH] });
  const boxDist = (p, B) => Math.hypot(...[0, 1, 2].map((i) => Math.max(B.lo[i] - p[i], 0, p[i] - B.hi[i])));
  const minDist = (pts, B) => { let m = Infinity; for (const p of pts) { const d = boxDist(p, B); if (d < m) m = d; } return m; };
  // 会动的点：床头那一段（三块板、床垫，y 0…400）整段动作；三个人的头顶（头靠枕与头竖直两种）
  const ENV = [], CROWNS = [];
  for (const s of SWEEP.filter((_, i) => i % 2 === 0)) {
    for (let x = -HALF; x <= HALF; x += 50) for (let y = 0; y <= 400; y += 25) for (const z of [-PLATE, 0, 110, T_MAT]) ENV.push(BR.xf([x, y, z], headPiece(x), s, b, H));
    for (const k of persons) {
      CROWNS.push(BR.xf([0, at('top', k), T_MAT + 90], 'T', s, b, H));
      if (s.back >= 10) { const n = BR.xf([0, neckY[k], T_MAT + 60], 'T', s, b, H); CROWNS.push([n[0], n[1] + A.upright[1] - 20, n[2] + A.upright[2] + 110]); }
    }
  }
  // 扬声器：从它到三人两种卧姿的耳朵，背 0…30° 全程不被床垫、枕头挡住
  const earsOf = (k) => [
    { how: '仰卧左耳', eL: [-A.earX, earY[k], T_MAT + A.earUp], side: false },
    { how: '仰卧右耳', eL: [A.earX, earY[k], T_MAT + A.earUp], side: false },
    { how: '侧卧朝上的耳', eL: [0, earY[k], T_MAT + A.sideEar], side: true },
  ];
  const spkOK = (sp, extra = null) => {
    for (const back of range(0, 30, 1)) for (const k of persons) for (const e of earsOf(k)) {
      if (blocked(e.eL, sp, back, e.side)) return { ok: false, back, k, how: e.how, by: '床垫' };
      if (extra && segBox(sp, toW(e.eL, back), extra.lo, extra.hi)) return { ok: false, back, k, how: e.how, by: '探出那条' };
    }
    return { ok: true };
  };
  // 3c 探出那条装多高、伸多远：扫一遍。要求离会动的床垫床板 ≥ 30（大于夹手的 25）、离头顶 ≥ 60；两块灯面亮度都不超过 LCAP；
  //    两块分开调光，仰卧中间那个人 300 lux，取三人「侧卧 / 仰卧」最差的那个最大；扬声器装在它底面、离前缘 30
  const LCAP = 600; // 发光面亮度上限，cd/m²（选型研究那块面 300 lux 时约 570，取 600）
  const GRID = [];
  for (const w of [150, 200, 250, 300]) for (let zc = 680; zc <= 960; zc += 20) {
    const B = canBoxAt(zc, w);
    const bed = minDist(ENV, B), crown = minDist(CROWNS, B);
    const row = { w, zc, bed, crown, fits: bed >= 30 && crown >= 60 };
    GRID.push(row);
    if (!row.fits) continue;
    const cg = gAll(canopy(w, zc));
    let best = null;
    for (let Lv = 0; Lv <= LCAP + 1e-9; Lv += 10) {
      const Lc = (300 - Lv * vG[1].sup) / cg[1].sup;
      if (Lc < 0 || Lc > LCAP) continue;
      const lux = persons.map((k) => ({ sup: Lc * cg[k].sup + Lv * vG[k].sup, left: Lc * cg[k].left + Lv * vG[k].left, right: Lc * cg[k].right + Lv * vG[k].right }));
      const worst = Math.min(...lux.map((l) => Math.min(l.left, l.right) / l.sup));
      if (!best || worst > best.worst) best = { Lv, Lc, lux, worst };
    }
    row.best = best;
    row.spk = spkOK([0, A.hbFace + w - 30, zc - 1]).ok;
  }
  const pick = GRID.filter((g) => g.best && g.spk).sort((a, c) => c.best.worst - a.best.worst || a.zc - c.zc)[0];
  const CAN = { w: pick.w, zc: pick.zc, th: CAN_TH, tilt: CAN_TILT };
  const CPANEL = canopy(CAN.w, CAN.zc);
  // 对照：几种做法各自单独上，仰卧中间那个人 300 lux 要多亮、侧卧 / 仰卧多少
  const wrap = []; for (const sg of [-1, 1]) for (let y = A.hbFace + 10; y < A.hbFace + 200; y += 20) for (let z = z0 + 10; z < z1; z += 20) wrap.push({ p: [sg * 615, y, z], n: [-sg, 0, 0], a: 400 });
  const OPT = { A: ['只有竖的灯面', VPANEL], C: [`只有顶上探出那条（${CAN.w}）`, CPANEL], B: ['竖的灯面 + 两侧往前包 200（伸出床宽，只作对照）', [...VPANEL, ...wrap]] };
  const LAMP = {};
  for (const [key, [name, cells]] of Object.entries(OPT)) {
    const rows = gAll(cells);
    const Lreq = 300 / rows[1].sup;
    LAMP[key] = { name, area: cells.reduce((a, c) => a + c.a, 0) / 1e6, Lreq, lux: rows.map((r) => ({ sup: r.sup * Lreq, side: Math.min(r.left, r.right) * Lreq })) };
  }
  // 唤醒时背板抬起，眼位还剩多少（中间那个人仰卧的眼跟着背板）
  const cG1 = gAll(CPANEL)[1];
  const lampDuringBack = [0, 5, 10, 20, 30].map((back) => { const E = eyesLie(1).supine; return { back, v: gOf(VPANEL, E.e, E.n, back) / vG[1].sup, c: gOf(CPANEL, E.e, E.n, back) / cG1.sup }; });
  // 靠坐时探出那一条：被床垫挡住的不算；没挡住的，离脸的朝向多少度（> 90° = 在脑后）
  const gazeL = (e, back) => (e.how === '头靠枕' ? [0, 0, 1] : (() => { const o = toL([0, 0, 0], back), q = toL([0, 1, 0], back); return [q[0] - o[0], q[1] - o[1], q[2] - o[2]]; })());
  const canopyInView = [20, 30, 40, 45].map((back) => {
    let worst = -2, who = null;
    for (const e of seatEyes(back)) { const gz = gazeL(e, back); for (const c of CPANEL) { if (blocked(e.eL, c.p, back)) continue; const q = toL(c.p, back); const d = [q[0] - e.eL[0], q[1] - e.eL[1], q[2] - e.eL[2]]; const cosA = (d[0] * gz[0] + d[1] * gz[1] + d[2] * gz[2]) / Math.hypot(...d); if (cosA > worst) { worst = cosA; who = e; } } }
    return { back, angle: worst < -1.5 ? null : (Math.acos(Math.max(-1, Math.min(1, worst))) * 180) / Math.PI, k: who?.k, how: who?.how };
  });
  log('\n## 3. 床头灯（眉骨按推断挡住从头顶方向平射过来的光）\n');
  log(`- 靠坐时床头板正面上看不见的最高处：${SIT.map((r) => `背 ${r.back}° → z ${r.lim}（先露出来的是 ${['1.50', '1.67', '1.84'][r.who.k]} m 的人${r.who.how}）`).join('；')}`);
  log(`- 竖的灯面：z ${z0}…${z1}（离床垫顶面 ${z0 - T_MAT}…${z1 - T_MAT}）`);
  log(`- 探出那条装多高（底面 z）、伸多远（w）：离会动的床垫床板 ≥ 30、离头顶 ≥ 60；两块灯面都 ≤ ${LCAP} cd/m²；扬声器在它底面离前缘 30。方括号里是侧卧 / 仰卧最差的比`);
  for (const w of [150, 200, 250, 300]) log(`  w ${w}：${GRID.filter((g) => g.w === w).map((g) => `${g.zc}${!g.fits ? (g.bed < 30 ? '碰床' : '碰头') : !g.best ? '不够亮' : `[${g.best.worst.toFixed(2)}${g.spk ? '' : '，声音被挡'}]`}`).join(' ')}`);
  log(`- 取 w ${CAN.w}、底面 z ${CAN.zc}（离床垫顶面 ${CAN.zc - T_MAT}、离地 ${CAN.zc - FLOOR}）：离会动的床 ${f1(pick.bed)}、离头顶 ${f1(pick.crown)}`);
  log(`  探出那条 ${f0(pick.best.Lc)} cd/m²，竖的面 ${f0(pick.best.Lv)} cd/m²：${pick.best.lux.map((l, k) => `${['1.50', '1.67', '1.84'][k]} m 仰卧 ${f0(l.sup)} / 朝 −X ${f0(l.left)} / 朝 +X ${f0(l.right)}`).join('；')} lux`);
  for (const [k, v] of Object.entries(LAMP)) log(`- 对照 ${k} ${v.name}：发光面积 ${v.area.toFixed(2)} m²，要 ${f0(v.Lreq)} cd/m²；${v.lux.map((l, i) => `${['1.50', '1.67', '1.84'][i]} m 仰卧 ${f0(l.sup)} / 侧卧 ${f0(l.side)}`).join('，')}`);
  log(`- 唤醒时背板抬起，眼位还剩（竖的面 / 探出那条）：${lampDuringBack.map((r) => `${r.back}° ${(r.v * 100).toFixed(0)}% / ${(r.c * 100).toFixed(0)}%`).join('，')}`);
  log(`- 靠坐时探出那条离脸的朝向最近多少度：${canopyInView.map((r) => `背 ${r.back}° ${r.angle === null ? '全被床垫挡住' : `${r.angle.toFixed(0)}°（${['1.50', '1.67', '1.84'][r.k]} m ${r.how}）`}`).join('，')}`);

  // ─────────────── 4. 扬声器 ───────────────
  let zsMin = 300, lastFail = null;
  for (; zsMin < 1200; zsMin += 5) { const r = spkOK([0, A.spkY, zsMin]); if (r.ok) break; lastFail = r; }
  const cbIn = (() => { const B = canBoxAt(CAN.zc, CAN.w); return { lo: [B.lo[0], B.lo[1] + 1, B.lo[2]], hi: B.hi }; })();
  let zsMinC = 300;
  for (; zsMinC < 1600; zsMinC += 5) if (spkOK([0, A.spkY, zsMinC], cbIn).ok) break;
  const canSpk = range(30, CAN.w - 20, 10).map((u) => ({ u, ok: spkOK([0, A.hbFace + u, CAN.zc - 1]).ok }));
  const SPK = [0, A.hbFace + CAN.w - 30, CAN.zc - 1];
  const spkDist = persons.map((k) => [0, 30].map((back) => { const eW = toW([A.earX, earY[k], T_MAT + A.earUp], back); return Math.hypot(eW[0] - SPK[0], eW[1] - SPK[1], eW[2] - SPK[2]) / 1000; }));
  const aimDown = (Math.atan2(SPK[2] - (T_MAT + A.earUp), earY[1] - SPK[1]) * 180) / Math.PI;
  const hbTop = CAN.zc + CAN.th;
  log('\n## 4. 扬声器\n');
  log(`- 装在床头板正面中线：没有探出那条时最低 z ${zsMin}（再低就是背 ${lastFail?.back}°、${['1.50', '1.67', '1.84'][lastFail?.k]} m ${lastFail?.how}被${lastFail?.by}挡住）；探出那条挡在前面，要高到 z ${zsMinC}`);
  log(`- 装在探出那条底面、朝下：离床头板正面 ${canSpk.map((c) => `${c.u}${c.ok ? '✓' : '×'}`).join(' ')}（✓ = 背 0…30° 三人两种卧姿都看得见）`);
  log(`- 取 (${SPK.map(f0).join(', ')})，离地 ${f0(SPK[2] - FLOOR)}；仰卧耳距 ${spkDist.map((d, k) => `${['1.50', '1.67', '1.84'][k]} m ${d[0].toFixed(2)} → ${d[1].toFixed(2)}`).join('，')} m（背 0° → 30°）；朝中间那个人的耳往下 ${aimDown.toFixed(0)}°`);
  log(`  平躺离耳最远 ${Math.max(...spkDist.map((d) => d[0])).toFixed(2)} m，比选型研究按的 0.45 m 少 ${(20 * Math.log10(Math.max(...spkDist.map((d) => d[0])) / 0.45)).toFixed(1)} dB`);
  log(`- 床头板顶 = 探出那条顶面 z ${hbTop}（离地 ${hbTop - FLOOR}，离床垫顶面 ${hbTop - T_MAT}）`);

  // ─────────────── 5. 按键：离三个人的肩多远 ───────────────
  const keyP = [[-A.key[0], A.hbFace, zKey], [A.key[0], A.hbFace, zKey]];
  const keyRows = persons.map((k) => ({ k, d: Math.hypot(A.key[0] - A.shoulder[0], shY[k] - A.hbFace, zKey - T_MAT - A.shoulder[1]) }));
  log('\n## 5. 按键\n');
  log(`- 按键在床头板正面 x ±${A.key[0]}、z ${zKey}（离床垫顶面 ${zKey - T_MAT}）；离同侧肩关节：${keyRows.map((r) => `${['1.50', '1.67', '1.84'][r.k]} m ${f0(r.d)}`).join('，')}（上肢前伸长女 P5 ${A.reach}，从背靠面量）`);
  // 按键要在床头板往后让的那一段以上（否则手伸进夹手的缝）
  const keyAboveRecess = hbRecessTop === null || zKey - 20 >= hbRecessTop;
  log(`- 按键（⌀35 加边 ⌀40）下沿 ${zKey - 20} ${keyAboveRecess ? '不低于' : '低于'}床头板往后让的那一段的上沿 ${hbRecessTop}`);

  // ─────────────── 6. 床脚隔振（估算）───────────────
  const M_MAT = (T_MAT / 1000) * 55 * (1.2 * 2), M_PLATE = (PLATE / 1000) * 600 * 2.4, M_HW = 38.5, M_FRAME = 60; // 床架、围板、推杆、控制箱合计 60 是推断
  const M_BED = M_MAT + M_PLATE + M_HW + M_FRAME;
  const ISO = [8, 10, 12].map((f) => {
    const kTot = (M_BED + 80) * (2 * Math.PI * f) ** 2; // N/m，按床 + 80 kg 的人
    const per = kTot / 6;
    const defl = ((M_BED + 80) * 9.81) / kTot * 1000;
    const sitDefl = ((80 * 9.81) / (2 * per)) * 1000; // 人坐在床边，力落在近侧两只脚上
    const T = (fc) => 1 / Math.abs((fc / f) ** 2 - 1);
    return { f, per: per / 1000, defl, sitDefl, tilt: (Math.atan(sitDefl / 1200) * 180) / Math.PI, T30: T(30), T40: T(40), T60: T(60) };
  });
  log('\n## 6. 床脚隔振（估算）\n');
  log(`- 床的质量：床垫 ${f0(M_MAT)} + 床板 ${f0(M_PLATE)} + 机构 ${M_HW} + 床架围板等 ${M_FRAME}（推断）= ${f0(M_BED)} kg，加人 80`);
  for (const r of ISO) log(`- 六只脚，垂直固有频率 ${r.f} Hz：每只刚度 ${f1(r.per)} kN/m，静压下沉 ${f1(r.defl)} mm；人坐床边那侧再沉 ${f1(r.sitDefl)}（床歪 ${r.tilt.toFixed(2)}°）；传到地板的比例 30 Hz ${r.T30.toFixed(3)}、40 Hz ${r.T40.toFixed(3)}、60 Hz ${r.T60.toFixed(3)}`);

  return {
    A, F: { h: H }, floor: FLOOR, persons: { eyeY, earY, shY, neckY },
    head: { rows: headRows, min: headMin, recessTop: hbRecessTop, recessBot: hbRecessBot, recessY: hbRecessY },
    skirt: { inner: skirtIn, top: skirtTop, bottom: FLOOR + A.skirtFloorGap, edgeRows, edgeZmin, outMax: Math.max(...edgeRows.map((r) => r.out)), clashStatic: [...clashStatic.keys()], clashMoving: [...clashMoving.keys()], movOut, movOutWho, legStroke },
    lamp: { z0, z1, can: CAN, lcap: LCAP, sit: SIT.map(({ back, lim, who }) => ({ back, lim, k: who.k, how: who.how })), grid: GRID.map(({ w, zc, bed, crown, fits, best, spk }) => ({ w, zc, bed, crown, fits, worst: best?.worst ?? null, spk })), pick: { bed: pick.bed, crown: pick.crown, ...pick.best }, opts: LAMP, duringBack: lampDuringBack, canopyInView },
    spk: { zMin: zsMin, zMinWithCanopy: zsMinC, canSpk, at: SPK, dist: spkDist, aimDown, hbTop },
    keys: { at: keyP, rows: keyRows, aboveRecess: keyAboveRecess },
    iso: { mBed: M_BED, rows: ISO },
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const R = await compute();
  if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(R, null, 1));
}
