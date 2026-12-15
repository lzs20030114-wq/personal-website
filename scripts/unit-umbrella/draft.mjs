// **一台单元的成形 · 伞式做法**（2026-12-15，课后清单 2-A2）：六个时刻并排，每格剖面在上、平面在下。
//
//   npx vite-node scripts/unit-umbrella/draft.mjs [输出目录]
//
// 写出 <输出目录>/umbrella-forming.{svg,png}（默认 项目二_单元成形的实现办法/）。
// 几何取 src/lib/space/unit-umbrella.ts，画法与演示页共用 draw.ts；引擎成形后的剖面先由 check.mjs 写出。
// 画的是方案示意，没有做过样件。出图原则见 CLAUDE.md：只出平面的图、黑白为主、少写字。
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { UMBRELLA, STROKE, clipHeight, ribPose, rootHeight, tierOf, bandAngle } from '../../src/lib/space/unit-umbrella.ts';
import { unitSvg, extent, UNIT_CSS, INK, MUTE, HAIR, PAPER, GREEN, KEY } from './draw.ts';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] ?? join(here, '../../项目二_单元成形的实现办法');
const FONT = `font-family="'Noto Sans CJK SC','PingFang SC','Source Han Sans SC','WenQuanYi Zen Hei',sans-serif"`;
const K = 0.27; // px / mm
const CUT = 2; // 剖面切过角上那条带：伞骨最长，撑杆接点以外悬出的一截看得见
const N = UMBRELLA.COUNT;
const r0 = (v) => Math.round(v);

const near = (c, n) => Array.from({ length: N }, (_, i) => (Math.min((i - c + N) % N, (c - i + N) % N) <= n ? 1 : 0));
/** 朝剖切线右边的那半圈 */
const half = (c) => Array.from({ length: N }, (_, i) => (Math.cos(bandAngle(i) - bandAngle(c)) > 0 ? 1 : 0));
const none = Array(N).fill(0);

const cols = [
  { no: '01', name: '收起', v: { open: 0, lifts: none, layers: 1 } },
  { no: '02', name: '芯缩短', v: { open: 0.35, lifts: none, layers: 1 } },
  { no: '03', name: '', v: { open: 0.7, lifts: none, layers: 1 } },
  { no: '04', name: '成台', v: { open: 1, lifts: none, layers: 1, engine: true }, dims: true },
  { no: '05', name: '让路', v: { open: 1, lifts: near(CUT, 2), layers: 1 }, away: true },
  { no: '06', name: '两层 · 半圈有顶', v: { open: 1, lifts: none, upper: half(CUT), layers: 2 }, dual: true },
];

const t = (x, y, s, o = {}) =>
  `<text x="${x}" y="${y}" ${FONT} font-size="${o.size ?? 12}" fill="${o.fill ?? INK}" text-anchor="${o.anchor ?? 'start'}"${o.bold ? ' font-weight="700"' : ''}>${s}</text>`;

const tall = extent(2);
const SEC_MAX = (tall.secTop - tall.secBottom) * K;
const colW = extent(1).halfW * 2 * K;
const GAPX = 18;
const M = { l: 36, t: 74, r: 36 };
const W = M.l + cols.length * colW + (cols.length - 1) * GAPX + M.r;
const planH = colW;
const capY = M.t + SEC_MAX + 36 * K + planH + 26;
const HGT = capY + 86;

let body = '';
cols.forEach((c, ci) => {
  const v = { cut: CUT, ...c.v };
  const u = unitSvg(v);
  const x0 = M.l + ci * (colW + GAPX);
  // 各格的剖面底对齐（撑杆脚在同一条线上），平面在同一排
  const y0 = M.t + SEC_MAX - u.secH * K;
  body += `<g transform="translate(${x0},${y0}) scale(${K})">${u.body}</g>`;
  const ext = extent(v.layers);
  const cx = x0 + colW / 2;
  const sy = (mm) => y0 + (ext.secTop - mm) * K; // 剖面里高度 mm → 页面 y
  const sx = (mm) => cx + mm * K;
  const tier = tierOf(CUT);
  const rib = UMBRELLA.RIBS[tier];
  const d = rootHeight(v.open);
  const p = ribPose(d, rib);
  // 步名与数
  body += t(x0 + 2, capY, c.no, { size: 13, bold: true }) + t(x0 + 26, capY, c.name, { size: 13 });
  let line = `芯缩短 ${r0(v.open * STROKE)} · 外端 ${r0(p.tip.x)}`;
  if (c.away) line = `卷轴收 ${r0(STROKE)} × 5 条`;
  if (c.dual) line = `上下相隔 ${UMBRELLA.GAP}`;
  body += t(x0 + 2, capY + 20, line, { size: 11.5, fill: MUTE });
  if (c.dims) {
    // 成台那一格的尺寸：伞骨、撑杆接点、根部厚度
    const yTop = sy(UMBRELLA.H) - 9;
    body += `<line x1="${sx(UMBRELLA.STATION)}" y1="${yTop}" x2="${sx(UMBRELLA.STATION + rib)}" y2="${yTop}" stroke="${INK}" stroke-width="0.8"/>`;
    for (const xx of [UMBRELLA.STATION, UMBRELLA.STATION + rib]) body += `<line x1="${sx(xx)}" y1="${yTop - 4}" x2="${sx(xx)}" y2="${yTop + 4}" stroke="${INK}" stroke-width="0.8"/>`;
    body += t(sx(UMBRELLA.STATION + rib / 2), yTop - 5, String(rib), { size: 11, anchor: 'middle' });
    const yBot = sy(0) + 16;
    body += `<line x1="${sx(UMBRELLA.STATION)}" y1="${yBot}" x2="${sx(UMBRELLA.STATION + UMBRELLA.M)}" y2="${yBot}" stroke="${KEY}" stroke-width="0.8"/>`;
    for (const xx of [UMBRELLA.STATION, UMBRELLA.STATION + UMBRELLA.M]) body += `<line x1="${sx(xx)}" y1="${yBot - 4}" x2="${sx(xx)}" y2="${yBot + 4}" stroke="${KEY}" stroke-width="0.8"/>`;
    body += t(sx(UMBRELLA.STATION + UMBRELLA.M / 2), yBot + 14, String(UMBRELLA.M), { size: 11, anchor: 'middle', fill: KEY });
    body += t(sx(-UMBRELLA.STATION - rib) - 4, sy(UMBRELLA.H / 2) + 4, String(UMBRELLA.H), { size: 11, anchor: 'end' });
    // 平面上方台的边长
    body += t(cx, M.t + SEC_MAX + 36 * K + planH + 8, '690', { size: 11, anchor: 'middle', fill: MUTE });
  }
  if (ci === 0) {
    // 构件名只在第一格写一遍
    const lab = (mmx, mmy, s, anchor = 'start') => t(sx(mmx) + (anchor === 'start' ? 6 : -6), sy(mmy) + 4, s, { size: 10.5, fill: MUTE, anchor });
    body += lab(UMBRELLA.STATION + 26, clipHeight(0) + 22, '卷轴');
    body += lab(UMBRELLA.STATION + 4, d + 120, '带');
    body += lab(UMBRELLA.STATION + 14, d, '根');
    body += lab(UMBRELLA.STATION + p.tip.x + 8, d - rib * 0.55, '伞骨');
    body += lab(-UMBRELLA.STATION - 30, p.joint.y * 0.78, '撑杆', 'end');
    body += lab(-UMBRELLA.STATION - 14, UMBRELLA.H - 5, '止挡', 'end');
    body += lab(UMBRELLA.STATION + 22, -22, '下夹环');
  }
});

// 图例：一行符号
const ly = HGT - 26;
let lx = M.l;
const leg = (draw, s, w) => {
  body += draw(lx, ly) + t(lx + 34, ly + 4, s, { size: 11, fill: MUTE });
  lx += w;
};
leg((x, y) => `<line x1="${x}" y1="${y}" x2="${x + 26}" y2="${y}" stroke="${GREEN}" stroke-width="5" stroke-linecap="round"/>`, '伞骨 = 带子上贴板条的那一段', 236);
leg((x, y) => `<line x1="${x}" y1="${y}" x2="${x + 26}" y2="${y}" stroke="${KEY}" stroke-width="2.6"/><circle cx="${x + 26}" cy="${y}" r="3.2" fill="${PAPER}" stroke="${KEY}" stroke-width="1.2"/>`, '撑杆，二十根一样长', 176);
leg((x, y) => `<rect x="${x + 9}" y="${y - 4}" width="8" height="8" fill="${INK}"/>`, '根，沿筒上的竖槽滑', 172);
leg((x, y) => `<line x1="${x + 6}" y1="${y}" x2="${x + 20}" y2="${y}" stroke="${INK}" stroke-width="2.4"/>`, '止挡', 84);
leg((x, y) => `<circle cx="${x + 13}" cy="${y}" r="5" fill="${PAPER}" stroke="${INK}" stroke-width="1.2"/>`, '收布卷轴，每条带一个', 186);
leg((x, y) => `<line x1="${x}" y1="${y}" x2="${x + 26}" y2="${y}" stroke="${MUTE}" stroke-width="1" stroke-dasharray="2 3"/>`, '引擎里成形后的剖面', 176);
leg((x, y) => `<rect x="${x + 5}" y="${y - 7}" width="16" height="14" fill="none" stroke="${HAIR}" stroke-width="1" stroke-dasharray="5 4"/>`, '引擎里的方台', 130);
leg((x, y) => `<line x1="${x}" y1="${y}" x2="${x + 26}" y2="${y}" stroke="${MUTE}" stroke-width="1" stroke-dasharray="14 4 2 4"/>`, '剖切线', 90);

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${r0(W)}" height="${r0(HGT)}" viewBox="0 0 ${r0(W)} ${r0(HGT)}">` +
  `<style>${UNIT_CSS}</style><rect width="100%" height="100%" fill="${PAPER}"/>` +
  t(M.l, 34, '一台单元的成形 · 伞式做法', { size: 17, bold: true }) +
  t(M.l, 54, '每格上面是过角上那条带的剖面，下面是平面', { size: 11.5, fill: MUTE }) +
  t(W - M.r, 34, '示意。单位 mm。没有做过样件。', { size: 11.5, fill: MUTE, anchor: 'end' }) +
  body +
  `</svg>`;

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'umbrella-forming.svg'), svg);
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const b = await chromium.launch();
try {
  const pg = await b.newPage({ deviceScaleFactor: 2 });
  await pg.setViewportSize({ width: r0(W), height: r0(HGT) });
  await pg.setContent(`<html><body style="margin:0">${svg}</body></html>`);
  await pg.screenshot({ path: join(OUT, 'umbrella-forming.png'), clip: { x: 0, y: 0, width: r0(W), height: r0(HGT) } });
} finally {
  await b.close();
}
console.log(`写出 ${join(OUT, 'umbrella-forming.svg')} 与 .png（${r0(W)} × ${r0(HGT)}）`);
