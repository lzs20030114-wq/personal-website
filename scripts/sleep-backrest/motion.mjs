// 项目三 · 背板的运动表（课后清单 3-A2，2026-12-10）。
//
// 认可的那一版（作者 12-09 答 3-A1）：斜线从骨盆外缘出发（bHip = 180）、座板远侧切 6 根板条、
// 髋线到第一刀那块三角不抬、床垫是一整块。这里把每一步、每一块板绕哪条轴转多少、关键点移多少、先后与时长
// 全部从 src/lib/sleep/backrest.ts（与 Lab 3-1、draft.mjs、lip-check.mjs 同一份）现算，一个数不改。
// 另算「床垫不切以后，髋线处床板张开的约 150 mm 从哪来」：几种做法各自的数。
//
// 用法：node scripts/sleep-backrest/motion.mjs [输出 JSON 路径] [--h 195]
//   不给路径只打表；给了另写一份 JSON。
//   --h 转轴高出床板面多少。缺省取 backrest.ts 的 Z_PIVOT（195，作者 12-10 选定的做法一）；
//   --h 220 就是 12-10 上午第一版运动表用的「转轴在床垫顶面」，数与那一版逐个相同。
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const BR = await server.ssrLoadModule('/src/lib/sleep/backrest.ts');
await server.close();
const { HIP, KNEE, LEN, HALF, T_MAT, A_HEAD, Z_PIVOT, PELVIS_EDGE: b, GETUP, sub, deg, xf, tipAxis, tipSign, yCross, slatGeom, slatState, slatPt } = BR;

const flag = (k, d) => { const i = process.argv.indexOf(k); return i > 1 ? process.argv[i + 1] : d; };
const HZ = Number(flag('--h', Z_PIVOT)); // 髋、翻身、板条三类转轴高出床板面多少
const OUT_JSON = process.argv.slice(2).find((a, i, all) => !a.startsWith('--') && all[i - 1] !== '--h');
const WHERE = HZ === T_MAT ? '床垫顶面' : HZ === 0 ? '床板面' : `床垫顶面往下 ${T_MAT - HZ}`;

const PLATE = 25; // 床板厚
const N = 6;
const f1 = (v) => (Math.abs(v) < 0.05 ? '0' : v.toFixed(1));
const rad2deg = (r) => (r * 180) / Math.PI;
const dist = (p, q) => Math.hypot(...sub(p, q));
const out = { h: HZ };

// ───────────────────────── 0. 动作的步序与时长 ─────────────────────────
// 设计稿 §7、§8：到点前三小步（假设，可删）→ 腿 → 背 → 翻 → 人自己下床或躺着 → 放平。
// 12-10 床架机构设计定了两件：翻之前停约 3 s（杠杆顶上、拔销，板不动）；放平倒着一样一样来
// （翻回 → 插销锁上 → 放背 → 放腿），因为锥销只在三角板放平时插得进。Lab 3-1 与床架立体页逐段同时长。
const STEPS = [
  { k: 'pre', zh: '到点前 9 / 6 / 3 分钟，背各抬一小下', to: { back: 10 }, dur: '3 × 约 1 s', note: '设计稿 §8 的假设，可整段删掉；删了背从 0° 起' },
  { k: 'knee', zh: '腿（座板）抬起', from: { knee: 0 }, to: { knee: 10 }, dur: '约 5 s', note: '先抬膝再抬背，人不往床尾滑' },
  { k: 'back', zh: '背抬起', from: { back: 10 }, to: { back: 30 }, dur: '约 7 s', note: '有三小步时 10° → 30°；没有时 0° → 30°' },
  { k: 'unlock', zh: '解锁：杠杆顶上、拔出要翻那条斜线上的两根锥销', to: {}, dur: '约 3 s', note: '板不动；12-10 床架机构设计加的一步' },
  { k: 'tip', zh: '往出口那边翻', from: { tip: 0 }, to: { tip: 20 }, dur: '约 7 s', note: '锥销先选好边（只能在放平时换）' },
  { k: 'flat', zh: '放平：翻回 → 锁上 → 放背 → 放腿', to: { back: 0, knee: 0, tip: 0 }, dur: '5 + 1.5 + 5 + 5 s', note: '倒着走，锥销只在三角板放平时插得进；时长是演示值，可调' },
];
out.steps = STEPS;

// ───────────────────────── 1. 每块板绕哪条轴 ─────────────────────────
const tip = tipAxis(1, b, HZ);
const tsg = tipSign(1, b);
const yc = yCross(b);
const design = { back: GETUP.back, knee: GETUP.knee, tip: GETUP.tip, side: 1 };
const G = slatGeom(b, N, design, HZ);
const S = slatState(design, G);
out.axes = {
  hip: { a: [0, HIP, HZ], u: [1, 0, 0] },
  tip: { a: tip.a, u: tip.u, sign: tsg },
  slat: { a: [-b, null, HZ], u: [0, 1, 0] },
  knee: { a: [0, KNEE, 0], u: [1, 0, 0] },
  yCross: yc,
  tipLineAngleToY: rad2deg(Math.atan2(A_HEAD + b, HIP)),
};

console.log('\n## 1. 认可的那一版：每块板挂在谁上、绕哪条轴\n');
console.log(`斜线交点 y = ${f1(yc)}；翻身那条斜线 (−${b}, ${HIP}) → (+${A_HEAD}, 0)，和床长方向夹 ${f1(out.axes.tipLineAngleToY)}°`);
console.log('| 块 | 挂在 | 转轴 | 设计姿态下转多少 |');
console.log('|---|---|---|---|');
console.log(`| 背板托架（骨盆下三角 B、出口侧侧板 Pp 插在上面） | 床架 | 髋横线 y = ${HIP}，高出板面 ${HZ}（${WHERE}） | 背 30°（床头端抬起） |`);
console.log(`| 床头三角 T + 远侧侧板 Pm（远侧斜线插销插上、连成一块） | 背板托架 | 出口那条斜线，高出板面 ${HZ} | 翻 20°（远侧抬起） |`);
console.log(`| 座板（中段 ±${b}、近侧 6 根板条、远侧那块三角） | 床架 | 同一条髋横线 | 腿 10°（膝那头抬起） |`);
const angs = S.ang.map((a) => rad2deg(a));
console.log(`| 远侧 6 根板条 | 座板 | 骨盆外缘那条纵线 x = −${b}，高出板面 ${HZ} | ${angs.map(f1).join(' / ')}°（床架机构设计里由凸轮轴带；12-06 的直杆是示意） |`);
console.log(`| 小腿板 | 膝处和座板铰在板面，床尾那头搭在床架上滑 | 膝横线 y = ${KNEE}（板面） | 随腿，见下表 |`);
out.slatAngles = angs;

// ───────────────────────── 2. 运动表：每一步每块板的关键点移多少 ─────────────────────────
// 量的都是床板面（z = 0）上的点，「往床头」= −y，「抬」= +z。
const P = {
  backHip: { piece: 'B', p: [0, HIP, 0], zh: '背板在髋处的边（中线）' },
  seatHip: { piece: 'seat', p: [0, HIP, 0], zh: '座板在髋处的边（中线）' },
  headC: { piece: 'T', p: [0, 0, 0], zh: '背板床头端（中线）' },
  headFar: { piece: 'Pm', p: [-HALF, 0, 0], zh: '床头端远侧角' },
  headNear: { piece: 'Pp', p: [HALF, 0, 0], zh: '床头端近侧（出口侧）角' },
  farHip: { piece: 'Pm', p: [-HALF, HIP, 0], zh: '远侧侧板在髋处的角' },
  knee: { piece: 'seat', p: [0, KNEE, 0], zh: '膝铰' },
  foot: { piece: 'leg', p: [0, LEN, 0], zh: '小腿板床尾端' },
};
const at = (k, st) => xf(P[k].p, P[k].piece, st, b, HZ);
const POSES = [
  { k: 'flat', zh: '平', st: { back: 0, knee: 0, tip: 0, side: 1 } },
  { k: 'pre', zh: '背 10°', st: { back: 10, knee: 0, tip: 0, side: 1 } },
  { k: 'knee', zh: '+ 腿 10°', st: { back: 10, knee: 10, tip: 0, side: 1 } },
  { k: 'back', zh: '+ 背 30°', st: { back: 30, knee: 10, tip: 0, side: 1 } },
  { k: 'tip', zh: '+ 翻 20°', st: { back: 30, knee: 10, tip: 20, side: 1 } },
];
out.poses = POSES.map((q) => ({ ...q, pts: Object.fromEntries(Object.keys(P).map((k) => [k, at(k, q.st)])) }));
console.log('\n## 2. 关键点在各姿态下的位置（x 横 / y 往床尾 / z 往上，mm，床板面）\n');
console.log('| 点 | ' + POSES.map((q) => q.zh).join(' | ') + ' |');
console.log('|---|' + POSES.map(() => '---|').join(''));
for (const k of Object.keys(P)) console.log(`| ${P[k].zh} | ` + out.poses.map((q) => q.pts[k].map(f1).join(', ')).join(' | ') + ' |');

console.log('\n位移（相对平躺；往床头 = −y）：');
for (const q of out.poses.slice(1)) {
  const d = (k) => sub(q.pts[k], out.poses[0].pts[k]);
  console.log(`- ${q.zh}：背板髋边 往床头 ${f1(-d('backHip')[1])} 抬 ${f1(d('backHip')[2])}；座板髋边 往床尾 ${f1(d('seatHip')[1])} 抬 ${f1(d('seatHip')[2])}；` +
    `两板髋边相距 ${f1(dist(q.pts.backHip, q.pts.seatHip))}；膝铰 抬 ${f1(d('knee')[2])} 往床尾 ${f1(d('knee')[1])}；床尾端 往床尾 ${f1(d('foot')[1])}（y = ${f1(q.pts.foot[1])}）`);
}

// 小腿板斜多少
{
  const st = POSES[3].st;
  const K = xf([0, KNEE, 0], 'seat', st, b, HZ);
  out.legSlope = rad2deg(Math.asin(K[2] / (LEN - KNEE)));
  console.log(`- 腿 10° 时小腿板往床尾斜下 ${f1(out.legSlope)}°`);
}

// 翻身那条斜线：板面上的铰点往外退多少（在托架上量，背 = 0）
{
  const st0 = { back: 0, knee: 0, tip: 20, side: 1 };
  // 斜线上任一点：板面那一层（z = 0）上，T 和 Pp 原本重合；T 绕高出板面 HZ 的轴转后与 Pp 的那点分开多少
  const yl = 500;
  const xl = BR.lineX(yl, 1, b);
  const onT = xf([xl, yl, 0], 'T', st0, b, HZ);
  const onP = xf([xl, yl, 0], 'Pp', st0, b, HZ);
  const d = sub(onT, onP);
  const perp = [tip.u[1], -tip.u[0], 0]; // 板面内垂直于斜线（朝 −X 那侧 = 三角板那侧）
  out.tipRetreat = { apart: Math.hypot(d[0], d[1]), rise: d[2], perp: d[0] * perp[0] + d[1] * perp[1] };
  console.log(`- 翻 20°：斜线处 T 的板边离开 Pp ${f1(out.tipRetreat.apart)}（板面内 ${f1(Math.abs(out.tipRetreat.perp))}、抬 ${f1(out.tipRetreat.rise)}）`);
  // 推杆顶在 T 的形心下（托架坐标）
  const cT = [0, yc / 3, 0];
  const c1 = xf(cT, 'T', st0, b, HZ);
  const dc = sub(c1, cT);
  out.pushRod = { y: yc / 3, rise: dc[2], lateral: Math.hypot(dc[0], dc[1]) };
  console.log(`- 推杆顶在 T 形心 (0, ${f1(yc / 3)}) 下：翻 20° 要顶起 ${f1(dc[2])}，顶端横移 ${f1(Math.hypot(dc[0], dc[1]))}（托架上量）`);
  // 远侧床头角在托架上抬多少
  const hf = xf([-HALF, 0, 0], 'Pm', st0, b, HZ);
  const fh = xf([-HALF, HIP, 0], 'Pm', st0, b, HZ);
  out.tipFar = { headFar: hf[2], farHip: fh[2] };
  console.log(`- 翻 20°（托架上量）：远侧床头角抬 ${f1(hf[2])}，远侧侧板髋角抬 ${f1(fh[2])}`);
}

// 远侧板条：远端抬多少、板面那一层在骨盆外缘那条纵线处退开多少
{
  const st = design;
  const rows = [];
  for (let k = 1; k <= N; k++) {
    const th = S.ang[k - 1];
    const c = G.cut(k - 1);
    const pFar = [-HALF, HIP + c.far, 0];
    const p0 = xf(pFar, 'seat', st, b, HZ);
    const p1 = slatPt(pFar, th, st, b, HZ);
    const pIn = [-b, HIP + c.near + 1, 0];
    const q0 = xf(pIn, 'seat', st, b, HZ);
    const q1 = slatPt(pIn, th, st, b, HZ);
    rows.push({ k, deg: rad2deg(th), farRise: dist(p0, p1), innerGap: dist(q0, q1) });
  }
  out.slats = rows;
  console.log('- 远侧板条（设计姿态，相对座板）：' + rows.map((r) => `第 ${r.k} 根 ${f1(r.deg)}° 远端抬 ${f1(r.farRise)} 内边退 ${f1(r.innerGap)}`).join('；'));
}

// 板条在各姿态下转多少（按设计：只在翻身那一步动）
out.slatByPose = POSES.map((q) => ({ zh: q.zh, ang: slatState(q.st, G).ang.map(rad2deg) }));
console.log('- 远侧板条在各姿态下：' + out.slatByPose.map((r) => `${r.zh} [${r.ang.map(f1).join(' ')}]`).join('；'));

// ───────────────────────── 3. 背板床头端往床头板那边摆 ─────────────────────────
{
  let best = { y: 0, at: 0 }, bestTop = { y: 0, at: 0 };
  for (let a = 0; a <= 30.0001; a += 0.1) {
    const st = { back: a, knee: 0, tip: 0, side: 1 };
    const yb = xf([0, 0, -PLATE], 'B', st, b, HZ)[1];
    const yt = xf([0, 0, 0], 'B', st, b, HZ)[1];
    if (yb < best.y) best = { y: yb, at: a };
    if (yt < bestTop.y) bestTop = { y: yt, at: a };
  }
  out.headSwing = { bottom: -best.y, bottomAt: best.at, top: -bestTop.y, topAt: bestTop.at };
  console.log(`\n## 3. 背板床头端往床头板那边摆（转轴高出板面 ${HZ}）\n`);
  console.log(`- 板底那条棱：最多越过原位 ${f1(-best.y)} mm（背 ${f1(best.at)}° 时）；板面那条棱 ${f1(-bestTop.y)} mm（${f1(bestTop.at)}°）`);
}

// ───────────────────────── 4. 髋线处的约 150 mm 从哪来 ─────────────────────────
// 背 30° + 腿 10° = 髋处一共折 40°。设转轴高出板面 h：两块板在板面那一层的髋边分开 2h·sin20°，
// 床垫顶面（220）那一层分开 2(h − 220)·sin20°（负 = 挤短）。床垫是一整块、粘在板上时，
// 底面就得被拉长「板缝」那么多，顶面被挤短那么多；不粘时床垫自己滑，中性层落在哪由床垫自己定。
console.log('\n## 4. 髋线处的约 150 mm 从哪来\n');
const fold = (h, back = 30, knee = 10) => {
  const st = { back, knee, tip: 0, side: 1 };
  const gap = (z) => {
    const p = xf([0, HIP, z], 'B', st, b, h);
    const q = xf([0, HIP, z], 'seat', st, b, h);
    return Math.sign(q[1] - p[1]) * dist(p, q);
  };
  const bh = sub(xf([0, HIP, 0], 'B', st, b, h), [0, HIP, 0]);
  const sh = sub(xf([0, HIP, 0], 'seat', st, b, h), [0, HIP, 0]);
  // 头端下角越位
  let sw = 0, swTop = 0;
  for (let a = 0; a <= back + 1e-9; a += 0.1) {
    const sa = { back: a, knee: 0, tip: 0, side: 1 };
    sw = Math.max(sw, -xf([0, 0, -PLATE], 'B', sa, b, h)[1]);
    swTop = Math.max(swTop, -xf([0, 0, 0], 'B', sa, b, h)[1]);
  }
  // 翻身斜线处板面退开（托架上量）
  const yl = 500, xl = BR.lineX(yl, 1, b);
  const st0 = { back: 0, knee: 0, tip: 20, side: 1 };
  const tg = sub(xf([xl, yl, 0], 'T', st0, b, h), xf([xl, yl, 0], 'Pp', st0, b, h));
  const tipGap = Math.hypot(tg[0], tg[1]); // 板面内
  // 人背与床垫顶面的相对滑移（估算）：人绕髋关节转（高出板面 J），床垫顶面绕转轴转（h），差 ≈ |J − h|·θ
  const slide = (J) => Math.abs(J - h) * deg(back) + Math.abs(J - h) * deg(knee);
  return { h, back, knee, plate: gap(0), top: gap(T_MAT), mid: gap(T_MAT / 2), arcBottom: h * deg(back + knee), arcTop: (h - T_MAT) * deg(back + knee), backToHead: -bh[1], backRise: bh[2], seatToFoot: sh[1], seatRise: sh[2], headSwing: sw, headSwingTop: swTop, tipGap, slide270: slide(270), slide320: slide(320) };
};
const rows = [fold(0), fold(T_MAT / 2), fold(T_MAT - 25), fold(T_MAT), fold(320)];
out.fold = rows;
console.log('| 转轴高出板面 h | 板面那一层的缝 | 床垫顶面变化 | 床垫底面要多出（粘在板上时） | 背板髋边往床头 / 抬 | 座板髋边往床尾 / 抬 | 床头端越位 板面棱 / 板底棱 | 翻身斜线处板面退开 | 人背对床垫面滑移（髋关节高 270–320，估算） |');
console.log('|---|---|---|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.h} | ${f1(r.plate)} | ${f1(r.top)} | ${f1(r.plate)}（弧长 ${f1(r.arcBottom)}） | ${f1(r.backToHead)} / ${f1(r.backRise)} | ${f1(r.seatToFoot)} / ${f1(r.seatRise)} | ${f1(r.headSwingTop)} / ${f1(r.headSwing)} | ${f1(r.tipGap)} | ${f1(Math.min(r.slide270, r.slide320))}–${f1(Math.max(r.slide270, r.slide320))} |`);

// 做法三：少折一点
const less = [fold(T_MAT, 30, 0), fold(T_MAT, 20, 10), fold(T_MAT, 20, 5), fold(T_MAT, 15, 5), fold(T_MAT / 2, 20, 5)];
out.foldLess = less;
console.log('\n少折一点（h = 220）：');
for (const r of less) console.log(`- h = ${r.h}，背 ${r.back}° + 腿 ${r.knee}°：板缝 ${f1(r.plate)}，顶面 ${f1(r.top)}，背板髋边往床头 ${f1(r.backToHead)}`);

// 做法一：底面在一段不粘的区里伸长
console.log('\n做法一（底面被拉长）：150 mm 摊在多长一段底面上');
const r220 = rows.find((r) => r.h === T_MAT), r110 = rows.find((r) => r.h === T_MAT / 2);
out.stretch = [200, 300, 400, 600].map((L) => ({ L, strain: (r220.plate / L) * 100, strain110: (r110.plate / L) * 100 }));
for (const s of out.stretch) console.log(`- 摊在 ${s.L} mm 上：h = 220 伸长 ${f1(s.strain)}%，h = 110 伸长 ${f1(s.strain110)}%`);

// 斜线与板条的同一个问题
console.log(`\n同一件事在别的折线上：翻身斜线处板面退开 ${f1(out.tipRetreat.apart)}（底面要多出约这么多，按 2·${HZ}·sin10° = ${f1(2 * HZ * Math.sin(deg(10)))}）；第 1 根板条内边退开 ${f1(out.slats[0].innerGap)}。`);

if (OUT_JSON) {
  writeFileSync(OUT_JSON, JSON.stringify(out, null, 1));
  console.log(`\n已写 ${OUT_JSON}`);
}
