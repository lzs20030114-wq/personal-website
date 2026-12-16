// 链子做法出图共用的小工具（2026-12-16 从 draft.mjs 抽出来；draft.mjs 的六张研究图与 explain.mjs 的图解共用）。
// 画法与几何都取 src/lib/space/unit-chain.ts，颜色取 ../unit-umbrella/draw.ts。
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import * as C from '../../src/lib/space/unit-chain.ts';
import { OUTLINE } from '../../src/lib/space/unit-forms-atlas.ts';
import { INK, MUTE, HAIR, PAPER, GREEN, KEY } from '../unit-umbrella/draw.ts';

export { C, INK, MUTE, HAIR, PAPER, GREEN, KEY };
export const FONT = `font-family="'Noto Sans CJK SC','PingFang SC','Source Han Sans SC','WenQuanYi Zen Hei',sans-serif"`;
const { CHAIN, R_IN, R_OUT, W_IN, W_OUT, BEND_R, X_BEND, X_EXIT, COLLAR, E_MAX, LINKS, TIP_FAR, ROLLER_TOP, ROLLER_BOTTOM, PARTS } = C;
const { H, P, CORE_R, COUNT, ROLLER_D } = CHAIN;
export const RR = ROLLER_D / 2;
/** 电机竖放在小齿轮正上方：径向 10、切向 12、高 26（截面 10 × 12 的微型减速电机） */
export const MOTOR_X = R_IN - PARTS.PINION_R;
export const PINION_Y = BEND_R + 20;
export const GFILL = '#e2eee7';
export const PART = '#eeeae1';
export const f = (v) => (Math.round(v * 10) / 10).toString();
export const r0 = (v) => Math.round(v);
export const t = (x, y, s, o = {}) =>
  `<text x="${f(x)}" y="${f(y)}" ${FONT} font-size="${o.size ?? 12}" fill="${o.fill ?? INK}" text-anchor="${o.anchor ?? 'start'}"${o.bold ? ' font-weight="700"' : ''}>${s}</text>`;
export const line = (a, b, stroke, w, extra = '') => `<line x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(b.x)}" y2="${f(b.y)}" stroke="${stroke}" stroke-width="${w}"${extra}/>`;
export const poly = (pts, fill, stroke, w, extra = '') => `<polygon points="${pts.map((p) => `${f(p.x)},${f(p.y)}`).join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round"${extra}/>`;
export const pline = (pts, stroke, w, extra = '') => `<polyline points="${pts.map((p) => `${f(p.x)},${f(p.y)}`).join(' ')}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"${extra}/>`;
export const circ = (c, r, fill, stroke, w, extra = '') => `<circle cx="${f(c.x)}" cy="${f(c.y)}" r="${f(r)}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"${extra}/>`;
export const arrowHead = (tip, from, color, s = 6) => {
  const l = Math.hypot(tip.x - from.x, tip.y - from.y) || 1;
  const d = { x: (tip.x - from.x) / l, y: (tip.y - from.y) / l };
  const n = { x: -d.y, y: d.x };
  return poly([tip, { x: tip.x - d.x * s + n.x * s * 0.45, y: tip.y - d.y * s + n.y * s * 0.45 }, { x: tip.x - d.x * s - n.x * s * 0.45, y: tip.y - d.y * s - n.y * s * 0.45 }], color, color, 0.5);
};
export const arrow = (a, b, color, w = 1.2) => line(a, b, color, w) + arrowHead(b, a, color);
/** 尺寸线（两端短竖线，字在中间） */
export function dim(a, b, label, o = {}) {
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
export const rot = (p, a) => ({ x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) });

// ── 链节的细部 ─────────────────────────────────────────────────────────────
/** 一串链节：angles[i] = 第 i 节相对水平转了多少度（正 = 往上弯，弯道里那种） */
export function linkRow(ox, oy, k, angles, opt = {}) {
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

// ── 平面：同一台单元伸成的几种形 ─────────────────────────────────────────────
export const KP = 0.19;
/**
 * 一台单元的平面：reach[i] = 第 i 条带从出口量伸出多远（外端离中心 X_EXIT + reach[i]）。
 * opt.k 比例（默认 KP）；opt.from 台面从离中心多远画起（默认出口 X_EXIT）；opt.collar = false 不画出口那一圈。
 */
export function unitPlan(cx, cy, reach, opt = {}) {
  const k = opt.k ?? KP;
  const from = opt.from ?? X_EXIT;
  const S = (p) => ({ x: cx + p.x * k, y: cy - p.y * k });
  let g = '';
  if (opt.target) g += poly(opt.target.map(S), 'none', MUTE, 0.7, ' stroke-dasharray="3 3"');
  if (opt.collar !== false) g += circ({ x: cx, y: cy }, COLLAR * k, PART, INK, 0.8);
  g += circ({ x: cx, y: cy }, R_OUT * k, PAPER, INK, 0.8);
  const tips = [];
  for (let i = 0; i < COUNT; i++) {
    const a = C.bandAngle(i);
    const e = reach[i];
    if (e > 0.5) {
      const q = [{ x: from, y: -W_OUT / 2 }, { x: X_EXIT + e, y: -W_OUT / 2 }, { x: X_EXIT + e, y: W_OUT / 2 }, { x: from, y: W_OUT / 2 }].map((p) => S(rot(p, a)));
      g += poly(q, GFILL, GREEN, 0.9);
    }
    tips.push(rot({ x: X_EXIT + e, y: 0 }, a));
  }
  if (opt.envelope !== false) g += poly(tips.map(S), 'none', GREEN, 0.6, ' stroke-opacity="0.55"');
  return g;
}
export const rhoOf = (key) => (th) => OUTLINE[key].r(th) * 1000;
export function scaledReach(rho) {
  const fit = C.outlineFit(rho);
  return { reach: C.outlineReach(rho, fit.scale), fit };
}

// ── 零件图：一节链节三视图 · 为什么不垂下来 · 出口与驱动 · 用什么做 ──────────────
// （2026-12-16 作者「它有可行性吗？具体应该用什么材料或者是什么结构？」）
export const PD = PARTS.KNUCKLE_D / 2; // 销子中心在顶面下面多深（= 套筒半径）
/** 一节链节侧面的外轮廓（局部：x 沿带 0..P，y 朝上，顶面 y = 0，销子在 (0, −PD) 与 (P, −PD)） */
export function linkOutline() {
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
export const OUTLINE_PTS = linkOutline();
/** 把一串链节摆好：angles[i] = 第 i 节相对水平转了多少度（正 = 往上），返回每节的局部 → 世界变换 */
export function chainPose(angles) {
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
export function realLinks(angles, S, fills) {
  const pose = chainPose(angles);
  let g = '';
  pose.forEach((tf, i) => {
    g += poly(OUTLINE_PTS.map((q) => S(tf(q))), fills?.[i] ?? PAPER, INK, 1);
    g += line(S(tf({ x: 0, y: -H + PARTS.STOP })), S(tf({ x: 0, y: -H })), KEY, 2.6) + line(S(tf({ x: P, y: -H + PARTS.STOP })), S(tf({ x: P, y: -H })), KEY, 2.6);
  });
  pose.forEach((tf) => (g += circ(S(tf({ x: 0, y: -PD })), 2.2, INK, 'none', 0) + circ(S(tf({ x: P, y: -PD })), 2.2, INK, 'none', 0)));
  return { g, pose };
}
export const halfW = (y) => W_IN / 2 + ((W_OUT - W_IN) / 2) * (1 + y / H); // 横截面上高度 y 处的半宽
export const WALL_N = PARTS.WALL / Math.cos(Math.atan((W_OUT - W_IN) / 2 / H)); // 斜壁的水平厚

export function wrap(body, W, HGT) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${r0(W)}" height="${r0(HGT)}" viewBox="0 0 ${r0(W)} ${r0(HGT)}"><rect width="100%" height="100%" fill="${PAPER}"/>${body}</svg>`;
}

// ── 里面那一层：收得回去的托架（chain-bracket 与图解共用的剖面画法） ─────────────────
/** 托架那几个高度：柱子最低处、托架顶面（= 台底）与底面、链节底板上面、肚子里横筋的下沿 */
export const BRK = {
  BOT: C.COLUMN_BOTTOM,
  BTOP: -H,
  BBOT: -H - C.BRACKET.DEPTH,
  LIP: -H + PARTS.BOTTOM,
  RIB: -47,
  RR2: C.BRACKET.ROLL_D / 2,
  /** 托架上那个小齿轮的半径 */
  GEAR: 4,
  /** 小齿轮离托架外节内端多远（伸出时在两对滚轮中间） */
  GEAR_DX: 195 - (C.BRACKET.TIP - C.BRACKET.STAGE),
  /** 布的位置（链子上沿外 2.4，与链子自己那层布一样） */
  SK: R_OUT + 2.4,
  SHADE: '#e9e4da',
};

/** 竖着收起来的链子（最前面那一节停在弧的上方） */
export const stowPins = Array.from({ length: LINKS + 1 }, (_, i) => ({ x: R_OUT, y: BEND_R + i * P }));

/**
 * 一条带在托架做法下的剖面（x 往右、y 朝上，原点在单元中心线上、台面顶面那一高度）。
 *   win = [x0, x1, y0, y1] 画哪一块（毫米），k 比例，id 裁剪框的名字
 *   pins 链子此刻的销子；out 托架伸没伸出；stages 托架两节此刻占哪（省略按 out 取）
 *   platform 有没有已经平着当台面的链节（画下沿抵住、底板缝与横筋、绿的那截布）
 * 返回 { g, P2 }，P2 把毫米换成屏幕坐标。
 */
export function bracketSection({ ox, oy, k, win, id, pins, out, stages, platform = false, title, show: only }) {
  /** 画哪几层（省略 = 全画）：core 吊杆 · base 底板 · guide 弧形导向 · motor 电机 · bracket 托架 · chain 链子 · skin 布 */
  const show = { core: true, base: true, guide: true, motor: true, bracket: true, chain: true, skin: true, ...only };
  const { BRACKET: BR } = C;
  const [XW0, XW1, YW0, YW1] = win;
  const pw = (XW1 - XW0) * k, ph = (YW1 - YW0) * k;
  const { BOT, BTOP, BBOT, LIP, RIB, RR2, GEAR, GEAR_DX, SK, SHADE } = BRK;
  const X = (x) => ox + (x - XW0) * k;
  const Y = (y) => oy + (YW1 - y) * k;
  const P2 = (p) => ({ x: X(p.x), y: Y(p.y) });
  let g = `<clipPath id="${id}"><rect x="${f(ox)}" y="${f(oy)}" width="${f(pw)}" height="${f(ph)}"/></clipPath><g clip-path="url(#${id})">`;
  const rect = (x0, y0, x1, y1, fill, stroke, w, extra = '') => poly([P2({ x: x0, y: y0 }), P2({ x: x1, y: y0 }), P2({ x: x1, y: y1 }), P2({ x: x0, y: y1 })], fill, stroke, w, extra);
  // 中心线、吊杆、底板
  g += line(P2({ x: 0, y: YW0 + 4 }), P2({ x: 0, y: YW1 }), MUTE, 0.8, ' stroke-dasharray="14 3 2 3"');
  if (show.core) g += rect(0, BOT + BR.BASE, CHAIN.CORE_R, YW1, PART, HAIR, 1);
  if (show.base) g += rect(0, BOT, R_OUT, BOT + BR.BASE, PART, INK, 1);
  // 柱子里面那块弧形导向（一片弯板，上头挂在电机那一圈上）
  const gi = C.insideGuide();
  const go = gi.map((p) => {
    const d = Math.hypot(p.x - X_BEND, p.y - BEND_R);
    return { x: X_BEND + ((p.x - X_BEND) * (d + 3)) / d, y: BEND_R + ((p.y - BEND_R) * (d + 3)) / d };
  });
  if (show.guide) {
    g += poly([...gi, ...go.reverse()].map(P2), PART, INK, 1);
    g += line(P2({ x: R_IN - 2, y: BEND_R }), P2({ x: R_IN - 2, y: PINION_Y - 8 }), INK, 1);
  }
  // 电机与齿轮
  if (show.motor) {
    g += rect(MOTOR_X - 5, PINION_Y + 9, MOTOR_X + 5, PINION_Y + 35, PART, INK, 1);
    g += circ(P2({ x: MOTOR_X, y: PINION_Y }), PARTS.PINION_R * k, PAPER, INK, 1) + circ(P2({ x: MOTOR_X, y: PINION_Y }), 0.9 * k, INK, 'none', 0);
  }
  // 托架：两节，收着时叠在柱子底下，伸出去以后外面那节到台子根部下面
  const st = stages ?? C.bracketStages(out);
  if (!show.bracket) {
    // 不画托架
  } else if (out) {
    g += rect(st.inner[0], BBOT, st.inner[1], BTOP, SHADE, INK, 0.8);
    g += rect(st.outer[0], BBOT + 1, st.outer[1], BTOP, PART, INK, 1.1);
  } else {
    g += rect(st.outer[0], BBOT, st.outer[1], BTOP, PART, INK, 1.1);
    g += line(P2({ x: st.outer[0] + 2, y: (BBOT + BTOP) / 2 }), P2({ x: st.outer[1] - 2, y: (BBOT + BTOP) / 2 }), INK, 0.6, ' stroke-dasharray="3 2"');
  }
  const gx = st.outer[0] + GEAR_DX;
  if (show.bracket) g += circ(P2({ x: gx, y: BTOP - GEAR - 0.5 }), GEAR * k, PAPER, INK, 0.9) + circ(P2({ x: gx, y: BTOP - GEAR - 0.5 }), 0.8 * k, INK, 'none', 0);
  // 链节
  for (let i = 0; i < LINKS && show.chain; i++) {
    const q = C.linkQuad(pins, i);
    const plat = q[0].y === 0 && q[1].y === 0 && Math.min(q[0].x, q[1].x) >= X_BEND - 1e-6;
    g += poly(q.map(P2), plat ? GFILL : PAPER, INK, 0.7);
  }
  if (platform && show.chain) {
    // 下沿抵住
    for (let i = 1; i < LINKS; i++) {
      const p = pins[i];
      if (p.y === 0 && p.x > X_BEND + 1e-6) g += line(P2({ x: p.x, y: -H }), P2({ x: p.x, y: -H + 16 }), KEY, 2.2);
    }
    // 链节底板中间那道缝的两边、肚子里的横筋（在里面，虚线）
    const xe = Math.min(XW1, pins[0].x);
    g += line(P2({ x: X_BEND, y: LIP }), P2({ x: xe, y: LIP }), MUTE, 0.7, ' stroke-dasharray="4 3"');
    g += line(P2({ x: X_BEND, y: RIB }), P2({ x: xe, y: RIB }), MUTE, 0.7, ' stroke-dasharray="4 3"');
  }
  if (out && show.bracket) {
    // 两对小滚轮（伸进链节肚子里，虚线）与托住它们的立柱；立柱跟着托架外节走
    const dx = st.outer[1] - BR.TIP;
    for (const [x, cy] of [[BR.HOLD_IN + dx, LIP + RR2], [BR.HOLD_OUT + dx, RIB - RR2]]) {
      g += rect(x - 1.5, BTOP, x + 1.5, cy, PART, INK, 0.7);
      g += circ(P2({ x, y: cy }), RR2 * k, 'none', INK, 0.9, ' stroke-dasharray="3 2"');
    }
  }
  if (show.chain) for (const p of pins) g += circ(P2(p), 1.4, INK, 'none', 0);
  // 链子上沿那层布
  const skin = pins.map((p, i) => {
    const a = pins[Math.max(0, i - 1)];
    const b = pins[Math.min(pins.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    return { x: p.x + ((b.y - a.y) / l) * 2.4, y: p.y - ((b.x - a.x) / l) * 2.4 };
  });
  const cut = platform ? skin.findIndex((p, i) => pins[i].x < X_BEND - 1e-6 || pins[i].y > 0) : 0;
  if (!show.skin) {
    // 不画布
  } else if (cut > 0) {
    g += pline(skin.slice(0, cut + 1).map(P2), GREEN, 2.6);
    g += pline(skin.slice(Math.max(0, cut)).map(P2), INK, 1.2);
  } else g += pline(skin.map(P2), INK, 1.2);
  // 链子下面那一截布：收着时一直包到底板；用的时候这条带那里的缝张开（缝两边的布在剖切面前后，虚线）
  if (show.skin) g += line(P2({ x: SK, y: BEND_R }), P2({ x: SK, y: BOT }), INK, out ? 0.8 : 1.2, out ? ' stroke-dasharray="4 3"' : '');
  g += '</g>';
  if (title) g += t(ox, oy - 12, title, { size: 15, bold: true });
  return { g, P2, pw, ph };
}

/** 托架处的横截面：inner = 靠里那对（压在底板缝两边、往下拽），否则靠外那对（顶在横筋下面、往上托）。top 是标题所在那一行 */
export function bracketCross(cx, top, kc, title, inner) {
  const { BRACKET: BR } = C;
  const { LIP, RIB, RR2 } = BRK;
  const S = (x, y) => ({ x: cx + x * kc, y: top + 40 + (8 - y) * kc });
  let g = title ? t(cx, top + 18, title, { size: 13, bold: true, anchor: 'middle' }) : '';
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
}

/** 写出每张图的 SVG 与 PNG（PNG 按 2 倍像素截） */
export async function writeSheets(out, sheets) {
  mkdirSync(out, { recursive: true });
  for (const [name, s] of Object.entries(sheets)) writeFileSync(join(out, `${name}.svg`), s.svg);
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  for (const [name, s] of Object.entries(sheets)) {
    const pg = await b.newPage({ deviceScaleFactor: 2 });
    await pg.setViewportSize({ width: r0(s.W), height: r0(s.HGT) });
    await pg.setContent(`<html><body style="margin:0">${s.svg}</body></html>`);
    await pg.screenshot({ path: join(out, `${name}.png`), clip: { x: 0, y: 0, width: r0(s.W), height: r0(s.HGT) } });
    await pg.close();
  }
  await b.close();
}
