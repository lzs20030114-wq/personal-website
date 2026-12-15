// **同一台单元，伞骨可伸缩**（2026-12-15，作者看过定长那版后「先试着做 B」）：
// 上排是一根伞骨的剖面（缩回 · 两节抽到头 · 三节抽到头），下排是同一台单元伸成的几种轮廓的平面。
//
//   npx vite-node scripts/unit-umbrella/reach-draft.mjs [输出目录]
//
// 写出 <输出目录>/umbrella-reach.{svg,png}（默认 项目二_单元成形的实现办法/）。
// 几何取 src/lib/space/unit-umbrella.ts，平面的画法与演示页共用 draw.ts；右上那张范围图的数读 reach.mjs 写的 umbrella-reach.json（先跑它）。
// 画的是方案示意，没有做过样件；力是压在最外端的力的倍数（静力平衡，估算）。出图原则见 CLAUDE.md。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { UMBRELLA, STRUT, TELE, TELE_STEP, OUTLINES, REACH_MAX, bandAngle, holdDown, loadShare, reachRange } from '../../src/lib/space/unit-umbrella.ts';
import { planSvg, UNIT_CSS, INK, MUTE, HAIR, PAPER, GREEN, KEY } from './draw.ts';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] ?? join(here, '../../项目二_单元成形的实现办法');
const FONT = `font-family="'Noto Sans CJK SC','PingFang SC','Source Han Sans SC','WenQuanYi Zen Hei',sans-serif"`;
const { H, M, STATION, COUNT } = UMBRELLA;
const r0 = (v) => Math.round(v);
const f = (v) => (Math.round(v * 10) / 10).toString();
const t = (x, y, s, o = {}) =>
  `<text x="${f(x)}" y="${f(y)}" ${FONT} font-size="${o.size ?? 12}" fill="${o.fill ?? INK}" text-anchor="${o.anchor ?? 'start'}"${o.bold ? ' font-weight="700"' : ''}>${s}</text>`;

// ── 上排：一根伞骨的剖面。原点在撑杆脚，x 往外，y 朝上；管子的高度画大了一倍，好看清里外 ───────────
const KD = 0.84; // px / mm
const D = { left: 74, right: 34, top: 122, bottom: 78 }; // 毫米：原点四周各留多少
function detail(len, sections, x0, y0, opt = {}) {
  const X = (mm) => x0 + (D.left + mm) * KD;
  const Y = (mm) => y0 + (D.top - mm) * KD;
  const ln = (x1, y1, x2, y2, stroke, w, extra = '') => `<line x1="${f(X(x1))}" y1="${f(Y(y1))}" x2="${f(X(x2))}" y2="${f(Y(y2))}" stroke="${stroke}" stroke-width="${w}"${extra}/>`;
  const box = (x1, y1, x2, y2, fill, stroke, w, extra = '') =>
    `<rect x="${f(X(x1))}" y="${f(Y(y2))}" width="${f((x2 - x1) * KD)}" height="${f((y2 - y1) * KD)}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"${extra}/>`;
  const tick = (x, y, c = INK) => ln(x, y - 4, x, y + 4, c, 0.8);
  let g = '';
  // 筒、下夹环、止挡
  g += box(-D.left + 8, -44, -9, D.top - 14, '#f3f0e8', HAIR, 1);
  g += box(-D.left + 8, -44, 26, 0, '#ece8de', INK, 1.2);
  g += ln(-9, H - 12, 12, H - 12, INK, 2.6);
  // 线：小卷轴 → 根 → 沿内节到外口的滑轮 → 回到外节的里端
  const back = len - TELE.OUTER; // 外节里端离根
  if (sections >= 2) {
    g += `<polyline points="${f(X(8))},${f(Y(-24))} ${f(X(8))},${f(Y(H - 5))} ${f(X(M - 12))},${f(Y(H - 5))}" fill="none" stroke="${INK}" stroke-width="1"/>`;
    g += ln(M - 12, H - 1, Math.min(back, M - 12), H - 1, INK, 1);
    g += `<circle cx="${f(X(M - 12))}" cy="${f(Y(H - 3))}" r="${f(2.6 * KD)}" fill="${PAPER}" stroke="${INK}" stroke-width="1"/>`;
    g += `<circle cx="${f(X(8))}" cy="${f(Y(-24))}" r="${f(9 * KD)}" fill="${PAPER}" stroke="${INK}" stroke-width="1.2"/>`;
  }
  // 撑杆
  g += ln(0, 0, M, H, KEY, 3, ' stroke-linecap="round"');
  // 内节（空心）、外节（实心，套在里面的那一截也画出来）
  g += box(0, H - 11, M, H + 11, '#e3efe8', GREEN, 1.4);
  if (sections >= 2) {
    const l2 = Math.min(len, M + TELE_STEP);
    g += box(l2 - TELE.OUTER, H - 6.5, l2, H + 6.5, GREEN, GREEN, 1, ' fill-opacity="0.82"');
    if (sections >= 3 && len > l2) g += box(len - TELE.OUTER, H - 3, len, H + 3, '#1d5a40', '#1d5a40', 1);
    // 弹簧：把外节往回拉
    const a = 12;
    const b = l2 - TELE.OUTER;
    if (b - a > 6) {
      const n = Math.max(4, Math.round((b - a) / 9));
      const pts = Array.from({ length: n + 1 }, (_, k) => `${f(X(a + ((b - a) * k) / n))},${f(Y(H + 3.4 + (k === 0 || k === n ? 0 : k % 2 ? 3.2 : -3.2)))}`);
      g += `<polyline points="${pts.join(' ')}" fill="none" stroke="${INK}" stroke-width="0.8" stroke-opacity="0.7"/>`;
    }
  }
  // 铰与根
  g += `<circle cx="${f(X(0))}" cy="${f(Y(0))}" r="${f(6 * KD)}" fill="${PAPER}" stroke="${KEY}" stroke-width="1.6"/>`;
  g += `<circle cx="${f(X(M))}" cy="${f(Y(H))}" r="${f(6 * KD)}" fill="${PAPER}" stroke="${KEY}" stroke-width="1.6"/>`;
  g += box(-9, H - 9, 9, H + 9, INK, INK, 1);
  // 尺寸：伸出多远（上），撑杆接点（下）
  const yT = H + 30;
  g += ln(0, yT, len, yT, INK, 0.8) + tick(0, yT) + tick(len, yT);
  g += t(X(len / 2), Y(yT) - 5, String(r0(len)), { size: 12, anchor: 'middle', bold: true });
  if (opt.dims) {
    const yB = -56;
    g += ln(0, yB, M, yB, KEY, 0.8) + tick(0, yB, KEY) + tick(M, yB, KEY);
    g += t(X(M / 2), Y(yB) + 14, String(M), { size: 11, anchor: 'middle', fill: KEY });
  }
  if (opt.lap) {
    // 搭接与外节的长
    const yL = H - 26;
    g += ln(len - TELE.OUTER, yL, len, yL, GREEN, 0.8) + tick(len - TELE.OUTER, yL, GREEN) + tick(len, yL, GREEN) + tick(M, yL, GREEN);
    g += t(X((len - TELE.OUTER + M) / 2), Y(yL) + 14, String(r0(M - (len - TELE.OUTER))), { size: 11, anchor: 'middle', fill: GREEN });
    g += t(X((M + len) / 2), Y(yL) + 14, String(r0(len - M)), { size: 11, anchor: 'middle', fill: GREEN });
  }
  // 力：压在最外端 1，根被往上撬多少，撑杆受压多少
  if (opt.load) {
    const arrow = (x, y1, y2, c) => {
      const s = Math.sign(y2 - y1);
      return ln(x, y1, x, y2, c, 1.2) + `<polygon points="${f(X(x))},${f(Y(y2))} ${f(X(x) - 3.4)},${f(Y(y2 - s * 9))} ${f(X(x) + 3.4)},${f(Y(y2 - s * 9))}" fill="${c}"/>`;
    };
    g += arrow(len, H + 62, H + 16, INK) + t(X(len) + 6, Y(H + 50), '1', { size: 12, bold: true });
    g += arrow(-26, H - 4, H + 40, INK) + t(X(-26) - 6, Y(H + 28), holdDown(len).toFixed(2), { size: 12, bold: true, anchor: 'end' });
    g += t(X(M * 0.52), Y(H * 0.52) + 20, loadShare(len).strut.toFixed(1), { size: 12, bold: true, fill: KEY });
  }
  if (opt.names) {
    const lab = (mx, my, s, anchor = 'start') => t(X(mx), Y(my), s, { size: 10.5, fill: MUTE, anchor });
    g += lab(-D.left + 12, D.top - 26, '筒');
    g += lab(-14, H + 16, '根', 'end');
    g += lab(-14, H - 22, '止挡', 'end');
    g += lab(34, -28, '小卷轴');
    g += lab(M * 0.3, H * 0.3 - 12, '撑杆');
    g += lab(64, H + 16, '内节');
  }
  return { g, w: (D.left + len + D.right) * KD, h: (D.top + D.bottom) * KD, X, Y };
}

// ── 下排：几种轮廓的平面（方台摆正，不转） ───────────────────────────────────────────────
const KP = 0.2; // px / mm
const HALF = STATION + reachRange(2)[1] + 42;
const none = Array(COUNT).fill(0);
const view = (reach, sections = 2, extra = {}) => ({ open: 1, lifts: none, layers: 1, cut: 0, flat: true, reach, sections, ...extra });
const span = (r) => `${r0(Math.min(...r))} – ${r0(Math.max(...r))}`;
const rect2 = OUTLINES.rect(0, 2);
const rectLong = 2 * (STATION + REACH_MAX) * Math.cos((1.5 * Math.PI * 2) / COUNT);
const join2 = OUTLINES.join(0, 2);
const meetHalf = Math.max(...join2.map((len, i) => (Math.abs((STATION + len) * Math.cos(bandAngle(i)) - TELE.PITCH / 2) < 0.5 ? Math.abs((STATION + len) * Math.sin(bandAngle(i))) : 0)));
const plans = [
  { no: '01', name: '方 690', sub: `伸出 226 · 266 · 362`, units: [view(OUTLINES.square(), 2, { engine: true })] },
  { no: '02', name: `圆 ⌀ ${r0(2 * (STATION + M))}`, sub: '都缩到 226', units: [view(OUTLINES.round())] },
  { no: '03', name: `长方 ${r0(rectLong)} × 690`, sub: `伸出 ${span(rect2)}`, units: [view(rect2)] },
  { no: '04', name: '一侧伸出', sub: `四条抽到 ${REACH_MAX}`, units: [view(OUTLINES.tongue(0, 2))] },
  { no: '05', name: '两节 · 接到旁边那台', sub: `中间 ${r0(2 * meetHalf)} 接上，角上够不着`, units: [view(join2, 2, { ring: false }), view(OUTLINES.join(Math.PI, 2), 2, { ring: false })] },
  { no: '06', name: '三节 · 整条边接上', sub: `角上抽到 ${r0(OUTLINES.join(0, 3)[2])}`, units: [view(OUTLINES.join(0, 3), 3, { ring: false }), view(OUTLINES.join(Math.PI, 3), 3, { ring: false })] },
];

const Mg = { l: 36, t: 76, r: 36 };
const GAPX = 22;
let body = '';

// 上排
const details = [
  { len: M, sections: 2, name: '缩回', opt: { names: true, dims: true } },
  { len: REACH_MAX, sections: 2, name: '两节，抽到头', opt: { lap: true, load: true } },
  { len: reachRange(3)[1], sections: 3, name: '三节，抽到头', opt: { load: true } },
];
let dx = Mg.l;
let rowH = 0;
let chartRight = 0;
for (const d of details) {
  const r = detail(d.len, d.sections, dx, Mg.t, d.opt);
  body += r.g + t(dx + 4, Mg.t + r.h + 4, d.name, { size: 13 });
  if (d.opt.lap) body += t(r.X(d.len - TELE.OUTER / 2), r.Y(H) - 16, '外节', { size: 10.5, fill: MUTE, anchor: 'middle' }) + t(r.X(60), r.Y(H) + 26, '线', { size: 10.5, fill: MUTE }) + t(r.X(96), r.Y(H) - 16, '弹簧', { size: 10.5, fill: MUTE, anchor: 'middle' });
  dx += r.w + 40;
  rowH = Math.max(rowH, r.h);
}

// 右上：伸出能在多长之间变。一根轴，四行
{
  const data = JSON.parse(readFileSync(join(here, '../../项目二_单元成形的实现办法/umbrella-reach.json'), 'utf8'));
  const KX = 0.5;
  const ax = dx + 96;
  const ay = Mg.t + 44;
  const X = (mm) => ax + mm * KX;
  const rows = [
    { name: '引擎里的键', lo: data.engine.reach[0], hi: data.engine.reach[1], fill: HAIR, n: 13 },
    { name: '定长，三档', ticks: UMBRELLA.RIBS, n: 1 },
    { name: '两节', lo: reachRange(2)[0], hi: reachRange(2)[1], fill: GREEN, n: data.outlines.filter((o) => o.two).length },
    { name: '三节', lo: reachRange(3)[0], hi: reachRange(3)[1], fill: '#1d5a40', n: data.outlines.filter((o) => o.three).length },
  ];
  body += t(ax, ay - 30, '伸出多远', { size: 11.5, fill: MUTE }) + t(X(560), ay - 30, '十三种轮廓', { size: 11.5, fill: MUTE, anchor: 'middle' });
  rows.forEach((r, k) => {
    const y = ay + k * 30;
    body += t(ax - 10, y + 4, r.name, { size: 11.5, anchor: 'end' });
    body += `<line x1="${f(X(0))}" y1="${y}" x2="${f(X(500))}" y2="${y}" stroke="${HAIR}" stroke-width="0.8"/>`;
    if (r.ticks) for (const v of r.ticks) body += `<line x1="${f(X(v))}" y1="${y - 7}" x2="${f(X(v))}" y2="${y + 7}" stroke="${INK}" stroke-width="2"/>`;
    else {
      body += `<rect x="${f(X(r.lo))}" y="${y - 6}" width="${f((r.hi - r.lo) * KX)}" height="12" fill="${r.fill}"/>`;
      body += t(X(r.lo) - 4, y - 9, String(r0(r.lo)), { size: 10, fill: MUTE, anchor: 'middle' }) + t(X(r.hi) + 4, y - 9, String(r0(r.hi)), { size: 10, fill: MUTE, anchor: 'middle' });
    }
    body += t(X(560), y + 4, `${r.n}`, { size: 13, bold: true, anchor: 'middle' });
  });
  chartRight = X(560) + 34;
  const yb = ay + rows.length * 30 - 8;
  for (const v of [0, 100, 200, 300, 400, 500]) body += `<line x1="${f(X(v))}" y1="${yb}" x2="${f(X(v))}" y2="${yb + 4}" stroke="${MUTE}" stroke-width="0.8"/>` + t(X(v), yb + 16, String(v), { size: 10, fill: MUTE, anchor: 'middle' });
}

// 下排
const planTop = Mg.t + rowH + 44;
let px = Mg.l;
for (const p of plans) {
  const w = (2 * HALF + (p.units.length - 1) * TELE.PITCH) * KP;
  p.units.forEach((v, k) => {
    body += `<g class="u" transform="translate(${f(px + (HALF + k * TELE.PITCH) * KP)},${f(planTop + HALF * KP)}) scale(${KP})">${planSvg(v)}</g>`;
  });
  const cy = planTop + 2 * HALF * KP + 22;
  body += t(px + 2, cy, p.no, { size: 13, bold: true }) + t(px + 26, cy, p.name, { size: 13 });
  body += t(px + 2, cy + 19, p.sub, { size: 11.5, fill: MUTE });
  px += w + GAPX;
}
const W = Math.max(px - GAPX, chartRight) + Mg.r;
const HGT = planTop + 2 * HALF * KP + 22 + 19 + 62;

// 图例：一行符号
const ly = HGT - 24;
let lx = Mg.l;
const leg = (draw, s, w) => {
  body += draw(lx, ly) + t(lx + 34, ly + 4, s, { size: 11, fill: MUTE });
  lx += w;
};
leg((x, y) => `<rect x="${x}" y="${y - 5}" width="26" height="10" fill="#e3efe8" stroke="${GREEN}" stroke-width="1.2"/>`, '内节，根到撑杆接点', 170);
leg((x, y) => `<rect x="${x}" y="${y - 3}" width="26" height="6" fill="${GREEN}"/>`, '外节，套在里面往外抽', 180);
leg((x, y) => `<line x1="${x}" y1="${y}" x2="${x + 26}" y2="${y}" stroke="${KEY}" stroke-width="2.6"/><circle cx="${x + 26}" cy="${y}" r="3.2" fill="${PAPER}" stroke="${KEY}" stroke-width="1.2"/>`, '撑杆，不变', 116);
leg((x, y) => `<line x1="${x}" y1="${y}" x2="${x + 14}" y2="${y}" stroke="${INK}" stroke-width="1"/><circle cx="${x + 20}" cy="${y}" r="5" fill="${PAPER}" stroke="${INK}" stroke-width="1.2"/>`, '线和小卷轴，每条带一个', 196);
leg((x, y) => `<line x1="${x + 13}" y1="${y - 8}" x2="${x + 13}" y2="${y + 5}" stroke="${INK}" stroke-width="1.2"/><polygon points="${x + 13},${y + 8} ${x + 10},${y + 1} ${x + 16},${y + 1}" fill="${INK}"/>`, '力，压在最外端的力算 1', 196);
leg((x, y) => `<line x1="${x}" y1="${y}" x2="${x + 26}" y2="${y}" stroke="${MUTE}" stroke-width="1" stroke-dasharray="12 5"/>`, `相邻单元的中线，格距 ${TELE.PITCH}`, 208);
leg((x, y) => `<line x1="${x}" y1="${y}" x2="${x + 26}" y2="${y}" stroke="${HAIR}" stroke-width="1.4" stroke-dasharray="1.5 5"/>`, '两节够得着的最远一圈', 180);

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${r0(W)}" height="${r0(HGT)}" viewBox="0 0 ${r0(W)} ${r0(HGT)}">` +
  `<style>${UNIT_CSS}</style><rect width="100%" height="100%" fill="${PAPER}"/>` +
  t(Mg.l, 34, '同一台单元，伞骨可伸缩', { size: 17, bold: true }) +
  t(Mg.l, 54, '上：一根伞骨的剖面。下：成台以后伸成的几种轮廓，平面', { size: 11.5, fill: MUTE }) +
  t(W - Mg.r, 34, '示意。单位 mm。没有做过样件，力是估算。', { size: 11.5, fill: MUTE, anchor: 'end' }) +
  body +
  `</svg>`;

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'umbrella-reach.svg'), svg);
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const b = await chromium.launch();
try {
  const pg = await b.newPage({ deviceScaleFactor: 2 });
  await pg.setViewportSize({ width: r0(W), height: r0(HGT) });
  await pg.setContent(`<html><body style="margin:0">${svg}</body></html>`);
  await pg.screenshot({ path: join(OUT, 'umbrella-reach.png'), clip: { x: 0, y: 0, width: r0(W), height: r0(HGT) } });
} finally {
  await b.close();
}
console.log(`写出 ${join(OUT, 'umbrella-reach.svg')} 与 .png（${r0(W)} × ${r0(HGT)}）；撑杆长 ${r0(STRUT)}`);
