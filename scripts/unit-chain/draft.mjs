// **链子做法的图**（2026-12-16，作者「核实一遍吧 画图给我看看」）：
//   chain-section  一条带的剖面在上、四分之一平面在下，三个时刻：全部收回 · 伸出一半 · 伸到最远
//   chain-link     链节：直着下沿抵住 · 往上弯张开 · 往下弯抵住；横截面；收起时二十根拼成一圈；受力
//   chain-forms    同一台单元伸成的几种轮廓、让路、两台接上，和伞式、引擎里的键对照
//   chain-parts    一节链节的三视图、为什么伸出去不会垂下来、出口与驱动、用什么做（12-16 作者问材料与结构后加）
//   chain-exit     竖着转横的那一圈怎么藏：现在收着时柱子底下多出一圈 / 改成套一个直筒（12-16 作者问后加）
//   chain-bracket  里面那一层：托架收着时缩在柱子底下，用时伸出来夹住台子根部（12-16 作者提议后加）
//
//   npx vite-node scripts/unit-chain/draft.mjs [输出目录]
//
// 写出 <输出目录>/chain-{section,link,forms,parts,exit,bracket}.{svg,png}（默认 项目二_单元成形的实现办法/）。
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
const { CHAIN, R_IN, R_OUT, W_IN, W_OUT, BEND_R, X_BEND, X_EXIT, COLLAR, E_MAX, LINKS, TIP_FAR, ROLLER_TOP, ROLLER_BOTTOM, PARTS } = C;
const { H, P, CORE_R, COUNT, ROLLER_D } = CHAIN;
const RR = ROLLER_D / 2;
/** 电机竖放在小齿轮正上方：径向 10、切向 12、高 26（截面 10 × 12 的微型减速电机） */
const MOTOR_X = R_IN - PARTS.PINION_R;
const PINION_Y = BEND_R + 20;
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
function section(e, ox, oy, k, labels, opt = {}) {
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
  g += poly([P2({ x: CORE_R, y: -H - 22 }), P2({ x: COLLAR, y: -H - 22 }), P2({ x: COLLAR, y: -H - 18 }), P2({ x: CORE_R, y: -H - 18 })], PART, INK, 1);
  const c = { x: X_BEND, y: BEND_R };
  const ro = BEND_R + H + 3;
  const outer = Array.from({ length: 19 }, (_, i) => {
    const a = Math.PI + (i / 18) * (Math.PI / 2);
    return P2({ x: c.x + ro * Math.cos(a), y: c.y + ro * Math.sin(a) });
  });
  g += pline([P2({ x: R_IN - 3, y: BEND_R + 2 * P + 6 }), ...outer, P2({ x: X_EXIT - RR - 1.5, y: -H - 3 })], INK, 2);
  const ri = BEND_R - 2.5;
  const shoulder = [P2(c), ...Array.from({ length: 13 }, (_, i) => {
    const a = Math.PI / 2 + Math.PI / 2 + (i / 12) * (Math.PI / 2); // 180° → 270°
    return P2({ x: c.x + ri * Math.cos(a), y: c.y + ri * Math.sin(a) });
  })];
  g += poly(shoulder, PART, INK, 1);
  // 出口外壳：上面一块盖住上滚轮，前面一片挡板分上下两截（中间让链子过），下滚轮坐在底板上
  g += poly([P2({ x: X_BEND - RR - 3, y: 2 * RR + 1 }), P2({ x: COLLAR, y: 2 * RR + 1 }), P2({ x: COLLAR, y: 2 * RR + 4 }), P2({ x: X_BEND - RR - 3, y: 2 * RR + 4 })], PART, INK, 1);
  g += poly([P2({ x: COLLAR - 2, y: 1.5 }), P2({ x: COLLAR, y: 1.5 }), P2({ x: COLLAR, y: 2 * RR + 4 }), P2({ x: COLLAR - 2, y: 2 * RR + 4 })], PART, INK, 1);
  g += poly([P2({ x: COLLAR - 2, y: -H - 18 }), P2({ x: COLLAR, y: -H - 18 }), P2({ x: COLLAR, y: -H - 1.5 }), P2({ x: COLLAR - 2, y: -H - 1.5 })], PART, INK, 1);
  g += circ(P2(ROLLER_TOP), RR * k, PAPER, INK, 1) + circ(P2(ROLLER_TOP), 1.2 * k, INK, 'none', 0);
  g += circ(P2(ROLLER_BOTTOM), RR * k, PAPER, INK, 1) + circ(P2(ROLLER_BOTTOM), 1.2 * k, INK, 'none', 0);
  // 电机与齿轮
  const MX = MOTOR_X;
  g += poly([P2({ x: MX - 5, y: PINION_Y + 9 }), P2({ x: MX + 5, y: PINION_Y + 9 }), P2({ x: MX + 5, y: PINION_Y + 35 }), P2({ x: MX - 5, y: PINION_Y + 35 })], PART, INK, 1);
  g += poly([P2({ x: MX - 3, y: PINION_Y + 6 }), P2({ x: MX + 3, y: PINION_Y + 6 }), P2({ x: MX + 2, y: PINION_Y + 9 }), P2({ x: MX - 2, y: PINION_Y + 9 })], PART, INK, 0.8);
  g += circ(P2({ x: MX, y: PINION_Y }), PARTS.PINION_R * k, PAPER, INK, 1) + circ(P2({ x: MX, y: PINION_Y }), 0.9 * k, INK, 'none', 0);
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
  if (opt.dims === false) return g;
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
    g += lab({ x: MOTOR_X - 3, y: PINION_Y + 25 }, { x: -60, y: 220 }, '电机');
    g += lab({ x: MOTOR_X - 3, y: PINION_Y }, { x: -60, y: 120 }, '齿轮');
    g += lab({ x: R_OUT - 20, y: 330 }, { x: 230, y: 380 }, '链子');
    g += lab({ x: R_OUT + 2, y: 280 }, { x: 230, y: 300 }, '布');
    g += lab({ x: X_BEND - 30, y: -20 }, { x: 260, y: 150 }, '弯道');
    g += lab({ x: X_EXIT + 4, y: 2 * RR + 3 }, { x: 290, y: 80 }, '出口');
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
      const m = [{ x: MOTOR_X - 5, y: -6 }, { x: MOTOR_X + 5, y: -6 }, { x: MOTOR_X + 5, y: 6 }, { x: MOTOR_X - 5, y: 6 }].map((p) => S(rot(p, a)));
      body += poly(m, PART, INK, 0.6);
    }
    body += circ(c, (R_OUT + 2.4) * kk, 'none', GREEN, 2.2);
    body += dim(S({ x: -R_OUT, y: -R_OUT - 22 }), S({ x: R_OUT, y: -R_OUT - 22 }), `⌀${f(2 * R_OUT)}`, { below: true });
    body += t(c.x, c.y + 4, `⌀${2 * CORE_R}`, { size: 11, fill: MUTE, anchor: 'middle' });
    body += t(c.x + R_OUT * kk + 10, c.y - 52, '电机', { size: 12, fill: MUTE });
    body += line(S(rot({ x: MOTOR_X, y: 0 }, (4 * 2 * Math.PI) / COUNT)), { x: c.x + R_OUT * kk + 8, y: c.y - 56 }, MUTE, 0.6);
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
    body += circ(S(ROLLER_TOP), RR * kk, PAPER, INK, 1);
    body += circ(S(ROLLER_BOTTOM), RR * kk, PAPER, INK, 1);
    const L = CHECK.loads;
    body += arrow(S({ x: X_BEND, y: 66 }), S({ x: X_BEND, y: 2 * RR + 2 }), INK, 1.6) + t(X(X_BEND) - 8, Y(58), `上滚轮 ${(L.topRoller / 1000).toFixed(2)} kN`, { size: 12, anchor: 'end' });
    body += arrow(S({ x: X_EXIT, y: -H - 70 }), S({ x: X_EXIT, y: -H - 2 * RR - 2 }), INK, 1.6) + t(X(X_EXIT) - 8, Y(-H - 62), `下滚轮 ${(L.bottomRoller / 1000).toFixed(2)} kN`, { size: 12, anchor: 'end' });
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

// ── 零件图：一节链节三视图 · 为什么不垂下来 · 出口与驱动 · 用什么做 ──────────────
// （2026-12-16 作者「它有可行性吗？具体应该用什么材料或者是什么结构？」）
const PD = PARTS.KNUCKLE_D / 2; // 销子中心在顶面下面多深（= 套筒半径）
/** 一节链节侧面的外轮廓（局部：x 沿带 0..P，y 朝上，顶面 y = 0，销子在 (0, −PD) 与 (P, −PD)） */
function linkOutline() {
  const pts = [];
  const arc = (cx, a0, a1, n = 10) => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push({ x: cx + PD * Math.cos(a), y: -PD + PD * Math.sin(a) });
    }
  };
  pts.push({ x: 0, y: 0 });
  arc(P, Math.PI / 2, -Math.PI / 2);
  pts.push({ x: P, y: -H }, { x: 0, y: -H });
  arc(0, -Math.PI / 2, -1.5 * Math.PI);
  return pts;
}
const OUTLINE_PTS = linkOutline();
/** 把一串链节摆好：angles[i] = 第 i 节相对水平转了多少度（正 = 往上），返回每节的局部 → 世界变换 */
function chainPose(angles) {
  let pin = { x: 0, y: -PD };
  let a = 0;
  return angles.map((da) => {
    a += (da * Math.PI) / 180;
    const here = { pin, a };
    pin = { x: pin.x + P * Math.cos(a), y: pin.y + P * Math.sin(a) };
    return (q) => {
      const r = rot({ x: q.x, y: q.y + PD }, here.a);
      return { x: here.pin.x + r.x, y: here.pin.y + r.y };
    };
  });
}
/** 画一串真形状的链节（侧面）；S 把局部毫米换成屏幕 */
function realLinks(angles, S, fills) {
  const pose = chainPose(angles);
  let g = '';
  pose.forEach((tf, i) => {
    g += poly(OUTLINE_PTS.map((q) => S(tf(q))), fills?.[i] ?? PAPER, INK, 1);
    g += line(S(tf({ x: 0, y: -H + PARTS.STOP })), S(tf({ x: 0, y: -H })), KEY, 2.6) + line(S(tf({ x: P, y: -H + PARTS.STOP })), S(tf({ x: P, y: -H })), KEY, 2.6);
  });
  pose.forEach((tf) => (g += circ(S(tf({ x: 0, y: -PD })), 2.2, INK, 'none', 0) + circ(S(tf({ x: P, y: -PD })), 2.2, INK, 'none', 0)));
  return { g, pose };
}
const halfW = (y) => W_IN / 2 + ((W_OUT - W_IN) / 2) * (1 + y / H); // 横截面上高度 y 处的半宽
const WALL_N = PARTS.WALL / Math.cos(Math.atan((W_OUT - W_IN) / 2 / H)); // 斜壁的水平厚

function sheetParts() {
  const W = 1560;
  const HGT = 1330;
  let body = '';
  const lab = (pt, at, s, o = {}) => line(pt, { x: at.x + (o.anchor === 'end' ? 3 : -3), y: at.y - 4 }, MUTE, 0.6) + t(at.x, at.y, s, { size: 12, fill: o.fill ?? INK, anchor: o.anchor ?? 'start' });

  // ── A 一节链节：侧面、剖面 A–A、顶面，三视图对位 ──
  body += t(30, 36, 'A 一节链节', { size: 16, bold: true });
  const k = 4;
  const ax = 190, ay = 128;
  const S = (q) => ({ x: ax + q.x * k, y: ay - q.y * k });
  {
    body += t(S({ x: 10, y: 0 }).x, ay - 52, '侧面', { size: 12, fill: MUTE, anchor: 'middle' });
    // 前后两节只画一截虚线
    for (const [x0, x1] of [[-10, 0], [P, P + 10]]) {
      body += line(S({ x: x0, y: 0 }), S({ x: x1, y: 0 }), MUTE, 0.8, ' stroke-dasharray="3 3"');
      body += line(S({ x: x0, y: -H }), S({ x: x1, y: -H }), MUTE, 0.8, ' stroke-dasharray="3 3"');
    }
    body += poly(OUTLINE_PTS.map(S), PAPER, INK, 1.3);
    // 空心：顶板 3、底板 4
    body += line(S({ x: 0, y: -PARTS.TOP }), S({ x: P, y: -PARTS.TOP }), MUTE, 0.8, ' stroke-dasharray="4 3"');
    body += line(S({ x: 0, y: -H + PARTS.BOTTOM }), S({ x: P, y: -H + PARTS.BOTTOM }), MUTE, 0.8, ' stroke-dasharray="4 3"');
    // 抵住面
    for (const x of [0, P]) body += line(S({ x, y: -H + PARTS.STOP }), S({ x, y: -H }), KEY, 3.2);
    // 销子
    for (const x of [0, P]) body += circ(S({ x, y: -PD }), (PARTS.PIN_D / 2) * k, INK, 'none', 0);
    // 齿（和链节一体，在底板下面）
    const teeth = [];
    for (let i = 0; i <= 12; i++) teeth.push(S({ x: (P * i) / 12, y: i % 2 ? -H - 1.6 : -H }));
    body += pline(teeth, INK, 1);
    // 布与压条
    body += line(S({ x: -10, y: 0.4 }), S({ x: P + 10, y: 0.4 }), GREEN, 2.6);
    body += poly([S({ x: 3, y: 0.9 }), S({ x: 17, y: 0.9 }), S({ x: 17, y: 2.4 }), S({ x: 3, y: 2.4 })], PART, INK, 0.8);
    body += line(S({ x: 10, y: 2.4 }), S({ x: 10, y: -3.5 }), INK, 0.8, ' stroke-dasharray="2 1.5"');
    // 剖切位置
    body += line(S({ x: 10, y: 9 }), S({ x: 10, y: -H - 8 }), MUTE, 0.8, ' stroke-dasharray="10 3 2 3"');
    body += t(S({ x: 10, y: 9 }).x + 4, S({ x: 0, y: 9 }).y + 4, 'A', { size: 11, fill: MUTE });
    body += t(S({ x: 10, y: -H - 8 }).x + 4, S({ x: 0, y: -H - 8 }).y + 4, 'A', { size: 11, fill: MUTE });
    body += dim(S({ x: -17, y: 0 }), S({ x: -17, y: -H }), String(H), { side: -6 });
    // 名字
    body += lab(S({ x: 4, y: 2 }), { x: 40, y: ay - 18 }, '压条');
    body += lab(S({ x: -6, y: 0.4 }), { x: 40, y: ay + 6 }, '布', { fill: GREEN });
    body += lab(S({ x: 0, y: -PD }), { x: 40, y: ay + 36 }, `销子 Ø${PARTS.PIN_D}`);
    body += lab(S({ x: -1, y: -PD - 3 }), { x: 40, y: ay + 64 }, '套筒');
    body += lab(S({ x: 0, y: -H + 8 }), { x: 40, y: ay + 228 }, '抵住面', { fill: KEY });
    body += lab(S({ x: 4, y: -H - 1 }), { x: 40, y: ay + 286 }, '齿');
  }
  {
    // 剖面 A–A：和侧面同高
    const cx = 470;
    const T = (z, y) => ({ x: cx + z * k, y: ay - y * k });
    body += t(cx, ay - 52, '剖面 A–A', { size: 12, fill: MUTE, anchor: 'middle' });
    body += line(T(-W_OUT / 2 - 8, 0.4), T(W_OUT / 2 + 8, 0.4), GREEN, 2.6);
    const outer = [T(-W_OUT / 2, 0), T(W_OUT / 2, 0), T(W_IN / 2, -H), T(-W_IN / 2, -H)];
    const yi0 = -PARTS.TOP, yi1 = -H + PARTS.BOTTOM;
    const inner = [T(-(halfW(yi0) - WALL_N), yi0), T(halfW(yi0) - WALL_N, yi0), T(halfW(yi1) - WALL_N, yi1), T(-(halfW(yi1) - WALL_N), yi1)];
    body += `<path d="M${outer.map((p) => `${f(p.x)},${f(p.y)}`).join('L')}Z M${inner.map((p) => `${f(p.x)},${f(p.y)}`).join('L')}Z" fill="#e7e3da" fill-rule="evenodd" stroke="${INK}" stroke-width="1.3"/>`;
    body += poly([T(-6.5, -H), T(6.5, -H), T(6.5, -H - 1.6), T(-6.5, -H - 1.6)], PAPER, INK, 1);
    body += poly([T(-6, 0.9), T(6, 0.9), T(6, 2.4), T(-6, 2.4)], PART, INK, 0.8);
    body += line(T(0, 2.4), T(0, -3.5), INK, 0.8, ' stroke-dasharray="2 1.5"');
    body += dim(T(-W_OUT / 2, 9), T(W_OUT / 2, 9), f(W_OUT));
    body += dim(T(-W_IN / 2, -H - 9), T(W_IN / 2, -H - 9), f(W_IN), { below: true });
    body += lab(T(W_OUT / 2 - 3.5, -24), { x: cx + 110, y: ay + 110 }, `侧壁 ${PARTS.WALL}`);
    body += lab(T(6, -1.5), { x: cx + 110, y: ay + 22 }, `顶板 ${PARTS.TOP}`);
    body += lab(T(5, -H + 2), { x: cx + 110, y: ay + 248 }, `底板 ${PARTS.BOTTOM}`);
    body += lab(T(0, -32), { x: cx + 110, y: ay + 170 }, '空心');
  }
  {
    // 顶面：和侧面左右对位；套筒像门合页那样和前后两节交错
    const py = 548;
    const U = (x, z) => ({ x: ax + x * k, y: py + z * k });
    body += t(U(-PD, 0).x - 8, py - (W_OUT / 2) * k - 14, '顶面', { size: 12, fill: MUTE, anchor: 'end' });
    const hw = W_OUT / 2, c = 6.25;
    const ghost = (pts) => poly(pts.map(([x, z]) => U(x, z)), 'none', MUTE, 0.8, ' stroke-dasharray="3 3"');
    body += ghost([[-PD, -c], [PD, -c], [PD, c], [-PD, c]]); // 前一节的中间套筒
    body += ghost([[P - PD, -hw], [P + PD, -hw], [P + PD, -c], [P - PD, -c]]) + ghost([[P - PD, c], [P + PD, c], [P + PD, hw], [P - PD, hw]]); // 后一节的两侧套筒
    const pl = [[-PD, -hw], [-PD, -c], [PD, -c], [PD, c], [-PD, c], [-PD, hw], [P - PD, hw], [P - PD, c], [P + PD, c], [P + PD, -c], [P - PD, -c], [P - PD, -hw]];
    body += poly(pl.map(([x, z]) => U(x, z)), PAPER, INK, 1.3);
    body += poly([U(3, -6), U(17, -6), U(17, 6), U(3, 6)], PART, INK, 0.8);
    for (const x of [0, P]) body += line(U(x, -hw - 4), U(x, hw + 4), INK, 0.9, ' stroke-dasharray="10 3 2 3"');
    body += line(U(10, -hw - 8), U(10, hw + 8), MUTE, 0.8, ' stroke-dasharray="10 3 2 3"');
    body += dim(U(0, hw + 10), U(P, hw + 10), String(P), { below: true });
    body += lab(U(-PD + 0.5, -12), { x: 40, y: py - 40 }, '本节的两侧套筒');
    body += lab(U(-1, 0), { x: 40, y: py + 6 }, '前一节的中间套筒', { fill: MUTE });
    body += lab(U(P + 1, 0), { x: U(P, 0).x + 60, y: py + 6 }, '本节的中间套筒');
    body += t(U(P, 0).x + 60, py - 40, '节距', { size: 12, fill: MUTE });
    body += line(U(P, -hw - 4), { x: U(P, 0).x + 57, y: py - 44 }, MUTE, 0.6);
  }

  // ── B 为什么伸出去不会垂下来 ──
  body += t(720, 36, 'B 为什么伸出去不会垂下来', { size: 16, bold: true });
  {
    const kb = 3.2, bx = 800, by = 140;
    const SB = (q) => ({ x: bx + q.x * kb, y: by - q.y * kb });
    const n = 5;
    const { g, pose } = realLinks(Array(n).fill(0), SB, [PART, GFILL, GFILL, GFILL, GFILL]);
    body += g;
    body += circ(SB({ x: 0, y: RR }), RR * kb, PAPER, INK, 1) + circ(SB({ x: P, y: -H - RR }), RR * kb, PAPER, INK, 1);
    body += t(SB({ x: 0, y: 0 }).x - RR * kb - 6, SB({ x: 0, y: RR }).y + 4, '出口', { size: 12, fill: MUTE, anchor: 'end' });
    const tip = SB({ x: n * P, y: 0 });
    body += arrow({ x: tip.x - 10, y: tip.y - 64 }, { x: tip.x - 10, y: tip.y - 4 }, GREEN, 1.8) + t(tip.x - 2, tip.y - 52, '猫', { size: 12, fill: GREEN });
    for (let j = 2; j <= n - 1; j++) {
      const pt = SB({ x: j * P, y: -PD });
      body += arrow({ x: pt.x - 4, y: pt.y - 16 }, { x: pt.x - 17, y: pt.y - 16 }, INK, 1.1) + arrow({ x: pt.x + 4, y: pt.y - 16 }, { x: pt.x + 17, y: pt.y - 16 }, INK, 1.1);
      const bt = SB({ x: j * P, y: -H + 4 });
      body += arrow({ x: bt.x - 19, y: bt.y + 24 }, { x: bt.x - 4, y: bt.y + 24 }, KEY, 1.3) + arrow({ x: bt.x + 19, y: bt.y + 24 }, { x: bt.x + 4, y: bt.y + 24 }, KEY, 1.3);
    }
    body += t(SB({ x: 3 * P, y: 0 }).x, SB({ x: 0, y: -PD }).y - 30, '上面：销子拉住', { size: 12, anchor: 'middle' });
    body += t(SB({ x: 3 * P, y: 0 }).x, SB({ x: 0, y: -H + 4 }).y + 50, '下面：端面顶住', { size: 12, fill: KEY, anchor: 'middle' });
    void pose;
  }
  {
    const kb = 2.1, bx = 780, by = 560;
    const SB = (q) => ({ x: bx + q.x * kb, y: by - q.y * kb });
    const { g } = realLinks([0, 22.5, 22.5, 22.5, 22.5], SB);
    body += g;
    body += t(bx - 10, by + 172, '往上：下面张开，能弯（弯道里就是这样）', { size: 12, fill: MUTE });
  }
  {
    const kb = 2.1, bx = 1230, by = 560;
    const SB = (q) => ({ x: bx + q.x * kb, y: by - q.y * kb });
    const { g, pose } = realLinks([0, -10], SB);
    body += g;
    const a = pose[0]({ x: P, y: -H });
    const b = pose[1]({ x: 0, y: -H });
    const pin = pose[0]({ x: P, y: -PD });
    body += poly([SB(pin), SB(a), SB(b)], KEY, KEY, 0.8, ' fill-opacity="0.45"');
    const m = SB({ x: (a.x + b.x) / 2 - 3, y: a.y + 10 });
    body += line({ x: m.x - 9, y: m.y - 9 }, { x: m.x + 9, y: m.y + 9 }, INK, 2.2) + line({ x: m.x - 9, y: m.y + 9 }, { x: m.x + 9, y: m.y - 9 }, INK, 2.2);
    body += t(bx - 10, by + 172, '往下：下面先撞上，弯不过直线', { size: 12, fill: MUTE });
  }

  // ── C 出口与驱动（剖面放大） ──
  const cy0 = 800;
  body += t(30, cy0, 'C 出口与驱动', { size: 16, bold: true });
  {
    const kc = 2.1;
    const win = { x0: 20, x1: 216, y0: -H - 28, y1: 112 };
    const sx = 200, sy = cy0 + 30;
    const ox = sx - (win.x0 + SX.left) * kc;
    const oy = sy - (SX.top - win.y1) * kc;
    const X = (x) => ox + (x + SX.left) * kc;
    const Y = (y) => oy + (SX.top - y) * kc;
    const P2 = (q) => ({ x: X(q.x), y: Y(q.y) });
    const wpx = (win.x1 - win.x0) * kc, hpx = (win.y1 - win.y0) * kc;
    body += `<clipPath id="cwin"><rect x="${f(sx)}" y="${f(sy)}" width="${f(wpx)}" height="${f(hpx)}"/></clipPath>`;
    const e = E_MAX / 2;
    let g = section(e, ox, oy, kc, false, { dims: false });
    // 竖着那段链节朝芯那面的齿，小齿轮咬在这里
    const tz = [];
    for (let y = BEND_R + 1, i = 0; y < C.tailHeight(e) - 1; y += P / 12, i++) tz.push(P2({ x: i % 2 ? R_IN - 1.6 : R_IN, y }));
    g += pline(tz, INK, 0.7);
    body += `<g clip-path="url(#cwin)">${g}</g>`;
    // 右边那截链子打断
    const bk = X(win.x1) - 2;
    body += pline([{ x: bk, y: Y(6) }, { x: bk - 6, y: Y(-20) }, { x: bk + 6, y: Y(-40) }, { x: bk, y: Y(-H - 6) }], INK, 1);
    // 名字：左边一列、右边一列，按部件的高度排，挤了就往下让
    const place = (items, side) => {
      const xs = side === 'left' ? sx - 14 : sx + wpx + 22;
      const arr = items.map((it) => ({ ...it, p: P2(it.pt) })).map((it) => ({ ...it, y: it.p.y + 4 })).sort((a, b) => a.y - b.y);
      for (let i = 1; i < arr.length; i++) arr[i].y = Math.max(arr[i].y, arr[i - 1].y + 26);
      let g2 = '';
      for (const it of arr) {
        const ex = side === 'left' ? xs + 4 : xs - 4;
        for (const p of [it.p, ...(it.also ?? []).map(P2)]) g2 += line(p, { x: ex, y: it.y - 4 }, MUTE, 0.6);
        g2 += t(xs, it.y, it.s, { size: 12, fill: it.fill ?? INK, anchor: side === 'left' ? 'end' : 'start' });
      }
      return g2;
    };
    body += place([
      { pt: { x: 31, y: 60 }, s: '吊杆' },
      { pt: { x: MOTOR_X - 4, y: PINION_Y + 24 }, s: `电机 ${PARTS.MOTOR_SIZE[0]} × ${PARTS.MOTOR_SIZE[1]}` },
      { pt: { x: MOTOR_X - 2, y: PINION_Y + 7.5 }, s: '锥齿轮，拐 90°' },
      { pt: { x: MOTOR_X - 4, y: PINION_Y - 2 }, s: '小齿轮' },
      { pt: { x: R_IN - 0.8, y: PINION_Y - 9 }, s: '链节上的齿' },
      { pt: { x: X_BEND - 66.5, y: BEND_R - 66.5 }, s: '弯道导槽' },
    ], 'left');
    body += place([
      { pt: { x: R_OUT - 25, y: 95 }, s: '链节，竖着收在芯外' },
      { pt: { x: COLLAR - 1, y: 12 }, s: '出口外壳' },
      { pt: { x: ROLLER_TOP.x + 4, y: ROLLER_TOP.y + 4 }, s: `滚轮 ×2（外径 ${ROLLER_D}）`, also: [{ x: ROLLER_BOTTOM.x + 4, y: ROLLER_BOTTOM.y - 4 }] },
      { pt: { x: 205, y: 0.6 }, s: '布', fill: GREEN },
      { pt: { x: 205, y: -30 }, s: '伸出去的链节', fill: GREEN },
      { pt: { x: 120, y: -H - 20 }, s: '底板' },
    ], 'right');
  }

  // ── D 用什么做 ──
  body += t(880, cy0, 'D 用什么做', { size: 16, bold: true });
  {
    const x0 = 880, c1 = 990, c2 = 1240, y0 = cy0 + 40, rh = 34;
    body += t(c1, y0, '先做一条带的样件', { size: 12, fill: MUTE }) + t(c2, y0, '做成装置', { size: 12, fill: MUTE });
    body += line({ x: x0, y: y0 + 12 }, { x: W - 40, y: y0 + 12 }, HAIR, 1);
    const rows = [
      ['链节', '尼龙 PA12，3D 打印', '玻纤增强尼龙，注塑'],
      ['销子', `Ø${PARTS.PIN_D} 钢圆柱销`, '同左，销孔里加衬套'],
      ['布', '弹力布，压条压住', '同左'],
      ['弯道导槽', '聚甲醛板，切出来', '同左'],
      ['出口滚轮', '螺栓型滚轮 KR 16', '同左'],
      ['电机', `${PARTS.MOTOR_SIZE[0]} × ${PARTS.MOTOR_SIZE[1]} 微型减速电机`, '同左，停住时要锁住'],
      ['外壳、底板', '铝板', '同左'],
    ];
    rows.forEach((r, i) => {
      const y = y0 + 12 + (i + 1) * rh - 10;
      body += t(x0, y, r[0], { size: 13, bold: true }) + t(c1, y, r[1], { size: 13 }) + t(c2, y, r[2], { size: 13, fill: r[2].startsWith('同左') ? MUTE : INK });
      body += line({ x: x0, y: y + 12 }, { x: W - 40, y: y + 12 }, HAIR, 0.6);
    });
    // 一间房的链子多重
    const yw = y0 + 12 + (rows.length + 1) * rh + 24;
    body += t(x0, yw, '链子多重（一台一层 20 根 · 一间房 64 台）', { size: 13, bold: true });
    const mats = CHECK.parts.mass;
    const maxT = Math.max(...mats.map((m) => m.room));
    mats.forEach((m, i) => {
      const y = yw + 30 + i * 30;
      const len = ((W - 40 - c1 - 200) * m.room) / maxT;
      body += t(x0, y + 4, m.zh, { size: 12, fill: i === 2 ? MUTE : INK });
      body += line({ x: c1 + 60, y }, { x: c1 + 60 + len, y }, i === 2 ? MUTE : INK, 7, ' stroke-linecap="butt"');
      body += t(c1 + 68 + len, y + 4, `${m.unit} kg · ${m.room} kg`, { size: 12, fill: MUTE });
    });
  }
  body += t(30, HGT - 18, '示意 · 尺寸按 Lab 2-15 · 单位 mm · 滚轮和电机是查到的现成件，其余尺寸与重量是估的 · 没有做过样件', { size: 12, fill: MUTE });
  return { svg: wrap(body, W, HGT), W, HGT };
}

// ── 收起时看不出弯：现在 / 改成（12-16 作者：竖着转横的那一下，垂着的时候不想看出一个凸起） ───────
function sheetExit() {
  const { SLEEVE } = C;
  const W = 1480, HGT = 950;
  const k = 0.55;
  const YT = 545, YB = -100; // 每一行画到的高度范围（毫米，台面顶面 = 0）
  const rowH = (YT - YB) * k;
  const BUMP = '#f6ddd0';
  const CAPF = '#cfc8bb';
  let body = '';
  const capTop = SLEEVE.hem;
  const floorY = SLEEVE.bottom;

  /** 剖面（半边）：用 section() 画收起那一刻，裁到 x −15…215 */
  function sec(sx0, top, extra) {
    const ox = sx0 - (15 + SX.left) * k + 0;
    const oy = top - (SX.top - YT) * k;
    const X = (x) => ox + (x + SX.left) * k;
    const Y = (y) => oy + (SX.top - y) * k;
    const id = `ex${Math.round(top)}`;
    const wpx = 230 * k;
    let g = `<clipPath id="${id}"><rect x="${f(sx0)}" y="${f(top)}" width="${f(wpx)}" height="${f(rowH)}"/></clipPath>`;
    g += `<g clip-path="url(#${id})">${section(0, ox, oy, k, false, { dims: false })}${extra ? extra(X, Y) : ''}</g>`;
    return { g, X, Y };
  }
  /** 立面：中心 cx，毫米 → 屏幕 */
  const elev = (cx, top) => (x, y) => ({ x: cx + x * k, y: top + (YT - y) * k });
  const rect = (E, x0, y0, x1, y1, fill, stroke, w, extra = '') => poly([E(x0, y0), E(x1, y0), E(x1, y1), E(x0, y1)], fill, stroke, w, extra);
  /** 出口那一圈正面看得见的口（转一圈的二十个只画朝着人的那一半） */
  function frontBands(E, r, draw) {
    let g = '';
    for (let i = 0; i < COUNT; i++) {
      const a = (i + 0.5) * ((2 * Math.PI) / COUNT) - Math.PI / 2;
      if (Math.cos(a) <= 0.02) continue;
      const xc = r * Math.sin(a), hw = (W_OUT / 2) * Math.cos(a);
      g += draw(xc - hw, xc + hw);
    }
    return g;
  }
  const sub = (x, y, s) => t(x, y, s, { size: 12, fill: MUTE, anchor: 'middle' });

  // ── 第一行：现在 ──
  const t1 = 74;
  body += t(30, 40, '现在：收着的时候，柱子底下多出一圈', { size: 16, bold: true });
  const sx0 = 40, ex1 = 320, ex2 = 630;
  /** 伸出去那一幅只画右半边（对称），左边在柱子边上打断 */
  const brk = (E) => pline([E(-COLLAR - 6, 4), E(-COLLAR + 4, -20), E(-COLLAR - 8, -44), E(-COLLAR + 2, -H - 4)], INK, 1);
  {
    const { g, X, Y } = sec(sx0, t1, (X, Y) => {
      // 凸出来的那一圈：收着的那一束外面到出口外壳
      return poly([{ x: X(R_OUT), y: Y(capTop) }, { x: X(COLLAR), y: Y(capTop) }, { x: X(COLLAR), y: Y(floorY) }, { x: X(R_OUT), y: Y(floorY) }], 'none', KEY, 1.6, ' stroke-dasharray="4 3"');
    });
    body += g + sub(sx0 + 115 * k, t1 - 10, '剖面 · 收着');
    void X; void Y;
  }
  const bundleTop = C.tailHeight(0);
  {
    const E = elev(ex1, t1);
    body += sub(ex1, t1 - 10, '立面 · 收着');
    body += rect(E, -CORE_R, YT, CORE_R, bundleTop, PART, HAIR, 1);
    body += rect(E, -R_OUT, bundleTop, R_OUT, capTop, PAPER, INK, 1.2);
    body += rect(E, -COLLAR, capTop, COLLAR, floorY, BUMP, KEY, 1.6);
    body += frontBands(E, COLLAR, (a, b) => rect(E, a, 0, b, -H, '#efe9e3', MUTE, 0.6));
    body += dim(E(-R_OUT, 400), E(R_OUT, 400), `⌀${f(2 * R_OUT)}`);
    body += dim(E(-COLLAR, floorY - 18), E(COLLAR, floorY - 18), `⌀${f(2 * COLLAR)}`, { below: true });
    body += t(E(COLLAR, 0).x + 12, E(0, -20).y, `多出 ${f(COLLAR - R_OUT)}`, { size: 12, fill: KEY });
  }
  {
    const E = elev(ex2, t1);
    body += sub(ex2, t1 - 10, '立面 · 伸出去');
    const tail = C.tailHeight(E_MAX);
    body += rect(E, -CORE_R, YT, CORE_R, tail, PART, HAIR, 1);
    body += rect(E, -R_OUT, tail, R_OUT, capTop, PAPER, INK, 1.2);
    body += rect(E, -COLLAR, capTop, COLLAR, floorY, BUMP, KEY, 1.6);
    body += rect(E, -COLLAR - 2, 0, TIP_FAR, -H, GFILL, GREEN, 1.2);
    body += line(E(-COLLAR - 2, 0.6), E(TIP_FAR, 0.6), GREEN, 2.4) + brk(E);
    body += line(E(0, YT - 10), E(0, floorY - 10), MUTE, 0.7, ' stroke-dasharray="10 3 2 3"');
    body += t(E(TIP_FAR, 0).x, E(0, floorY - 34).y, '伸出去以后，凸起大半被台面挡住，看得见的是台面上下那两道', { size: 12, fill: MUTE, anchor: 'end' });
  }

  // ── 第二行：改成 ──
  const t2 = t1 + rowH + 86;
  body += t(30, t2 - 34, '改成：外面套一个直筒，弯藏在里面', { size: 16, bold: true });
  {
    const { g } = sec(sx0, t2, (X, Y) => {
      let gg = '';
      // 布筒：从收着的链子顶上垂到出口外壳上沿
      gg += line({ x: X(CORE_R), y: Y(SLEEVE.top) }, { x: X(SLEEVE.R), y: Y(SLEEVE.top) }, INK, 1.4);
      gg += line({ x: X(SLEEVE.R), y: Y(SLEEVE.top) }, { x: X(SLEEVE.R), y: Y(capTop) }, INK, 2);
      // 端盖：收回时堵在口里
      gg += poly([{ x: X(X_EXIT), y: Y(0) }, { x: X(SLEEVE.R), y: Y(0) }, { x: X(SLEEVE.R), y: Y(-H) }, { x: X(X_EXIT), y: Y(-H) }], CAPF, INK, 1);
      return gg;
    });
    body += g + sub(sx0 + 115 * k, t2 - 10, '剖面 · 收着');
    const X = (x) => sx0 + (x + 15) * k;
    const Y = (y) => t2 + (YT - y) * k;
    const lab2 = (pt, at, s2) => line(pt, { x: at.x - 3, y: at.y - 4 }, MUTE, 0.6) + t(at.x, at.y, s2, { size: 12 });
    body += lab2({ x: X(SLEEVE.R), y: Y(300) }, { x: X(SLEEVE.R) + 26, y: Y(330) }, '布筒');
    body += lab2({ x: X(SLEEVE.R) - 2, y: Y(-30) }, { x: X(SLEEVE.R) + 26, y: Y(-6) }, '端盖');
  }
  {
    const E = elev(ex1, t2);
    body += sub(ex1, t2 - 10, '立面 · 收着');
    body += rect(E, -CORE_R, YT, CORE_R, SLEEVE.top, PART, HAIR, 1);
    body += rect(E, -SLEEVE.R, SLEEVE.top, SLEEVE.R, capTop, PAPER, INK, 1.2);
    for (const x of [-0.62, -0.2, 0.25, 0.66]) body += line(E(x * SLEEVE.R, SLEEVE.top - 4), E(x * SLEEVE.R, capTop + 4), HAIR, 0.6);
    body += rect(E, -SLEEVE.R, capTop, SLEEVE.R, floorY, PART, INK, 1.2);
    body += frontBands(E, SLEEVE.R, (a, b) => rect(E, a, 0, b, -H, CAPF, MUTE, 0.6));
    body += dim(E(-SLEEVE.R, 400), E(SLEEVE.R, 400), `⌀${f(2 * SLEEVE.R)}`);
    body += dim(E(-SLEEVE.R, floorY - 18), E(SLEEVE.R, floorY - 18), `⌀${f(2 * SLEEVE.R)}`, { below: true });
    body += t(E(SLEEVE.R, 0).x + 12, E(0, 250).y, '布', { size: 12 });
    body += t(E(SLEEVE.R, 0).x + 12, E(0, -12).y, '硬壳', { size: 12 });
    body += t(E(SLEEVE.R, 0).x + 12, E(0, -12).y + 16, '端盖堵在口里', { size: 12, fill: MUTE });
  }
  {
    const E = elev(ex2, t2);
    body += sub(ex2, t2 - 10, '立面 · 伸出去');
    body += rect(E, -CORE_R, YT, CORE_R, SLEEVE.top, PART, HAIR, 1);
    body += rect(E, -SLEEVE.R, SLEEVE.top, SLEEVE.R, capTop, PAPER, INK, 1.2);
    for (const x of [-0.62, -0.2, 0.25, 0.66]) body += line(E(x * SLEEVE.R, SLEEVE.top - 4), E(x * SLEEVE.R, capTop + 4), HAIR, 0.6);
    body += rect(E, -SLEEVE.R, capTop, SLEEVE.R, floorY, PART, INK, 1.2);
    const far = TIP_FAR + SLEEVE.cap;
    body += rect(E, -COLLAR - 2, 0, far, -H, GFILL, GREEN, 1.2);
    body += line(E(-COLLAR - 2, 0.6), E(far, 0.6), GREEN, 2.4) + brk(E);
    body += rect(E, TIP_FAR, 0, far, -H, CAPF, INK, 0.8);
    body += line(E(0, YT - 10), E(0, floorY - 10), MUTE, 0.7, ' stroke-dasharray="10 3 2 3"');
    body += t(E(far, 0).x, E(0, floorY - 34).y, '台面从筒壁平着出来，和筒成一个直角', { size: 12, fill: MUTE, anchor: 'end' });
    body += t(E(far, 0).x + 8, E(0, -30).y, '端盖', { size: 12, fill: MUTE });
  }
  {
    // 平面（在台面下 30 mm 处横着剖开，看四分之一）：前两条伸出去，后三条收着
    const kp = 0.7, cx = 1050, cy = t2 + 30;
    const S = (p) => ({ x: cx + p.x * kp, y: cy + p.y * kp });
    body += t(cx - 10, t2 - 10, '平面 · 出口那一圈', { size: 12, fill: MUTE });
    const arc = (r, a0, a1, n = 24) => Array.from({ length: n + 1 }, (_, i) => S(rot({ x: r, y: 0 }, a0 + ((a1 - a0) * i) / n)));
    const A0 = -0.05, A1 = Math.PI / 2 + 0.05;
    body += poly([S({ x: 0, y: 0 }), ...arc(SLEEVE.R, A0, A1)], PART, INK, 1);
    body += poly([S({ x: 0, y: 0 }), ...arc(R_OUT, A0, A1)], PAPER, HAIR, 0.8);
    body += poly([S({ x: 0, y: 0 }), ...arc(CORE_R, A0, A1)], PART, HAIR, 0.8);
    const hw = halfW(-30);
    const step = (2 * Math.PI) / COUNT;
    for (let j = 0; j < 5; j++) {
      const a = (j + 0.5) * step;
      const out = j < 2;
      const reach = out ? 260 : 0;
      const tip = X_EXIT + reach;
      const band = [{ x: R_OUT, y: -hw }, { x: tip, y: -hw }, { x: tip, y: hw }, { x: R_OUT, y: hw }].map((p) => S(rot(p, a)));
      body += poly(band, out ? GFILL : PAPER, out ? GREEN : INK, 0.9);
      const cap = [{ x: tip, y: -hw }, { x: tip + SLEEVE.cap, y: -hw }, { x: tip + SLEEVE.cap, y: hw }, { x: tip, y: hw }].map((p) => S(rot(p, a)));
      body += poly(cap, CAPF, INK, 0.9);
      if (out) {
        // 口：伸出去以后留下链子截面那么大的一个口，链子从里面穿过
        const o = [{ x: SLEEVE.R - 2, y: -hw - 1 }, { x: SLEEVE.R, y: -hw - 1 }, { x: SLEEVE.R, y: hw + 1 }, { x: SLEEVE.R - 2, y: hw + 1 }].map((p) => S(rot(p, a)));
        body += poly(o, PAPER, INK, 0.6);
      }
    }
    const pt0 = S(rot({ x: X_EXIT + 260 + SLEEVE.cap, y: 0 }, 0.5 * step));
    body += t(pt0.x + 8, pt0.y - 6, '伸出去：端盖跟着走', { size: 12, fill: MUTE });
    const pc = S(rot({ x: SLEEVE.R, y: 0 }, 3.5 * step));
    body += line(pc, { x: pc.x + 70, y: pc.y + 40 }, MUTE, 0.6) + t(pc.x + 74, pc.y + 44, '收着：端盖堵住口', { size: 12, fill: MUTE });
  }
  body += t(30, HGT - 18, `示意 · 尺寸按 Lab 2-15 · 单位 mm · 浅橙 = 收着时多出来的那一圈 · 套筒以后两台都收着时人肩膀那一高度离旁边那台从 ${f(C.shoulderClearance(R_OUT))} 变成 ${f(C.shoulderClearance(SLEEVE.R))} · 没有做过样件`, { size: 12, fill: MUTE });
  return { svg: wrap(body, W, HGT), W, HGT };
}

// ── 里面那一层：收得回去的托架（12-16 作者提议后加） ─────────────────────────────
function sheetBracket() {
  const { BRACKET: BR } = C;
  const W = 1440, HGT = 940;
  const k = 1.2;
  const XW0 = -20, XW1 = 340, YW0 = -128, YW1 = 214;
  const pw = (XW1 - XW0) * k, ph = (YW1 - YW0) * k;
  const BOT = C.COLUMN_BOTTOM; // 柱子最低处
  const BTOP = -H; // 托架顶面 = 台底
  const BBOT = -H - BR.DEPTH;
  const LIP = -H + PARTS.BOTTOM; // 链节底板的上面
  const RIB = -47; // 链节肚子里两条横筋的下沿
  const RR2 = BR.ROLL_D / 2;
  const GEAR = 4; // 托架上那个小齿轮的半径
  const GEAR_DX = 195 - (BR.TIP - BR.STAGE); // 小齿轮离托架外节内端多远（伸出时在两对滚轮中间）
  const SK = R_OUT + 2.4; // 布的位置（链子上沿外 2.4，与链子自己那层布一样）
  const SHADE = '#e9e4da';
  let body = '';

  /** 竖着收起来的链子（最前面那一节停在弧的上方） */
  const stowPins = Array.from({ length: LINKS + 1 }, (_, i) => ({ x: R_OUT, y: BEND_R + i * P }));

  function bsec(state, ox, oy, title) {
    const X = (x) => ox + (x - XW0) * k;
    const Y = (y) => oy + (YW1 - y) * k;
    const P2 = (p) => ({ x: X(p.x), y: Y(p.y) });
    const id = `br${state}`;
    let g = `<clipPath id="${id}"><rect x="${f(ox)}" y="${f(oy)}" width="${f(pw)}" height="${f(ph)}"/></clipPath><g clip-path="url(#${id})">`;
    const rect = (x0, y0, x1, y1, fill, stroke, w, extra = '') => poly([P2({ x: x0, y: y0 }), P2({ x: x1, y: y0 }), P2({ x: x1, y: y1 }), P2({ x: x0, y: y1 })], fill, stroke, w, extra);
    const out = state !== 'A';
    const pins = state === 'C' ? C.chainPins(200) : stowPins;
    // 中心线、吊杆、底板
    g += line(P2({ x: 0, y: YW0 + 4 }), P2({ x: 0, y: YW1 }), MUTE, 0.8, ' stroke-dasharray="14 3 2 3"');
    g += rect(0, BOT + BR.BASE, CHAIN.CORE_R, YW1, PART, HAIR, 1);
    g += rect(0, BOT, R_OUT, BOT + BR.BASE, PART, INK, 1);
    // 柱子里面那块弧形导向（一片弯板，上头挂在电机那一圈上）
    const gi = C.insideGuide();
    const go = gi.map((p) => {
      const d = Math.hypot(p.x - X_BEND, p.y - BEND_R);
      return { x: X_BEND + ((p.x - X_BEND) * (d + 3)) / d, y: BEND_R + ((p.y - BEND_R) * (d + 3)) / d };
    });
    g += poly([...gi, ...go.reverse()].map(P2), PART, INK, 1);
    g += line(P2({ x: R_IN - 2, y: BEND_R }), P2({ x: R_IN - 2, y: PINION_Y - 8 }), INK, 1);
    // 电机与齿轮
    g += rect(MOTOR_X - 5, PINION_Y + 9, MOTOR_X + 5, PINION_Y + 35, PART, INK, 1);
    g += circ(P2({ x: MOTOR_X, y: PINION_Y }), PARTS.PINION_R * k, PAPER, INK, 1) + circ(P2({ x: MOTOR_X, y: PINION_Y }), 0.9 * k, INK, 'none', 0);
    // 托架：两节，收着时叠在柱子底下，伸出去以后外面那节到台子根部下面
    const st = C.bracketStages(out);
    if (out) {
      g += rect(st.inner[0], BBOT, st.inner[1], BTOP, SHADE, INK, 0.8);
      g += rect(st.outer[0], BBOT + 1, st.outer[1], BTOP, PART, INK, 1.1);
    } else {
      g += rect(st.outer[0], BBOT, st.outer[1], BTOP, PART, INK, 1.1);
      g += line(P2({ x: st.outer[0] + 2, y: (BBOT + BTOP) / 2 }), P2({ x: st.outer[1] - 2, y: (BBOT + BTOP) / 2 }), INK, 0.6, ' stroke-dasharray="3 2"');
    }
    const gx = st.outer[0] + GEAR_DX;
    g += circ(P2({ x: gx, y: BTOP - GEAR - 0.5 }), GEAR * k, PAPER, INK, 0.9) + circ(P2({ x: gx, y: BTOP - GEAR - 0.5 }), 0.8 * k, INK, 'none', 0);
    // 链节
    for (let i = 0; i < LINKS; i++) {
      const q = C.linkQuad(pins, i);
      const plat = q[0].y === 0 && q[1].y === 0 && Math.min(q[0].x, q[1].x) >= X_BEND - 1e-6;
      g += poly(q.map(P2), plat ? GFILL : PAPER, INK, 0.7);
    }
    if (state === 'C') {
      // 下沿抵住
      for (let i = 1; i < LINKS; i++) {
        const p = pins[i];
        if (p.y === 0 && p.x > X_BEND + 1e-6) g += line(P2({ x: p.x, y: -H }), P2({ x: p.x, y: -H + 16 }), KEY, 2.2);
      }
      // 链节底板中间那道缝的两边、肚子里的横筋（在里面，虚线）
      g += line(P2({ x: X_BEND, y: LIP }), P2({ x: XW1, y: LIP }), MUTE, 0.7, ' stroke-dasharray="4 3"');
      g += line(P2({ x: X_BEND, y: RIB }), P2({ x: XW1, y: RIB }), MUTE, 0.7, ' stroke-dasharray="4 3"');
    }
    if (out) {
      // 两对小滚轮（伸进链节肚子里，虚线）与托住它们的立柱
      for (const [x, cy] of [[BR.HOLD_IN, LIP + RR2], [BR.HOLD_OUT, RIB - RR2]]) {
        g += rect(x - 1.5, BTOP, x + 1.5, cy, PART, INK, 0.7);
        g += circ(P2({ x, y: cy }), RR2 * k, 'none', INK, 0.9, ' stroke-dasharray="3 2"');
      }
    }
    for (const p of pins) g += circ(P2(p), 1.4, INK, 'none', 0);
    // 链子上沿那层布
    const skin = pins.map((p, i) => {
      const a = pins[Math.max(0, i - 1)];
      const b = pins[Math.min(pins.length - 1, i + 1)];
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      return { x: p.x + ((b.y - a.y) / l) * 2.4, y: p.y - ((b.x - a.x) / l) * 2.4 };
    });
    if (state === 'C') {
      const cut = skin.findIndex((p, i) => pins[i].x < X_BEND - 1e-6 || pins[i].y > 0);
      g += pline(skin.slice(0, cut + 1).map(P2), GREEN, 2.6);
      g += pline(skin.slice(Math.max(0, cut)).map(P2), INK, 1.2);
    } else g += pline(skin.map(P2), INK, 1.2);
    // 链子下面那一截布：收着时一直包到底板；用的时候这条带那里的缝张开（缝两边的布在剖切面前后，虚线）
    g += line(P2({ x: SK, y: BEND_R }), P2({ x: SK, y: BOT }), INK, out ? 0.8 : 1.2, out ? ' stroke-dasharray="4 3"' : '');
    g += '</g>';
    g += t(ox, oy - 12, title, { size: 15, bold: true });
    return { g, P2 };
  }

  const top1 = 66;
  const ox = [30, 30 + pw + 34, 30 + 2 * (pw + 34)];
  const lab = (P2, at, to, s, o = {}) => line(P2(at), P2(to), MUTE, 0.6) + t(P2(to).x + 3, P2(to).y + 4, s, { size: 12, fill: o.fill ?? INK });
  {
    const { g, P2 } = bsec('A', ox[0], top1, 'A 收着：柱子外面什么都不留');
    body += g;
    body += lab(P2, { x: CHAIN.CORE_R * 0.5, y: 190 }, { x: 175, y: 196 }, '吊杆');
    body += lab(P2, { x: R_OUT - 22, y: 132 }, { x: 175, y: 152 }, '链子，竖着收进柱子');
    body += lab(P2, { x: MOTOR_X, y: PINION_Y + 28 }, { x: 175, y: 108 }, '电机');
    body += lab(P2, { x: SK, y: 0 }, { x: 175, y: 52 }, '布，一直包到底板');
    body += lab(P2, { x: 92, y: -22 }, { x: 175, y: 8 }, '弧形导向（在柱子里）');
    body += lab(P2, { x: 112, y: -72 }, { x: 175, y: -38 }, '托架，两节叠着缩在柱子底下');
    body += lab(P2, { x: 40, y: BOT + 3 }, { x: 175, y: -116 }, '底板');
    body += dim(P2({ x: 0, y: -100 }), P2({ x: R_OUT, y: -100 }), String(R_OUT), { below: true });
  }
  {
    const { g, P2 } = bsec('B', ox[1], top1, 'B 先把托架伸出来');
    body += g;
    body += lab(P2, { x: SK, y: 6 }, { x: 205, y: 80 }, '这条带那里的布开缝');
    body += lab(P2, { x: BR.HOLD_IN, y: LIP + 2 * RR2 }, { x: 205, y: 28 }, '靠里那对滚轮');
    body += lab(P2, { x: BR.HOLD_OUT, y: RIB }, { x: 245, y: -16 }, '靠外那对滚轮');
    body += lab(P2, { x: 196, y: -76 }, { x: 245, y: -98 }, '小齿轮（示意）');
    body += lab(P2, { x: 120, y: -79 }, { x: 150, y: -116 }, '托架两节伸出来');
  }
  {
    const { g, P2 } = bsec('C', ox[2], top1, 'C 再把链子送出去：托架夹住台子根部');
    body += g;
    const bl = C.bracketLoads();
    const xi = BR.HOLD_IN, xo = BR.HOLD_OUT;
    body += arrow(P2({ x: xi, y: 70 }), P2({ x: xi, y: 6 }), KEY, 2);
    body += t(P2({ x: xi, y: 70 }).x, P2({ x: 0, y: 70 }).y - 8, `往下拽 ${Math.round(bl.down)} N`, { size: 12, fill: KEY, anchor: 'middle' });
    body += arrow(P2({ x: xo, y: -122 }), P2({ x: xo, y: BBOT - 2 }), KEY, 2);
    body += t(P2({ x: xo, y: 0 }).x + 8, P2({ x: 0, y: -116 }).y, `往上托 ${Math.round(bl.up)} N`, { size: 12, fill: KEY });
    body += arrow(P2({ x: 318, y: 70 }), P2({ x: 318, y: 6 }), INK, 1.4);
    body += t(P2({ x: 318, y: 70 }).x, P2({ x: 0, y: 70 }).y - 8, '猫 49 N', { size: 12, anchor: 'middle' });
    body += t(P2({ x: 318, y: 70 }).x, P2({ x: 0, y: 70 }).y - 24, `在离中心 ${r0(TIP_FAR)} 处`, { size: 11, fill: MUTE, anchor: 'middle' });
    body += pline([P2({ x: 332, y: 8 }), P2({ x: 326, y: -20 }), P2({ x: 336, y: -44 }), P2({ x: 330, y: -H - 6 })], INK, 1);
    body += dim(P2({ x: R_OUT, y: -96 }), P2({ x: BR.TIP, y: -96 }), f(BR.TIP - R_OUT), { below: true });
    body += dim(P2({ x: xi, y: 34 }), P2({ x: xo, y: 34 }), String(xo - xi));
    const L0 = C.loads(E_MAX);
    body += t(P2({ x: 150, y: 150 }).x, P2({ x: 0, y: 150 }).y, `原来两只滚轮隔 ${P}，受 ${Math.round(L0.top)} / ${Math.round(L0.bottom)} N`, { size: 12, fill: MUTE });
  }

  // ── 第二行 ──
  const top2 = top1 + ph + 70;
  // D 横截面：两对滚轮各怎么夹
  {
    const kc = 3;
    const sec = (cx, title, inner) => {
      const S = (x, y) => ({ x: cx + x * kc, y: top2 + 40 + (8 - y) * kc });
      let g = t(cx, top2 + 18, title, { size: 13, bold: true, anchor: 'middle' });
      const ww = (y) => halfW(y) - WALL_N;
      // 链节外形与肚子
      g += poly([S(-W_OUT / 2, 0), S(W_OUT / 2, 0), S(W_IN / 2, -H), S(-W_IN / 2, -H)], GFILL, INK, 1.2);
      const yi0 = -PARTS.TOP, yi1 = LIP;
      g += poly([S(-ww(yi0), yi0), S(ww(yi0), yi0), S(ww(yi1), yi1), S(-ww(yi1), yi1)], PAPER, INK, 0.8);
      // 底板中间开缝
      g += poly([S(-3, -H - 0.3), S(3, -H - 0.3), S(3, LIP + 0.3), S(-3, LIP + 0.3)], PAPER, PAPER, 0);
      g += line(S(-3, -H), S(-3, LIP), INK, 0.8) + line(S(3, -H), S(3, LIP), INK, 0.8);
      // 两侧壁上的横筋
      for (const s of [-1, 1]) g += poly([S(s * ww(RIB + 3), RIB + 3), S(s * 2.8, RIB + 3), S(s * 2.8, RIB), S(s * ww(RIB), RIB)], PART, INK, 0.8);
      // 托架、立柱、两只滚轮（滚轮沿带子方向滚，这里看到的是它的侧面）
      g += poly([S(-BR.WIDTH / 2, -H - 0.5), S(BR.WIDTH / 2, -H - 0.5), S(BR.WIDTH / 2, -H - BR.DEPTH), S(-BR.WIDTH / 2, -H - BR.DEPTH)], PART, INK, 1);
      const cy = inner ? LIP + RR2 : RIB - RR2;
      g += poly([S(-1.6, -H - 0.5), S(1.6, -H - 0.5), S(1.6, cy), S(-1.6, cy)], PART, INK, 0.8);
      for (const s of [-1, 1]) g += poly([S(s * 2.2, cy - RR2), S(s * 6.2, cy - RR2), S(s * 6.2, cy + RR2), S(s * 2.2, cy + RR2)], PAPER, INK, 1);
      // 力：靠里那对压在缝两边的底板上（往下），靠外那对顶在横筋下面（往上）
      const ya = inner ? LIP : RIB;
      for (const s of [-1, 1]) {
        const p = S(s * 4.2, ya);
        g += inner ? arrowHead({ x: p.x, y: p.y + 8 }, { x: p.x, y: p.y - 4 }, KEY, 6) : arrowHead({ x: p.x, y: p.y - 8 }, { x: p.x, y: p.y + 4 }, KEY, 6);
      }
      g += pline([S(-W_OUT / 2 - 3, 3), S(W_OUT / 2 + 3, 3)], GREEN, 2.6);
      return g;
    };
    body += t(30, top2 - 4, 'D 横截面：滚轮从底板中间那道缝伸进链节肚子里', { size: 15, bold: true });
    body += sec(140, `靠里那对（离中心 ${r0(BR.HOLD_IN)}）`, true);
    body += sec(340, `靠外那对（离中心 ${r0(BR.HOLD_OUT)}）`, false);
    const yb = top2 + 40 + (8 + H + BR.DEPTH) * kc + 26;
    body += t(140, yb, '压在缝两边的底板上，往下拽', { size: 12, fill: MUTE, anchor: 'middle' });
    body += t(340, yb, '顶在两条横筋下面，往上托', { size: 12, fill: MUTE, anchor: 'middle' });
  }
  // E 平面：每条带底下一个托架（虚线），收着的那几条托架也缩在柱子里
  {
    const kp = 0.45;
    const cx = 712, cy = top2 + 130;
    const S = (p) => ({ x: cx + p.x * kp, y: cy + p.y * kp });
    body += t(486, top2 - 4, 'E 平面', { size: 15, bold: true });
    const step = (2 * Math.PI) / COUNT;
    const hb = BR.WIDTH / 2;
    const rectR = (r0_, r1, hw, a) => [{ x: r0_, y: -hw }, { x: r1, y: -hw }, { x: r1, y: hw }, { x: r0_, y: hw }].map((p) => S(rot(p, a)));
    const outSet = new Set([19, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    let bands = '', brs = '';
    for (let j = 0; j < COUNT; j++) {
      const a = (j + 0.5) * step;
      if (outSet.has(j)) {
        const reach = Math.min(TIP_FAR, 360 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))));
        bands += poly(rectR(R_OUT, reach, W_OUT / 2, a), GFILL, GREEN, 0.9);
        const s = C.bracketStages(true).outer;
        brs += poly(rectR(s[0], s[1], hb, a), 'none', INK, 0.8, ' stroke-dasharray="3 2"');
      } else {
        const s = C.bracketStages(false).outer;
        brs += poly(rectR(s[0], s[1], hb, a), 'none', INK, 0.8, ' stroke-dasharray="3 2"');
      }
    }
    body += bands;
    body += circ(S({ x: 0, y: 0 }), R_OUT * kp, PAPER, INK, 1.1);
    body += circ(S({ x: 0, y: 0 }), CHAIN.CORE_R * kp, PART, HAIR, 0.8);
    body += brs;
    const a10 = 10.5 * step, a14 = 14.5 * step;
    const p1 = S(rot({ x: 190, y: 0 }, a10));
    body += line(p1, { x: 600, y: top2 + 34 }, MUTE, 0.6) + t(597, top2 + 30, '托架在台子底下（虚线）', { size: 12, anchor: 'end' });
    const p2 = S(rot({ x: 95, y: 0 }, a14));
    body += line(p2, { x: 800, y: top2 + 34 }, MUTE, 0.6) + t(803, top2 + 30, '收着的带，托架也缩回柱子里', { size: 12 });
  }
  // F 立面：收着 / 伸出去
  {
    const ke = 0.4;
    const YT = 600, yTop = top2 + 36;
    const E = (cx) => (x, y) => ({ x: cx + x * ke, y: yTop + (YT - y) * ke });
    const rectE = (Ef, x0, y0, x1, y1, fill, stroke, w, extra = '') => poly([Ef(x0, y0), Ef(x1, y0), Ef(x1, y1), Ef(x0, y1)], fill, stroke, w, extra);
    const stowTop = BEND_R + LINKS * P;
    const yLab = yTop + (YT - BOT) * ke + 28;
    body += t(940, top2 - 4, 'F 立面', { size: 15, bold: true });
    {
      const Ef = E(1020);
      body += rectE(Ef, -CHAIN.CORE_R, YT, CHAIN.CORE_R, stowTop, PART, HAIR, 1);
      body += rectE(Ef, -R_OUT, stowTop, R_OUT, BOT, PAPER, INK, 1.2);
      const t0 = C.tailHeight(0);
      body += line(Ef(-R_OUT - 10, t0), Ef(R_OUT + 10, t0), MUTE, 0.8, ' stroke-dasharray="4 3"');
      body += t(Ef(R_OUT + 14, 0).x, Ef(0, t0).y + 4, `原来顶在这（低 ${r0(stowTop - t0)}）`, { size: 11, fill: MUTE });
      body += rectE(Ef, -COLLAR, ROLLER_D + 4, COLLAR, -H - 22, 'none', KEY, 1.2, ' stroke-dasharray="4 3"');
      body += t(Ef(COLLAR, 0).x + 6, Ef(0, -H - 22).y + 2, '原来多出这一圈', { size: 11, fill: KEY });
      body += dim(Ef(-R_OUT, 180), Ef(R_OUT, 180), `⌀${2 * R_OUT}`);
      body += t(1020, yLab, '收着', { size: 12, fill: MUTE, anchor: 'middle' });
    }
    {
      const Ef = E(1250);
      const tail = C.tailHeight(E_MAX);
      body += rectE(Ef, -CHAIN.CORE_R, YT, CHAIN.CORE_R, tail, PART, HAIR, 1);
      body += rectE(Ef, -R_OUT, tail, R_OUT, BOT, PAPER, INK, 1.2);
      body += rectE(Ef, R_OUT, 0, 432, -H, GFILL, GREEN, 1.1);
      body += line(Ef(R_OUT, 0.6), Ef(432, 0.6), GREEN, 2.2);
      body += rectE(Ef, R_OUT, -H, BR.TIP, -H - BR.DEPTH, PART, INK, 1);
      body += t(Ef(BR.TIP, 0).x + 4, Ef(0, -H - BR.DEPTH).y + 14, '托架', { size: 11 });
      body += t(1250 + 60, yLab, '伸出去（只画右边一条带）', { size: 12, fill: MUTE, anchor: 'middle' });
    }
  }
  body += t(30, HGT - 20, `示意 · 尺寸按 Lab 2-15 · 单位 mm · 力是一只 5 kg 的猫站在离中心 ${r0(TIP_FAR)} 处时的估算 · 橙 = 托架夹住台子的力和下沿抵住处 · 绿 = 当台面的那段链子与布 · 没有做过样件`, { size: 12, fill: MUTE });
  return { svg: wrap(body, W, HGT), W, HGT };
}

function wrap(body, W, HGT) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${r0(W)}" height="${r0(HGT)}" viewBox="0 0 ${r0(W)} ${r0(HGT)}"><rect width="100%" height="100%" fill="${PAPER}"/>${body}</svg>`;
}

const sheets = { 'chain-section': sheetSection(), 'chain-link': sheetLink(), 'chain-forms': sheetForms(), 'chain-parts': sheetParts(), 'chain-exit': sheetExit(), 'chain-bracket': sheetBracket() };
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
