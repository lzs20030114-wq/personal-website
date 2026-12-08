// 单元成形的实物做法：机构的剖面与平面（课后清单 2-A1 的配图）。
//
// 画的是研究稿 reports/单元成形的实现办法研究.md 里挑出的那一种做法（伞式）：
// 台面那一段带子背面贴板条当伞骨，下面一根撑杆接到芯上的下根环，
// 上根环随芯缩短往下走，三角形 A–B–C 三条边都定了，形状就定了。
// 这是方案示意，没有做过样件；尺寸取 Lab 2-15 方台的数（厚 65 mm，挑出按边档 266 mm）。
//
// 左下那张对照图里十颗键的位置，读的是 key-load-probe.mjs 写出的检查结果。
//
// 用法：node scripts/skin-keys/mechanism-draft.mjs [输出目录=项目二_单元成形的实现办法]

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, process.argv[2] ?? '项目二_单元成形的实现办法');
mkdirSync(OUT, { recursive: true });

const FONT = `font-family="'Noto Sans CJK SC','PingFang SC','Source Han Sans SC','WenQuanYi Zen Hei',sans-serif"`;
const PAPER = '#fbfaf7';
const INK = '#222';
const MUTE = '#8a847a';
const HAIR = '#cfc8ba';
const GREEN = '#2f7d5b'; // 布里变成台面的那一段
const KEY = '#e06b3d'; // 仿真里的键，和实物里替它的件

// —— 尺寸（mm）——
const H = 65; // 台面厚 = 根部上下两点的距离
const L = 266; // 台面段的长度（边档的挑出）
const S = Math.hypot(L, H); // 撑杆
const D_MAX = L + S; // 带子直着时上下根环的距离

/** 下根环 B 在 (0,0)，上根环 A 在 (0,d)。台面外端 C 的位置。 */
function tipAt(d) {
  const y = (d * d + S * S - L * L) / (2 * d);
  const x = Math.sqrt(Math.max(0, S * S - y * y));
  return { x, y };
}

const W = 1280;
const HT = 930;
const M = 36;
let g = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${HT}" viewBox="0 0 ${W} ${HT}">`;
g += `<rect width="${W}" height="${HT}" fill="${PAPER}"/>`;
g += `<defs><marker id="ah" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0.8 L7 4 L0 7.2" fill="none" stroke="${INK}" stroke-width="1.1"/></marker></defs>`;

const t = (x, y, s, o = {}) =>
  `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${o.size ?? 11}" fill="${o.fill ?? INK}" text-anchor="${o.anchor ?? 'start'}" ${o.bold ? 'font-weight="700"' : ''} ${FONT}>${s}</text>`;
const line = (x1, y1, x2, y2, o = {}) =>
  `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 1}" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''} ${o.cap ? 'stroke-linecap="round"' : ''} ${o.arrow ? 'marker-end="url(#ah)"' : ''}/>`;

/** 一段背面贴板条的带子：粗绿线 + 下侧的短刻度。 */
function rib(x1, y1, x2, y2, k) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  // 板条贴在台面朝下的那一面
  let nx = -uy;
  let ny = ux;
  if (ny < 0 || (Math.abs(ny) < 1e-6 && nx > 0)) {
    nx = -nx;
    ny = -ny;
  }
  let s = line(x1, y1, x2, y2, { stroke: GREEN, w: 3.2, cap: true });
  const step = 22 * k;
  for (let a = step / 2; a < len - 2; a += step) {
    const px = x1 + ux * a;
    const py = y1 + uy * a;
    s += line(px, py, px + nx * 5, py + ny * 5, { stroke: GREEN, w: 1.1 });
  }
  return s;
}

// ———————————————————————————— 上排：一条带的剖面，五个时刻
const K = 0.5; // px / mm
const ROW1_TOP = 64;
const CELL_W = (W - 2 * M) / 5;
const BASE_Y = ROW1_TOP + 372; // 下根环 B 的高度
g += t(M, 34, '一条带 · 剖面', { size: 13, bold: true });
g += t(M + 96, 34, '芯缩短 → 上根环下行 → 台面张开', { size: 11, fill: MUTE });

const STATES = [
  { d: D_MAX, name: '01 直带' },
  { d: 440, name: '02' },
  { d: 250, name: '03' },
  { d: H, name: '04 成台' },
  { d: H, name: '05 让路', away: true },
];

STATES.forEach((st, i) => {
  const cx = M + CELL_W * i + 58; // 带子所在的竖线（站位圆）
  const coreX = cx - 16; // 芯的轴线
  const top = ROW1_TOP + 8;
  const by = BASE_Y;
  // 让路：这条带的上根点由收布卷轴单独往上收
  const d = st.away ? 250 : st.d;
  const ay = by - d * K;
  const C = tipAt(d);
  const tx = cx + C.x * K;
  const ty = by - C.y * K;

  g += t(M + CELL_W * i, ROW1_TOP - 6, st.name, { size: 11, bold: true });
  // 芯
  g += line(coreX, top, coreX, by + 46, { stroke: HAIR, w: 5 });
  g += line(coreX, top, coreX, by + 46, { stroke: MUTE, w: 0.6 });
  // 上面、下面贴着芯的带子
  g += line(cx, top, cx, ay, { w: 1.3 });
  g += line(cx, by, cx, by + 46, { w: 1.3 });
  // 让路那一格：别的带还成着台，画成虚线
  if (st.away) {
    const F = tipAt(H);
    g += line(cx, by - H * K, cx + F.x * K, by - F.y * K, { stroke: MUTE, w: 1, dash: '4 3' });
    g += line(cx, by, cx + F.x * K, by - F.y * K, { stroke: MUTE, w: 1, dash: '4 3' });
    g += line(coreX - 16, ay + 26, coreX - 16, ay + 2, { w: 1, arrow: true });
    g += t(coreX - 24, ay + 18, '收 185', { size: 10, fill: MUTE, anchor: 'end' });
  }
  // 伞骨与撑杆
  g += rib(cx, ay, tx, ty, K);
  g += line(cx, by, tx, ty, { stroke: KEY, w: 2.2, cap: true });
  // 根环
  g += `<rect x="${coreX - 7}" y="${ay - 4}" width="${cx - coreX + 9}" height="8" fill="${PAPER}" stroke="${INK}" stroke-width="1.1"/>`;
  g += `<rect x="${coreX - 7}" y="${by - 4}" width="${cx - coreX + 9}" height="8" fill="${INK}"/>`;
  g += `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="2.6" fill="${PAPER}" stroke="${INK}" stroke-width="1"/>`;
  // 上根环的运动
  if (i > 0 && i < 4) g += line(coreX - 16, ay - 26, coreX - 16, ay - 4, { w: 1, arrow: true });
  // AB 的尺寸
  const dx = coreX - 30;
  if (!st.away) {
    g += line(dx, ay, dx, by, { stroke: MUTE, w: 0.7 });
    g += line(dx - 3, ay, dx + 3, ay, { stroke: MUTE, w: 0.7 });
    g += line(dx - 3, by, dx + 3, by, { stroke: MUTE, w: 0.7 });
    g += t(dx - 4, (ay + by) / 2 + 4, `${Math.round(d)}`, { size: 10, fill: MUTE, anchor: 'end' });
  }
  if (i === 0) {
    g += t(cx + 8, ay + 4, 'A 上根环', { size: 10 });
    g += t(cx + 8, by + 4, 'B 下根环', { size: 10 });
    g += t(cx + 8, (ay + by) / 2 - 60, '台面段', { size: 10, fill: GREEN });
    g += t(cx + 8, (ay + by) / 2 + 84, '撑杆', { size: 10, fill: KEY });
    g += t(coreX - 4, by + 62, '芯', { size: 10, fill: MUTE, anchor: 'middle' });
  }
  if (i === 3) {
    // 可选的底布
    g += line(tx, ty, tx, ty + H * K, { stroke: INK, w: 0.9, dash: '3 3' });
    g += line(cx, by, tx, ty + H * K, { stroke: INK, w: 0.9, dash: '3 3' });
    g += line(cx, ay - 12, tx, ay - 12, { stroke: MUTE, w: 0.7 });
    g += line(cx, ay - 15, cx, ay - 9, { stroke: MUTE, w: 0.7 });
    g += line(tx, ay - 15, tx, ay - 9, { stroke: MUTE, w: 0.7 });
    g += t((cx + tx) / 2, ay - 16, `${L}`, { size: 10, fill: MUTE, anchor: 'middle' });
    g += t(tx + 6, ty + H * K * 0.5 + 4, `${H}`, { size: 10, fill: MUTE });
    g += t(tx + 6, ty - 6, 'C', { size: 10 });
  }
});

// ———————————————————————————— 下排左：仿真里的十颗键 → 实物里的三样
const ROW2_TOP = BASE_Y + 112;
g += line(M, ROW2_TOP - 26, W - M, ROW2_TOP - 26, { stroke: HAIR, w: 1 });
g += t(M, ROW2_TOP, '键换成什么', { size: 13, bold: true });

let probe = null;
try {
  probe = JSON.parse(readFileSync(join(ROOT, 'research_notes/单元成形的实现办法研究/键的受力检查.json'), 'utf8'));
} catch {
  /* 没有检查结果就按等距画 */
}
const tier = probe?.report?.find((r) => r.tier === '边') ?? null;
const spans = tier ? tier.single.map((s) => s.span) : [68, 62, 54, 48, 42, 34, 28, 22, 14, 8];
const sMax = Math.max(...spans);
const sMin = Math.min(...spans);

const K2 = 0.78;
const boxY = ROW2_TOP + 70;
function boxProfile(x0, real) {
  const x1 = x0 + L * K2;
  const yb = boxY + H * K2;
  let s = '';
  // 芯与根部
  s += line(x0 - 14, boxY - 40, x0 - 14, yb + 40, { stroke: HAIR, w: 5 });
  s += line(x0, boxY - 40, x0, boxY, { w: 1.3 });
  s += line(x0, yb, x0, yb + 40, { w: 1.3 });
  if (!real) {
    // 仿真：上下两层都是布，十颗键
    s += line(x0, boxY, x1, boxY, { stroke: GREEN, w: 3 });
    s += line(x1, boxY, x1, yb, { stroke: GREEN, w: 3 });
    s += line(x0, yb, x1, yb, { stroke: GREEN, w: 3 });
    spans.forEach((sp, j) => {
      const x = x0 + ((sMax - sp) / (sMax - sMin)) * (L * K2 - 10);
      const loaded = j === 0;
      s += line(x, boxY + 2, x, yb - 2, { stroke: KEY, w: loaded ? 3.4 : 1.1 });
      s += t(x + (loaded ? 6 : 0), yb + 16, `${j + 1}`, { size: 9, fill: loaded ? KEY : MUTE, anchor: 'middle' });
    });
  } else {
    s += rib(x0, boxY, x1, boxY, K2);
    s += line(x0, yb, x1, boxY, { stroke: KEY, w: 2.4, cap: true });
    // 根部的止挡
    s += `<rect x="${x0 - 22}" y="${boxY - 4}" width="24" height="${H * K2 + 8}" fill="none" stroke="${KEY}" stroke-width="2"/>`;
    // 可选的底布，挂两根定长的软绳
    s += line(x1, boxY, x1, yb, { w: 0.9, dash: '3 3' });
    s += line(x0, yb, x1, yb, { w: 0.9, dash: '3 3' });
    [0.42, 0.74].forEach((f) => {
      const x = x0 + f * L * K2;
      s += line(x, boxY + 2, x, yb, { stroke: KEY, w: 0.9 });
    });
    s += `<circle cx="${x1.toFixed(1)}" cy="${boxY}" r="2.6" fill="${PAPER}" stroke="${INK}" stroke-width="1"/>`;
  }
  return s;
}
const bx1 = M + 40;
const bx2 = M + 40 + L * K2 + 110;
g += t(bx1 - 22, boxY - 52, '仿真', { size: 11, bold: true });
g += boxProfile(bx1, false);
g += t(bx1, boxY + H * K2 + 62, '1 受压，松开后两端合拢 54', { size: 10, fill: KEY });
g += t(bx1, boxY + H * K2 + 78, '2–10 单独松开，位置不变', { size: 10, fill: MUTE });
g += t(bx1, boxY + H * K2 + 94, '只留 1 · 6 · 10，最大偏差 0.9', { size: 10, fill: MUTE });

g += line(bx1 + L * K2 + 26, boxY + H * K2 / 2, bx2 - 44, boxY + H * K2 / 2, { w: 1, arrow: true });
g += t(bx2 - 22, boxY - 52, '实物（方案示意）', { size: 11, bold: true });
g += boxProfile(bx2, true);
g += t(bx2 - 22, boxY + H * K2 + 62, '止挡：上根环落在下根环上，隔开 65', { size: 10, fill: KEY });
g += t(bx2 - 22, boxY + H * K2 + 78, '撑杆：一头铰在下根环，一头铰在台面外端', { size: 10, fill: KEY });
g += t(bx2 - 22, boxY + H * K2 + 94, '板条：贴在台面段背面，直着能受弯', { size: 10, fill: GREEN });

// ———————————————————————————— 下排右：一台单元的平面
const PX = W - M - 215;
const PY = ROW2_TOP + 150;
const KP = 0.4; // px / mm
const HALF = 345; // 方台半边长
const R0 = 122; // 带子的站位圆
g += t(PX - 215, ROW2_TOP, '一台单元 · 平面', { size: 13, bold: true });
g += `<rect x="${PX - HALF * KP}" y="${PY - HALF * KP}" width="${2 * HALF * KP}" height="${2 * HALF * KP}" fill="none" stroke="${INK}" stroke-width="0.9" stroke-dasharray="5 4"/>`;
g += `<circle cx="${PX}" cy="${PY}" r="${R0 * KP}" fill="none" stroke="${INK}" stroke-width="1.1"/>`;
g += `<circle cx="${PX}" cy="${PY}" r="${24 * KP}" fill="${HAIR}" stroke="${MUTE}" stroke-width="0.7"/>`;
const reachOf = {};
for (let i = 0; i < 20; i++) {
  const a = ((9 + 18 * i) * Math.PI) / 180;
  const c = Math.abs(Math.cos(a));
  const s = Math.abs(Math.sin(a));
  const r = HALF / Math.max(c, s);
  const x0 = PX + Math.cos(a) * R0 * KP;
  const y0 = PY - Math.sin(a) * R0 * KP;
  const x1 = PX + Math.cos(a) * r * KP;
  const y1 = PY - Math.sin(a) * r * KP;
  g += line(x0, y0, x1, y1, { stroke: GREEN, w: 3, cap: true });
  // 上夹环里每条带一个收布卷轴
  g += `<circle cx="${(PX + Math.cos(a) * (R0 - 26) * KP).toFixed(1)}" cy="${(PY - Math.sin(a) * (R0 - 26) * KP).toFixed(1)}" r="2.2" fill="${INK}"/>`;
  if (Math.cos(a) > 0 && Math.sin(a) < 0) reachOf[Math.round(r - R0)] = { x1, y1, a };
}
// 三档挑出的数
Object.entries(reachOf)
  .sort((p, q) => Number(p[0]) - Number(q[0]))
  .forEach(([mm, p], j) => {
    const names = ['面', '边', '角'];
    // 数取引擎里量到的挑出（key-load-probe），量不到时用方台的几何
    const eng = probe?.report?.find((r) => r.tier === names[j])?.tipReachMm;
    g += t(p.x1 + 8, p.y1 + 14, `${names[j]} ${Math.round(eng ?? Number(mm))}`, { size: 10, fill: MUTE });
  });
g += t(PX - HALF * KP, PY + HALF * KP + 18, `方台 ${2 * HALF}`, { size: 10, fill: MUTE });
// 驱动
const lx = PX - 215 - 200;
g += t(lx, ROW2_TOP + 44, '每台的驱动', { size: 11, bold: true });
g += `<rect x="${lx}" y="${ROW2_TOP + 60}" width="10" height="10" fill="${HAIR}" stroke="${MUTE}" stroke-width="0.7"/>`;
g += t(lx + 18, ROW2_TOP + 69, '吊杆 1 · 芯 1', { size: 10 });
g += `<circle cx="${lx + 5}" cy="${ROW2_TOP + 86}" r="2.4" fill="${INK}"/>`;
g += t(lx + 18, ROW2_TOP + 90, '收布卷轴 20', { size: 10 });
g += line(lx, ROW2_TOP + 108, lx + 12, ROW2_TOP + 108, { stroke: KEY, w: 2.2 });
g += t(lx + 18, ROW2_TOP + 112, '键 0', { size: 10 });

// ———————————————————————————— 图例
const ly = HT - 26;
g += line(M, ly - 20, W - M, ly - 20, { stroke: HAIR, w: 1 });
g += line(M, ly, M + 22, ly, { stroke: GREEN, w: 3.2 });
g += t(M + 30, ly + 4, '布里变成台面的那一段', { size: 10 });
g += line(M + 190, ly, M + 212, ly, { stroke: KEY, w: 2.4 });
g += t(M + 220, ly + 4, '仿真里的键 / 实物里替它的件', { size: 10 });
g += line(M + 420, ly, M + 442, ly, { w: 0.9, dash: '3 3' });
g += t(M + 450, ly + 4, '可选的底布', { size: 10 });
g += line(M + 548, ly, M + 570, ly, { stroke: MUTE, w: 1, dash: '4 3' });
g += t(M + 578, ly + 4, '别的带', { size: 10 });
g += t(W - M, ly + 4, '示意。单位 mm。没有做过样件。', { size: 10, fill: MUTE, anchor: 'end' });
g += `</svg>`;

writeFileSync(join(OUT, 'mechanism.svg'), g);
console.log(`撑杆 ${S.toFixed(1)} mm · 直带时 AB ${D_MAX.toFixed(0)} mm · 成台时 AB ${H} mm · 上根环行程 ${(D_MAX - H).toFixed(0)} mm`);
try {
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  const p = await b.newPage({ deviceScaleFactor: 2 });
  await p.setViewportSize({ width: W, height: HT });
  await p.setContent(`<html><body style="margin:0">${g}</body></html>`);
  await p.screenshot({ path: join(OUT, 'mechanism.png'), clip: { x: 0, y: 0, width: W, height: HT } });
  await b.close();
  console.log(`PNG → ${OUT}`);
} catch (e) {
  console.log('（没有 playwright，只出 SVG）', e.message);
}
