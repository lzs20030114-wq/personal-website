// 项目三 · 背板分块与起身动作的方案稿（2026-12-04）。六张图 + 一张数表（打在控制台上），另加研究报告的五张说明图。
//   plan   平面：床板怎么分块（中间一块尖朝髋的三角板、两侧各一块）、两条斜折线、插销与推杆；下面同比例是床垫底面的切缝
//   tip    往哪边翻：三列 = 平 / 往一边翻 / 往另一边翻，上面小平面标出哪几块抬起，下面是垂直于背板、过肩的剖面
//   getup  从窗口到起身：上排是到点前十分钟背板的三小步（让睡眠变浅，假设），下排是人醒后按键起身的四步（侧面剖面 + 过肩剖面）
//   shear  髋线上的错台：第一版与「斜线从骨盆外缘出发」对比（平面 + 沿髋线的剖面）
//   axo    同一个对比的轴测说明图（12-05 作者要的立体图，只给作者看，不上站）
//   edge   远侧床边的侧立面：硬板为什么不能让错台一点点归零（12-05 作者问座板和腿横向切开行不行）
//   slats  座板远侧切成板条、往膝一级级降到 0（12-06 作者提）：平面、远侧床边立面、从脚那头看、床垫上面那层的账
//   slats-3d 与 slats-move.gif  同一件事的轴测（12-06 作者要看板条立体地怎么抬）：四个时刻 + 20° 放大标零件；动图翻 0 → 20 → 0（要 ffmpeg）
// 另有五张 fold-*：reports/刚性折纸与板材变形研究.md 的说明图（折痕交点的规矩 · 厚床垫的折 · 横向分段对斜线 · 多出的 76 mm · 七条路）
// 只用正投影、平涂、黑白加一种颜色（出图原则，CLAUDE.md，用户 2026-11-26）；axo、slats-3d 与动图是作者点名要的立体说明图，平行投影、平涂、不画明暗。颜色 = 项目三的石板蓝，只给斜折线与正在转的那几块。
// 床与人体的数取 src/lib/site/case-sleep.ts（BED、BODY_POINTS，照 2607《折线位置表》），不另抄。
// 分块的几何（斜线的端点 340、床宽 1200）、肩宽、转轴高度、角度、上身质心的位置是本稿的设定或估算，见 项目三_背板分块设计.md。
// 人在剖面里按「跟着板转」画，是示意：真人躺在 220 mm 的床垫上会转得少一些。
//
// 用法：node scripts/sleep-backrest/draft.mjs [输出目录=项目三_背板分块]
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = process.argv[2] ?? join(root, '项目三_背板分块');
mkdirSync(OUT, { recursive: true });

const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const { BED, BODY_POINTS, BODY_STATURES } = await server.ssrLoadModule('/src/lib/site/case-sleep.ts');
await server.close();

// ───────────────────────── 设定 ─────────────────────────
const W = 1200; // 床宽（建议值）
const HALF = W / 2;
const HIP = BED.fold; // 935
const KNEE = BED.knee; // 1334
const LEN = BED.length; // 2000
const T_MAT = BED.thick; // 220 床垫
const C_LAYER = 50; // 上面连续的舒适层厚（40–60 取中）
const A_HEAD = 340; // 斜线在床头端离中线多远
const Z_TIP = T_MAT; // 翻身的转轴：在床垫顶面上，沿斜线
const Z_HIP = T_MAT; // 背板的转轴：画图取床垫顶面（定下的是「顶面到髋关节之间」）
const pt = (k) => BODY_POINTS.find((p) => p.key === k).at;
const SH = pt('shoulder'); // [494, 428, 361]
const SH_MID = SH[1];
// 肩宽的一半（三角肌外缘），三个参照人体：估算，待用 GB/T 10000-2023 核对
const SH_HALF = [190, 210, 240];
const HAT = 0.155; // 上身（头颈、躯干、双臂）质心在髋关节以上约 0.155 × 身高（按 Dempster 段参数反推的估算）
const BODY_Z = 110; // 仰卧时躯干中心离床垫顶面（估）

// ───────────────────────── 几何 ─────────────────────────
const deg = (d) => (d * Math.PI) / 180;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => mul(a, 1 / Math.hypot(...a));
/** 绕过 a、方向 u 的轴转 ang（右手） */
function rot(p, a, u, ang) {
  const v = sub(p, a);
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const r = add(add(mul(v, c), mul(cross(u, v), s)), mul(u, dot(u, v) * (1 - c)));
  return add(a, r);
}
// 床板平面坐标：X 横向（床宽 −600…600），Y 从床头 0 到床尾 2000，Z 向上、0 = 床板面
// 斜线在髋线上的起点离中线 B_HIP：0 = 两条斜线都从髋的中点出发（12-04 第一版）；
// 取骨盆外缘（180）时两条线在下背交叉，背板分四块，骨盆下面那块三角形永远不动（12-04 第二版，见说明 §13）
let B_HIP = 0;
/** 出口在 side 那边时转的那条斜线：从远侧髋 (−side·B_HIP, 935) 到近侧床头端 (side·A_HEAD, 0)；返回它在 y 处的 x */
const lineX = (y, side) => side * (-B_HIP + (A_HEAD + B_HIP) * (HIP - y) / HIP);
const yCross = () => (B_HIP ? HIP - (B_HIP * HIP) / (A_HEAD + B_HIP) : HIP);
function pieces() {
  const yc = yCross();
  const o = {
    T: [[0, yc], [-A_HEAD, 0], [A_HEAD, 0]], // 床头那块三角板（第一版是唯一的三角板）
    Pp: [[0, yc], [A_HEAD, 0], [HALF, 0], [HALF, HIP], ...(B_HIP ? [[B_HIP, HIP]] : [])], // +X 那侧的侧板
    Pm: [[0, yc], ...(B_HIP ? [[-B_HIP, HIP]] : []), [-HALF, HIP], [-HALF, 0], [-A_HEAD, 0]],
    seat: [[-HALF, HIP], [HALF, HIP], [HALF, KNEE], [-HALF, KNEE]],
  };
  if (B_HIP) o.B = [[0, yc], [B_HIP, HIP], [-B_HIP, HIP]]; // 骨盆下那块，不翻
  return o;
}
const TIP_AXIS = (side) => ({ a: [-side * B_HIP, HIP, Z_TIP], u: norm([side * (A_HEAD + B_HIP), -HIP, 0]) });
/** 往 side 那边翻（side 那侧的侧板不动，三角板和另一侧的侧板绕 side 那条斜线抬起）：选转向让三角板质心升高 */
function tipSign(side) {
  const { a, u } = TIP_AXIS(side);
  const c = [0, yCross() / 3, 0];
  return rot(c, a, u, 0.1)[2] > 0 ? 1 : -1;
}
const moving = (piece, side) => piece === 'T' || (side > 0 ? piece === 'Pm' : piece === 'Pp');
/** 床板坐标里的一点，按状态变到世界（仍以床板面为 Z=0，Y 不变方向） */
function xf(p, piece, st) {
  let q = p;
  if (piece === 'seat' || piece === 'leg') {
    if (st.knee) q = rot(q, [0, HIP, Z_HIP], [1, 0, 0], deg(st.knee)); // 绕 X 正向：Y>HIP 的点抬起
    return q;
  }
  if (st.tip && moving(piece, st.side)) {
    const { a, u } = TIP_AXIS(st.side);
    q = rot(q, a, u, tipSign(st.side) * deg(st.tip));
  }
  if (st.back) q = rot(q, [0, HIP, Z_HIP], [1, 0, 0], -deg(st.back)); // Y<HIP 的点抬起
  return q;
}
/** 只做翻身（背板自身坐标里），给过肩剖面用 */
const xfTip = (p, piece, st) => xf(p, piece, { ...st, back: 0, knee: 0 });

/** 多边形（3D）与平面 n·p = d 的交线段 */
function cut(poly, n, d) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = dot(n, a) - d;
    const db = dot(n, b) - d;
    if (Math.abs(da) < 1e-9) out.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) out.push(add(a, mul(sub(b, a), da / (da - db))));
  }
  if (out.length < 2) return null;
  // 去重并取最远的两点
  let best = null;
  let bd = -1;
  for (const p of out) for (const q of out) { const dd = Math.hypot(...sub(p, q)); if (dd > bd) { bd = dd; best = [p, q]; } }
  return best;
}
const lift = (poly, z) => poly.map(([x, y]) => [x, y, z]);

// ───────────────────────── 数表 ─────────────────────────
const rows = [];
const log = (k, v) => rows.push([k, v]);
const r0 = (v) => Math.round(v);
// 1. 斜线在三个参照人体肩高处的位置
SH.forEach((y, i) => log(`斜线在肩高处离中线（身高 ${BODY_STATURES[i]}，肩 y=${y}）`, `${r0(lineX(y, 1))} mm；估算肩半宽 ${SH_HALF[i]}，在肩里面 ${SH_HALF[i] - r0(lineX(y, 1))} mm`));
// 旧方案（尖在床头、底边在髋、斜线从髋的两角出发）在肩高处的位置
log('旧方案斜线在中间人体肩高处离中线', `${r0(HALF * SH_MID / HIP)} mm（床宽 ${W}）`);
// 2. 翻 20°：身上几点抬多少（中间人体，人跟着板转）
const TIP = 20;
const st20 = { tip: TIP, side: 1 };
const liftAt = (x, y) => {
  // 点落在哪块板上
  const onMoving = x < lineX(y, 1); // +X 那侧翻：斜线左侧（X 小于斜线）的都在转
  if (!onMoving) return 0;
  return xfTip([x, y, Z_TIP], 'T', st20)[2] - Z_TIP;
};
const shMid = SH_HALF[1];
log(`翻 ${TIP}°：远侧肩（x=−${shMid}, y=${SH_MID}）抬起`, `${r0(liftAt(-shMid, SH_MID))} mm`);
log(`翻 ${TIP}°：近侧肩（x=+${shMid}）`, `${r0(liftAt(shMid, SH_MID))} mm`);
log(`翻 ${TIP}°：远侧腰（x=−140, y=700）`, `${r0(liftAt(-140, 700))} mm；近侧腰 ${r0(liftAt(140, 700))}`);
log(`翻 ${TIP}°：远侧髋（x=−180, y=${HIP}）`, `${r0(liftAt(-180, HIP))} mm；近侧髋 ${r0(liftAt(180, HIP))}`);
log('→ 肩带转角（过肩剖面里看）', `${(Math.atan(Math.tan(deg(TIP)) * Math.cos(Math.atan(A_HEAD / HIP))) * 180 / Math.PI).toFixed(1)}°`);
log('→ 腰的转角（两侧抬起差 / 腰宽 280）', `${(Math.atan((liftAt(-140, 700) - liftAt(140, 700)) / 280) * 180 / Math.PI).toFixed(1)}°`);
log('→ 骨盆转角（两侧抬起差 / 髋宽 360）', `${(Math.atan((liftAt(-180, HIP) - liftAt(180, HIP)) / 360) * 180 / Math.PI).toFixed(1)}°`);
// 3. 床宽对比
for (const w of [900, 1200, 1500]) {
  const h = w / 2;
  const far = xfTip([-h, 0, 0], 'Pm', st20)[2] - 0; // 远侧床头角，床板面
  const hipEdge = xfTip([-h, HIP, 0], 'Pm', st20)[2];
  const ramp = (() => { const a = xfTip([-h, 0, Z_TIP], 'Pm', st20); return a[2] - Z_TIP; })();
  log(`床宽 ${w}：侧板在床头端宽`, `${h - A_HEAD} mm；远侧床头角床垫顶面抬 ${r0(ramp)} mm；远侧髋线外角错台 ${r0(xfTip([-h, HIP, Z_TIP], 'Pm', st20)[2] - Z_TIP)} mm；人（肩外缘 ${shMid}）到近侧床边 ${h - shMid} mm`);
  void far; void hipEdge;
}
// 4. 退让与缝
for (const H of [T_MAT, T_MAT + 100]) {
  for (const b of [10, 30, 45]) {
    const p = rot([0, HIP, 0], [0, HIP, H], [1, 0, 0], -deg(b));
    log(`背 ${b}°，转轴高出床板面 ${H}：背板在髋处的边退向床头 / 抬高`, `${r0(HIP - p[1])} / ${r0(p[2])} mm`);
  }
}
for (const H of [T_MAT, T_MAT + 100]) {
  let worst = Infinity;
  let at = 0;
  for (let b = 0; b <= 60; b += 0.5) {
    const y = rot([0, 0, 0], [0, HIP, H], [1, 0, 0], -deg(b))[1];
    if (y < worst) { worst = y; at = b; }
  }
  log(`转轴高出床板面 ${H}：背板床头端的下角往床头板方向最多越过原位`, `${r0(-worst)} mm（背抬到约 ${at}° 时）`);
}
{
  const p = xfTip([lineX(SH_MID, 1) - 0.01, SH_MID, 0], 'T', st20);
  const q0 = [lineX(SH_MID, 1), SH_MID, 0];
  const dx = Math.hypot(p[0] - q0[0], p[1] - q0[1]);
  log(`翻 ${TIP}°：三角板在斜线处的板边离开侧板（水平）/ 抬高`, `${r0(dx)} / ${r0(p[2])} mm（床垫底面那道缝张开这么多）`);
  log(`翻 ${TIP}°：连续层底面（顶面下 ${C_LAYER}）在折线处被拉开`, `${r0(C_LAYER * Math.sin(deg(TIP)))} mm`);
}
// 5. 推杆
{
  const c = [0, yCross() / 3, 0];
  const p = xfTip(c, 'T', st20);
  log(`推杆在三角板形心（y=${r0(yCross() / 3)}）：翻 ${TIP}° 要顶起`, `${r0(p[2])} mm，同时横移 ${r0(Math.abs(p[0]))} mm`);
}
// 6. 上身质心
{
  const hatR = HAT * BODY_STATURES[1];
  const y = HIP - hatR;
  const c = [0, y, Z_TIP + BODY_Z];
  const b30 = rot(c, [0, HIP, Z_HIP], [1, 0, 0], -deg(30));
  log(`上身质心（中间人体，髋以上约 ${r0(hatR)}）背抬 30°：往脚那头 / 抬高`, `${r0(b30[1] - y)} / ${r0(b30[2] - c[2])} mm`);
  const t = xfTip(c, 'T', st20);
  log(`上身质心 翻 ${TIP}°：往出口那边 / 抬高`, `${r0(t[0] - c[0])} / ${r0(t[2] - c[2])} mm`);
  log('全身质心（上身约占 0.68 的体重）', `背 30°：往脚 ${r0(0.678 * (b30[1] - y))} mm；翻 ${TIP}°：往出口 ${r0(0.678 * (t[0] - c[0]))} mm`);
}
// 7. 让睡眠变浅的三小步
log('窗口最后 10 分钟：背板三小步', '−9、−6、−3 分钟各抬 3.3°，每步约 1 秒，到点约 10°（Nozoe 2020 的条件是约 10°、约 3 秒，未核原文）');
log('3.3° 一步，床头端抬起', `${r0(HIP * Math.sin(deg(10 / 3)))} mm，1 秒内`);

console.log('\n项目三 · 背板分块 数表\n');
for (const [k, v] of rows) console.log(`- ${k}：${v}`);

// ───────────────────────── 画 ─────────────────────────
const FONT = `font-family="'Noto Sans CJK SC','PingFang SC','Source Han Sans SC','WenQuanYi Zen Hei',sans-serif"`;
const PAPER = '#fbfaf7';
const INK = '#222';
const MUTE = '#8a847a';
const HAIR = '#cfc8ba';
const SOFT = '#e4dfd5';
const BODY = '#d6d0c4';
const ACC = '#315b72'; // 项目三石板蓝（--slate = oklch(0.45 0.06 235)）
const ACC_L = '#c9d8e2';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const f1 = (v) => v.toFixed(1);
const T = (x, y, s, o = {}) =>
  `<text x="${f1(x)}" y="${f1(y)}" font-size="${o.size ?? 13}" fill="${o.fill ?? INK}" ${o.anchor ? `text-anchor="${o.anchor}"` : ''} ${o.bold ? 'font-weight="700"' : ''} ${o.halo ? `stroke="${PAPER}" stroke-width="4" stroke-linejoin="round" paint-order="stroke"` : ''} ${FONT}>${esc(s)}</text>`;
const L = (x1, y1, x2, y2, o = {}) =>
  `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 1}" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''} stroke-linecap="${o.cap ?? 'butt'}"/>`;
const P = (pts, o = {}) =>
  `<path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${f1(p[0])} ${f1(p[1])}`).join('')}${o.close ? 'Z' : ''}" fill="${o.fill ?? 'none'}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 1}" stroke-linejoin="round" stroke-linecap="${o.cap ?? 'round'}" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''}/>`;
const C = (x, y, r, o = {}) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="${o.fill ?? 'none'}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 1}"/>`;
function dimH(x1, x2, y, label, o = {}) {
  const c = o.stroke ?? MUTE;
  return L(x1, y, x2, y, { stroke: c, w: 0.8 }) + L(x1, y - 4, x1, y + 4, { stroke: c, w: 0.8 }) + L(x2, y - 4, x2, y + 4, { stroke: c, w: 0.8 }) +
    T((x1 + x2) / 2, y + (o.below ? 15 : -6), label, { size: 11, fill: c, anchor: 'middle', halo: true });
}
function dimV(x, y1, y2, label, o = {}) {
  const c = o.stroke ?? MUTE;
  const side = o.side ?? -1;
  return L(x, y1, x, y2, { stroke: c, w: 0.8 }) + L(x - 4, y1, x + 4, y1, { stroke: c, w: 0.8 }) + L(x - 4, y2, x + 4, y2, { stroke: c, w: 0.8 }) +
    `<text transform="translate(${f1(x + side * 6)} ${f1((y1 + y2) / 2)}) rotate(-90)" font-size="11" fill="${c}" text-anchor="middle" ${FONT}>${esc(label)}</text>`;
}
const sheet = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${PAPER}"/>${body}</svg>`;
// 符号：插销插上 = 实心点（锁住），拔出 = 空心点（这条线能转）；推杆 = 圈里一个十字；斜折线 = 颜色
const pin = (x, y, locked, o = {}) => C(x, y, o.r ?? 4.2, { fill: locked ? (o.color ?? INK) : PAPER, stroke: o.color ?? INK, w: 1.3 });
const lifterMark = (x, y, r = 6) => C(x, y, r, { stroke: INK, w: 1.1, fill: PAPER }) + L(x - r, y, x + r, y) + L(x, y - r, x, y + r);

// ── 平面：屏幕右 = Y（床头在左），屏幕下 = +X
function planView(ox, oy, s, o = {}) {
  const X = (x, y) => [ox + y * s, oy + (x + HALF) * s];
  const poly = (pts, opt) => P(pts.map(([x, y]) => X(x, y)), { close: true, ...opt });
  let g = '';
  const side = o.side ?? 0;
  // 抬起的那几块涂浅色
  if (side) {
    for (const k of ['T', side > 0 ? 'Pm' : 'Pp']) g += poly(pieces()[k], { fill: ACC_L, stroke: 'none' });
  }
  if (o.body) g += bodyPlan(X, s);
  g += poly([[-HALF, 0], [HALF, 0], [HALF, LEN], [-HALF, LEN]], { w: 1.3 });
  g += P([X(-HALF, HIP), X(HALF, HIP)], { w: 1 });
  g += P([X(-HALF, KNEE), X(HALF, KNEE)], { w: 1, dash: o.mattress ? '5 4' : null, stroke: o.mattress ? MUTE : INK });
  for (const sd of [1, -1]) {
    const piv = side === sd;
    g += P([X(-sd * B_HIP, HIP), X(sd * A_HEAD, 0)], { w: piv ? 2.6 : 1.8, stroke: ACC });
  }
  if (o.locks) {
    // 斜线上的插销（中点）、侧板对承托架的插销（侧板外缘中点）、推杆（三角板形心）
    for (const sd of [1, -1]) {
      const m = X(sd * A_HEAD / 2, yCross() / 2);
      const pivot = side === sd;
      g += pin(m[0], m[1], !pivot, { color: pivot ? ACC : INK });
      const e = X(sd * (HALF - 40), HIP / 2);
      const stays = side === 0 || side === sd;
      g += `<rect x="${f1(e[0] - 4)}" y="${f1(e[1] - 4)}" width="8" height="8" fill="${stays ? INK : PAPER}" stroke="${INK}" stroke-width="1.3"/>`;
    }
    const c = X(0, yCross() / 3);
    g += lifterMark(c[0], c[1], o.lifterR ?? 6);
  }
  return { g, X };
}
function bodyPlan(X, s) {
  // 中间人体的平面轮廓（示意）：头一个椭圆，躯干与两腿一块，两臂贴在身侧
  const top = pt('top')[1];
  const ank = pt('ankle')[1];
  const sole = pt('sole')[1];
  const half = [
    [0, 1085], [20, 1150], [30, KNEE], [25, 1600], [22, sole], [88, sole], [72, ank], [82, 1600], [115, KNEE], [150, 1150], [178, 985],
    [180, 900], [160, 800], [140, 700], [165, 620], [200, 520], [208, 450], [185, 405], [55, 388], [50, 352],
  ];
  const full = [...half, ...half.slice(1).reverse().map(([x, yy]) => [-x, yy])];
  let g = P(full.map(([x, yy]) => X(x, yy)), { close: true, fill: BODY, stroke: 'none' });
  const hc = X(0, top + 115);
  g += `<ellipse cx="${f1(hc[0])}" cy="${f1(hc[1])}" rx="${f1(115 * s)}" ry="${f1(80 * s)}" fill="${BODY}"/>`;
  for (const sd of [1, -1]) g += P([X(sd * 236, 470), X(sd * 250, 760), X(sd * 246, 1010)], { stroke: BODY, w: 70 * s, cap: 'round' });
  return g;
}

function sheetPlan() {
  const s = 0.33;
  const w = LEN * s;
  const h = W * s;
  const ox = 90;
  const oy1 = 130;
  const oy2 = oy1 + h + 110;
  let g = '';
  g += T(ox, 32, '床板分块', { size: 17, bold: true });
  g += T(ox + 92, 32, `平面 · 床宽 ${W} · 人 = 中间参照人体（身高 ${BODY_STATURES[1]}），示意`, { size: 12, fill: MUTE });
  const a = planView(ox, oy1, s, { body: true, locks: true });
  g += a.g;
  const X = a.X;
  // 构件名
  const lab = (x, y, t) => { const q = X(x, y); g += T(q[0], q[1] + 4, t, { size: 11, fill: MUTE, anchor: 'middle', halo: true }); };
  lab(-175, 95, '三角板');
  lab(-470, 470, '侧板');
  lab(470, 470, '侧板');
  lab(-450, (HIP + KNEE) / 2, '座板');
  lab(-450, (KNEE + LEN) / 2, '腿板');
  // 三个参照人体的肩高在斜线上的位置
  SH.forEach((y, i) => {
    const p = X(lineX(y, 1), y);
    g += L(p[0], p[1] - 7, p[0], p[1] + 7, { stroke: ACC, w: 1.2 });
    if (i !== 1) return;
  });
  // 尺寸
  g += dimH(X(0, 0)[0], X(0, HIP)[0], oy1 - 14, `${HIP}`);
  g += dimH(X(0, 0)[0], X(0, KNEE)[0], oy1 - 34, `${KNEE}`);
  g += dimH(X(0, 0)[0], X(0, LEN)[0], oy1 - 54, `${LEN}`);
  g += dimV(ox - 22, X(-HALF, 0)[1], X(HALF, 0)[1], `${W}`);
  g += dimV(ox - 50, X(-A_HEAD, 0)[1], X(A_HEAD, 0)[1], `${2 * A_HEAD}`);
  g += dimV(ox - 50, X(A_HEAD, 0)[1], X(HALF, 0)[1], `${HALF - A_HEAD}`);
  // 右侧：三个肩高的放大说明（数字）
  const k0 = X(lineX(SH[2], 1), SH[2]);
  const k2 = X(lineX(SH[0], 1), SH[0]);
  {
    const q = X(HALF + 75, SH[1]);
    g += T(q[0] - 20, q[1] + 4, `肩高处离中线 ${SH.map((y) => r0(lineX(y, 1))).join(' / ')}`, { size: 11, fill: ACC, halo: true });
    g += L(q[0] - 24, q[1] - 2, k0[0] + 2, k0[1] + 8, { stroke: ACC, w: 0.7 });
  }
  void k0;
  // 床垫底面
  g += T(ox, oy2 - 22, '床垫底面', { size: 17, bold: true });
  g += T(ox + 92, oy2 - 22, '同一比例 · 上面舒适层整块连续，下面支撑芯沿线切开、不去料', { size: 12, fill: MUTE });
  const b = planView(ox, oy2, s, { mattress: true });
  g += b.g;
  const Y2 = b.X;
  // 髋横线标成切缝；膝不切
  g += P([Y2(-HALF, HIP), Y2(HALF, HIP)], { w: 1.8, stroke: INK });
  // 图例
  const ly = oy2 + h + 46;
  let lx = ox;
  const item = (draw, label, wdt) => { g += draw(lx, ly) + T(lx + 18, ly + 4, label, { size: 12 }); lx += wdt; };
  item((x, y) => L(x - 6, y, x + 10, y, { stroke: ACC, w: 2.2 }), '斜折线 / 斜向切缝', 150);
  item((x, y) => L(x - 6, y, x + 10, y, { stroke: INK, w: 1.8 }), '横向折线 / 切缝', 128);
  item((x, y) => L(x - 6, y, x + 10, y, { stroke: MUTE, w: 1, dash: '5 4' }), '膝：拱起，不切', 128);
  item((x, y) => pin(x + 2, y, true), '斜线上的插销', 112);
  item((x, y) => `<rect x="${x - 2}" y="${y - 4}" width="8" height="8" fill="${INK}" stroke="${INK}" stroke-width="1.3"/>`, '侧板对托架的插销', 140);
  item((x, y) => lifterMark(x + 2, y), '推杆', 70);
  item((x, y) => L(x + 2, y - 7, x + 2, y + 7, { stroke: ACC, w: 1.2 }), '三个参照人体的肩高', 150);
  const Wd = ox + w + 60;
  const Hd = ly + 30;
  return { W: Math.max(Wd, lx + 20), H: Hd, svg: '' , body: g };
}

// ── 过肩剖面（垂直于背板，从脚那头看）：屏幕右 = −X（从脚看过去 +X 在左），屏幕上 = Z
const YS = SH_MID;
function endSection(ox, oy, s, st, o = {}) {
  const V = (p) => [ox - p[0] * s, oy - p[2] * s];
  const n = [0, 1, 0];
  let g = '';
  const PC = pieces();
  const parts = ['Pm', 'T', 'Pp'];
  const segs = {};
  for (const k of parts) {
    const deck = cut(lift(PC[k], 0).map((p) => xfTip(p, k, st)), n, YS);
    const top = cut(lift(PC[k], T_MAT).map((p) => xfTip(p, k, st)), n, YS);
    const mid = cut(lift(PC[k], T_MAT - C_LAYER).map((p) => xfTip(p, k, st)), n, YS);
    segs[k] = { deck, top, mid, moving: st.tip && moving(k, st.side) };
  }
  // 托架
  g += L(...V([-HALF - 20, 0, -60]), ...V([HALF + 20, 0, -60]), { stroke: MUTE, w: 1 });
  // 推杆（在剖面后面，三角板形心处）
  {
    const c = xfTip([0, yCross() / 3, 0], 'T', st);
    const a = V([0, 0, -60]);
    const b = V([c[0], 0, c[2] - 6]);
    g += L(a[0], a[1], b[0], b[1], { stroke: MUTE, w: 3, cap: 'round' }) + C(b[0], b[1], 3.5, { fill: PAPER, stroke: MUTE, w: 1.2 });
  }
  // 床垫：支撑芯（每块一段四边形）+ 连续层
  for (const k of parts) {
    const { deck, top, mid, moving: mv } = segs[k];
    if (!deck) continue;
    const order = (sg) => (sg[0][0] < sg[1][0] ? sg : [sg[1], sg[0]]);
    const d = order(deck);
    const m = order(mid);
    g += P([V(d[0]), V(d[1]), V(m[1]), V(m[0])], { close: true, fill: mv ? ACC_L : SOFT, stroke: INK, w: 0.9 });
    void top;
  }
  // 连续层：按 X 排序把各块的 mid、top 串起来
  const tops = [];
  const mids = [];
  for (const k of ['Pp', 'T', 'Pm']) {
    const { top, mid } = segs[k];
    const ord = (sg) => (sg[0][0] > sg[1][0] ? sg : [sg[1], sg[0]]); // X 从大到小 = 屏幕从左到右
    tops.push(...ord(top));
    mids.push(...ord(mid));
  }
  g += P([...tops.map(V), ...mids.reverse().map(V)], { close: true, fill: PAPER, stroke: INK, w: 0.9 });
  // 床板（粗线）
  for (const k of parts) {
    const { deck, moving: mv } = segs[k];
    g += P([V(deck[0]), V(deck[1])], { w: 3.2, stroke: mv ? ACC : INK, cap: 'butt' });
  }
  // 人（肩的横剖面，示意：跟着三角板转）
  {
    const c0 = [0, YS, T_MAT + 100];
    const c = xfTip(c0, 'T', st);
    const e = xfTip([1, YS, T_MAT + 100], 'T', st);
    const ang = Math.atan2(e[2] - c[2], e[0] - c[0]);
    const cc = V(c);
    g += `<ellipse cx="${f1(cc[0])}" cy="${f1(cc[1])}" rx="${f1(shMid * s)}" ry="${f1(100 * s)}" transform="rotate(${f1(ang * 180 / Math.PI)} ${f1(cc[0])} ${f1(cc[1])})" fill="${BODY}" stroke="none"/>`;
  }
  // 两条斜线与剖面的交点：转轴在床垫顶面
  for (const sd of [1, -1]) {
    const x = lineX(YS, sd);
    const k = sd > 0 ? 'Pp' : 'Pm';
    const p = xfTip([x, YS, T_MAT], k, st);
    const pivot = st.tip && st.side === sd;
    const q = V(p);
    g += pin(q[0], q[1], !pivot, { color: pivot ? ACC : INK, r: 4 });
  }
  // 侧板对托架的插销（画在托架上，不随板动）
  for (const sd of [1, -1]) {
    const q = V([sd * (HALF - 40), YS, -60]);
    const stays = !st.tip || st.side === sd;
    g += `<rect x="${f1(q[0] - 4)}" y="${f1(q[1] - 13)}" width="8" height="8" fill="${stays ? INK : PAPER}" stroke="${INK}" stroke-width="1.3"/>`;
  }
  if (o.exit && st.tip) {
    const ex = V([st.side * (HALF + 60), 0, 0]);
    const dir = st.side > 0 ? -1 : 1; // +X 在屏幕左
    g += P([[ex[0], ex[1] + 18], [ex[0] + dir * 26, ex[1] + 18]], { w: 1.4 }) + P([[ex[0] + dir * 26, ex[1] + 18], [ex[0] + dir * 19, ex[1] + 14], [ex[0] + dir * 19, ex[1] + 22]], { close: true, fill: INK, w: 1 });
    g += T(ex[0] + dir * 13, ex[1] + 36, '出口', { size: 11, anchor: 'middle' });
  }
  return { g, V };
}

function sheetTip() {
  const cols = [
    { st: { tip: 0, side: 0 }, name: '平' },
    { st: { tip: 20, side: 1 }, name: '向一侧翻 20°' },
    { st: { tip: 20, side: -1 }, name: '向另一侧翻 20°' },
  ];
  const sp = 0.115;
  const se = 0.27;
  const cw = 420;
  const ox0 = 60;
  let g = '';
  g += T(ox0, 36, '往哪边翻', { size: 17, bold: true });
  g += T(ox0 + 76, 36, '上：平面，涂色 = 抬起的几块 · 下：过肩的剖面，垂直于背板、从脚那头看', { size: 12, fill: MUTE });
  cols.forEach((c, i) => {
    const ox = ox0 + i * cw;
    g += T(ox, 74, c.name, { size: 14, bold: true });
    // 平面（只画背板那一段 + 一截座板）
    const pv = planView(ox + 40, 112, sp, { side: c.st.side, locks: true, lifterR: 4 });
    g += pv.g;
    if (c.st.tip) {
      // 平面上的出口：+X 在屏幕下方
      const e = pv.X(c.st.side * (HALF + 30), HIP / 2);
      const d = c.st.side > 0 ? 1 : -1;
      g += P([[e[0], e[1] - d * 4], [e[0], e[1] + d * 16]], { w: 1.4 }) + P([[e[0], e[1] + d * 16], [e[0] - 4, e[1] + d * 9], [e[0] + 4, e[1] + d * 9]], { close: true, fill: INK, w: 1 });
      g += T(e[0] + 10, e[1] + d * 12 + 4, '出口', { size: 11 });
    }
    const ex = endSection(ox + 190, 440, se, c.st, { exit: true });
    g += ex.g;
    if (c.st.tip) {
      // 转角数字（剖面里看到的角）
      const a = (Math.atan(Math.tan(deg(c.st.tip)) * Math.cos(Math.atan(A_HEAD / HIP))) * 180) / Math.PI;
      const p = ex.V([c.st.side * -560, YS, 600]);
      g += T(p[0], p[1], `${a.toFixed(0)}°`, { size: 13, fill: ACC, anchor: 'middle' });
    }
  });
  // 图例
  const ly = 512;
  let lx = ox0;
  const item = (draw, label, wdt) => { g += draw(lx, ly) + T(lx + 16, ly + 4, label, { size: 12 }); lx += wdt; };
  item((x, y) => pin(x + 3, y, true), '插上（锁住）', 104);
  item((x, y) => pin(x + 3, y, false, { color: ACC }), '拔出（绕这条斜线转，转轴在床垫顶面）', 270);
  item((x, y) => `<rect x="${x - 1}" y="${y - 4}" width="8" height="8" fill="${INK}" stroke="${INK}" stroke-width="1.3"/><rect x="${x + 11}" y="${y - 4}" width="8" height="8" fill="${PAPER}" stroke="${INK}" stroke-width="1.3"/>`, '', 24);
  item(() => '', '侧板对托架：插上 / 拔出', 196);
  item((x, y) => L(x - 4, y, x + 10, y, { stroke: MUTE, w: 3, cap: 'round' }), '推杆（一根，两边共用）', 190);
  item((x, y) => `<ellipse cx="${x + 4}" cy="${y}" rx="9" ry="5" fill="${BODY}"/>`, '肩（示意，按跟着板转画）', 200);
  return { W: ox0 + 3 * cw, H: ly + 28, body: g };
}

// ── 侧面剖面（X=0，从出口那边看）：屏幕右 = Y，屏幕上 = Z
function sideSection(ox, oy, s, st, o = {}) {
  const V = (p) => [ox + p[1] * s, oy - p[2] * s];
  const n = [1, 0, 0];
  let g = '';
  // 床头板与床脚（同站上的画法，简化）
  g += P([V([0, -100, -230]), V([0, -100, BED.headboardTop - 230]), V([0, 0, BED.headboardTop - 230]), V([0, 0, -230])], { w: 0.9, stroke: MUTE, close: true });
  g += L(...V([0, -160, -230]), ...V([0, LEN + 120, -230]), { stroke: MUTE, w: 0.9 });
  g += P([V([0, 0, -100]), V([0, LEN, -100]), V([0, LEN, 0]), V([0, 0, 0])], { close: true, stroke: MUTE, w: 0.9 });
  for (const y0 of [80, LEN - 160]) g += P([V([0, y0, -230]), V([0, y0, -100]), V([0, y0 + 80, -100]), V([0, y0 + 80, -230])], { close: true, stroke: MUTE, w: 0.9 });
  // 背板各块、座板
  const draw = (k, poly) => {
    const deck = cut(lift(poly, 0).map((p) => xf(p, k, st)), n, 0);
    const top = cut(lift(poly, T_MAT).map((p) => xf(p, k, st)), n, 0);
    return { deck, top };
  };
  const PC = pieces();
  const back = draw('T', PC.T);
  const backB = PC.B ? draw('B', PC.B) : null;
  const seat = draw('seat', PC.seat);
  // 腿段：膝点（座板的膝那头）到床尾
  const kneeDeck = xf([0, KNEE, 0], 'seat', st);
  const kneeTop = xf([0, KNEE, T_MAT], 'seat', st);
  const foot = [0, LEN, 0];
  const legDir = norm(sub(foot, kneeDeck));
  const legN = norm(cross([1, 0, 0], legDir)); // 腿段的法向（朝上）
  const footTop = add(foot, mul(legN[2] > 0 ? legN : mul(legN, -1), T_MAT));
  const quad = (d, t, fill) => {
    const ord = (sg) => (sg[0][1] < sg[1][1] ? sg : [sg[1], sg[0]]);
    const a = ord(d);
    const b = ord(t);
    return P([V(a[0]), V(a[1]), V(b[1]), V(b[0])], { close: true, fill, stroke: INK, w: 0.9 });
  };
  const mv = st.tip ? ACC_L : SOFT;
  g += quad(back.deck, back.top, mv);
  if (backB) g += quad(backB.deck, backB.top, SOFT);
  g += quad(seat.deck, seat.top, SOFT);
  g += P([V(kneeDeck), V(foot), V(footTop), V(kneeTop)], { close: true, fill: SOFT, stroke: INK, w: 0.9 });
  // 床板粗线
  g += P([V(back.deck[0]), V(back.deck[1])], { w: 2.6, stroke: st.tip ? ACC : INK, cap: 'butt' });
  if (backB) g += P([V(backB.deck[0]), V(backB.deck[1])], { w: 2.6, cap: 'butt' });
  g += P([V(seat.deck[0]), V(seat.deck[1])], { w: 2.6, cap: 'butt' });
  g += P([V(kneeDeck), V(foot)], { w: 2.6, cap: 'butt' });
  // 人（同站上 BedArt 的画法：头一个圆，躯干、腿两条粗线，示意）
  if (o.body !== false) {
    const OFF = 85;
    const at = (y, piece) => xf([0, y, T_MAT + OFF], piece, st);
    const hip = at(HIP, B_HIP ? 'B' : 'T');
    const sh = at(SH_MID, 'T');
    const hd = xf([0, HIP - 705, T_MAT + OFF + 10], 'T', st);
    const kn = xf([0, KNEE, T_MAT + OFF], 'seat', st);
    const an = add(footTop, mul(sub(kneeTop, footTop), (LEN - pt('ankle')[1]) / (LEN - KNEE)));
    const anB = add(an, mul(legN[2] > 0 ? legN : mul(legN, -1), OFF));
    g += P([V(hip), V(sh)], { stroke: BODY, w: 150 * s, cap: 'round' });
    g += P([V(hip), V(kn), V(anB)], { stroke: BODY, w: 110 * s, cap: 'round' });
    g += C(...V(hd), 95 * s, { fill: BODY, stroke: 'none' });
  }
  // 髋、膝两处转轴
  g += C(...V(xf([0, HIP, Z_HIP], 'T', { ...st, back: 0 })), 2.6, { fill: INK, stroke: 'none' });
  return { g, V };
}

function sheetGetup() {
  let g = '';
  const ox0 = 60;
  // 上排：到点前十分钟，背板三小步
  g += T(ox0, 36, '到点前十分钟', { size: 17, bold: true });
  g += T(ox0 + 128, 36, '让睡眠变浅（假设）：每一步短促，约 1 秒；不来回晃', { size: 12, fill: MUTE });
  const steps = [
    { t: -9, back: 10 / 3 },
    { t: -6, back: 20 / 3 },
    { t: -3, back: 10 },
  ];
  const s1 = 0.1;
  const axisY = 170;
  const tx = (m) => ox0 + 60 + (m + 10) * 96;
  g += L(tx(-10), axisY, tx(0) + 30, axisY, { stroke: MUTE, w: 0.9 });
  for (let m = -10; m <= 0; m++) g += L(tx(m), axisY, tx(m), axisY + (m % 3 === 0 || m === -10 ? 6 : 3), { stroke: MUTE, w: 0.9 });
  for (const m of [-10, -9, -6, -3, 0]) g += T(tx(m), axisY + 20, m === 0 ? '到点' : `${m} 分`, { size: 11, fill: MUTE, anchor: 'middle' });
  for (const sp of steps) {
    const sv = sideSection(tx(sp.t) + 14, axisY - 30, s1, { back: sp.back, knee: 0, tip: 0, side: 0 });
    g += sv.g;
    g += L(tx(sp.t), axisY - 6, tx(sp.t), axisY, { stroke: ACC, w: 1.6 });
    g += T(tx(sp.t) + 60, axisY - 100, `${sp.back.toFixed(sp.back % 1 ? 1 : 0)}°`, { size: 12, fill: ACC, anchor: 'middle' });
  }
  // 下排：起身
  const oy = 270;
  g += T(ox0, oy, '起身', { size: 17, bold: true });
  g += T(ox0 + 48, oy, '人醒后按床边的键才开始 · 上：侧面剖面（沿中线） · 下：过肩剖面（垂直于背板，从脚那头看）', { size: 12, fill: MUTE });
  const cols = [
    { st: { back: 10, knee: 0, tip: 0, side: 0 }, name: '0', note: '背 10°（到点时已在）' },
    { st: { back: 10, knee: 10, tip: 0, side: 0 }, name: '1', note: '腿 10°' },
    { st: { back: 30, knee: 10, tip: 0, side: 0 }, name: '2', note: '背 30°' },
    { st: { back: 30, knee: 10, tip: 20, side: 1 }, name: '3', note: '往出口那边翻 20°' },
  ];
  const cw = 330;
  cols.forEach((c, i) => {
    const ox = ox0 + i * cw;
    g += T(ox, oy + 40, c.name, { size: 22, bold: true, fill: INK });
    g += T(ox + 22, oy + 38, c.note, { size: 13 });
    const sv = sideSection(ox + 30, oy + 200, 0.135, c.st);
    g += sv.g;
    const ev = endSection(ox + 150, oy + 410, 0.2, c.st, { exit: true });
    g += ev.g;
    if (i < cols.length - 1) g += P([[ox + cw - 22, oy + 130], [ox + cw - 8, oy + 130]], { w: 1.2 }) + P([[ox + cw - 8, oy + 130], [ox + cw - 14, oy + 126], [ox + cw - 14, oy + 134]], { close: true, fill: INK });
  });
  g += T(ox0, oy + 480, '之后人自己做：两腿从出口那边放下床，用靠出口那侧的手肘和手把身体撑起来坐到床边。离床后背板慢慢放平。', { size: 12, fill: MUTE });
  return { W: ox0 + 4 * cw, H: oy + 500, body: g };
}

// ── 髋线上的错台：斜线从哪儿出发，两种对比（12-04 作者问：侧板抬起时和座板之间会不会剪切床垫）
function hipStep(x, st) {
  // 背板这一侧、紧贴髋线的床垫顶面，翻身后比座板顶面高多少
  const y = HIP - 0.5;
  if (!(x < lineX(y, st.side) * 1)) return 0;
  return xfTip([x, y, T_MAT], 'T', st)[2] - T_MAT;
}
function rollOf(h, y, st) {
  const l = (x) => (x < lineX(y, st.side) ? xfTip([x, y, T_MAT], 'T', st)[2] - T_MAT : 0);
  return (Math.atan((l(-h) - l(h)) / (2 * h)) * 180) / Math.PI;
}
function sheetShear() {
  const keep = B_HIP;
  const st = { tip: 20, side: 1 };
  const cols = [
    { b: 0, name: '第一版：两条斜线从髋的中点出发' },
    { b: 180, name: '改：两条斜线从骨盆外缘出发，在下背交叉' },
  ];
  const cw = 560;
  const ox0 = 60;
  let g = '';
  g += T(ox0, 34, '翻身时髋线上的错台', { size: 17, bold: true });
  g += T(ox0 + 162, 34, '往出口那边翻 20° · 上：平面，粗黑线 = 背板和座板错开的那一段 · 下：沿髋线的剖面，从脚那头看', { size: 12, fill: MUTE });
  cols.forEach((c, i) => {
    B_HIP = c.b;
    const ox = ox0 + i * cw;
    g += T(ox, 72, c.name, { size: 14, bold: true });
    // 平面（只画到膝）
    const sp = 0.22;
    const pv = planView(ox + 20, 92, sp, { side: 1, body: true });
    g += pv.g;
    // 错台那一段
    const xs = [];
    for (let x = -HALF; x <= HALF; x += 5) if (hipStep(x, st) > 0.5) xs.push(x);
    if (xs.length) {
      const a = pv.X(xs[0], HIP);
      const b = pv.X(xs[xs.length - 1], HIP);
      g += P([a, b], { w: 4.5, stroke: INK, cap: 'butt' });
    }
    // 出口
    const e = pv.X(HALF + 30, HIP / 2);
    g += P([[e[0], e[1] - 4], [e[0], e[1] + 16]], { w: 1.4 }) + P([[e[0], e[1] + 16], [e[0] - 4, e[1] + 9], [e[0] + 4, e[1] + 9]], { close: true, fill: INK, w: 1 });
    g += T(e[0] + 10, e[1] + 16, '出口', { size: 11 });
    // 沿髋线的剖面（从脚那头看：+X 在屏幕左）
    const se = 0.36;
    const cx = ox + 20 + (LEN * sp) / 2;
    const oy = 92 + W * sp + 210;
    const V = (x, z) => [cx - x * se, oy - z * se];
    const top = [];
    for (let x = -HALF; x <= HALF; x += 5) top.push(V(x, T_MAT + hipStep(x, st)));
    // 错开的那一块
    g += P([...top, V(HALF, T_MAT), V(-HALF, T_MAT)], { close: true, fill: ACC_L, stroke: 'none' });
    g += P(top, { w: 1.6, stroke: ACC });
    g += P([V(-HALF, 0), V(HALF, 0), V(HALF, T_MAT), V(-HALF, T_MAT)], { close: true, w: 1, fill: SOFT });
    // 骨盆横剖面（示意）
    const pc = V(0, T_MAT + 105);
    g += `<ellipse cx="${f1(pc[0])}" cy="${f1(pc[1])}" rx="${f1(180 * se)}" ry="${f1(105 * se)}" fill="${BODY}" opacity="0.92"/>`;
    // 读数
    for (const x of [-180, -HALF]) {
      const h = hipStep(x, st);
      const q = V(x, T_MAT + h);
      g += L(q[0], q[1], q[0], V(x, T_MAT)[1], { stroke: INK, w: 0.8 });
      g += T(q[0] + 4, q[1] - 6, `${r0(h)}`, { size: 12, fill: INK, halo: true });
    }
    g += T(V(-180, 0)[0], V(0, -40)[1], '远侧髋', { size: 11, fill: MUTE, anchor: 'middle' });
    g += T(V(-HALF, 0)[0], V(0, -40)[1], '远侧床边', { size: 11, fill: MUTE, anchor: 'middle' });
    g += T(V(HALF, 0)[0], V(0, -40)[1], '出口', { size: 11, fill: MUTE, anchor: 'middle' });
    // 人转多少
    const rr = (v) => `${Math.abs(v).toFixed(0)}°`;
    g += T(ox, oy + 70, `肩 ${rr(rollOf(210, SH_MID, st))} · 腰 ${rr(rollOf(140, 700, st))} · 骨盆 ${rr(rollOf(180, HIP, st))}（人跟着板转的估算）`, { size: 12 });
  });
  B_HIP = keep;
  return { W: ox0 + 2 * cw, H: 92 + W * 0.22 + 310, body: g };
}

// ── 轴测：给作者看「怎么转」的说明图（12-05 作者：没看懂新方案怎么转能避免剪切，要一张立体的图）。
//   平行投影、平涂；床板和床垫按块画（示意：真床垫上面那层是连续的）。不上站，出图原则里的「只出平面」管的是站上和文档用的图。
function bodyPolys() {
  // 与 bodyPlan 同一个轮廓，改成多边形（平面坐标），好按板裁开
  const top = pt('top')[1];
  const ank = pt('ankle')[1];
  const sole = pt('sole')[1];
  const half = [
    [0, 1085], [20, 1150], [30, KNEE], [25, 1600], [22, sole], [88, sole], [72, ank], [82, 1600], [115, KNEE], [150, 1150], [178, 985],
    [180, 900], [160, 800], [140, 700], [165, 620], [200, 520], [208, 450], [185, 405], [55, 388], [50, 352],
  ];
  const out = [[...half, ...half.slice(1).reverse().map(([x, yy]) => [-x, yy])]];
  const head = [];
  for (let i = 0; i < 36; i++) { const a = (i / 36) * 2 * Math.PI; head.push([115 * Math.cos(a), top + 115 + 80 * Math.sin(a)]); }
  out.push(head);
  for (const sd of [1, -1]) {
    // 手臂：折线加宽 70 成一条带
    const line = [[sd * 236, 470], [sd * 250, 760], [sd * 246, 1010]];
    const l = [];
    const r = [];
    line.forEach((p, i) => {
      const a = line[Math.max(0, i - 1)];
      const b = line[Math.min(line.length - 1, i + 1)];
      const t = [b[0] - a[0], b[1] - a[1]];
      const n = Math.hypot(...t);
      const nx = -t[1] / n * 35;
      const ny = t[0] / n * 35;
      l.push([p[0] + nx, p[1] + ny]);
      r.push([p[0] - nx, p[1] - ny]);
    });
    out.push([...l, ...r.reverse()]);
  }
  return out;
}
/** 凸多边形 clip（逆时针或顺时针都行）裁 subject */
function clipPoly(subject, clip) {
  let area = 0;
  for (let i = 0; i < clip.length; i++) { const a = clip[i]; const b = clip[(i + 1) % clip.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const sg = Math.sign(area);
  let out = subject;
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i];
    const b = clip[(i + 1) % clip.length];
    const side = (p) => sg * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
    const inp = out;
    out = [];
    for (let j = 0; j < inp.length; j++) {
      const p = inp[j];
      const q = inp[(j + 1) % inp.length];
      const sp = side(p);
      const sq = side(q);
      if (sp >= 0) out.push(p);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
  }
  return out;
}
/** 轴测相机：c = 从场景指向相机的方向；Z 朝上 */
const camera = (c) => { const cv = norm(c); const R = norm(cross(mul(cv, -1), [0, 0, 1])); const U = cross(R, mul(cv, -1)); return { cv, pr: (p) => [dot(p, R), -dot(p, U)] }; };
/** 把一组 3D 点按相机放进屏幕上的框里 */
function fit(pts, x, y, w, h, pr) {
  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
  for (const p of pts) { const q = pr(p); minX = Math.min(minX, q[0]); maxX = Math.max(maxX, q[0]); minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]); }
  const s = Math.min(w / (maxX - minX), h / (maxY - minY));
  const ox = x + (w - (maxX - minX) * s) / 2 - minX * s;
  const oy = y + (h - (maxY - minY) * s) / 2 - minY * s;
  return { s, S: (p) => { const q = pr(p); return [ox + q[0] * s, oy + q[1] * s]; } };
}
function sheetAxo() {
  const keep = B_HIP;
  const st = { tip: 20, side: 1 };
  const CAM1 = camera([0.8, 0.9, 1.6]); // 整张床：从出口那边、脚那头、偏上方看
  const CAM2 = camera([0.35, 1.2, 1.0]); // 髋那一段：从脚那头、稍偏出口那边看，髋线差不多横着
  const cols = [
    { b: 0, name: '第一版', sub: '两条斜线从髋的中点出发' },
    { b: 180, name: '改', sub: '两条斜线从骨盆外缘出发，在下背交叉' },
  ];
  const cw = 680;
  const ox0 = 50;
  const mv = (k) => moving(k, st.side);
  const W3 = (p, k, z) => xfTip([p[0], p[1], z], k, st);
  const avg = (ps) => mul(ps.reduce((a, b) => add(a, b), [0, 0, 0]), 1 / ps.length);
  const arrowHead = (pE, pD, color, k = 7) => {
    const ang = Math.atan2(pE[1] - pD[1], pE[0] - pD[0]);
    const hd = (t) => [pE[0] + k * Math.cos(ang + t), pE[1] + k * Math.sin(ang + t)];
    return P([hd(Math.PI - 0.45), pE, hd(Math.PI + 0.45)], { close: true, fill: color, stroke: color, w: 1 });
  };
  function blocksOf(cv) {
    const bl = Object.entries(pieces()).map(([k, poly]) => ({ k, poly }));
    bl.push({ k: 'leg', poly: [[-HALF, KNEE], [HALF, KNEE], [HALF, LEN], [-HALF, LEN]] });
    const depth = (b) => dot(avg(b.poly.map((p) => W3(p, b.k, T_MAT))), cv);
    return bl.sort((a, b) => depth(a) - depth(b));
  }
  /** 一张床：块按远近画；每块 = 外沿的侧面 + 错台面 + 顶面 + 板上的人 + 顶面轮廓 */
  function scene(S, cam, o = {}) {
    const { cv } = cam;
    let g = '';
    const body = o.body ?? bodyPolys();
    for (const bl of blocksOf(cv)) {
      const n = bl.poly.length;
      const top = bl.poly.map((p) => W3(p, bl.k, T_MAT));
      const bot = bl.poly.map((p) => W3(p, bl.k, 0));
      const cen = avg([...top, ...bot]);
      for (let i = 0; i < n; i++) {
        const a = bl.poly[i];
        const b = bl.poly[(i + 1) % n];
        const outer = (Math.abs(a[0]) === HALF && a[0] === b[0]) || (a[1] === 0 && b[1] === 0) || (a[1] === LEN && b[1] === LEN);
        const step = mv(bl.k) && a[1] === HIP && b[1] === HIP;
        if (!outer && !step) continue;
        const quad = [top[i], top[(i + 1) % n], bot[(i + 1) % n], bot[i]];
        const nrm = cross(sub(quad[1], quad[0]), sub(quad[3], quad[0]));
        const outN = dot(nrm, sub(avg(quad), cen)) > 0 ? nrm : mul(nrm, -1);
        if (dot(outN, cv) <= 0) continue;
        g += P(quad.map(S), { close: true, fill: step ? INK : SOFT, stroke: INK, w: 0.8 });
      }
      g += P(top.map(S), { close: true, fill: mv(bl.k) ? ACC_L : '#ffffff', stroke: 'none' });
      for (const bp of body) {
        const cl = clipPoly(bp, bl.poly);
        if (cl.length > 2) g += `<g opacity="0.62">${P(cl.map((p) => S(W3(p, bl.k, T_MAT))), { close: true, fill: BODY, stroke: BODY, w: 0.5 })}</g>`;
      }
      g += P(top.map(S), { close: true, stroke: INK, w: o.w ?? 1 });
    }
    // 放平时的位置：一起转的那几块的外沿
    g += P([[-B_HIP, HIP], [-HALF, HIP], [-HALF, 0], [A_HEAD, 0]].map(([x, y]) => S([x, y, T_MAT])), { stroke: MUTE, w: 1, dash: '4 3' });
    // 转轴（不动）
    const a0 = [-B_HIP, HIP, T_MAT];
    const a1 = [A_HEAD, 0, T_MAT];
    const u = norm(sub(a1, a0));
    g += P([S(sub(a0, mul(u, 260))), S(a0)], { stroke: ACC, w: 1, dash: '10 3 2 3' });
    g += P([S(a1), S(add(a1, mul(u, 330)))], { stroke: ACC, w: 1, dash: '10 3 2 3' });
    g += P([S(a0), S(a1)], { stroke: ACC, w: o.axisW ?? 3.2 });
    return { g, a0, a1, u };
  }

  let g = '';
  g += T(ox0, 34, '往出口那边翻 20°：哪几块一起转，错台落在哪', { size: 17, bold: true });
  g += T(ox0, 58, '浅蓝 = 绕蓝线一起转的几块 · 白 = 不动 · 黑 = 错台（床垫在这里被上下剪开）· 虚线 = 放平时的位置 · 数字 = 错台高 mm · 床垫按块画、人跟着板转，都是示意', { size: 12, fill: MUTE });
  g += T(ox0, 80, '一起转的几块和不动的几块，分界落在蓝线上就不错开，不在蓝线上就错开。', { size: 13 });
  const y1 = 112; // 上排：整张床
  const h1 = 560;
  const y2 = y1 + h1 + 40; // 下排：髋那一段放大
  const h2 = 400;
  cols.forEach((c, ci) => {
    B_HIP = c.b;
    const x0 = ox0 + ci * cw;
    g += T(x0, y1 + 4, c.name, { size: 15, bold: true });
    g += T(x0 + (ci ? 26 : 50), y1 + 4, c.sub, { size: 12, fill: MUTE });
    // ── 整张床
    const all = [];
    for (const b of blocksOf(CAM1.cv)) for (const p of b.poly) for (const z of [0, T_MAT]) all.push(W3(p, b.k, z));
    const F = fit(all, x0 + 10, y1 + 24, cw - 70, h1 - 30, CAM1.pr);
    const sc = scene(F.S, CAM1);
    g += sc.g;
    // 转向：绕轴一圈的小箭头，放在床头外面的轴线上
    {
      const c0 = add(sc.a1, mul(sc.u, 230));
      const e1 = norm(cross(sc.u, [0, 0, 1]));
      const e2 = cross(sc.u, e1);
      const sg = tipSign(st.side);
      const arc = [];
      for (let i = 0; i <= 48; i++) {
        const th = sg * (-0.4 + (i / 48) * 4.9);
        arc.push(F.S(add(c0, add(mul(e1, 95 * Math.cos(th)), mul(e2, 95 * Math.sin(th))))));
      }
      g += P(arc, { stroke: ACC, w: 1.5 }) + arrowHead(arc[arc.length - 1], arc[arc.length - 4], ACC);
      const lb = F.S(add(sc.a1, mul(sc.u, 330)));
      g += T(lb[0] - 4, lb[1] - 8, '转轴', { size: 12, fill: ACC, anchor: 'end', halo: true });
    }
    // 一起转 / 不动
    {
      const pm = F.S(W3([-430, 380], 'Pm', T_MAT));
      g += T(pm[0], pm[1], '一起转', { size: 12, anchor: 'middle', halo: true });
      const pp = F.S([420, 420, T_MAT]);
      g += T(pp[0], pp[1], '不动', { size: 12, anchor: 'middle', halo: true });
      if (c.b) {
        const bq = F.S([0, 870, T_MAT]);
        const bt = F.S([300, 1180, T_MAT]);
        g += L(bq[0], bq[1], bt[0], bt[1], { stroke: INK, w: 0.7 });
        g += T(bt[0], bt[1] + 14, '骨盆下这块不动', { size: 12, anchor: 'middle', halo: true });
      }
    }
    // 出口
    {
      const e = F.S([HALF + 90, 1500, 0]);
      const e2 = F.S([HALF + 330, 1500, 0]);
      g += P([e, e2], { w: 1.4 }) + arrowHead(e2, e, INK);
      g += T(e2[0] - 6, e2[1] + 18, '出口', { size: 12, anchor: 'middle' });
    }
    // ── 髋那一段放大
    const fw = cw - 70;
    const fx = x0 + 10;
    const fy = y2 + 24;
    const box = [];
    for (const [x, y] of [[-660, HIP - 300], [420, HIP - 300], [420, HIP + 170], [-660, HIP + 170]]) for (const z of [T_MAT, T_MAT + 210]) box.push([x, y, z]);
    const G = fit(box, fx, fy, fw, h2 - 70, CAM2.pr);
    const cid = `axoclip${ci}`;
    g += `<defs><clipPath id="${cid}"><rect x="${fx}" y="${fy}" width="${fw}" height="${h2 - 70}"/></clipPath></defs>`;
    // 放大图里人只画骨盆那一块（离中线 ±180，跨在髋线上，示意）
    const PELVIS = [[-180, HIP - 95], [180, HIP - 95], [180, HIP + 95], [-180, HIP + 95]];
    g += `<g clip-path="url(#${cid})">${scene(G.S, CAM2, { w: 1.2, axisW: 4, body: [PELVIS] }).g}`;
    {
      const q = G.S([0, HIP + 60, T_MAT]);
      g += T(q[0], q[1] + 4, '骨盆', { size: 12, anchor: 'middle', halo: true });
    }
    g += '</g>';
    g += `<rect x="${fx}" y="${fy}" width="${fw}" height="${h2 - 70}" fill="none" stroke="${HAIR}" stroke-width="1"/>`;
    g += T(x0, y2 + 12, '髋那一段放大，从脚那头看', { size: 12, fill: MUTE });
    // 读数：从髋线上那一点往下引到框外，标错台高
    const marks = c.b ? [[-180, '远侧骨盆外缘'], [-250, '远侧的手'], [-HALF, '远侧床边']] : [[0, '髋的中点'], [-180, '远侧骨盆外缘'], [-250, '远侧的手'], [-HALF, '远侧床边']];
    marks.forEach(([x, name], i) => {
      const h = hipStep(x, st);
      const q0 = G.S([x, HIP, T_MAT]);
      const ly = fy + h2 - 70 + 18 + (x === -250 ? 34 : 0);
      g += L(q0[0], q0[1], q0[0], ly - 2, { stroke: INK, w: 0.7, dash: '2 2' });
      g += C(q0[0], q0[1], 2.2, { fill: INK, stroke: INK });
      g += T(q0[0], ly + 12, `${r0(h)}`, { size: 13, anchor: 'middle', bold: true, halo: true });
      g += T(q0[0], ly + 26, name, { size: 11, anchor: 'middle', fill: MUTE, halo: true });
      void i;
    });
  });
  B_HIP = keep;
  return { W: ox0 + 2 * cw, H: y2 + h2 + 40, body: g };
}

// ── 远侧床边的长度：硬板为什么不能让错台一点点归零（12-05 作者问：座板和腿横向切开，能不能把抬起传下去、慢慢归零）
//   侧立面，沿 X 看（不计横向那十几毫米），方案 = 斜线从骨盆外缘出发
function sheetEdge() {
  const keep = B_HIP;
  B_HIP = 180;
  const s = 0.42;
  const Y0 = 380;
  const Y1 = 1700;
  const pw = (Y1 - Y0) * s + 40;
  const ox0 = 50;
  const oy = 420;
  const states = [
    { st: { back: 0, knee: 0, tip: 0, side: 1 }, name: '放平' },
    { st: { back: 0, knee: 0, tip: 20, side: 1 }, name: '背放平时翻 20°（前一张轴测图就是这个）' },
    { st: { back: 30, knee: 10, tip: 20, side: 1 }, name: '实际起身：背 30°、腿 10° 以后再翻 20°' },
  ];
  const X = -HALF;
  let g = '';
  g += T(ox0, 34, '远侧床边：硬板为什么不能让错台一点点归零', { size: 17, bold: true });
  g += T(ox0, 58, '从远侧看床边（侧立面）· 蓝 = 跟着翻的背板外沿 · 黑 = 错台 · 虚线 = 髋角到膝角的直线 · 方案 = 斜线从骨盆外缘出发', { size: 12, fill: MUTE });
  states.forEach((c, i) => {
    const st = c.st;
    const ox = ox0 + i * pw;
    const V = (p) => [ox + (p[1] - Y0) * s, oy - p[2] * s];
    g += T(ox, 100, `${['①', '②', '③'][i]} ${c.name}`, { size: 13, bold: true });
    // 地与床架（示意）
    g += L(...V([X, Y0, -230]), ...V([X, Y1, -230]), { stroke: MUTE, w: 0.9 });
    g += P([V([X, Y0, -100]), V([X, Y1, -100]), V([X, Y1, 0]), V([X, Y0, 0])], { close: true, stroke: MUTE, w: 0.9 });
    // 背板外沿（跟着翻）、座板外沿、腿段外沿：床垫顶面那条线
    const backTop = [];
    for (let y = Y0; y <= HIP; y += 5) backTop.push(xf([X, y, T_MAT], 'Pm', st));
    const backBot = [];
    for (let y = Y0; y <= HIP; y += 5) backBot.push(xf([X, y, 0], 'Pm', st));
    const seatTop = [HIP, KNEE].map((y) => xf([X, y, T_MAT], 'seat', st));
    const seatBot = [HIP, KNEE].map((y) => xf([X, y, 0], 'seat', st));
    const kd = xf([X, KNEE, 0], 'seat', st);
    const foot = [X, Y1, 0];
    const legDir = norm(sub(foot, kd));
    let legN = norm(cross([1, 0, 0], legDir));
    if (legN[2] < 0) legN = mul(legN, -1);
    const legTop = [add(kd, mul(legN, T_MAT)), add(foot, mul(legN, T_MAT))];
    g += P([...seatBot, ...seatTop.slice().reverse()].map(V), { close: true, fill: '#ffffff', stroke: INK, w: 1 });
    g += P([kd, foot, legTop[1], legTop[0]].map(V), { close: true, fill: '#ffffff', stroke: INK, w: 1 });
    g += P([...backBot, ...backTop.slice().reverse()].map(V), { close: true, fill: st.tip ? ACC_L : '#ffffff', stroke: INK, w: 1 });
    g += P(backTop.map(V), { stroke: st.tip ? ACC : INK, w: 2.4 });
    const a0 = xf([X, HIP, T_MAT], 'Pm', st); // 髋角（背板这边）
    const s0 = xf([X, HIP, T_MAT], 'seat', st); // 髋角（座板这边）
    const k0 = xf([X, KNEE, T_MAT], 'seat', st); // 膝角
    const L0 = KNEE - HIP;
    if (st.tip) {
      g += P([V(s0), V(a0)], { stroke: INK, w: 4, cap: 'butt' });
      const d = Math.hypot(...sub(k0, a0));
      g += P([V(a0), V(k0)], { stroke: INK, w: 1, dash: '5 4' });
      const m = V(mul(add(a0, k0), 0.5));
      void m;
      const rx = ox + pw - 40;
      if (d > L0) {
        g += T(rx, 150, `髋角 → 膝角 直线 ${r0(d)}`, { size: 13, bold: true, anchor: 'end' });
        g += T(rx, 170, `床边只有 ${L0}，差 ${(d - L0).toFixed(1)}：硬板够不着`, { size: 12, anchor: 'end' });
      } else {
        // 长 L0、端点 a0 → k0 的圆弧，往上拱（在 YZ 平面里画）
        const A2 = [a0[1], a0[2]];
        const K2 = [k0[1], k0[2]];
        const ch = Math.hypot(K2[0] - A2[0], K2[1] - A2[1]);
        // 圆弧：弦长 ch、弧长 Lc。读数按三维的弦 d 和床边 L0 算；画在侧立面里按同样的比例
        const arcHalf = (chord, Lc) => { let lo = 1e-4; let hi = Math.PI * 0.999; for (let it = 0; it < 80; it++) { const mid = (lo + hi) / 2; if (2 * mid * (chord / (2 * Math.sin(mid))) > Lc) hi = mid; else lo = mid; } return (lo + hi) / 2; };
        const h3 = arcHalf(d, L0);
        const sag3 = (d / (2 * Math.sin(h3))) * (1 - Math.cos(h3));
        const lo = arcHalf(ch, (L0 * ch) / d);
        const half = lo;
        const rr = ch / (2 * Math.sin(half));
        const mx = [(A2[0] + K2[0]) / 2, (A2[1] + K2[1]) / 2];
        const tv = [(K2[0] - A2[0]) / ch, (K2[1] - A2[1]) / ch];
        let nv = [-tv[1], tv[0]];
        if (nv[1] < 0) nv = [-nv[0], -nv[1]];
        const sag = rr * (1 - Math.cos(half));
        const cc = [mx[0] - nv[0] * (rr - sag), mx[1] - nv[1] * (rr - sag)];
        const arc = [];
        for (let k = 0; k <= 40; k++) {
          const tt = -half + (2 * half * k) / 40;
          // 从 a0 一侧转到 k0 一侧
          const base = Math.atan2(nv[1], nv[0]);
          const ang = base + tt * (tv[0] * nv[1] - tv[1] * nv[0] > 0 ? -1 : 1);
          arc.push([X, cc[0] + rr * Math.cos(ang), cc[1] + rr * Math.sin(ang)]);
        }
        g += P(arc.map(V), { stroke: ACC, w: 1.4, dash: '3 3' });
        const top = V([X, mx[0] + nv[0] * sag, mx[1] + nv[1] * sag]);
        void top;
        g += T(rx, 150, `髋角 → 膝角 直线 ${r0(d)}`, { size: 13, bold: true, anchor: 'end' });
        g += T(rx, 170, `床边 ${L0} 多出 ${r0(L0 - d)}：只能拱起约 ${r0(sag3)}（蓝虚线）`, { size: 12, anchor: 'end' });
      }
      // 错台读数
      const dv = sub(a0, s0);
      const ns = xf([0, 0, 1], 'seat', st);
      const n0 = xf([0, 0, 0], 'seat', st);
      const nSeat = sub(ns, n0);
      const up = dot(dv, nSeat);
      const tSeat = sub(xf([0, 1, 0], 'seat', st), n0);
      const fwd = dot(dv, tSeat) ** 2;
      const ps = V(s0);
      g += T(ps[0] + 10, ps[1] + 40, st.back ? `错台 高 ${r0(up)} · 往脚 ${r0(Math.sqrt(Math.max(0, fwd)))}` : `错台 ${r0(up)}`, { size: 12, halo: true });
    } else {
      g += dimH(V([X, HIP, 0])[0], V([X, KNEE, 0])[0], V([X, 0, T_MAT])[1] - 18, `床边 髋角 → 膝角 ${L0}`);
    }
    g += C(...V(a0), 3.6, { fill: st.tip ? ACC : INK, stroke: st.tip ? ACC : INK });
    g += C(...V(k0), 3.6, { fill: INK, stroke: INK });
    const kl = V(k0);
    g += T(kl[0] + (st.back ? 8 : 0), kl[1] + (st.back ? -10 : 20), '膝角', { size: 11, fill: MUTE, anchor: st.back ? 'start' : 'middle', halo: true });
    const hl = V(s0);
    g += T(hl[0], hl[1] + 20, '髋角', { size: 11, fill: MUTE, anchor: 'middle', halo: true });
  });
  g += T(ox0, oy + 130, '硬板不能伸也不能缩：② 两点被拉远，床边够不着；③ 髋角往脚那头探出去，两点被拉近，床边多出来只能拱起。不论怎么分块，只要床边是连续的硬板就是这样。能把差额吃掉的只有床垫。', { size: 12 });
  B_HIP = keep;
  return { W: ox0 + 3 * pw, H: oy + 155, body: g };
}

// ── 座板远侧切成板条、往膝渐低（12-06 作者：沿 2b 往下，屁股那块横切成几块，高度按等差排，缓到腿上变平）
//   板条绕骨盆外缘那条纵线翘（远端高、靠骨盆那端为 0）；第一刀顺着背板块盖过来的那条边斜切；往后几刀慢慢转成横的，到膝正好横着。
//   最终姿态（背 30°、腿 10° 以后再翻 20°）对准；数在座板坐标里量（沿座板往脚 / 垂直座板往上）。
const SLAT_N = 6;
function slatGeom() {
  const st = { back: 30, knee: 10, tip: 20, side: 1 };
  const n0 = xf([0, 0, 0], 'seat', st);
  const lv = sub(xf([1, 0, 0], 'seat', st), n0);
  const tv = sub(xf([0, 1, 0], 'seat', st), n0);
  const uv = sub(xf([0, 0, 1], 'seat', st), n0);
  const S0 = xf([0, HIP, T_MAT], 'seat', st);
  const toSeat = (p) => { const d = sub(p, S0); return [dot(d, lv), dot(d, tv), dot(d, uv)]; };
  const a0 = toSeat(xf([-HALF, HIP, T_MAT], 'Pm', st)); // 背板块远侧髋角：[横, 往脚, 高]
  const L0 = KNEE - HIP;
  const F = a0[1];
  const Hh = a0[2];
  const lat = a0[0] + HALF;
  // 第 j 刀（j = 0 是背板盖过来的那条边，j = N 是膝线）：在骨盆外缘处离髋线 L0(1 − c)，在远侧床边离髋线 L0 − (L0 − F)c，c = 1 − j/N
  const cut = (j) => { const c = 1 - j / SLAT_N; return { c, near: L0 * (1 - c), far: L0 - (L0 - F) * c }; };
  const height = (k) => Hh * (1 - (k - 1) / SLAT_N); // 第 k 根板条（k = 1 挨着背板）远端抬多高
  const surplus = (X) => L0 - X - Math.hypot(L0 - F, Hh - X, lat); // 髋处留一个高 X 的台阶、其余是直坡时，上面那层多出多少
  return { st, toSeat, a0, L0, F, Hh, cut, height, surplus };
}
function sheetSlats() {
  const keep = B_HIP;
  B_HIP = 180;
  const G = slatGeom();
  const { L0, F, Hh } = G;
  const ox = 40;
  let g = HATCH;
  g += T(ox, 34, '座板远侧切成板条，往膝一级级降到 0', { size: 17, bold: true });
  g += legendRow(ox, 62, [['fill', '翻起的背板'], ['fold', '铰'], ['cut', '缝'], ['slat', '板条缝'], ['hatch', '背板盖住的三角，不动']]);
  // ① 平面
  const s = 0.44;
  const Y0 = 700;
  const Y1 = 1460;
  const py = 130;
  const X = (x, y) => [ox + (y - Y0) * s, py + (x + HALF) * s];
  const box = (pts, o) => P(pts.map(([x, y]) => X(x, y)), { close: true, ...o });
  const PC = pieces();
  g += `<clipPath id="slatPlan"><rect x="${f1(ox)}" y="${f1(py)}" width="${f1((Y1 - Y0) * s)}" height="${f1(W * s)}"/></clipPath><g clip-path="url(#slatPlan)">`;
  for (const k of ['T', 'Pm']) g += box(PC[k], { fill: ACC_L, stroke: 'none' });
  g += bodyPlan(X, s);
  g += box([[-HALF, HIP], [-B_HIP, HIP], [-HALF, HIP + F]], { fill: 'url(#hatch)', stroke: INK, w: 0.8 });
  for (let j = 1; j < SLAT_N; j++) { const c = G.cut(j); g += crease(X(-B_HIP, HIP + c.near), X(-HALF, HIP + c.far), 'slat'); }
  for (let j = 1; j < SLAT_N; j++) { const c = G.cut(j); g += P([X(B_HIP, HIP + c.near), X(HALF, HIP + c.far)], { w: 0.8, stroke: MUTE }); }
  g += P([X(B_HIP, HIP), X(HALF, HIP + F)], { w: 0.8, stroke: MUTE });
  g += crease(X(-B_HIP, HIP), X(-B_HIP, KNEE), 'fold');
  g += P([X(B_HIP, HIP), X(B_HIP, KNEE)], { w: 0.8, stroke: MUTE });
  for (const sd of [1, -1]) g += crease(X(-sd * B_HIP, HIP), X(sd * A_HEAD, 0), 'fold');
  g += crease(X(-HALF, HIP), X(-B_HIP, HIP), 'cut');
  g += P([X(-B_HIP, HIP), X(HALF, HIP)], { w: 1 }); // 髋线：骨盆下那块和近侧侧板跟着背板抬，这一段是折（12-06 作者指出首版漏画）
  g += '</g>';
  g += box([[-HALF, Y0], [HALF, Y0], [HALF, Y1], [-HALF, Y1]], { w: 1.2 });
  g += P([X(-HALF, KNEE), X(HALF, KNEE)], { w: 1 });
  for (let k = 1; k <= SLAT_N; k++) {
    const a = G.cut(k - 1).far;
    const b = G.cut(k).far;
    const p = X(-HALF - (k % 2 ? 14 : 34), HIP + (a + b) / 2);
    g += T(p[0], p[1], `${r0(G.height(k))}`, { size: 12, bold: true, anchor: 'middle' });
  }
  { const p = X(-HALF - 24, Y0 + 40); g += T(p[0], p[1], '远端抬起', { size: 11, fill: MUTE }); }
  for (const [t, y] of [['髋', HIP], ['膝', KNEE]]) { const p = X(HALF + 40, y); g += T(p[0], p[1], t, { size: 12, fill: MUTE, anchor: 'middle' }); }
  { const p = X(HALF + 40, (Y0 + HIP) / 2); g += T(p[0], p[1], '出口', { size: 12, fill: MUTE, anchor: 'middle' }); }
  g += T(ox, py + W * s + 52, '出口这侧（灰线）也要切，往另一边翻时用', { size: 11, fill: MUTE });
  // ② 远侧床边立面（座板摆平画）
  const rx = ox + (Y1 - Y0) * s + 70;
  {
    const es = 0.62;
    const ey = 330;
    const V = ([u, v]) => [rx + 190 + u * es, ey - v * es];
    g += T(rx, 110, '远侧床边（座板摆平画）', { size: 14, bold: true });
    g += P([V([-40, 0]), V([L0 + 120, 0]), V([L0 + 120, -70]), V([-40, -70])], { close: true, fill: SOFT, stroke: 'none' });
    const blk = [[-HALF, HIP, T_MAT], [-HALF, HIP - 300, T_MAT], [-HALF, HIP - 300, T_MAT - 110], [-HALF, HIP, T_MAT - 110]].map((p) => G.toSeat(xf(p, 'Pm', G.st))).map(([, u, v]) => [u, v]);
    // 板条：远端各一级
    for (let k = 1; k <= SLAT_N; k++) {
      const a = G.cut(k - 1).far;
      const b = G.cut(k).far;
      const h = G.height(k);
      g += P([V([a, h]), V([b, h]), V([b, 0]), V([a, 0])], { close: true, fill: '#ffffff', stroke: INK, w: 0.9 });
      g += P([V([a, h]), V([b, h])], { w: 2.2, stroke: INK });
    }
    g += P([V([0, 0]), V([F, 0])], { w: 2.2, stroke: INK });
    g += P(blk.map(V), { close: true, fill: ACC_L, stroke: INK, w: 1 });
    g += P([V(blk[0]), V(blk[1])], { w: 2.4, stroke: ACC });
    g += P([V([L0, 0]), V([L0 + 120, 0])], { w: 2.2, stroke: INK });
    g += P([V([F, Hh]), V([L0, 0])], { w: 1.1, dash: '5 4', stroke: MUTE });
    const bm = V([(F + L0) / 2 + 60, (Hh * (L0 - (F + L0) / 2 - 60)) / (L0 - F)]);
    const bt = V([L0 + 110, 120]);
    g += L(bm[0], bm[1], bt[0] - 4, bt[1] + 4, { stroke: MUTE, w: 0.7 });
    g += T(bt[0], bt[1], '一根直杆托住各条远端 → 等差', { size: 11, fill: MUTE, anchor: 'end' });
    g += C(...V([F, Hh]), 3.6, { fill: ACC, stroke: ACC }) + C(...V([L0, 0]), 3.6, { fill: INK, stroke: INK });
    // 一级的高度
    const k2 = 3;
    const a = G.cut(k2 - 1).far;
    const hA = G.height(k2 - 1);
    const hB = G.height(k2);
    g += T(V([a, 0])[0] + 4, V([a, hB])[1] + 14, `每级 ${r0(hA - hB)}`, { size: 11, halo: true });
    g += T(V([F, Hh])[0] - 8, V([F, Hh])[1] - 10, '背板的边', { size: 11, fill: MUTE, anchor: 'end', halo: true });
    g += T(V([L0, 0])[0], V([L0, 0])[1] + 18, '膝', { size: 11, fill: MUTE, anchor: 'middle' });
    g += T(V([L0 + 60, 0])[0], V([L0, 0])[1] - 8, '腿，平', { size: 11, fill: MUTE, anchor: 'middle' });
    g += T(V([F / 2, 0])[0], V([0, 0])[1] + 18, '三角不动', { size: 11, fill: MUTE, anchor: 'middle' });
  }
  // ③ 从脚那头看
  {
    const es = 0.42;
    const ey = 540;
    const cx = rx + 250;
    const V = (x, z) => [cx - x * es, ey - z * es];
    g += T(rx, 470, `从脚那头看，${SLAT_N} 根板条叠在一起`, { size: 14, bold: true });
    g += L(...V(HALF + 20, 0), ...V(-HALF - 20, 0), { stroke: HAIR, w: 0.8 });
    for (const xc of [90, -90]) { const c = V(xc, 70); g += `<ellipse cx="${f1(c[0])}" cy="${f1(c[1])}" rx="${f1(75 * es)}" ry="${f1(70 * es)}" fill="${BODY}"/>`; }
    g += P([V(HALF, 0), V(-B_HIP, 0)], { w: 2.4, stroke: INK });
    for (let k = 1; k <= SLAT_N; k++) {
      const h = G.height(k);
      const end = [-B_HIP - Math.sqrt(Math.max(0, (HALF - B_HIP) ** 2 - h * h)), h];
      g += P([V(-B_HIP, 0), V(...end)], { w: 1.6, stroke: ACC });
      if (k === 1 || k === SLAT_N) g += T(V(...end)[0] + 6, V(...end)[1] + 4, `${r0(h)}`, { size: 11 });
    }
    g += C(...V(-B_HIP, 0), 3.6, { fill: ACC, stroke: ACC });
    g += T(V(-B_HIP, 0)[0], V(0, 0)[1] + 18, '骨盆外缘', { size: 11, fill: MUTE, anchor: 'middle' });
    g += T(V(0, 0)[0], V(0, 0)[1] + 18, '大腿下面，平', { size: 11, fill: MUTE, anchor: 'middle' });
    g += T(V(HALF, 0)[0], V(0, 0)[1] + 18, '出口', { size: 11, fill: MUTE, anchor: 'middle' });
  }
  // ④ 上面那层：台阶留多少，就少多出多少
  {
    const by = 860;
    const ms = 0.42;
    g += T(ox, by - 120, '床垫上面那层（远侧床边）：台阶留得越少，这层多出来越多', { size: 14, bold: true });
    const arcHalf = (c, Lc) => { let lo = 1e-4; let hi = Math.PI * 0.999; for (let it = 0; it < 80; it++) { const mid = (lo + hi) / 2; if (2 * mid * (c / (2 * Math.sin(mid))) > Lc) hi = mid; else lo = mid; } return (lo + hi) / 2; };
    const cases = [[Hh, '不切：一个台阶'], [Hh / 2, '先留一半台阶，再等差'], [0, '斜切 + 等差：没有台阶']];
    cases.forEach(([Xs, name], i) => {
      const mx = ox + 20 + i * 330;
      const V = ([u, v]) => [mx + 40 + u * ms, by - v * ms];
      const A = [F, Hh];
      const B = [F, Hh - Xs];
      const K = [L0, 0];
      g += P([V([0, 0]), V([L0 + 50, 0]), V([L0 + 50, -60]), V([0, -60])], { close: true, fill: SOFT, stroke: 'none' });
      g += P([V([F - 60, Hh + 60 * 1.2]), V(A)], { w: 2.4, stroke: ACC });
      // 床板顶面：竖直落 Xs，再直线到膝
      const prof = Xs >= Hh - 0.5 ? [A, [F, 0], K, [L0 + 50, 0]] : [A, B, K, [L0 + 50, 0]];
      g += P(prof.map(V), { w: 2, stroke: INK });
      // 上面那层：贴着竖的那段，剩下的长度在坡上鼓起来
      const restLen = L0 - Xs;
      const P0 = Xs >= Hh - 0.5 ? [F, 0] : B;
      const ch = Math.hypot(K[0] - P0[0], K[1] - P0[1]);
      const lay = [];
      if (Xs > 0.5) lay.push(A);
      if (restLen - ch > 0.5) {
        const hf = arcHalf(ch, restLen);
        const R = ch / (2 * Math.sin(hf));
        const tvv = [(K[0] - P0[0]) / ch, (K[1] - P0[1]) / ch];
        const nv = [-tvv[1], tvv[0]];
        const sg = R * (1 - Math.cos(hf));
        const cc = [(P0[0] + K[0]) / 2 - nv[0] * (R - sg), (P0[1] + K[1]) / 2 - nv[1] * (R - sg)];
        const b0 = Math.atan2(P0[1] - cc[1], P0[0] - cc[0]);
        for (let k = 0; k <= 40; k++) { const t = b0 - (2 * hf * k) / 40; lay.push([cc[0] + R * Math.cos(t), cc[1] + R * Math.sin(t)]); }
      } else lay.push(P0, K);
      lay.push([L0 + 50, 0]);
      g += P(lay.map(([u, v]) => V([u, v + 8])), { w: 5, stroke: ACC, cap: 'round' });
      g += T(mx, by - 92, name, { size: 12, bold: true });
      g += T(mx, by + 50, `这层多出 ${r0(Math.max(0, G.surplus(Xs)))}`, { size: 13 });
    });
    g += T(ox, by + 76, `蓝粗 = 床垫上面那层 · 原长 ${L0} · 台阶的竖面正好吃掉多出来的那段`, { size: 11, fill: MUTE });
  }
  B_HIP = keep;
  return { W: rx + 560, H: 960, body: g };
}

// ── 板条怎么抬：立体（12-06 作者：要看板子抬起来具体怎么动、怎么抬，这关系到背板的结构怎么做）
//   轴测平涂，从远侧、脚那头、偏上方看；时间从左往右。只画板，床垫不画；板画在转轴那一层（之前的转轴都取在床垫顶面）。
//   直杆的做法是示意（作者没定）：杆在远侧床边外面，膝那头一个支点；背板角上一根销插在杆的长槽里，翻身时带着杆转；
//   每根板条远端伸出一根小销搭在杆上。
const PLATE = 25; // 板厚（画图用）
const BAR_OUT = 16; // 直杆在远侧床边外面多远
const SLAT_CAM = camera([-0.42, 1.0, 0.62]); // 从远侧、脚那头、偏上方看：长铰差不多朝里，板条绕它转看得清
const SLAT_VIEW = { Y0: HIP - 160, Y1: KNEE + 150, Xb: 100 }; // 只取远侧那半边、髋到膝那一段
/** 翻 tip 度时：背板角在哪（座板坐标：横、往脚、高），直杆的高，各板条转多少 */
function slatState(tip, G) {
  const st = { back: 30, knee: 10, tip, side: 1 };
  const a = G.toSeat(xf([-HALF, HIP, T_MAT], 'Pm', st));
  const barTop = (fwd) => (a[2] <= 1e-9 ? 0 : (a[2] * (G.L0 - fwd)) / (G.L0 - a[1]));
  const R = HALF - B_HIP;
  const ang = [];
  for (let k = 1; k <= SLAT_N; k++) ang.push(Math.asin(Math.min(1, barTop(G.cut(k - 1).far) / R)));
  return { st, a, barTop, ang, alpha: Math.atan2(a[2], G.L0 - a[1]) };
}
/** 座板坐标里的一点（x, y, z = 床板平面坐标）→ 世界 */
const seatPt = (p, st) => xf(p, 'seat', st);
/** 板条上的一点：先绕骨盆外缘那条纵线（x = −B_HIP，z = 转轴那一层）转 th，再随座板 */
function slatPt(p, th, st) {
  const u = -B_HIP - p[0];
  const w = p[2] - T_MAT;
  return seatPt([-B_HIP - (u * Math.cos(th) - w * Math.sin(th)), p[1], T_MAT + u * Math.sin(th) + w * Math.cos(th)], st);
}
/** 这一刻要画的板：{ k, poly(平面), f(3D 点 → 世界), grp（先画 0，再 1，再 2）} */
function slatPlates(S, G, Y0, Y1, Xb = HALF) {
  const rect = [[-HALF, Y0], [Xb, Y0], [Xb, Y1], [-HALF, Y1]];
  const out = [];
  const PC = pieces();
  out.push({ k: 'seat', poly: clipPoly([[-B_HIP, HIP], [HALF, HIP], [HALF, KNEE], [-B_HIP, KNEE]], rect), f: (p) => seatPt(p, S.st), grp: 0 });
  out.push({ k: 'lip', poly: [[-HALF, HIP], [-B_HIP, HIP], [-HALF, HIP + G.F]], f: (p) => seatPt(p, S.st), grp: 0 });
  out.push({ k: 'leg', poly: clipPoly([[-HALF, KNEE], [HALF, KNEE], [HALF, Y1], [-HALF, Y1]], rect), f: (p) => xf(p, 'leg', S.st), grp: 0 });
  for (const k of ['Pp', 'B', 'T', 'Pm']) {
    const poly = clipPoly(PC[k], rect);
    if (poly.length > 2) out.push({ k, poly, f: (p) => xf(p, k, S.st), grp: 1, mv: moving(k, 1) });
  }
  for (let k = 1; k <= SLAT_N; k++) {
    const c0 = G.cut(k - 1);
    const c1 = G.cut(k);
    const th = S.ang[k - 1];
    out.push({ k: `s${k}`, poly: [[-B_HIP, HIP + c0.near], [-B_HIP, HIP + c1.near], [-HALF, HIP + c1.far], [-HALF, HIP + c0.far]], f: (p) => slatPt(p, th, S.st), grp: 2, slat: k, th });
  }
  return out;
}
/** 画一刻：板按组、组内按远近；返回 g 和几个要标注的点 */
function slatScene(tip, Sx, G, o = {}) {
  const { cv } = SLAT_CAM;
  const S = slatState(tip, G);
  const Y0 = o.Y0 ?? SLAT_VIEW.Y0;
  const Y1 = o.Y1 ?? SLAT_VIEW.Y1;
  const Xb = o.Xb ?? SLAT_VIEW.Xb;
  const plates = slatPlates(S, G, Y0, Y1, Xb);
  const avg = (ps) => mul(ps.reduce((a, b) => add(a, b), [0, 0, 0]), 1 / ps.length);
  const depth = (pl) => dot(avg(pl.poly.map((p) => pl.f([p[0], p[1], T_MAT]))), cv);
  plates.sort((a, b) => a.grp - b.grp || depth(a) - depth(b));
  const body = o.body === false ? [] : bodyPolys();
  let g = '';
  for (const pl of plates) {
    const n = pl.poly.length;
    const top = pl.poly.map((p) => pl.f([p[0], p[1], T_MAT]));
    const bot = pl.poly.map((p) => pl.f([p[0], p[1], T_MAT - PLATE]));
    const cen = avg([...top, ...bot]);
    for (let i = 0; i < n; i++) {
      const quad = [top[i], top[(i + 1) % n], bot[(i + 1) % n], bot[i]];
      const nrm = cross(sub(quad[1], quad[0]), sub(quad[3], quad[0]));
      const outN = dot(nrm, sub(avg(quad), cen)) > 0 ? nrm : mul(nrm, -1);
      if (dot(outN, cv) <= 0) continue;
      g += P(quad.map(Sx), { close: true, fill: SOFT, stroke: INK, w: 0.7 });
    }
    const fill = pl.mv ? ACC_L : pl.slat ? '#ffffff' : '#ffffff';
    g += P(top.map(Sx), { close: true, fill, stroke: 'none' });
    for (const bp of body) {
      const cl = clipPoly(bp, pl.poly);
      if (cl.length > 2) g += `<g opacity="0.55">${P(cl.map((p) => Sx(pl.f([p[0], p[1], T_MAT]))), { close: true, fill: BODY, stroke: BODY, w: 0.5 })}</g>`;
    }
    if (pl.k === 'seat' && Xb > B_HIP) for (let j = 0; j <= SLAT_N; j++) { const c = G.cut(j); const tt = Math.min(1, (Xb - B_HIP) / (HALF - B_HIP)); g += P([Sx(pl.f([B_HIP, HIP + c.near, T_MAT])), Sx(pl.f([B_HIP + (HALF - B_HIP) * tt, HIP + c.near + (c.far - c.near) * tt, T_MAT]))], { stroke: MUTE, w: 0.7 }); }
    g += P(top.map(Sx), { close: true, stroke: pl.slat ? ACC : INK, w: pl.slat ? 1.4 : 0.9 });
  }
  // 翻身的转轴（不动）与板条的长铰
  {
    const q = clipPoly([[-B_HIP, HIP], [A_HEAD, 0], [A_HEAD + 1, 0], [-B_HIP + 1, HIP]], [[-HALF, Y0], [Xb, Y0], [Xb, Y1], [-HALF, Y1]]);
    const ys = q.map((p) => p[1]);
    const ya = Math.min(...ys);
    const p0 = xf([-B_HIP, HIP, T_MAT], 'B', S.st);
    const p1 = xf([lineX(ya, 1), ya, T_MAT], 'B', S.st);
    g += P([Sx(p0), Sx(p1)], { stroke: ACC, w: 2.2 });
  }
  const h0 = seatPt([-B_HIP, HIP, T_MAT], S.st);
  const h1 = seatPt([-B_HIP, KNEE, T_MAT], S.st);
  g += P([Sx(h0), Sx(h1)], { stroke: ACC, w: o.hingeW ?? 3.4 });
  // 放平时板条远端在哪
  g += P([Sx(seatPt([-HALF, HIP + G.F, T_MAT], S.st)), Sx(seatPt([-HALF, KNEE, T_MAT], S.st))], { stroke: MUTE, w: 1, dash: '4 3' });
  // 直杆（远侧床边外面）、膝那头的支点、背板角上的销、各板条搭在杆上的小销
  const xb = -HALF - BAR_OUT;
  const barPt = (fwd) => seatPt([xb, HIP + fwd, T_MAT - PLATE + S.barTop(fwd)], S.st);
  const kneeP = barPt(G.L0);
  const Lb = G.L0 + 22;
  const endF = G.L0 - Lb * Math.cos(S.alpha);
  const endP = seatPt([xb, HIP + endF, T_MAT - PLATE + Lb * Math.sin(S.alpha)], S.st);
  const tailP = seatPt([xb, HIP + G.L0 + 18 * Math.cos(S.alpha), T_MAT - PLATE - 18 * Math.sin(S.alpha)], S.st);
  for (let k = 1; k <= SLAT_N; k++) {
    const fwd = G.cut(k - 1).far;
    const pl = plates.find((q) => q.slat === k);
    const c = pl.f([-HALF, HIP + fwd + 8, T_MAT - PLATE]);
    g += P([Sx(c), Sx(barPt(fwd + 8))], { stroke: INK, w: 1.6 });
  }
  const corner = xf([-HALF, HIP, T_MAT - PLATE], 'Pm', S.st);
  const pinP = barPt(S.a[1]);
  g += P([Sx(corner), Sx(pinP)], { stroke: INK, w: 1.6 });
  g += P([Sx(endP), Sx(tailP)], { stroke: ACC, w: o.barW ?? 4.2, cap: 'round' });
  for (let k = 1; k <= SLAT_N; k++) g += C(...Sx(barPt(G.cut(k - 1).far + 8)), 2.2, { fill: PAPER, stroke: INK, w: 1 });
  g += C(...Sx(pinP), 3.4, { fill: PAPER, stroke: INK, w: 1.4 });
  g += C(...Sx(kneeP), 3.6, { fill: INK, stroke: INK });
  return { g, S, plates, pts: { h0, h1, kneeP, pinP, corner, endP, barPt } };
}
/** 这几刻里所有会出现的点，好让每一格用同一个比例 */
function slatExtent(G, tips, o = {}) {
  const pts = [];
  for (const t of tips) {
    const S = slatState(t, G);
    for (const pl of slatPlates(S, G, o.Y0 ?? SLAT_VIEW.Y0, o.Y1 ?? SLAT_VIEW.Y1, o.Xb ?? SLAT_VIEW.Xb)) for (const p of pl.poly) for (const z of [T_MAT, T_MAT - PLATE]) pts.push(pl.f([p[0], p[1], z]));
    pts.push(seatPt([-HALF - BAR_OUT, HIP - 30, T_MAT + 120], S.st));
  }
  return pts;
}
/** 各板条远端抬多高，写在远端旁边 */
function slatHeights(sc, Sx, G) {
  let g = '';
  for (let k = 1; k <= SLAT_N; k++) {
    const pl = sc.plates.find((q) => q.slat === k);
    const fwd = (G.cut(k - 1).far + G.cut(k).far) / 2;
    const q = Sx(pl.f([-HALF, HIP + fwd, T_MAT]));
    g += T(q[0] - 6, q[1] - 8, `${r0((HALF - B_HIP) * Math.sin(sc.S.ang[k - 1]))}`, { size: 12, bold: true, anchor: 'end', halo: true });
  }
  return g;
}
/** 动图：同一个机位，翻 0 → 20 → 0，每半度一帧 */
function slatsAnimFrames() {
  const keep = B_HIP;
  B_HIP = 180;
  const G = slatGeom();
  const w = 900;
  const h = 620;
  const F = fit(slatExtent(G, [0, 20]), 30, 80, w - 60, h - 110, SLAT_CAM.pr);
  const frames = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 2;
    const sc = slatScene(t, F.S, G);
    let g = T(30, 38, `往出口那边翻 ${t % 1 ? t.toFixed(1) : t}°`, { size: 17, bold: true });
    g += T(30, 62, '板条绕一根长铰转，远端搭在直杆上；直杆跟着背板角抬起 · 只画板 · 示意', { size: 12, fill: MUTE });
    g += sc.g + (t ? slatHeights(sc, F.S, G) : '');
    frames.push(sheet(w, h, g));
  }
  B_HIP = keep;
  return { w, h, frames };
}
function sheetSlats3d() {
  const keep = B_HIP;
  B_HIP = 180;
  const G = slatGeom();
  const ox = 40;
  let g = '';
  g += T(ox, 34, '板条怎么抬：往出口那边翻的过程（轴测，从远侧、脚那头看）', { size: 17, bold: true });
  g += legendRow(ox, 62, [['fill', '翻起的背板'], ['fold', '铰 · 直杆'], ['slat', '板条']]);
  g += T(ox + 330, 62, '只画板，床垫不画 · 背 30°、腿 10° 已经抬好 · 直杆与销是示意', { size: 12, fill: MUTE });
  // ① 四个时刻
  const tips = [0, 7, 14, 20];
  const fw = 330;
  const fh = 230;
  const fy = 112;
  const ext = slatExtent(G, tips);
  // 时间箭头
  g += L(ox, fy - 14, ox + tips.length * fw - 40, fy - 14, { stroke: MUTE, w: 1 });
  g += P([[ox + tips.length * fw - 48, fy - 18], [ox + tips.length * fw - 40, fy - 14], [ox + tips.length * fw - 48, fy - 10]], { close: true, fill: MUTE, stroke: MUTE });
  g += T(ox + tips.length * fw - 40, fy - 22, '翻的过程', { size: 12, fill: MUTE, anchor: 'end' });
  tips.forEach((t, i) => {
    const x0 = ox + i * fw;
    const F = fit(ext, x0, fy, fw - 20, fh, SLAT_CAM.pr);
    const sc = slatScene(t, F.S, G, { hingeW: 2.6, barW: 3.2 });
    g += sc.g;
    g += T(x0 + 4, fy + fh + 26, `翻 ${t}°`, { size: 14, bold: true });
    const hs = sc.S.ang.map((th) => (HALF - B_HIP) * Math.sin(th));
    g += T(x0 + 64, fy + fh + 26, t ? `远端 ${hs.map(r0).join(' · ')}` : '全平', { size: 12, fill: MUTE });
  });
  // ② 翻到 20° 放大，标出零件
  const by = fy + fh + 50;
  const bw = 900;
  const bh = 560;
  const F = fit(slatExtent(G, [20]), ox, by, bw, bh, SLAT_CAM.pr);
  const sc = slatScene(20, F.S, G);
  g += sc.g;
  const st = sc.S.st;
  // 零件名：大块直接写在板上；小零件排在右边一列，引线尽量短
  const on = (p, s, o = {}) => { const q = F.S(p); return T(q[0] + (o.dx ?? 0), q[1] + (o.dy ?? 0), s, { size: 12, anchor: 'middle', halo: true, fill: o.fill ?? INK }); };
  g += on(xf([-400, HIP - 90, T_MAT], 'Pm', st), '背板（翻起）');
  g += on(xf([0, HIP - 70, T_MAT], 'B', st), '骨盆下那块，不翻');
  g += on(seatPt([-40, HIP + 250, T_MAT], st), '大腿下面，平');
  {
    const q0 = F.S(sc.pts.h0);
    const q1 = F.S(sc.pts.h1);
    const m = [q0[0] * 0.35 + q1[0] * 0.65, q0[1] * 0.35 + q1[1] * 0.65];
    const ang = (Math.atan2(q1[1] - q0[1], q1[0] - q0[0]) * 180) / Math.PI + 180;
    g += `<g transform="translate(${f1(m[0] - 14)},${f1(m[1] + 6)}) rotate(${f1(ang)})">${T(0, 0, '一根长铰，六根板条共用', { size: 12, anchor: 'middle', halo: true, fill: ACC })}</g>`;
  }
  const s3 = sc.plates.find((q) => q.slat === 3);
  const col = [
    [sc.pts.pinP, '背板角上的销，插在杆的长槽里'],
    [seatPt([-585, HIP + G.F * 0.4, T_MAT], st), '被背板盖住的三角，不动'],
    [s3.f([-HALF, HIP + G.cut(2).far + 8, T_MAT - PLATE]), '每根板条伸出一根小销，搭在杆上'],
    [seatPt([-HALF, (HIP + G.F + KNEE) / 2, T_MAT], st), '放平时的远端（虚线）'],
    [sc.pts.barPt(G.L0 - 60), '直杆，在床边外面'],
    [sc.pts.kneeP, '膝那头的支点'],
  ].map(([p, s]) => ({ q: F.S(p), s })).sort((a, b) => a.q[1] - b.q[1]);
  const colX = Math.max(...col.map((c) => c.q[0])) + 70;
  let yPrev = -Infinity;
  for (const c of col) {
    const ty = Math.max(c.q[1] + 4, yPrev + 26);
    yPrev = ty;
    g += L(c.q[0], c.q[1], colX - 6, ty - 4, { stroke: INK, w: 0.7 }) + C(c.q[0], c.q[1], 2, { fill: INK, stroke: INK });
    g += T(colX, ty, c.s, { size: 12, halo: true });
  }
  g += slatHeights(sc, F.S, G);
  B_HIP = keep;
  return { W: Math.max(ox + tips.length * fw, colX + 220), H: by + bh + 30, body: g };
}

// ───────────────────────── 研究报告的说明图（12-05 作者：报告读不懂，画成图） ─────────────────────────
// 文件名 fold-*，对应 reports/刚性折纸与板材变形研究.md。图上只留步名、构件名和数，解释放在报告与对话里。
const MARK_OK = (x, y) => P([[x - 7, y], [x - 2, y + 6], [x + 8, y - 8]], { w: 2.4, stroke: INK });
const MARK_NO = (x, y) => L(x - 6, y - 6, x + 6, y + 6, { w: 2.4 }) + L(x - 6, y + 6, x + 6, y - 6, { w: 2.4 });
/** 折痕的画法：fold 在折（蓝粗）· mtn 往上拱的折（蓝虚）· cut 切开（黑粗）· still 不折（灰细） */
function crease(a, b, kind, o = {}) {
  const w = o.w ?? 1;
  if (kind === 'fold') return P([a, b], { w: 2.6 * w, stroke: ACC });
  if (kind === 'mtn') return P([a, b], { w: 2.6 * w, stroke: ACC, dash: '7 4', cap: 'butt' });
  if (kind === 'cut') return P([a, b], { w: 4.2 * w, stroke: INK, cap: 'butt' });
  if (kind === 'slat') return P([a, b], { w: 1.1 * w, stroke: INK });
  return P([a, b], { w: 1, stroke: MUTE });
}
const legendRow = (x, y, items) => {
  let g = '';
  let cx = x;
  for (const [kind, label] of items) {
    if (kind === 'fill') g += `<rect x="${f1(cx)}" y="${f1(y - 9)}" width="22" height="12" fill="${ACC_L}"/>`;
    else if (kind === 'hatch') g += `<rect x="${f1(cx)}" y="${f1(y - 9)}" width="22" height="12" fill="url(#hatch)" stroke="${INK}" stroke-width="0.8"/>`;
    else g += crease([cx, y - 3], [cx + 22, y - 3], kind);
    g += T(cx + 28, y + 1, label, { size: 12, fill: MUTE });
    cx += 40 + label.length * 12.5;
  }
  return g;
};
const HATCH = `<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="${INK}" stroke-width="1"/></pattern></defs>`;
/** 平面的小图：屏幕右 = Y（床头在左），屏幕下 = +X（出口那边） */
function miniBed(ox, oy, s) {
  const X = (x, y) => [ox + y * s, oy + (x + HALF) * s];
  const g = P([X(-HALF, 0), X(HALF, 0), X(HALF, LEN), X(-HALF, LEN)], { close: true, w: 1.2 }) +
    crease(X(-HALF, HIP), X(HALF, HIP), 'still') + crease(X(-HALF, KNEE), X(HALF, KNEE), 'still');
  return { g, X };
}
/** 方案 A（斜线从骨盆外缘出发）往 +X 翻：翻起的两块、两条斜线、远侧那段缝 */
function schemeA(X, o = {}) {
  const keep = B_HIP;
  B_HIP = 180;
  const PC = pieces();
  let g = '';
  if (o.shade !== false) for (const k of ['T', 'Pm']) g += P(PC[k].map(([x, y]) => X(x, y)), { close: true, fill: ACC_L, stroke: 'none' });
  if (o.under) g += o.under;
  for (const sd of [1, -1]) g += crease(X(-sd * B_HIP, HIP), X(sd * A_HEAD, 0), 'fold', { w: o.w ?? 1 });
  if (o.slit !== false) g += crease(X(-HALF, HIP), X(-B_HIP, HIP), 'cut', { w: o.w ?? 1 });
  B_HIP = keep;
  return g;
}

// ── 图 1：折痕交点的规矩（Abel 等 2016 · Akitaya 等 2018）
function sheetVertex() {
  const r = 46;
  const DIAG = (Math.atan2(-(A_HEAD + 180), -HIP) * 180) / Math.PI + 360; // 方案 A 的斜线从骨盆外缘往床头：≈ 209°
  const DIAG2 = 360 - DIAG; // 另一条斜线 ≈ 151°
  const ray = (cx, cy, a) => {
    const c = Math.cos(deg(a));
    const s = -Math.sin(deg(a));
    const t = r / Math.max(Math.abs(c), Math.abs(s));
    return [cx + c * t, cy + s * t];
  };
  const sector = (cx, cy, a1, a2) => {
    let b = a2;
    while (b < a1) b += 360;
    const pts = [[cx, cy]];
    for (let a = a1; a <= b + 1e-9; a += 1) pts.push(ray(cx, cy, a));
    pts.push(ray(cx, cy, b));
    return P(pts, { close: true, fill: ACC_L, stroke: 'none' });
  };
  const cell = (cx, cy, rays, shade, ok, name) => {
    let g = `<rect x="${f1(cx - r)}" y="${f1(cy - r)}" width="${2 * r}" height="${2 * r}" fill="#ffffff" stroke="${HAIR}"/>`;
    for (const [a1, a2] of shade) g += sector(cx, cy, a1, a2);
    for (const [a, kind] of rays) g += crease([cx, cy], ray(cx, cy, a), kind);
    g += C(cx, cy, 3.4, { fill: INK, stroke: INK });
    g += (ok ? MARK_OK : MARK_NO)(cx, cy + r + 20);
    g += T(cx, cy + r + 46, name, { size: 12, anchor: 'middle' });
    return g;
  };
  const ox = 40;
  const c0 = 330;
  const dx = 170;
  let g = HATCH;
  g += T(ox, 34, '折痕交点的规矩：每块板不弯，只在线上转', { size: 17, bold: true });
  g += legendRow(ox, 62, [['fill', '转起来的那块'], ['fold', '在折'], ['mtn', '往上拱的折'], ['still', '不折'], ['cut', '切开']]);
  const rows = [
    {
      name: '① 一条直线 + 一条斜线', y: 150,
      cells: [
        [[[90, 'fold'], [270, 'fold'], [DIAG, 'still']], [[90, 270]], true, '折直线'],
        [[[90, 'fold'], [270, 'still'], [DIAG, 'fold']], [[90, DIAG]], false, '只折斜线'],
        [[[90, 'cut'], [270, 'still'], [DIAG, 'fold']], [[90, DIAG]], true, '切开半条，再折斜线'],
      ],
    },
    {
      name: '② 两条直线交叉', y: 340,
      cells: [
        [[[DIAG, 'fold'], [DIAG - 180, 'fold'], [DIAG2, 'still'], [DIAG2 + 180, 'still']], [[DIAG - 180, DIAG]], true, '折这条'],
        [[[DIAG2, 'fold'], [DIAG2 + 180, 'fold'], [DIAG, 'still'], [DIAG - 180, 'still']], [[DIAG2, DIAG2 + 180]], true, '或折那条'],
        [[[DIAG, 'fold'], [DIAG - 180, 'fold'], [DIAG2, 'fold'], [DIAG2 + 180, 'fold']], [[DIAG2, DIAG]], false, '两条一起'],
      ],
    },
    {
      name: '③ 四条以上，不是十字', y: 530,
      cells: [
        [[[90, 'fold'], [270, 'fold'], [DIAG, 'fold'], [58, 'mtn'], [28, 'fold']], [], true, '一起折，有一条往上拱'],
      ],
    },
  ];
  for (const row of rows) {
    g += T(ox, row.y + 4, row.name, { size: 14, bold: true });
    row.cells.forEach((c, i) => { g += cell(c0 + i * dx, row.y, ...c); });
  }
  g += T(ox, 554, '示意', { size: 11, fill: MUTE });
  // 方案 A 里的两个点
  const keep = B_HIP;
  B_HIP = 180;
  const s = 0.27;
  const py = 700;
  g += T(ox, py - 26, '方案 A 里的这两种点', { size: 14, bold: true });
  const pv = planView(c0 - r, py, s, { side: 1, body: true });
  g += pv.g;
  for (const sd of [1, -1]) g += crease(pv.X(sd * HALF, HIP), pv.X(sd * B_HIP, HIP), 'cut');
  const mark = (x, y, label, dxl, dyl) => {
    const p = pv.X(x, y);
    return C(p[0], p[1], 11, { stroke: INK, w: 1.3 }) + T(p[0] + dxl, p[1] + dyl, label, { size: 14, bold: true, anchor: 'middle', halo: true });
  };
  g += mark(-B_HIP, HIP, '①', 24, -8) + mark(B_HIP, HIP, '①', 24, 18) + mark(0, yCross(), '②', -2, -18);
  const lab = (x, y, t, o = {}) => { const p = pv.X(x, y); return T(p[0], p[1], t, { size: 11, fill: MUTE, halo: true, ...o }); };
  g += lab(-HALF - 50, 470, '远侧');
  g += lab(HALF + 85, 470, '出口');
  g += lab(-400, HIP + 25, '缝', { fill: INK, size: 12 });
  g += lab(400, HIP + 25, '缝', { fill: INK, size: 12 });
  g += lab(-HALF - 50, HIP - 30, '髋');
  g += lab(-HALF - 50, KNEE - 30, '膝');
  B_HIP = keep;
  return { W: c0 - r + LEN * s + 60, H: py + W * s + 50, body: g };
}

// ── 图 2：厚床垫的折，转轴在床垫顶面（Tachi 2011 门铰）
function kneeFold() {
  const st = { knee: 10 };
  const kd = xf([0, KNEE, 0], 'seat', st);
  const legA = Math.atan2(0 - kd[2], LEN - kd[1]);
  return 10 - (legA * 180) / Math.PI;
}
function sheetHinge() {
  const s = 0.34;
  const Lb = 330;
  const Tm = T_MAT;
  const rot2 = ([x, z], t) => [x * Math.cos(t) - z * Math.sin(t), x * Math.sin(t) + z * Math.cos(t)];
  const left = [[-Lb, 0], [0, 0], [0, -Tm], [-Lb, -Tm]];
  const right = [[0, 0], [Lb, 0], [Lb, -Tm], [0, -Tm]];
  const sketch = (ox, oy, rho, mode) => {
    const V = ([x, z]) => [ox + x * s, oy - z * s];
    let g = '';
    let L1 = left;
    let R1 = right;
    const tb = Tm * Math.tan(deg(rho) / 2);
    if (mode === 'groove' || mode === 'grooveFlat') {
      L1 = [[-Lb, 0], [0, 0], [-tb, -Tm], [-Lb, -Tm]];
      R1 = [[0, 0], [Lb, 0], [Lb, -Tm], [tb, -Tm]];
    }
    const th = mode === 'valley' ? -deg(rho) : mode === 'grooveFlat' ? 0 : deg(rho);
    const Lr = L1.map((p) => rot2(p, th));
    g += P(R1.map(V), { close: true, fill: SOFT, stroke: INK, w: 1 });
    g += P(Lr.map(V), { close: true, fill: ACC_L, stroke: INK, w: 1 });
    if (mode === 'mtn') {
      const ov = clipPoly(Lr, right);
      if (ov.length > 2) g += P(ov.map(V), { close: true, fill: 'url(#hatch)', stroke: INK, w: 1 });
    }
    g += C(...V([0, 0]), 4, { fill: ACC, stroke: ACC });
    // 读数
    const dim = (a, b, label, off) => {
      const pa = V(a);
      const pb = V(b);
      const y = Math.max(pa[1], pb[1]) + off;
      return L(pa[0], pa[1], pa[0], y + 4, { stroke: MUTE, w: 0.7 }) + L(pb[0], pb[1], pb[0], y + 4, { stroke: MUTE, w: 0.7 }) + dimH(pa[0], pb[0], y, label, { below: true, stroke: INK });
    };
    if (mode === 'valley') g += dim(rot2([0, -Tm], th), [0, -Tm], `${r0(2 * Tm * Math.sin(deg(rho) / 2))}`, 14);
    if (mode === 'grooveFlat') g += dim([-tb, -Tm], [tb, -Tm], `${r0(2 * tb)}`, 14);
    return g;
  };
  const ox = 40;
  let g = HATCH;
  g += T(ox, 34, '厚床垫的折：转轴放在床垫顶面', { size: 17, bold: true });
  g += T(ox, 60, `侧剖面 · 床垫厚 ${Tm} · 蓝点 = 转轴 · 蓝块 = 转的那块 · 数字 = 床垫底面`, { size: 12, fill: MUTE });
  const cw = 280;
  const x0 = ox + Lb * s + 10;
  // 谷折
  const y1 = 200;
  g += T(ox, y1 - 110, '往下凹的折：底面张开', { size: 14, bold: true });
  [10, 20, 30].forEach((rho, i) => {
    g += sketch(x0 + i * cw, y1, rho, 'valley');
    g += T(x0 + i * cw, y1 + 130, `${rho}°`, { size: 13, anchor: 'middle', bold: true });
  });
  // 山折（按膝那道的角度）
  const kf = kneeFold();
  const y2 = 450;
  g += T(ox, y2 - 50, '往上拱的折：底面相撞', { size: 14, bold: true });
  g += sketch(x0, y2, kf, 'mtn');
  g += T(x0, y2 + 130, `${kf.toFixed(0)}° · 不开槽：撞`, { size: 13, anchor: 'middle', bold: true });
  g += sketch(x0 + cw, y2, kf, 'grooveFlat');
  g += T(x0 + cw, y2 + 130, '平放时先开 V 形槽', { size: 13, anchor: 'middle', bold: true });
  g += sketch(x0 + 2 * cw, y2, kf, 'groove');
  g += T(x0 + 2 * cw, y2 + 130, `${kf.toFixed(0)}° · 槽合上`, { size: 13, anchor: 'middle', bold: true });
  // 这张床上哪道是哪种
  const keep = B_HIP;
  B_HIP = 180;
  const sp = 0.2;
  const py = 680;
  g += T(ox, py - 40, '这张床上（方案 A）', { size: 14, bold: true });
  const { g: bg, X } = miniBed(x0 - 40, py, sp);
  g += bg;
  for (const sd of [1, -1]) g += crease(X(-sd * B_HIP, HIP), X(sd * A_HEAD, 0), 'fold');
  g += crease(X(-HALF, HIP), X(HALF, HIP), 'fold');
  g += crease(X(-HALF, KNEE), X(HALF, KNEE), 'mtn');
  for (const [t, x, y] of [['髋', -HALF - 30, HIP], ['膝', -HALF - 30, KNEE], ['斜线', 170, 300]]) { const p = X(x, y); g += T(p[0], p[1], t, { size: 12, fill: MUTE, anchor: 'middle', halo: true }); }
  const tx = x0 - 40 + LEN * sp + 40;
  const rowsT = [
    ['髋', 'fold', '30°', r0(2 * Tm * Math.sin(deg(15))), '张开'],
    ['斜线', 'fold', '20°', r0(2 * Tm * Math.sin(deg(10))), '张开'],
    ['膝', 'mtn', `${kf.toFixed(0)}°`, r0(2 * Tm * Math.tan(deg(kf) / 2)), '要让出'],
  ];
  rowsT.forEach(([n, kind, a, v, verb], i) => {
    const y = py + 30 + i * 34;
    g += crease([tx, y - 4], [tx + 30, y - 4], kind);
    g += T(tx + 42, y, `${n} ${a}`, { size: 13, bold: true });
    g += T(tx + 120, y, `底面${verb} ${v}`, { size: 13 });
  });
  B_HIP = keep;
  return { W: x0 + 2 * cw + Lb * s + 40, H: py + W * sp + 40, body: g };
}

// ── 图 3：横向分段（Hill-Rom US 11,090,208 B2）和方案 A 的斜线
function sheetHillRom() {
  const keep = B_HIP;
  B_HIP = 180;
  const st = { tip: 20, side: 1 };
  const sp = 0.22;
  const cw = 560;
  const ox0 = 40;
  const SEG = [{ y0: 0, y1: 300, a: 20, n: '头' }, { y0: 300, y1: 950, a: 15, n: '躯干' }, { y0: 950, y1: LEN, a: 10, n: '腿' }];
  const segAt = (y) => SEG.find((q) => y >= q.y0 && y < q.y1) ?? SEG[2];
  let g = '';
  g += T(ox0, 34, '横向分段（Hill-Rom 专利）和斜线（方案 A）', { size: 17, bold: true });
  g += legendRow(ox0, 62, [['fill', '侧倾的板'], ['fold', '铰（不错开）'], ['cut', '错台'], ['slat', '板条缝']]);
  g += T(ox0 + 560, 63, '床头在左 · 远侧在上 · 床外的数 = 远侧床边的错台（mm）· Hill-Rom 的转轴取床的中线，示意', { size: 12, fill: MUTE });
  const cols = ['Hill-Rom：头 · 躯干 · 腿各倾一个角，往脚递减', '方案 A：骨盆不动，上身沿斜线翻'];
  const ys = [{ y: SH_MID, n: '肩', h: 210 }, { y: 700, n: '腰', h: 140 }, { y: HIP - 5, n: '骨盆', h: 180 }, { y: 1150, n: '大腿', h: 160 }];
  cols.forEach((name, i) => {
    const ox = ox0 + i * cw;
    const oy = 150;
    g += T(ox, 106, name, { size: 14, bold: true });
    const { g: bg, X } = miniBed(ox, oy, sp);
    if (i === 0) {
      for (const q of SEG) g += P([X(-HALF, q.y0), X(HALF, q.y0), X(HALF, q.y1), X(-HALF, q.y1)], { close: true, fill: ACC_L, stroke: 'none' });
      g += bodyPlan(X, sp);
      g += bg;
      for (let y = 152; y < 950; y += 152) if (Math.abs(y - 300) > 40 && Math.abs(y - 950) > 60) g += crease(X(-HALF, y), X(HALF, y), 'slat');
      for (const y of [300, 950]) g += crease(X(-HALF, y), X(HALF, y), 'cut');
      for (const q of SEG) { const p = X(HALF + 70, (q.y0 + q.y1) / 2); g += T(p[0], p[1], `${q.n} ${q.a}°`, { size: 12, anchor: 'middle' }); }
      for (let k = 0; k < 2; k++) {
        const y = SEG[k].y1;
        const d = HALF * (Math.sin(deg(SEG[k].a)) - Math.sin(deg(SEG[k + 1].a)));
        const p = X(-HALF - 40, y);
        g += T(p[0], p[1], `${r0(d)}`, { size: 13, bold: true, anchor: 'middle' });
      }
    } else {
      const PC = pieces();
      for (const k of ['T', 'Pm']) g += P(PC[k].map(([x, y]) => X(x, y)), { close: true, fill: ACC_L, stroke: 'none' });
      g += bodyPlan(X, sp);
      g += bg;
      g += schemeA(X, { shade: false });
      const p = X(-HALF - 40, HIP);
      g += T(p[0] - 30, p[1] + 4, `${r0(hipStep(-HALF, st))}`, { size: 13, bold: true, anchor: 'middle' });
      const q = X(HALF + 70, 300);
      g += T(q[0], q[1], '翻 20°', { size: 12, anchor: 'middle' });
    }
    // 横剖面（从脚那头看：+X 在屏幕左），每个位置一小格
    const se = 0.09;
    const sy = oy + W * sp + 130;
    ys.forEach((c, j) => {
      const cx = ox + 60 + j * 130;
      const V = (x, z) => [cx - x * se, sy - z * se];
      const prof = [];
      let ang;
      if (i === 0) {
        ang = segAt(c.y).a;
        for (let x = -HALF; x <= HALF; x += 20) prof.push(V(x * Math.cos(deg(ang)), -x * Math.sin(deg(ang))));
      } else {
        ang = Math.abs(rollOf(c.h, c.y, st));
        for (let x = -HALF; x <= HALF; x += 10) {
          if (x < lineX(c.y, 1) && c.y < HIP) { const q = xfTip([x, c.y, T_MAT], 'T', st); prof.push(V(q[0], q[2] - T_MAT)); } else prof.push(V(x, 0));
        }
      }
      g += L(...V(-HALF - 40, 0), ...V(HALF + 40, 0), { stroke: HAIR, w: 0.8 });
      // 身体横剖面（跟着板转的估算）
      const bc = V(0, 90);
      g += `<ellipse cx="${f1(bc[0])}" cy="${f1(bc[1])}" rx="${f1(c.h * se)}" ry="${f1(90 * se)}" transform="rotate(${f1(-ang)} ${f1(V(0, 0)[0])} ${f1(V(0, 0)[1])})" fill="${BODY}"/>`;
      g += P(prof, { w: 2.2, stroke: ACC });
      g += T(cx, sy + 30, `${c.n} ${ang.toFixed(0)}°`, { size: 12, anchor: 'middle', bold: true });
    });
    g += T(ox, sy - 62, '从脚那头看', { size: 11, fill: MUTE });
  });
  B_HIP = keep;
  return { W: ox0 + 2 * cw, H: 150 + W * sp + 130 + 60, body: g };
}

// ── 图 4：实际起身后，远侧床边多出来的 76 mm 往哪去
function sheetSurplus() {
  const keep = B_HIP;
  B_HIP = 180;
  const st = { back: 30, knee: 10, tip: 20, side: 1 };
  const X0 = -HALF;
  const n0 = xf([0, 0, 0], 'seat', st);
  const tv = sub(xf([0, 1, 0], 'seat', st), n0);
  const uv = sub(xf([0, 0, 1], 'seat', st), n0);
  const s0 = xf([X0, HIP, T_MAT], 'seat', st);
  const toSeat = (p) => [dot(sub(p, s0), tv), dot(sub(p, s0), uv)]; // 座板坐标：沿座板往脚 / 垂直座板往上，原点 = 座板这边的髋角
  const a0 = xf([X0, HIP, T_MAT], 'Pm', st);
  const k0 = xf([X0, KNEE, T_MAT], 'seat', st);
  const A = toSeat(a0);
  const K = toSeat(k0);
  const L0 = KNEE - HIP;
  const d3 = Math.hypot(...sub(a0, k0));
  const ox = 60;
  const ox2 = 700;
  let g = HATCH;
  g += T(ox, 34, `实际起身后，远侧床边多出 ${r0(L0 - d3)}`, { size: 17, bold: true });
  g += T(ox, 60, '远侧床边的侧立面，按座板摆平画 · 背 30°、腿 10° 以后再翻 20° · 方案 A · mm', { size: 12, fill: MUTE });
  // 左上：怎么多出来的
  {
    const s = 0.55;
    const oy = 330;
    const V = ([u, v]) => [ox + 150 + u * s, oy - v * s];
    g += P([V([-60, 0]), V([L0 + 60, 0]), V([L0 + 60, -110]), V([-60, -110])], { close: true, fill: SOFT, stroke: 'none' });
    g += P([V([-60, 0]), V([L0 + 60, 0])], { w: 1.4 });
    const blk = [a0, xf([X0, HIP - 260, T_MAT], 'Pm', st), xf([X0, HIP - 260, T_MAT - 110], 'Pm', st), xf([X0, HIP, T_MAT - 110], 'Pm', st)].map(toSeat);
    g += P(blk.map(V), { close: true, fill: ACC_L, stroke: INK, w: 1 });
    g += P([V(blk[0]), V(blk[1])], { w: 2.4, stroke: ACC });
    g += P([V(A), V(K)], { w: 1.2, dash: '5 4' });
    const pa = V(A);
    const pf = V([A[0], 0]);
    g += L(pa[0], pa[1], pf[0], pf[1], { stroke: MUTE, w: 0.8, dash: '2 3' });
    g += T(pa[0] + 6, (pa[1] + pf[1]) / 2 + 12, `${r0(A[1])}`, { size: 12, fill: INK, halo: true });
    g += dimH(V([0, 0])[0], pf[0], pf[1] + 20, `${r0(A[0])}`, { below: true, stroke: INK });
    g += C(...V([0, 0]), 3.6, { fill: INK, stroke: INK }) + C(...V(K), 3.6, { fill: INK, stroke: INK }) + C(...pa, 3.6, { fill: ACC, stroke: ACC });
    g += T(V([0, 0])[0] - 10, V([0, 0])[1] + 4, '髋角（座板）', { size: 11, fill: MUTE, anchor: 'end', halo: true });
    g += T(pa[0] + 10, pa[1] - 8, '髋角（背板）', { size: 11, fill: MUTE, halo: true });
    g += T(V(K)[0] + 8, V(K)[1] - 8, '膝角', { size: 11, fill: MUTE, halo: true });
    g += dimH(V([0, 0])[0], V(K)[0], V([0, 0])[1] + 75, `床边原长 ${L0}`, { below: true });
    const m = V([(A[0] + K[0]) / 2, (A[1] + K[1]) / 2]);
    g += T(m[0], m[1] - 10, `现在只隔 ${r0(d3)}`, { size: 14, bold: true, anchor: 'middle', halo: true });
  }
  // 三个去处
  const bs = 0.6;
  const chord = d3;
  const arcHalf = (c, Lc) => { let lo = 1e-4; let hi = Math.PI * 0.999; for (let it = 0; it < 80; it++) { const mid = (lo + hi) / 2; if (2 * mid * (c / (2 * Math.sin(mid))) > Lc) hi = mid; else lo = mid; } return (lo + hi) / 2; };
  const hf = arcHalf(chord, L0);
  const R = chord / (2 * Math.sin(hf));
  const sag = R * (1 - Math.cos(hf));
  const arcPt = (k, n, off = 0) => { const t = Math.PI / 2 + hf - (2 * hf * k) / n; return [chord / 2 + (R + off) * Math.cos(t), sag - R + (R + off) * Math.sin(t)]; };
  const ends = (W2) => C(...W2([0, 0]), 3.2, { fill: ACC, stroke: ACC }) + C(...W2([chord, 0]), 3.2, { fill: INK, stroke: INK });
  // ① 床板拱起来
  {
    const by = 270;
    const W2 = ([u, v]) => [ox2 + 20 + u * bs, by - v * bs];
    g += T(ox2, 110, '① 床板拱起来', { size: 14, bold: true });
    g += P([W2([0, 0]), W2([chord, 0])], { w: 1, dash: '5 4' });
    const pts = [];
    for (let k = 0; k <= 40; k++) pts.push(W2(arcPt(k, 40)));
    g += P(pts, { w: 2.4, stroke: INK });
    const sag2 = (L0 / 2) * Math.sin(Math.acos(chord / L0));
    g += P([[0, 0], [chord / 2, sag2], [chord, 0]].map(W2), { w: 1.2, stroke: MUTE, dash: '3 3' });
    const mid = W2([chord / 2, 0]);
    const top = W2([chord / 2, sag]);
    g += L(mid[0], mid[1], top[0], top[1], { stroke: INK, w: 0.8 });
    g += T(top[0] - 8, (mid[1] + top[1]) / 2 + 4, `弧 ${r0(sag)}`, { size: 12, anchor: 'end', halo: true });
    const pk = W2([chord / 2, sag2]);
    g += T(pk[0] + 10, pk[1] + 2, `一个尖 ${r0(sag2)}`, { size: 12, fill: MUTE, halo: true });
    g += ends(W2);
    const nZ = 8;
    const sZ = (L0 / nZ) * Math.sin(Math.acos(chord / L0));
    const zy = by + 70;
    const Wz = ([u, v]) => [ox2 + 20 + u * bs, zy - v * bs];
    const zz = [];
    for (let k = 0; k <= nZ; k++) zz.push([(chord * k) / nZ, k % 2 ? sZ : 0]);
    g += P([Wz([0, 0]), Wz([chord, 0])], { w: 1, dash: '5 4' });
    g += P(zz.map(Wz), { w: 2, stroke: INK });
    g += ends(Wz);
    g += T(Wz([chord, 0])[0] + 12, zy - 4, `四个尖 ${r0(sZ)}`, { size: 12 });
    g += T(ox2 + 20, zy + 28, `每道折都是 ${r0((2 * Math.acos(chord / L0) * 180) / Math.PI)}°，不管几个尖`, { size: 12 });
  }
  // ② 床边切成横条（平面）
  {
    const by = 560;
    g += T(ox, 455, '② 床边切成横条（平面）', { size: 14, bold: true });
    const ps = 0.3;
    const strip = (x0, label, shift) => {
      const Xp = (x, y) => [x0 + (y - HIP) * ps, by - 70 + (x + HALF) * ps];
      let h = P([Xp(-HALF, HIP + shift), Xp(-HALF, KNEE), Xp(-B_HIP, KNEE), Xp(-B_HIP, HIP)], { close: true, fill: '#ffffff', stroke: INK, w: 1 });
      const n = 6;
      for (let k = 1; k < n; k++) {
        const y = HIP + (k * L0) / n;
        h += crease(Xp(-HALF, y + shift * (1 - k / n)), Xp(-B_HIP, y), 'slat');
      }
      h += crease(Xp(-B_HIP, HIP), Xp(-B_HIP, KNEE), 'fold');
      h += dimH(Xp(-HALF, HIP + shift)[0], Xp(-HALF, KNEE)[0], Xp(-HALF, HIP)[1] - 10, `${r0(L0 - shift)}`);
      const b = Xp(-B_HIP, HIP);
      h += T(b[0], b[1] + 18, '髋', { size: 11, fill: MUTE, anchor: 'middle' }) + T(Xp(-B_HIP, KNEE)[0], b[1] + 18, '膝', { size: 11, fill: MUTE, anchor: 'middle' });
      h += T(x0, b[1] + 42, label, { size: 12 });
      return h;
    };
    g += strip(ox + 20, '放平', 0);
    g += strip(ox + 230, `远端往脚挪 ${r0(A[0])}，往膝减到 0`, A[0]);
    g += T(ox + 20, by + 120, '上边 = 远侧床边 · 示意', { size: 11, fill: MUTE });
  }
  // ③ 床垫上面那层
  {
    const by = 610;
    const W2 = ([u, v]) => [ox2 + 20 + u * bs, by - v * bs];
    g += T(ox2, 455, '③ 床板拉直了，床垫上面那层', { size: 14, bold: true });
    g += P([W2([0, 0]), W2([chord, 0]), W2([chord, -70]), W2([0, -70])], { close: true, fill: SOFT, stroke: 'none' });
    const lo = [];
    const hi = [];
    for (let k = 0; k <= 40; k++) { const q = arcPt(k, 40); lo.push(W2(q)); hi.push(W2([q[0], q[1] + C_LAYER])); }
    g += P([...lo, ...hi.reverse()], { close: true, fill: '#ffffff', stroke: INK, w: 1 });
    g += P([W2([0, 0]), W2([chord, 0])], { w: 2.4, stroke: INK });
    g += ends(W2);
    const t = W2([chord / 2, sag + C_LAYER]);
    g += T(t[0], t[1] - 10, `这层 ${L0} 长，也只隔 ${r0(chord)}`, { size: 12, anchor: 'middle', halo: true });
    g += T(W2([chord, 0])[0] + 12, W2([0, sag / 2])[1], `鼓起或压缩 ${r0(L0 - chord)}`, { size: 12 });
  }
  B_HIP = keep;
  return { W: ox2 + 520, H: 720, body: g };
}

// ── 图 5：七条路
function sheetOptions() {
  const keep = B_HIP;
  B_HIP = 180;
  const s = 0.11;
  const cwid = 270;
  const ox0 = 40;
  let g = HATCH;
  g += T(ox0, 34, '可以选的七条路', { size: 17, bold: true });
  g += legendRow(ox0, 62, [['fill', '翻起的板'], ['fold', '铰'], ['mtn', '往上拱的折'], ['cut', '错台'], ['slat', '板条缝'], ['hatch', '床垫接住']]);
  const yDiag = (x) => HIP + ((-B_HIP - x) * HIP) / (A_HEAD + B_HIP); // 远侧斜线延长线上：给 x 求 y（x ≤ −180）
  const opts = [
    ['1', '方案 A，错台交给床垫', '缝在骨盆外 · 床垫多 76', (X) => {
      const hz = P([X(-HALF, HIP - 150), X(-B_HIP, HIP - 150), X(-B_HIP, HIP + 150), X(-HALF, HIP + 150)], { close: true, fill: 'url(#hatch)', stroke: 'none' });
      return schemeA(X, { under: hz });
    }],
    ['2a', '全宽横向分段（Hill-Rom）', '每道缝都横过身体 · 骨盆也倾', (X) => {
      let h = '';
      for (const [y0, y1] of [[0, 300], [300, 950], [950, LEN]]) h += P([X(-HALF, y0), X(HALF, y0), X(HALF, y1), X(-HALF, y1)], { close: true, fill: ACC_L, stroke: 'none' });
      for (const y of [300, 950]) h += crease(X(-HALF, y), X(HALF, y), 'cut');
      return h;
    }],
    ['2b', '只把远侧一条切成横条', '错台在身体外 · 板条远端挪 89', (X) => {
      let h = P([X(-HALF, HIP), X(-B_HIP, HIP), X(-B_HIP, 1435), X(-HALF, 1435)], { close: true, fill: ACC_L, stroke: 'none' });
      h += schemeA(X, { slit: false });
      for (let y = HIP; y <= 1435; y += 100) h += crease(X(-HALF, y), X(-B_HIP, y), 'slat');
      h += crease(X(-B_HIP, HIP), X(-B_HIP, 1435), 'fold');
      return h;
    }],
    ['3', '骨盆外缘多放几道折痕', '没有缝 · 多一道往上拱的折', (X) => {
      let h = schemeA(X, { slit: false });
      h += crease(X(-B_HIP, HIP), X(-HALF, HIP), 'fold');
      h += crease(X(-B_HIP, HIP), X(-HALF, 1180), 'mtn');
      h += crease(X(-B_HIP, HIP), X(-HALF, 1500), 'fold');
      return h;
    }],
    ['4', '远侧一整块弹性板扭', '没有缝 · 远侧边要缩约 19%', (X) => {
      let h = P([X(-HALF, HIP), X(-B_HIP, HIP), X(-B_HIP, 1435), X(-HALF, 1435)], { close: true, fill: ACC_L, stroke: ACC, w: 1, dash: '3 3' });
      h += schemeA(X, { slit: false });
      return h;
    }],
    ['5', '床板不翻，床垫里的气囊侧倾', '没有板缝 · 板上看不出翻', (X) => {
      let h = '';
      const zones = [[0, 520, 1], [520, 935, 0.75], [935, 1334, 0.45], [1334, LEN, 0.2]];
      for (const [y0, y1, o] of zones) h += `<path d="M${X(-HALF, y0).map(f1).join(' ')}L${X(HALF, y0).map(f1).join(' ')}L${X(HALF, y1).map(f1).join(' ')}L${X(-HALF, y1).map(f1).join(' ')}Z" fill="${ACC_L}" opacity="${o}"/>`;
      return h;
    }],
    ['6', '背还平着就先翻', '斜线可通到床边 · 起身顺序要改', (X) => {
      const ye = yDiag(-HALF);
      let h = P([X(-B_HIP, HIP), X(-HALF, ye), X(-HALF, HIP)], { close: true, fill: ACC_L, stroke: 'none' });
      h += schemeA(X, { slit: false });
      h += crease(X(-B_HIP, HIP), X(-HALF, ye), 'fold');
      return h;
    }],
  ];
  opts.forEach(([no, name, note, fn], i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const ox = ox0 + col * cwid;
    const oy = 110 + row * 215;
    const { g: bg, X } = miniBed(ox, oy, s);
    g += fn(X) + bg;
    g += T(ox, oy + W * s + 32, `${no}  ${name}`, { size: 13, bold: true });
    g += T(ox, oy + W * s + 52, note, { size: 12, fill: MUTE });
  });
  g += T(ox0 + 3 * cwid, 110 + 215 + 20, '床头在左 · 出口在下 · 往出口翻 20°', { size: 12, fill: MUTE });
  B_HIP = keep;
  return { W: ox0 + 4 * cwid, H: 110 + 215 + W * s + 80, body: g };
}

// 两种画法的数
for (const b of [0, 180]) {
  const keep = B_HIP;
  B_HIP = b;
  const st = { tip: 20, side: 1 };
  console.log(`\n斜线从髋线上离中线 ${b} 出发：交叉点 y=${r0(yCross())}；肩高处斜线 x=${r0(lineX(SH_MID, 1))}`);
  console.log(`  转角 肩 ${Math.abs(rollOf(210, SH_MID, st)).toFixed(1)}° · 腰 ${Math.abs(rollOf(140, 700, st)).toFixed(1)}° · 骨盆 ${Math.abs(rollOf(180, HIP, st)).toFixed(1)}°`);
  console.log(`  髋线错台 x=−100 ${r0(hipStep(-100, st))} · −180 ${r0(hipStep(-180, st))} · −250 ${r0(hipStep(-250, st))} · −600 ${r0(hipStep(-600, st))}`);
  const c = [0, yCross() / 3, 0];
  const pp = xfTip(c, 'T', st);
  console.log(`  推杆（y=${r0(yCross() / 3)}）顶起 ${r0(pp[2])}，横移 ${r0(Math.abs(pp[0]))}`);
  B_HIP = keep;
}

const sheets = [['backrest-plan', sheetPlan()], ['backrest-tip', sheetTip()], ['backrest-getup', sheetGetup()], ['backrest-shear', sheetShear()], ['backrest-axo', sheetAxo()], ['backrest-edge', sheetEdge()], ['backrest-slats', sheetSlats()], ['backrest-slats-3d', sheetSlats3d()],
  ['fold-vertex', sheetVertex()], ['fold-hinge', sheetHinge()], ['fold-hillrom', sheetHillRom()], ['fold-surplus', sheetSurplus()], ['fold-options', sheetOptions()]];
const files = sheets.map(([name, p]) => [name, { W: Math.ceil(p.W), H: Math.ceil(p.H), svg: sheet(Math.ceil(p.W), Math.ceil(p.H), p.body) }]);
for (const [name, p] of files) writeFileSync(join(OUT, `${name}.svg`), p.svg);
try {
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  for (const [name, p] of files) {
    const pg = await b.newPage({ viewport: { width: p.W, height: p.H }, deviceScaleFactor: 2 });
    await pg.setContent(`<html><body style="margin:0">${p.svg}</body></html>`);
    await pg.screenshot({ path: join(OUT, `${name}.png`), clip: { x: 0, y: 0, width: p.W, height: p.H } });
    await pg.close();
  }
  // 动图：板条怎么抬（12-06）
  {
    const A = slatsAnimFrames();
    const dir = join(tmpdir(), `slats-anim-${process.pid}`);
    mkdirSync(dir, { recursive: true });
    const pg = await b.newPage({ viewport: { width: A.w, height: A.h }, deviceScaleFactor: 1 });
    const bufs = [];
    for (const svg of A.frames) { await pg.setContent(`<html><body style="margin:0">${svg}</body></html>`); bufs.push(await pg.screenshot({ clip: { x: 0, y: 0, width: A.w, height: A.h } })); }
    await pg.close();
    const n = bufs.length - 1;
    const seq = [...Array(10).fill(0), ...bufs.map((_, i) => i), ...Array(16).fill(n), ...bufs.map((_, i) => n - i), ...Array(6).fill(0)];
    seq.forEach((i, j) => writeFileSync(join(dir, `f${String(j).padStart(4, '0')}.png`), bufs[i]));
    const gif = join(OUT, 'backrest-slats-move.gif');
    const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '12', '-i', join(dir, 'f%04d.png'), '-vf', 'split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=none', '-loop', '0', gif]);
    rmSync(dir, { recursive: true, force: true });
    if (r.status !== 0) console.log('（没有 ffmpeg，动图没出）', String(r.stderr ?? r.error));
  }
  await b.close();
} catch (e) {
  console.log('（没有 playwright，只出 SVG）', e.message);
}
console.log('\n出图 →', OUT);
