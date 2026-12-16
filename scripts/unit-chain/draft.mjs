// **链子做法的图**（2026-12-16，作者「核实一遍吧 画图给我看看」）：
//   chain-section  一条带的剖面在上、四分之一平面在下，三个时刻：全部收回 · 伸出一半 · 伸到最远
//   chain-link     链节：直着下沿抵住 · 往上弯张开 · 往下弯抵住；横截面；收起时二十根拼成一圈；受力
//   chain-forms    同一台单元伸成的几种轮廓、让路、两台接上，和伞式、引擎里的键对照
//
//   npx vite-node scripts/unit-chain/draft.mjs [输出目录]
//
// 写出 <输出目录>/chain-{section,link,forms}.{svg,png}（默认 项目二_单元成形的实现办法/）。
// 几何全取 src/lib/space/unit-chain.ts；对照那几行读 check.mjs 写的 chain-check.json（先跑它）。
// 画的是方案示意，尺寸按 Lab 2-15，没有做过样件；力是静力平衡的估算。出图原则见 CLAUDE.md。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from '../../src/lib/space/unit-chain.ts';
import { OUTLINE } from '../../src/lib/space/unit-forms-atlas.ts';
import { INK, MUTE, HAIR, PAPER, GREEN, KEY } from '../unit-umbrella/draw.ts';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] ?? join(here, '../../项目二_单元成形的实现办法');
mkdirSync(OUT, { recursive: true });
const CHECK = JSON.parse(readFileSync(join(OUT, 'chain-check.json'), 'utf8'));
const FONT = `font-family="'Noto Sans CJK SC','PingFang SC','Source Han Sans SC','WenQuanYi Zen Hei',sans-serif"`;
const { CHAIN, R_IN, R_OUT, W_IN, W_OUT, BEND_R, X_BEND, X_EXIT, COLLAR, E_MAX, LINKS, TIP_FAR } = C;
const { H, P, CORE_R, COUNT } = CHAIN;
const GFILL = '#e2eee7';
const PART = '#eeeae1';
const f = (v) => (Math.round(v * 10) / 10).toString();
const r0 = (v) => Math.round(v);
const t = (x, y, s, o = {}) =>
  `<text x="${f(x)}" y="${f(y)}" ${FONT} font-size="${o.size ?? 12}" fill="${o.fill ?? INK}" text-anchor="${o.anchor ?? 'start'}"${o.bold ? ' font-weight="700"' : ''}>${s}</text>`;
const line = (a, b, stroke, w, extra = '') => `<line x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(b.x)}" y2="${f(b.y)}" stroke="${stroke}" stroke-width="${w}"${extra}/>`;
const poly = (pts, fill, stroke, w, extra = '') => `<polygon points="${pts.map((p) => `${f(p.x)},${f(p.y)}`).join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round"${extra}/>`;
const pline = (pts, stroke, w, extra = '') => `<polyline points="${pts.map((p) => `${f(p.x)},${f(p.y)}`).join(' ')}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"${extra}/>`;
const circ = (c, r, fill, stroke, w, extra = '') => `<circle cx="${f(c.x)}" cy="${f(c.y)}" r="${f(r)}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"${extra}/>`;
const arrowHead = (tip, from, color, s = 6) => {
  const l = Math.hypot(tip.x - from.x, tip.y - from.y) || 1;
  const d = { x: (tip.x - from.x) / l, y: (tip.y - from.y) / l };
  const n = { x: -d.y, y: d.x };
  return poly([tip, { x: tip.x - d.x * s + n.x * s * 0.45, y: tip.y - d.y * s + n.y * s * 0.45 }, { x: tip.x - d.x * s - n.x * s * 0.45, y: tip.y - d.y * s - n.y * s * 0.45 }], color, color, 0.5);
};
const arrow = (a, b, color, w = 1.2) => line(a, b, color, w) + arrowHead(b, a, color);
/** 尺寸线（两端短竖线，字在中间） */
function dim(a, b, label, o = {}) {
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  const d = { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  const n = { x: -d.y * 4, y: d.x * 4 };
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const vertical = Math.abs(d.y) > 0.9;
  return (
    line(a, b, MUTE, 0.8) +
    line({ x: a.x - n.x, y: a.y - n.y }, { x: a.x + n.x, y: a.y + n.y }, MUTE, 0.8) +
    line({ x: b.x - n.x, y: b.y - n.y }, { x: b.x + n.x, y: b.y + n.y }, MUTE, 0.8) +
    (vertical ? t(m.x + (o.side ?? 6), m.y + 4, label, { size: 11, fill: MUTE, anchor: (o.side ?? 6) < 0 ? 'end' : 'start' }) : t(m.x, m.y + (o.below ? 13 : -4), label, { size: 11, fill: MUTE, anchor: 'middle' }))
  );
}
const rot = (p, a) => ({ x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) });

// ── 一条带的剖面（毫米 → 像素：x 往右、y 朝上） ───────────────────────────────
const SX = { left: 70, right: 650, bottom: -100, top: 575 };
function section(e, ox, oy, k, labels) {
  const X = (x) => ox + (x + SX.left) * k;
  const Y = (y) => oy + (SX.top - y) * k;
  const P2 = (p) => ({ x: X(p.x), y: Y(p.y) });
  const pins = C.chainPins(e);
  const tipX = X_EXIT + e;
  let g = '';
  // 中心线、吊杆
  g += line(P2({ x: 0, y: SX.bottom + 4 }), P2({ x: 0, y: SX.top }), MUTE, 0.8, ' stroke-dasharray="14 3 2 3"');
  g += poly([P2({ x: 0, y: -H - 13 }), P2({ x: CORE_R, y: -H - 13 }), P2({ x: CORE_R, y: SX.top - 8 }), P2({ x: 0, y: SX.top - 8 })], PART, HAIR, 1);
  g += pline([P2({ x: 0, y: SX.top - 8 }), P2({ x: CORE_R * 0.35, y: SX.top - 2 }), P2({ x: CORE_R * 0.65, y: SX.top - 12 }), P2({ x: CORE_R, y: SX.top - 6 })], MUTE, 0.8);
  // 底板、外侧导槽、内侧的肩、出口上面的盖与两只滚轮
  g += poly([P2({ x: CORE_R, y: -H - 13 }), P2({ x: COLLAR, y: -H - 13 }), P2({ x: COLLAR, y: -H - 5 }), P2({ x: CORE_R, y: -H - 5 })], PART, INK, 1);
  const c = { x: X_BEND, y: BEND_R };
  const ro = BEND_R + H + 3;
  const outer = Array.from({ length: 19 }, (_, i) => {
    const a = Math.PI + (i / 18) * (Math.PI / 2);
    return P2({ x: c.x + ro * Math.cos(a), y: c.y + ro * Math.sin(a) });
  });
  g += pline([P2({ x: R_IN - 3, y: BEND_R + 2 * P + 6 }), ...outer, P2({ x: X_EXIT, y: -H - 3 })], INK, 2);
  const ri = BEND_R - 2.5;
  const shoulder = [P2(c), ...Array.from({ length: 13 }, (_, i) => {
    const a = Math.PI / 2 + Math.PI / 2 + (i / 12) * (Math.PI / 2); // 180° → 270°
    return P2({ x: c.x + ri * Math.cos(a), y: c.y + ri * Math.sin(a) });
  })];
  g += poly(shoulder, PART, INK, 1);
  g += poly([P2({ x: X_BEND - 1, y: 1.5 }), P2({ x: COLLAR, y: 1.5 }), P2({ x: COLLAR, y: 11 }), P2({ x: X_BEND - 1, y: 11 })], PART, INK, 1);
  g += circ(P2({ x: X_BEND + 5, y: 6.5 }), 4.2 * k, PAPER, INK, 1);
  g += circ(P2({ x: X_EXIT - 5, y: -H - 6.5 }), 4.2 * k, PAPER, INK, 1);
  // 电机与齿轮
  g += poly([P2({ x: CORE_R + 3, y: BEND_R + 46 }), P2({ x: R_IN - 8, y: BEND_R + 46 }), P2({ x: R_IN - 8, y: BEND_R + 112 }), P2({ x: CORE_R + 3, y: BEND_R + 112 })], PART, INK, 1);
  g += line(P2({ x: R_IN - 8, y: BEND_R + 26 }), P2({ x: R_IN - 8, y: BEND_R + 46 }), INK, 1);
  g += circ(P2({ x: R_IN - 6, y: BEND_R + 20 }), 6 * k, PAPER, INK, 1);
  // 链节
  for (let i = 0; i < LINKS; i++) {
    const q = C.linkQuad(pins, i);
    const out = q[0].y === 0 && q[1].y === 0 && Math.min(q[0].x, q[1].x) >= X_EXIT - 1e-6;
    g += poly(q.map(P2), out ? GFILL : PAPER, INK, 0.7);
  }
  // 下沿抵住（伸出去的那段相邻两节之间）
  for (let i = 1; i < LINKS; i++) {
    const p = pins[i];
    if (p.y === 0 && p.x > X_EXIT - 1e-6 && p.x < tipX - 1e-6) g += line(P2({ x: p.x, y: -H }), P2({ x: p.x, y: -H + 16 }), KEY, 2.2);
  }
  for (const p of pins) g += circ(P2(p), 1.4, INK, 'none', 0);
  // 布：缝在销子那一侧
  const skin = pins.map((p, i) => {
    const a = pins[Math.max(0, i - 1)];
    const b = pins[Math.min(pins.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    const n = { x: (b.y - a.y) / l, y: -(b.x - a.x) / l }; // 朝弯道里侧（销子那一侧）
    return { x: p.x + n.x * 2.4, y: p.y + n.y * 2.4 };
  });
  const cut = skin.findIndex((p, i) => pins[i].x < X_EXIT - 1e-6 || pins[i].y > 0);
  if (cut > 0) g += pline(skin.slice(0, cut + 1).map(P2), GREEN, 2.6);
  g += pline(skin.slice(Math.max(0, cut)).map(P2), INK, 1.2);
  // 尺寸
  if (e > 0) {
    g += dim(P2({ x: X_EXIT, y: -H - 32 }), P2({ x: tipX, y: -H - 32 }), f(e), { below: true });
    g += dim(P2({ x: 0, y: -H - 56 }), P2({ x: tipX, y: -H - 56 }), f(tipX), { below: true });
  } else {
    g += dim(P2({ x: 0, y: -H - 32 }), P2({ x: COLLAR, y: -H - 32 }), f(COLLAR), { below: true });
  }
  g += dim(P2({ x: R_OUT + 44, y: 0 }), P2({ x: R_OUT + 44, y: C.tailHeight(e) }), f(C.tailHeight(e)));
  if (e === E_MAX) g += dim(P2({ x: tipX + 14, y: 0 }), P2({ x: tipX + 14, y: -H }), String(H), { side: 6 });
  if (labels) {
    const lab = (at, to, s, anchor = 'start') => line(P2(at), P2(to), MUTE, 0.6) + t(X(to.x) + (anchor === 'end' ? -3 : 3), Y(to.y) + 4, s, { size: 11, fill: MUTE, anchor });
    g += lab({ x: CORE_R * 0.5, y: 420 }, { x: -60, y: 470 }, '吊杆');
    g += lab({ x: CORE_R + 8, y: BEND_R + 90 }, { x: -60, y: 220 }, '电机');
    g += lab({ x: R_IN - 8, y: BEND_R + 20 }, { x: -60, y: 120 }, '齿轮');
    g += lab({ x: R_OUT - 20, y: 330 }, { x: 230, y: 380 }, '链子');
    g += lab({ x: R_OUT + 2, y: 280 }, { x: 230, y: 300 }, '布');
    g += lab({ x: X_BEND - 30, y: -20 }, { x: 260, y: 150 }, '弯道');
    g += lab({ x: X_EXIT - 8, y: 8 }, { x: 290, y: 80 }, '出口');
  }
  return g;
}

// ── 四分之一平面：剖切的那条带朝右，往下是方位角增大的方向 ──────────────────────
const PY0 = -40; // 平面上方留的毫米
function quarterPlan(e, ox, oy, k) {
  const X = (x) => ox + (x + SX.left) * k;
  const Y = (y) => oy + (y - PY0) * k;
  const P2 = (p) => ({ x: X(p.x), y: Y(p.y) });
  const arc = (r, a0, a1, n = 30) => Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return P2({ x: r * Math.cos(a), y: r * Math.sin(a) });
  });
  const A0 = -0.16, A1 = Math.PI / 2 + 0.16;
  let g = '';
  g += poly([P2({ x: 0, y: 0 }), ...arc(COLLAR, A0, A1)], PART, INK, 0.8);
  g += poly([P2({ x: 0, y: 0 }), ...arc(R_OUT, A0, A1)], PAPER, INK, 0.8);
  g += poly([P2({ x: 0, y: 0 }), ...arc(CORE_R, A0, A1)], PART, HAIR, 0.8);
  const step = (2 * Math.PI) / COUNT;
  for (let j = 0; j <= 5; j++) {
    const a = j * step;
    // 收起的那段（从上面看是链节的梯形端面）
    const trap = [{ x: R_IN, y: -W_IN / 2 }, { x: R_OUT, y: -W_OUT / 2 }, { x: R_OUT, y: W_OUT / 2 }, { x: R_IN, y: W_IN / 2 }].map((p) => P2(rot(p, a)));
    g += poly(trap, e < E_MAX ? PART : PAPER, INK, 0.6);
    if (e > 0) {
      const tongue = [{ x: X_EXIT, y: -W_OUT / 2 }, { x: X_EXIT + e, y: -W_OUT / 2 }, { x: X_EXIT + e, y: W_OUT / 2 }, { x: X_EXIT, y: W_OUT / 2 }].map((p) => P2(rot(p, a)));
      g += poly(tongue, GFILL, GREEN, 1.1);
      for (let s = X_EXIT + P; s < X_EXIT + e - 1e-6; s += P) g += line(P2(rot({ x: s, y: -W_OUT / 2 }, a)), P2(rot({ x: s, y: W_OUT / 2 }, a)), '#a9cbb8', 0.5);
    }
  }
  // 剖切线
  g += line(P2({ x: -SX.left + 8, y: 0 }), P2({ x: SX.right - 10, y: 0 }), MUTE, 0.8, ' stroke-dasharray="10 3 2 3"');
  g += line(P2({ x: SX.right - 10, y: -16 }), P2({ x: SX.right - 10, y: 0 }), INK, 2);
  g += line(P2({ x: 0, y: -16 }), P2({ x: 0, y: 16 }), MUTE, 0.8);
  return g;
}

function sheetSection() {
  const k = 0.6;
  const colW = (SX.left + SX.right) * k;
  const secH = (SX.top - SX.bottom) * k;
  const planH = (690 - PY0) * k;
  const top = 46;
  const gap = 46;
  const W = 34 + 3 * colW + 2 * gap + 20;
  const planTop = top + secH + 30;
  const HGT = planTop + planH + 64;
  const states = [
    [0, '01 全部收回'],
    [E_MAX / 2, '02 伸出一半'],
    [E_MAX, '03 伸到最远'],
  ];
  let body = '';
  states.forEach(([e, title], i) => {
    const ox = 34 + i * (colW + gap);
    body += t(ox, 30, title, { size: 15, bold: true });
    body += section(e, ox, top, k, i === 0);
    body += quarterPlan(e, ox, planTop, k);
  });
  // 图例
  const ly = HGT - 26;
  const sw = (x, fill, stroke, label) => poly([{ x, y: ly - 9 }, { x: x + 22, y: ly - 9 }, { x: x + 22, y: ly + 3 }, { x, y: ly + 3 }], fill, stroke, 0.8) + t(x + 30, ly + 2, label, { size: 12 });
  let lx = 34;
  body += sw(lx, PAPER, INK, '链节，收着');
  lx += 130;
  body += sw(lx, GFILL, GREEN, '链节，伸出去当台面');
  lx += 190;
  body += line({ x: lx + 11, y: ly - 10 }, { x: lx + 11, y: ly + 4 }, KEY, 2.4) + t(lx + 30, ly + 2, '下沿抵住', { size: 12 });
  lx += 120;
  body += line({ x: lx, y: ly - 3 }, { x: lx + 22, y: ly - 3 }, GREEN, 2.6) + t(lx + 30, ly + 2, '布', { size: 12 });
  lx += 70;
  body += sw(lx, PART, INK, '吊杆、电机、导槽与外壳');
  lx += 220;
  body += t(lx, ly + 2, `示意 · 尺寸按 Lab 2-15（台厚 ${H}）· 单位 mm · 没有做过样件`, { size: 12, fill: MUTE });
  return { svg: wrap(body, W, HGT), W, HGT };
}

// ── 链节的细部 ─────────────────────────────────────────────────────────────
/** 一串链节：angles[i] = 第 i 节相对水平转了多少度（正 = 往上弯，弯道里那种） */
function linkRow(ox, oy, k, angles, opt = {}) {
  let p = { x: 0, y: 0 };
  const pins = [p];
  let a = 0;
  for (const da of angles) {
    a += (da * Math.PI) / 180;
    p = { x: p.x + P * Math.cos(a), y: p.y + P * Math.sin(a) };
    pins.push(p);
  }
  const S = (q) => ({ x: ox + q.x * k, y: oy - q.y * k });
  let g = '';
  for (let i = 0; i < angles.length; i++) {
    const quad = C.linkQuad(pins.map((q) => ({ x: q.x, y: q.y })), i).map((q) => ({ x: q.x, y: q.y }));
    // linkQuad 的下沿朝 d 的左侧；这里链子往右走，下沿应朝下，所以取另一侧
    const a0 = pins[i], a1 = pins[i + 1];
    const l = Math.hypot(a1.x - a0.x, a1.y - a0.y);
    const n = { x: (a1.y - a0.y) / l, y: -(a1.x - a0.x) / l };
    const q = [a0, a1, { x: a1.x + n.x * H, y: a1.y + n.y * H }, { x: a0.x + n.x * H, y: a0.y + n.y * H }];
    void quad;
    g += poly(q.map(S), opt.fill?.[i] ?? PAPER, INK, 1);
  }
  for (const q of pins) g += circ(S(q), 3, PAPER, INK, 1.1);
  return { g, pins, S };
}

function sheetLink() {
  const k = 2;
  const W = 1240;
  let body = '';
  const y0 = 92;
  // A 直着：下沿抵住
  body += t(30, 32, 'A 直着', { size: 15, bold: true });
  {
    const { g, pins, S } = linkRow(40, y0, k, [0, 0, 0, 0], { fill: [GFILL, GFILL, GFILL, GFILL] });
    body += g;
    for (let i = 1; i < 4; i++) body += line(S({ x: pins[i].x, y: -H }), S({ x: pins[i].x, y: -H + 20 }), KEY, 3.4);
    body += t(S({ x: 40, y: -H }).x, S({ x: 0, y: -H }).y + 24, '下沿抵住，往下弯不过直线', { size: 12, fill: MUTE, anchor: 'middle' });
    body += t(S({ x: 40, y: 0 }).x, S({ x: 0, y: 0 }).y - 12, '销子', { size: 12, fill: MUTE, anchor: 'middle' });
  }
  // B 往上弯
  body += t(250, 32, 'B 往上弯：能弯', { size: 15, bold: true });
  {
    const { g } = linkRow(262, y0 + 64, k, [0, 22.5, 22.5, 22.5]);
    body += g;
    body += t(330, y0 + 210, '弯道里每个关节最多 45°，下沿张开', { size: 12, fill: MUTE, anchor: 'middle' });
  }
  // C 往下弯：抵住
  body += t(470, 32, 'C 往下弯：抵住', { size: 15, bold: true });
  {
    const ox = 480;
    const { g, pins, S } = linkRow(ox, y0, k, [0, -9]);
    body += g;
    // 两节下沿重叠的那一块
    const a = { x: pins[1].x, y: -H };
    const ang = (-9 * Math.PI) / 180;
    const b = { x: pins[1].x + H * Math.sin(ang), y: pins[1].y - H * Math.cos(ang) };
    body += poly([S(pins[1]), S(a), S(b)].map((p) => p), KEY, KEY, 0.8, ' fill-opacity="0.5"');
    const m = S({ x: pins[1].x - 4, y: -H + 6 });
    body += line({ x: m.x - 9, y: m.y - 9 }, { x: m.x + 9, y: m.y + 9 }, INK, 2.2) + line({ x: m.x - 9, y: m.y + 9 }, { x: m.x + 9, y: m.y - 9 }, INK, 2.2);
    body += t(560, y0 + 176, '要往下转，下沿先撞上', { size: 12, fill: MUTE, anchor: 'middle' });
  }
  // D 横截面
  body += t(690, 32, 'D 横截面', { size: 15, bold: true });
  {
    const cx = 790, top = y0 - 30;
    const S = (x, y) => ({ x: cx + x * k, y: top - y * k });
    const trap = [S(-W_OUT / 2, 0), S(W_OUT / 2, 0), S(W_IN / 2, -H), S(-W_IN / 2, -H)];
    body += poly(trap, PAPER, INK, 1.2);
    body += line(S(-W_OUT / 2 + 2, -5), S(W_OUT / 2 - 2, -5), INK, 1, ' stroke-dasharray="4 2"');
    body += pline([S(-W_OUT / 2 - 3, 3), S(W_OUT / 2 + 3, 3)], GREEN, 2.6);
    const teeth = [];
    for (let i = 0; i <= 6; i++) teeth.push(S(-W_IN / 2 + (W_IN * i) / 6, i % 2 ? -H - 4 : -H));
    body += pline(teeth, INK, 1);
    body += dim(S(-W_OUT / 2, 12), S(W_OUT / 2, 12), f(W_OUT));
    body += dim(S(-W_IN / 2, -H - 12), S(W_IN / 2, -H - 12), f(W_IN), { below: true });
    body += dim(S(W_OUT / 2 + 14, 0), S(W_OUT / 2 + 14, -H), String(H));
    body += t(cx - 72, top + 4, '布', { size: 12, fill: GREEN, anchor: 'end' });
    body += line(S(-W_OUT / 2 - 3, 3), { x: cx - 70, y: top }, MUTE, 0.6);
    body += t(cx - 72, top + 30, '销子', { size: 12, fill: MUTE, anchor: 'end' });
    body += line(S(-W_OUT / 2 + 2, -5), { x: cx - 70, y: top + 26 }, MUTE, 0.6);
    body += t(cx - 72, top + 2 * H + 10, '齿', { size: 12, fill: MUTE, anchor: 'end' });
    body += line(S(-W_IN / 2, -H - 2), { x: cx - 70, y: top + 2 * H + 6 }, MUTE, 0.6);
  }
  // E 收起时二十根拼成一圈（从上往下剖）
  body += t(930, 32, 'E 收起时：二十根拼成一圈', { size: 15, bold: true });
  {
    const kk = 0.95;
    const c = { x: 1080, y: 172 };
    const S = (p) => ({ x: c.x + p.x * kk, y: c.y - p.y * kk });
    body += circ(c, CORE_R * kk, PART, INK, 1);
    for (let i = 0; i < COUNT; i++) {
      const a = (i * 2 * Math.PI) / COUNT;
      const trap = [{ x: R_IN, y: -W_IN / 2 }, { x: R_OUT, y: -W_OUT / 2 }, { x: R_OUT, y: W_OUT / 2 }, { x: R_IN, y: W_IN / 2 }].map((p) => S(rot(p, a)));
      body += poly(trap, PAPER, INK, 0.8);
      const m = [{ x: CORE_R + 3, y: -5 }, { x: R_IN - 6, y: -5 }, { x: R_IN - 6, y: 5 }, { x: CORE_R + 3, y: 5 }].map((p) => S(rot(p, a + Math.PI / COUNT)));
      body += poly(m, PART, INK, 0.6);
    }
    body += circ(c, (R_OUT + 2.4) * kk, 'none', GREEN, 2.2);
    body += dim(S({ x: -R_OUT, y: -R_OUT - 22 }), S({ x: R_OUT, y: -R_OUT - 22 }), `⌀${f(2 * R_OUT)}`, { below: true });
    body += t(c.x, c.y + 4, `⌀${2 * CORE_R}`, { size: 11, fill: MUTE, anchor: 'middle' });
    body += t(c.x + R_OUT * kk + 10, c.y - 52, '电机', { size: 12, fill: MUTE });
    body += line(S(rot({ x: R_IN - 12, y: 0 }, Math.PI / 4 + Math.PI / COUNT)), { x: c.x + R_OUT * kk + 8, y: c.y - 56 }, MUTE, 0.6);
  }
  // F 受力：猫站在最远的外端
  const fy = 486;
  body += t(30, fy - 120, `F 一只 5 kg 的猫站在最远的外端（伸出 ${E_MAX}）`, { size: 15, bold: true });
  {
    const kk = 1.2;
    const x0 = 110;
    const X = (x) => x0 + (x - X_BEND + 10) * kk;
    const Y = (y) => fy - y * kk;
    const S = (p) => ({ x: X(p.x), y: Y(p.y) });
    const tip = X_EXIT + E_MAX;
    // 夹住的那一节与悬空的台
    body += poly([S({ x: X_BEND, y: 0 }), S({ x: X_EXIT, y: 0 }), S({ x: X_EXIT, y: -H }), S({ x: X_BEND, y: -H })], PAPER, INK, 1);
    body += poly([S({ x: X_EXIT, y: 0 }), S({ x: tip, y: 0 }), S({ x: tip, y: -H }), S({ x: X_EXIT, y: -H })], GFILL, GREEN, 1.2);
    for (let s = X_EXIT; s < tip - 1; s += P) body += line(S({ x: s, y: -H }), S({ x: s, y: -H + 10 }), KEY, 1.6);
    body += circ(S({ x: X_BEND + 5, y: 6.5 }), 4.2 * kk, PAPER, INK, 1);
    body += circ(S({ x: X_EXIT - 5, y: -H - 6.5 }), 4.2 * kk, PAPER, INK, 1);
    const L = CHECK.loads;
    body += arrow(S({ x: X_BEND + 5, y: 60 }), S({ x: X_BEND + 5, y: 14 }), INK, 1.6) + t(X(X_BEND + 5) - 8, Y(52), `上滚轮 ${(L.topRoller / 1000).toFixed(2)} kN`, { size: 12, anchor: 'end' });
    body += arrow(S({ x: X_EXIT - 5, y: -H - 60 }), S({ x: X_EXIT - 5, y: -H - 14 }), INK, 1.6) + t(X(X_EXIT - 5) - 8, Y(-H - 52), `下滚轮 ${(L.bottomRoller / 1000).toFixed(2)} kN`, { size: 12, anchor: 'end' });
    body += arrow(S({ x: tip - 8, y: 55 }), S({ x: tip - 8, y: 2 }), GREEN, 1.8) + t(X(tip - 8) + 8, Y(44), `${CHAIN.CAT} N`, { size: 12, fill: GREEN });
    // 出口外第一个关节：上面销子受拉、下面抵住受压
    const jx = X_EXIT + P;
    body += arrow(S({ x: jx - 2, y: 9 }), S({ x: jx - 18, y: 9 }), INK, 1.2) + arrow(S({ x: jx + 2, y: 9 }), S({ x: jx + 18, y: 9 }), INK, 1.2);
    body += t(X(jx) + 26, Y(9) + 4, `销子受拉 ${(L.pin / 1000).toFixed(2)} kN`, { size: 12 });
    body += t(X(jx) + 4, Y(-H) + 16, '下沿受压一样大', { size: 12, fill: KEY });
    // 下垂（放大 10 倍画）
    const n = E_MAX / P;
    const sag = [];
    for (let i = 0; i <= n; i++) {
      const m = i; // 从出口数起第 i 个关节
      const d = (CHAIN.PLAY_DEG * Math.PI) / 180 * P * ((m * (m + 1)) / 2);
      sag.push(S({ x: X_EXIT + i * P, y: -H - d * 5 }));
    }
    body += pline(sag, MUTE, 1, ' stroke-dasharray="4 3"');
    body += t(X(tip) + 10, Y(-H - L.droop * 5) + 4, `外端垂 ${L.droop}`, { size: 12, fill: MUTE }) + t(X(tip) + 10, Y(-H - L.droop * 5) + 20, `每节间隙 ${CHAIN.PLAY_DEG}°，虚线放大 5 倍`, { size: 11, fill: MUTE });
    body += t(X(X_BEND) - 8, Y(-H / 2) + 4, '出口夹住的一节', { size: 12, fill: MUTE, anchor: 'end' });
  }
  const HGT = 690;
  body += t(30, HGT - 18, '示意 · 尺寸按 Lab 2-15 · 单位 mm · 力是静力平衡的估算 · 没有做过样件', { size: 12, fill: MUTE });
  return { svg: wrap(body, W, HGT), W, HGT };
}

// ── 平面：同一台单元伸成的几种形 ─────────────────────────────────────────────
const KP = 0.19;
function unitPlan(cx, cy, reach, opt = {}) {
  const S = (p) => ({ x: cx + p.x * KP, y: cy - p.y * KP });
  let g = '';
  if (opt.target) g += poly(opt.target.map(S), 'none', MUTE, 0.7, ' stroke-dasharray="3 3"');
  g += circ({ x: cx, y: cy }, COLLAR * KP, PART, INK, 0.8);
  g += circ({ x: cx, y: cy }, R_OUT * KP, PAPER, INK, 0.8);
  const tips = [];
  for (let i = 0; i < COUNT; i++) {
    const a = C.bandAngle(i);
    const e = reach[i];
    if (e > 0.5) {
      const q = [{ x: X_EXIT, y: -W_OUT / 2 }, { x: X_EXIT + e, y: -W_OUT / 2 }, { x: X_EXIT + e, y: W_OUT / 2 }, { x: X_EXIT, y: W_OUT / 2 }].map((p) => S(rot(p, a)));
      g += poly(q, GFILL, GREEN, 0.9);
    }
    tips.push(rot({ x: X_EXIT + e, y: 0 }, a));
  }
  if (opt.envelope !== false) g += poly(tips.map(S), 'none', GREEN, 0.6, ' stroke-opacity="0.55"');
  return g;
}
const rhoOf = (key) => (th) => OUTLINE[key].r(th) * 1000;
function scaledReach(rho) {
  const fit = C.outlineFit(rho);
  return { reach: C.outlineReach(rho, fit.scale), fit };
}

function sheetForms() {
  const W = 1420;
  const HGT = 730;
  const cell = 270;
  let body = '';
  const top = 40;
  const cy0 = top + 150;
  const sq = (th) => 345 / Math.max(Math.abs(Math.cos(th)), Math.abs(Math.sin(th)));
  const panels = [
    ['01 方 690（2-15 现在的台）', C.outlineReach(sq), sq],
    ['02 圆，伸到最远', C.outlineReach(() => TIP_FAR), () => TIP_FAR],
    ['03 五角星', ...(() => { const r = scaledReach(rhoOf('star')); return [r.reach, (th) => rhoOf('star')(th) * r.fit.scale]; })()],
    ['04 十字', ...(() => { const r = scaledReach(rhoOf('cross')); return [r.reach, (th) => rhoOf('cross')(th) * r.fit.scale]; })()],
    ['05 平面螺线', ...(() => { const r = scaledReach(rhoOf('spiralPlan')); return [r.reach, (th) => rhoOf('spiralPlan')(th) * r.fit.scale]; })()],
  ];
  panels.forEach(([title, reach], i) => {
    const cx = 30 + cell / 2 + i * (cell + 10);
    body += t(cx - cell / 2 + 6, top, title, { size: 14, bold: true });
    body += unitPlan(cx, cy0 + 10, reach);
  });
  // 第二排：让路 · 两台接上 · 对照
  const row2 = top + 340;
  const cy1 = row2 + 140;
  {
    const cx = 30 + cell / 2;
    const reach = C.outlineReach(sq);
    // 人站在两台之间的过道上（离这台中心半个格距）；带的任何一点离人不到「身体 + 0.15 m」就收回（Lab 2-14 / 2-15 的让路）
    const person = { x: CHAIN.HALF_PITCH, y: 0 };
    const keep = CHAIN.BODY + 150;
    let n = 0;
    for (let i = 0; i < COUNT; i++) {
      const a = C.bandAngle(i);
      const u = { x: Math.cos(a), y: Math.sin(a) };
      const s = Math.min(X_EXIT + reach[i], Math.max(X_EXIT, person.x * u.x + person.y * u.y));
      if (Math.hypot(person.x - s * u.x, person.y - s * u.y) < keep) {
        reach[i] = 0;
        n++;
      }
    }
    body += t(cx - cell / 2 + 6, row2, `06 让路：人身边的 ${n} 条收回`, { size: 14, bold: true });
    body += unitPlan(cx, cy1, reach);
    const px = cx + person.x * KP;
    body += circ({ x: px, y: cy1 }, keep * KP, 'none', MUTE, 0.7, ' stroke-dasharray="2 3"');
    body += circ({ x: px, y: cy1 }, CHAIN.BODY * KP, '#d9d4ca', 'none', 0);
    body += circ({ x: px, y: cy1 }, 6, INK, 'none', 0);
  }
  {
    const cx = 30 + cell + 10 + 260;
    const half = CHAIN.HALF_PITCH * KP;
    const toward = (dir) => Array.from({ length: COUNT }, (_, i) => {
      const base = sq(C.bandAngle(i)) - X_EXIT;
      const m = C.midlineTip(i, dir);
      return m <= TIP_FAR ? Math.max(base, m - X_EXIT) : base;
    });
    body += t(cx - 250, row2, '07 两台接上：朝对方那条边的带伸到中线', { size: 14, bold: true });
    body += line({ x: cx, y: cy1 - 150 }, { x: cx, y: cy1 + 150 }, MUTE, 0.8, ' stroke-dasharray="2 3"');
    body += unitPlan(cx - half, cy1, toward(0), { envelope: true });
    body += unitPlan(cx + half, cy1, toward(Math.PI), { envelope: true });
    body += dim({ x: cx - half, y: cy1 + 132 }, { x: cx + half, y: cy1 + 132 }, `格距 ${2 * CHAIN.HALF_PITCH}`, { below: true });
  }
  // 对照：外缘离中心多远
  {
    const x0 = 880, x1 = W - 70, yT = row2 + 8;
    const AX = (mm) => x0 + 92 + (mm / 650) * (x1 - x0 - 92);
    body += t(x0, row2, '08 外缘离单元中心多远', { size: 14, bold: true });
    for (const mm of [0, 200, 400, 600]) {
      body += line({ x: AX(mm), y: yT + 16 }, { x: AX(mm), y: yT + 186 }, HAIR, 0.6);
      body += t(AX(mm), yT + 202, String(mm), { size: 11, fill: MUTE, anchor: 'middle' });
    }
    body += t(x1 + 6, yT + 14, '轮廓', { size: 11, fill: MUTE });
    CHECK.rows.forEach((r, i) => {
      const y = yT + 36 + i * 34;
      const chain = r.name === '链子';
      const col = chain ? GREEN : r.name === '引擎里的键' ? MUTE : INK;
      body += t(x0, y + 4, r.name, { size: 12, fill: col, bold: chain });
      if (r.name === '伞式 · 定长') for (const v of r.tip) body += circ({ x: AX(v), y }, 4, col, 'none', 0);
      else body += line({ x: AX(r.tip[0]), y }, { x: AX(r.tip[r.tip.length - 1]), y }, col, chain ? 7 : 4, ' stroke-linecap="round"');
      body += t(x1 + 6, y + 4, `${r.outlines} / 13`, { size: 12, fill: col, bold: chain });
    });
    body += t(x0, yT + 232, '圆点：三档定长 · 条：伸多远都行', { size: 11, fill: MUTE });
  }
  body += t(30, HGT - 18, `示意 · 每台二十条带，绿 = 伸出去当台面的链子，细线 = 外端连起来的轮廓 · 让路按 Lab 2-15：带离人身体不到 0.15 m 就收回 · 外缘最远 ${f(TIP_FAR)}、最近 ${f(X_EXIT + P)}（至少伸一节）· 单位 mm`, { size: 12, fill: MUTE });
  return { svg: wrap(body, W, HGT), W, HGT };
}

function wrap(body, W, HGT) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${r0(W)}" height="${r0(HGT)}" viewBox="0 0 ${r0(W)} ${r0(HGT)}"><rect width="100%" height="100%" fill="${PAPER}"/>${body}</svg>`;
}

const sheets = { 'chain-section': sheetSection(), 'chain-link': sheetLink(), 'chain-forms': sheetForms() };
for (const [name, s] of Object.entries(sheets)) writeFileSync(join(OUT, `${name}.svg`), s.svg);

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const b = await chromium.launch();
for (const [name, s] of Object.entries(sheets)) {
  const pg = await b.newPage({ deviceScaleFactor: 2 });
  await pg.setViewportSize({ width: r0(s.W), height: r0(s.HGT) });
  await pg.setContent(`<html><body style="margin:0">${s.svg}</body></html>`);
  await pg.screenshot({ path: join(OUT, `${name}.png`), clip: { x: 0, y: 0, width: r0(s.W), height: r0(s.HGT) } });
  await pg.close();
}
await b.close();
console.log('写出', Object.keys(sheets).map((n) => `${n}.{svg,png}`).join(' '), '→', OUT);
