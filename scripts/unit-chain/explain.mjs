// **链子做法的图解**（2026-12-16，作者「我要你用几张图来把这整个结构讲清楚」）：
// 现行那一版（外面一层布 · 中间链子 · 里面弧形导向与可收的托架）一张图讲一件事，
// 和 draft.mjs 那六张研究图分开：研究图里有比过的几种做法和数，这一组只讲现在定下来的结构怎么搭、怎么动。
//   01-unit    一台单元：收着 · 伸出（平面与立面对位）
//   02-layers  三层：布 · 链子 · 导向托架电机，分开画、再合起来（剖面与平面对位）
//   03-link    链节只往上弯：直着下沿顶住 · 往上弯张开 · 往下弯顶住；伸出去时上面拉、下面顶
//   04-bend    竖着转成横着：链子贴着柱子里的弧拐过来
//   05-hold    托架夹住台子根部：两对滚轮，一对往下拽、一对往上托
//   06-cycle   伸出与收回：八步，时间从左往右
//   07-plan    每条带伸多远都行：几种轮廓与让路
//
//   npx vite-node scripts/unit-chain/explain.mjs [输出目录]
//
// 写出 <输出目录>/{01-unit,…,07-plan}.{svg,png}（默认 项目二_单元成形的实现办法/图解/）。
// 几何全取 src/lib/space/unit-chain.ts，画法取 kit.mjs（与 draft.mjs 共用）。
// 画的是方案示意，尺寸按 Lab 2-15，没有做过样件；力是静力平衡的估算。出图原则见 CLAUDE.md。
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  C, INK, MUTE, HAIR, PAPER, GREEN, KEY, MOTOR_X, PINION_Y, GFILL, PART, f, r0, t, line, poly, pline, circ, arrowHead, arrow, dim, rot,
  unitPlan, rhoOf, PD, OUTLINE_PTS, chainPose, realLinks, halfW, WALL_N, wrap, BRK, bracketSection, bracketCross, writeSheets,
} from './kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] ?? join(here, '../../项目二_单元成形的实现办法/图解');
const { CHAIN, R_IN, R_OUT, W_IN, W_OUT, BEND_R, X_BEND, X_EXIT, E_MAX, LINKS, TIP_FAR, PARTS, BRACKET: BR, BEND_LINKS } = C;
const { H, P, CORE_R, COUNT } = CHAIN;
const { BOT, BTOP, BBOT, LIP, RIB, RR2, GEAR, SK } = BRK;
/** 收着时链子最上面那一点（台面顶面以上） */
const STOW_TOP = BEND_R + LINKS * P;
/** 外端到 tip（离中心）时链子送出了几节 */
const nOf = (tip) => Math.round((tip - X_BEND) / P) + BEND_LINKS;
const N_MIN = nOf(C.BRACKET_TIP_MIN);
const N_MAX = nOf(TIP_FAR);
const LEGEND = '示意 · 尺寸按 Lab 2-15 · 单位 mm · 橙 = 抵住与受力处 · 绿 = 当台面的那段链子与布 · 没有做过样件';
const LEGEND_PLAIN = '示意 · 尺寸按 Lab 2-15 · 单位 mm · 绿 = 伸出去当台面的那段链子与布 · 没有做过样件';
const head = (s) => t(30, 42, s, { size: 20, bold: true });
const legend = (HGT, s = LEGEND) => t(30, HGT - 20, s, { size: 12, fill: MUTE });
/** 引线：从零件上一点拉到字 */
const lab = (from, to, s, o = {}) => line(from, to, MUTE, 0.6) + t(to.x + (o.anchor === 'end' ? -4 : 4), to.y + 4, s, { size: o.size ?? 12, fill: o.fill ?? INK, anchor: o.anchor ?? 'start' });
const mirror = (g, cx) => `<g transform="translate(${f(2 * cx)},0) scale(-1,1)">${g}</g>`;
const tri = (x, y, s = 6, fill = INK) => poly([{ x, y: y - s }, { x: x + s * 0.9, y: y + s * 0.6 }, { x: x - s * 0.9, y: y + s * 0.6 }], fill, fill, 0.5);
/** 折断线（竖着的东西上端画到这里为止） */
const brk = (a, b) => {
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  return pline([a, { x: m.x - 4, y: m.y }, { x: m.x, y: m.y - 5 }, { x: m.x + 2, y: m.y + 5 }, { x: m.x + 6, y: m.y }, b], INK, 0.9);
};

// ── 01 一台单元：收着 · 伸出 ─────────────────────────────────────────────────
function fig1() {
  const W = 1240, HGT = 1010;
  const k = 0.36;
  const HANG = 150; // 吊杆画到收着的柱子上面再高多少
  let b = head('1  一台单元：收着 · 伸出');
  const planCy = 96 + TIP_FAR * k;
  const ye0 = planCy + TIP_FAR * k + 96 + (STOW_TOP + HANG) * k; // 立面里台面顶面那一高度
  const cols = [
    { cx: 270, name: '收着', n: 0 },
    { cx: 850, name: '伸出', n: N_MAX },
  ];
  b += t(30, planCy + 4, '平面', { size: 13, fill: MUTE });
  b += t(30, ye0 - 120, '立面', { size: 13, fill: MUTE });
  for (const c of cols) {
    const out = c.n > 0;
    const PL = (p) => ({ x: c.cx + p.x * k, y: planCy - p.y * k });
    const EL = (x, y) => ({ x: c.cx + x * k, y: ye0 - y * k });
    const rectE = (x0, y0, x1, y1, fill, stroke, w, extra = '') => poly([EL(x0, y0), EL(x1, y0), EL(x1, y1), EL(x0, y1)], fill, stroke, w, extra);
    b += t(c.cx, 82, c.name, { size: 15, bold: true, anchor: 'middle' });
    // 平面
    if (out) b += unitPlan(c.cx, planCy, Array(COUNT).fill(E_MAX), { k, from: R_OUT, collar: false, envelope: false });
    else b += circ(PL({ x: 0, y: 0 }), R_OUT * k, PAPER, INK, 1.1);
    b += circ(PL({ x: 0, y: 0 }), CORE_R * k, PART, HAIR, 0.8);
    // 立面：吊杆、柱子、台面、托架
    const top = out ? C.tailHeight(E_MAX) : STOW_TOP;
    b += rectE(-CORE_R, top, CORE_R, STOW_TOP + HANG, PART, HAIR, 1);
    b += brk(EL(-CORE_R - 6, STOW_TOP + HANG), EL(CORE_R + 6, STOW_TOP + HANG));
    if (out) {
      b += rectE(-TIP_FAR, 0, TIP_FAR, -H, GFILL, GREEN, 1);
      b += line(EL(-TIP_FAR, 0.8), EL(TIP_FAR, 0.8), GREEN, 2.4);
      for (const s of [-1, 1]) b += rectE(s * R_OUT, -H, s * BR.TIP, -H - BR.DEPTH, PART, INK, 0.9);
    }
    b += rectE(-R_OUT, top, R_OUT, BOT, PAPER, INK, 1.2);
    if (out) b += rectE(-R_OUT, 0, R_OUT, -H, GFILL, 'none', 0) + line(EL(-R_OUT, 0), EL(R_OUT, 0), GREEN, 2.4);
    b += rectE(-R_OUT, BOT, R_OUT, BOT + BR.BASE, PART, INK, 1);
    // 尺寸
    const ext = out ? TIP_FAR : R_OUT;
    b += dim(PL({ x: -ext, y: -ext - 40 }), PL({ x: ext, y: -ext - 40 }), `⌀${r0(2 * ext)}`, { below: true });
    if (out) {
      b += dim(EL(-R_OUT - 30, top), EL(-R_OUT - 30, 0), String(r0(top)), { side: -6 });
      b += dim(EL(TIP_FAR + 26, 0), EL(TIP_FAR + 26, -H), String(H));
      b += lab(EL(TIP_FAR - 150, -H / 2), EL(TIP_FAR - 110, 120), '台面（二十条带）');
      b += lab(EL(BR.TIP - 30, -H - BR.DEPTH), EL(BR.TIP + 40, -150), '托架');
    } else {
      b += dim(EL(-R_OUT - 46, top), EL(-R_OUT - 46, BOT), String(r0(top - BOT)), { side: -6 });
      b += lab(EL(0, STOW_TOP + 90), EL(R_OUT + 70, STOW_TOP + 110), '吊杆');
      b += lab(EL(R_OUT * 0.5, 300), EL(R_OUT + 70, 300), '柱子');
      b += lab(EL(R_OUT * 0.6, BOT + 3), EL(R_OUT + 70, BOT - 30), '底板');
    }
  }
  // 两个立面的台面顶面在同一高度
  b += line({ x: 270 + R_OUT * k + 8, y: ye0 }, { x: 850 - TIP_FAR * k - 8, y: ye0 }, MUTE, 0.6, ' stroke-dasharray="2 4"');
  b += legend(HGT, LEGEND_PLAIN);
  return { svg: wrap(b, W, HGT), W, HGT };
}

// ── 02 三层 ───────────────────────────────────────────────────────────────
function fig2() {
  const k = 0.8;
  const XW1 = 150, YW0 = -100, YW1 = STOW_TOP + 70;
  const oy = 120;
  const Y = (y) => oy + (YW1 - y) * k;
  const planCy = Y(YW0) + 40 + XW1 * k;
  const W = 1260, HGT = planCy + (R_OUT + 30) * k + 90;
  const cols = [
    { cx: 170, name: '合起来', sub: '剖面', show: {} },
    { cx: 470, name: '外面 · 布', sub: '立面', show: null },
    { cx: 770, name: '中间 · 链子', sub: '剖面', show: { core: false, base: false, guide: false, motor: false, bracket: false, skin: false } },
    { cx: 1070, name: '里面 · 导向 托架 电机', sub: '剖面', show: { chain: false, skin: false } },
  ];
  let b = head('2  三层：外面布，中间链子，里面导向、托架和电机');
  b += t(30, planCy + 4, '平面', { size: 13, fill: MUTE });
  const stow = C.chainPinsAt(0);
  cols.forEach((c, ci) => {
    b += t(c.cx, 86, c.name, { size: 15, bold: true, anchor: 'middle' });
    b += t(c.cx, 104, c.sub, { size: 12, fill: MUTE, anchor: 'middle' });
    const X = (x) => c.cx + x * k;
    const S = (x, y) => ({ x: X(x), y: Y(y) });
    if (c.show) {
      const half = bracketSection({ ox: c.cx, oy, k, win: [0, XW1, YW0, YW1], id: `ly${ci}`, pins: stow, out: false, show: c.show }).g;
      b += half + mirror(half.replace(`id="ly${ci}"`, `id="ly${ci}m"`).replace(`url(#ly${ci})`, `url(#ly${ci}m)`), c.cx);
    } else {
      // 布的立面：上面二十条缝在链子上（伸出去就是台面的面层），下面一截围到底板、每条带那里一道竖缝
      const vis = (a) => Math.sin(a) > 0.02;
      b += poly([S(-SK, BEND_R), S(SK, BEND_R), S(SK, STOW_TOP), S(-SK, STOW_TOP)], GFILL, GREEN, 1.2);
      b += poly([S(-SK, BOT), S(SK, BOT), S(SK, BEND_R), S(-SK, BEND_R)], PAPER, INK, 1.2);
      for (let i = 0; i < COUNT; i++) {
        const a = C.bandAngle(i);
        const seam = a + Math.PI / COUNT;
        if (vis(seam)) b += line(S(SK * Math.cos(seam), BEND_R), S(SK * Math.cos(seam), STOW_TOP), GREEN, 0.8);
        if (vis(a)) b += line(S(SK * Math.cos(a), BEND_R), S(SK * Math.cos(a), BOT + 4), INK, 0.9);
      }
      b += lab(S(SK * 0.3, 380), S(SK + 22, 430), '二十条', { fill: GREEN });
      b += lab(S(SK * Math.cos(C.bandAngle(5)), -30), S(SK + 22, -40), '开缝');
    }
    // 平面
    const PL = (p) => ({ x: c.cx + p.x * k, y: planCy - p.y * k });
    const ring = (fill, stroke, w) => {
      let g = '';
      for (let i = 0; i < COUNT; i++) {
        const a = C.bandAngle(i);
        g += poly([{ x: R_IN, y: -W_IN / 2 }, { x: R_OUT, y: -W_OUT / 2 }, { x: R_OUT, y: W_OUT / 2 }, { x: R_IN, y: W_IN / 2 }].map((p) => PL(rot(p, a))), fill, stroke, w);
      }
      return g;
    };
    const strips = () => {
      let g = '';
      for (let i = 0; i < COUNT; i++) {
        const a = C.bandAngle(i);
        const pts = Array.from({ length: 9 }, (_, j) => PL(rot({ x: SK, y: 0 }, a + (Math.PI / COUNT - 0.025) * (j / 4 - 1))));
        g += pline(pts, GREEN, 2.4);
      }
      return g;
    };
    const inner = () => {
      let g = circ(PL({ x: 0, y: 0 }), R_OUT * k, PAPER, HAIR, 0.8);
      for (let i = 0; i < COUNT; i++) {
        const a = C.bandAngle(i);
        const r = (x0, x1, hw) => [{ x: x0, y: -hw }, { x: x1, y: -hw }, { x: x1, y: hw }, { x: x0, y: hw }].map((p) => PL(rot(p, a)));
        const st = C.bracketStages(false).outer;
        g += poly(r(st[0], st[1], BR.WIDTH / 2), 'none', INK, 0.7, ' stroke-dasharray="3 2"');
        g += poly(r(C.insideGuide()[0].x, R_OUT, (W_IN - 3) / 2), PART, INK, 0.7);
        g += poly(r(MOTOR_X - 5, MOTOR_X + 5, 6), PART, INK, 0.7);
      }
      return g;
    };
    if (ci === 0) b += circ(PL({ x: 0, y: 0 }), R_OUT * k, PAPER, 'none', 0) + ring(PAPER, INK, 0.7) + strips();
    if (ci === 1) b += strips();
    if (ci === 2) b += ring(PAPER, INK, 0.8);
    if (ci === 3) b += inner();
    b += circ(PL({ x: 0, y: 0 }), CORE_R * k, PART, HAIR, 0.8);
    if (ci === 0) {
      b += dim(PL({ x: -R_OUT, y: -R_OUT - 30 }), PL({ x: R_OUT, y: -R_OUT - 30 }), `⌀${2 * R_OUT}`, { below: true });
      b += dim(S(-R_OUT - 16, STOW_TOP), S(-R_OUT - 16, BOT), String(r0(STOW_TOP - BOT)), { side: -6 });
    }
    if (ci === 2) b += lab(S(R_OUT - 30, 300), S(R_OUT + 26, 330), '链子 × 20');
    if (ci === 3) {
      b += lab(S(CORE_R * 0.5, 470), S(R_OUT + 26, 500), '吊杆');
      b += lab(S(MOTOR_X + 4, PINION_Y + 24), S(R_OUT + 26, 140), '电机');
      b += lab(S(100, -20), S(R_OUT + 26, 40), '弧形导向');
      b += lab(S(115, -H - 7), S(R_OUT + 26, -30), '托架');
      b += lab(S(60, BOT + 3), S(R_OUT + 26, -95), '底板');
    }
  });
  b += legend(HGT, LEGEND_PLAIN);
  return { svg: wrap(b, W, HGT), W, HGT };
}

// ── 03 链节只往上弯 ─────────────────────────────────────────────────────────
function fig3() {
  const W = 1240, HGT = 720;
  const k = 2.2;
  let b = head('3  链节只往上弯');
  const row = 160;
  /** 在 (ox, oy) 画一串真形状的链节，oy 是顶面 */
  const run = (ox, oy, angles, fills, kk = k) => {
    const S = (q) => ({ x: ox + q.x * kk, y: oy - q.y * kk });
    return { ...realLinks(angles, S, fills), S };
  };
  const sub = (x, s) => t(x, row - 46, s, { size: 15, bold: true });
  // A 一节：侧面与横截面对位
  {
    b += sub(30, 'A 一节');
    const ox = 70, oy = row;
    const { g, S } = run(ox, oy, [0]);
    b += g;
    b += lab(S({ x: 0, y: -PD }), { x: ox - 14, y: oy - 18 }, '销子', { anchor: 'end' });
    b += lab(S({ x: 0, y: -H + PARTS.STOP / 2 }), { x: ox - 14, y: oy + H * k - 4 }, '下沿', { anchor: 'end', fill: KEY });
    b += t(ox + (P * k) / 2, oy + H * k + 24, '侧面', { size: 12, fill: MUTE, anchor: 'middle' });
    // 横截面
    const cx = 215;
    const T = (x, y) => ({ x: cx + x * k, y: oy - y * k });
    b += poly([T(-W_OUT / 2, 0), T(W_OUT / 2, 0), T(W_IN / 2, -H), T(-W_IN / 2, -H)], PAPER, INK, 1.2);
    const ww = (y) => halfW(y) - WALL_N;
    const yi0 = -PARTS.TOP, yi1 = -H + PARTS.BOTTOM;
    b += poly([T(-ww(yi0), yi0), T(ww(yi0), yi0), T(ww(yi1), yi1), T(-ww(yi1), yi1)], PAPER, INK, 0.8);
    b += pline([T(-W_OUT / 2 - 3, 3), T(W_OUT / 2 + 3, 3)], GREEN, 2.6);
    b += dim(T(-W_OUT / 2, 14), T(W_OUT / 2, 14), f(W_OUT));
    b += dim(T(W_OUT / 2 + 12, 0), T(W_OUT / 2 + 12, -H), String(H));
    b += t(cx, oy + H * k + 24, `横截面 · 下沿 ${f(W_IN)}`, { size: 12, fill: MUTE, anchor: 'middle' });
    b += lab(T(W_OUT / 2, 3), { x: cx + (W_OUT / 2) * k + 14, y: oy - 34 }, '布', { fill: GREEN });
  }
  // B 直着
  b += sub(350, 'B 直着：下沿顶住');
  b += run(360, row, [0, 0, 0, 0], [GFILL, GFILL, GFILL, GFILL]).g;
  // C 往上弯
  b += sub(620, 'C 往上弯：张开');
  b += run(630, row + 46, [0, 30, 30]).g;
  // D 往下弯
  {
    b += sub(940, 'D 往下弯：顶住');
    const { g, pose, S } = run(960, row, [0, -7]);
    b += g;
    const a = S(pose[0]({ x: P, y: -H + PARTS.STOP }));
    const bb = S(pose[0]({ x: P, y: -H }));
    const c = S(pose[1]({ x: 0, y: -H }));
    b += poly([a, bb, c], KEY, KEY, 0.8, ' fill-opacity="0.55"');
    const m = { x: (bb.x + c.x) / 2 - 2, y: bb.y + 28 };
    b += line({ x: m.x - 9, y: m.y - 9 }, { x: m.x + 9, y: m.y + 9 }, INK, 2.2) + line({ x: m.x - 9, y: m.y + 9 }, { x: m.x + 9, y: m.y - 9 }, INK, 2.2);
  }
  // E 伸出去：上面的销子受拉，下面的下沿顶住
  {
    const top = 490;
    b += t(30, top - 70, 'E 伸出去：上面拉，下面顶', { size: 15, bold: true });
    const kk = 1.5;
    const ox = 150;
    const n = Math.round((TIP_FAR - BR.HOLD_OUT) / P);
    const { g, S } = run(ox, top, Array(n).fill(0), Array(n).fill(GFILL), kk);
    // 根部被夹住（斜线）
    const c0 = S({ x: 0, y: 6 }), c1 = S({ x: 0, y: -H - 6 });
    let hatch = line(c0, c1, INK, 1.6);
    for (let y = c0.y + 4; y < c1.y; y += 10) hatch += line({ x: c0.x, y }, { x: c0.x - 10, y: y + 10 }, INK, 0.8);
    b += hatch + g;
    b += t(c0.x - 16, (c0.y + c1.y) / 2 + 4, '夹住', { size: 12, anchor: 'end' });
    // 猫
    const tip = S({ x: n * P - 6, y: 0 });
    b += arrow({ x: tip.x, y: tip.y - 60 }, { x: tip.x, y: tip.y - 3 }, INK, 1.6);
    b += t(tip.x, tip.y - 68, `猫 ${CHAIN.CAT} N`, { size: 12, anchor: 'middle' });
    // 根部那个关节：销子受拉、下沿受压
    const force = Math.round((CHAIN.CAT * (TIP_FAR - BR.HOLD_OUT)) / H);
    const j = S({ x: P, y: -PD });
    b += arrow({ x: j.x - 4, y: j.y - 18 }, { x: j.x - 30, y: j.y - 18 }, INK, 1.3) + arrow({ x: j.x + 4, y: j.y - 18 }, { x: j.x + 30, y: j.y - 18 }, INK, 1.3);
    b += t(j.x + 38, j.y - 14, `拉 ${force} N`, { size: 12 });
    const q = S({ x: P, y: -H });
    b += arrow({ x: q.x - 30, y: q.y + 16 }, { x: q.x - 4, y: q.y + 16 }, KEY, 1.6) + arrow({ x: q.x + 30, y: q.y + 16 }, { x: q.x + 4, y: q.y + 16 }, KEY, 1.6);
    b += t(q.x + 38, q.y + 20, `压 ${force} N`, { size: 12, fill: KEY });
    b += dim(S({ x: 0, y: -H - 32 }), S({ x: n * P, y: -H - 32 }), String(r0(TIP_FAR - BR.HOLD_OUT)), { below: true });
  }
  b += legend(HGT);
  return { svg: wrap(b, W, HGT), W, HGT };
}

/** 链节下沿那两个角贴着弧形导向的地方（橙点） */
function guideContacts(pins, P2) {
  let g = '';
  for (let i = 0; i < LINKS; i++) {
    const q = C.linkQuad(pins, i);
    for (const c of [q[2], q[3]]) {
      const d = Math.hypot(c.x - X_BEND, c.y - BEND_R);
      if (Math.abs(d - C.GUIDE_IN_R) < 1.2 && c.x <= R_OUT + 0.5 && c.y <= BEND_R + 0.5) g += circ(P2(c), 3, KEY, 'none', 0);
    }
  }
  return g;
}

// ── 04 竖着转成横着 ─────────────────────────────────────────────────────────
function fig4() {
  const k = 1.25;
  const win = [-10, 250, -105, 150];
  const pw = (win[1] - win[0]) * k, ph = (win[3] - win[2]) * k;
  const gap = 34;
  const W = 30 + 4 * pw + 3 * gap + 30, HGT = 130 + ph + 90;
  let b = head('4  竖着转成横着：链子贴着柱子里的弧拐过来');
  const frames = [
    [0, '01 收着'],
    [1, '02 往下送一节'],
    [BEND_LINKS, '03 拐过来'],
    [BEND_LINKS + 2, '04 平着出去，进托架'],
  ];
  frames.forEach(([n, title], i) => {
    const ox = 30 + i * (pw + gap), oy = 130;
    const pins = C.chainPinsAt(n);
    const { g, P2 } = bracketSection({ ox, oy, k, win, id: `bd${i}`, pins, out: true, platform: n > BEND_LINKS, title });
    b += g + guideContacts(pins, P2);
    // 电机往下送
    const a0 = P2({ x: R_OUT + 16, y: 128 }), a1 = P2({ x: R_OUT + 16, y: 92 });
    b += arrow(a0, a1, INK, 1.6);
    if (i === 0) {
      b += lab(P2({ x: 96, y: -24 }), P2({ x: 170, y: 20 }), '弧形导向');
      b += lab(P2({ x: 200, y: -H - 14 }), P2({ x: 186, y: -96 }), '托架', { anchor: 'end' });
      b += t(a0.x + 6, a0.y + 4, '送', { size: 12 });
    }
    if (i === 2) {
      const c = P2({ x: X_BEND, y: BEND_R });
      const e = P2({ x: X_BEND - C.GUIDE_IN_R * Math.cos(Math.PI / 4), y: BEND_R - C.GUIDE_IN_R * Math.sin(Math.PI / 4) });
      b += line(c, e, MUTE, 0.7) + circ(c, 1.6, MUTE, 'none', 0) + t(e.x - 12, e.y + 16, `R ${r0(C.GUIDE_IN_R)}`, { size: 11, fill: MUTE, anchor: 'end' });
    }
  });
  b += legend(HGT, '示意 · 单位 mm · 橙点 = 链节下沿的角贴着弧走 · 绿 = 当台面的那段链子与布 · 没有做过样件');
  return { svg: wrap(b, W, HGT), W, HGT };
}

// ── 05 托架夹住台子根部 ───────────────────────────────────────────────────────
function fig5() {
  const k = 1.6;
  const win = [-20, 645, -150, 104];
  const ox = 40, oy = 110;
  const ph = (win[3] - win[2]) * k;
  const top2 = oy + ph + 50;
  const kc = 3;
  const W = 1300, HGT = top2 + 40 + (8 + H + BR.DEPTH) * kc + 110;
  let b = head('5  托架夹住台子根部：一对往下拽，一对往上托');
  const pins = C.chainPinsAt(N_MAX);
  const { g, P2 } = bracketSection({ ox, oy, k, win, id: 'hd', pins, out: true, platform: true });
  b += g;
  const bl = C.bracketLoads();
  const xi = BR.HOLD_IN, xo = BR.HOLD_OUT;
  b += arrow(P2({ x: xi, y: 72 }), P2({ x: xi, y: 6 }), KEY, 2.2);
  b += t(P2({ x: xi, y: 0 }).x, P2({ x: 0, y: 72 }).y - 8, `${Math.round(bl.down)} N`, { size: 13, fill: KEY, anchor: 'middle' });
  b += arrow(P2({ x: xo, y: -112 }), P2({ x: xo, y: BBOT - 2 }), KEY, 2.2);
  b += t(P2({ x: xo, y: 0 }).x + 8, P2({ x: 0, y: -104 }).y, `${Math.round(bl.up)} N`, { size: 13, fill: KEY });
  const cat = TIP_FAR - 10;
  b += arrow(P2({ x: cat, y: 72 }), P2({ x: cat, y: 6 }), INK, 1.6);
  b += t(P2({ x: cat, y: 0 }).x, P2({ x: 0, y: 72 }).y - 8, `猫 ${CHAIN.CAT} N`, { size: 13, anchor: 'middle' });
  b += dim(P2({ x: xi, y: -126 }), P2({ x: xo, y: -126 }), String(r0(xo - xi)), { below: true });
  b += dim(P2({ x: xo, y: -126 }), P2({ x: TIP_FAR, y: -126 }), String(r0(TIP_FAR - xo)), { below: true });
  b += dim(P2({ x: 0, y: -144 }), P2({ x: TIP_FAR, y: -144 }), String(r0(TIP_FAR)), { below: true });
  b += t(P2({ x: 90, y: 0 }).x, P2({ x: 0, y: -50 }).y, '弧形导向', { size: 12, anchor: 'end' });
  b += lab(P2({ x: 160, y: BBOT }), P2({ x: 120, y: -104 }), '托架', { anchor: 'end' });
  b += t(P2({ x: 400, y: 0 }).x, P2({ x: 0, y: 12 }).y, '台面', { size: 12 });
  // 横截面
  b += bracketCross(220, top2, kc, `靠里那对 · 离中心 ${r0(xi)}`, true);
  b += bracketCross(470, top2, kc, `靠外那对 · 离中心 ${r0(xo)}`, false);
  const yb = top2 + 40 + (8 + H + BR.DEPTH) * kc + 26;
  b += t(220, yb, `往下拽 ${Math.round(bl.down)} N`, { size: 13, fill: KEY, anchor: 'middle' });
  b += t(470, yb, `往上托 ${Math.round(bl.up)} N`, { size: 13, fill: KEY, anchor: 'middle' });
  const S1 = (x, y) => ({ x: 220 + x * kc, y: top2 + 40 + (8 - y) * kc });
  b += lab(S1(-3, -H + 2), { x: 220 - 110, y: top2 + 40 + (8 + H - 6) * kc }, '底板中间的缝', { anchor: 'end' });
  b += lab(S1(-5.2, LIP + RR2), { x: 220 - 110, y: top2 + 40 + (8 - LIP - RR2) * kc - 30 }, '滚轮', { anchor: 'end' });
  const S2 = (x, y) => ({ x: 470 + x * kc, y: top2 + 40 + (8 - y) * kc });
  b += lab(S2(halfW(RIB) - WALL_N - 3, RIB + 1.5), { x: 470 + 100, y: top2 + 40 + (8 - RIB) * kc - 34 }, '横筋');
  // 一根杆：两处支点
  {
    const x0 = 720, y0 = top2 + 150, kl = 0.85;
    const L = (x) => x0 + (x - xi) * kl;
    b += t(x0, top2 + 18, '当成一根杆', { size: 13, bold: true });
    b += line({ x: L(xi) - 20, y: y0 }, { x: L(TIP_FAR), y: y0 }, GREEN, 5);
    b += arrow({ x: L(xi), y: y0 - 56 }, { x: L(xi), y: y0 - 5 }, KEY, 2);
    b += arrow({ x: L(xo), y: y0 + 56 }, { x: L(xo), y: y0 + 5 }, KEY, 2);
    b += arrow({ x: L(TIP_FAR), y: y0 - 56 }, { x: L(TIP_FAR), y: y0 - 5 }, INK, 1.6);
    b += t(L(xi), y0 - 64, String(Math.round(bl.down)), { size: 12, fill: KEY, anchor: 'middle' });
    b += t(L(xo) + 8, y0 + 54, String(Math.round(bl.up)), { size: 12, fill: KEY });
    b += t(L(TIP_FAR), y0 - 64, String(CHAIN.CAT), { size: 12, anchor: 'middle' });
    b += dim({ x: L(xi), y: y0 + 80 }, { x: L(xo), y: y0 + 80 }, String(r0(xo - xi)), { below: true });
    b += dim({ x: L(xo), y: y0 + 80 }, { x: L(TIP_FAR), y: y0 + 80 }, String(r0(TIP_FAR - xo)), { below: true });
    b += t(x0, y0 + 130, `${Math.round(bl.down)} × ${r0(xo - xi)} = ${CHAIN.CAT} × ${r0(TIP_FAR - xo)}`, { size: 12, fill: MUTE });
  }
  b += legend(HGT, `示意 · 尺寸按 Lab 2-15 · 单位 mm · 力是一只 5 kg 的猫站在离中心 ${r0(TIP_FAR)} 处时的估算 · 橙 = 抵住与受力处 · 绿 = 当台面的那段 · 没有做过样件`);
  return { svg: wrap(b, W, HGT), W, HGT };
}

// ── 06 伸出与收回 ───────────────────────────────────────────────────────────
function fig6() {
  const k = 0.86;
  const win = [-15, 380, -100, 150];
  const pw = (win[1] - win[0]) * k, ph = (win[3] - win[2]) * k;
  const gap = 26;
  const W = 30 + 4 * pw + 3 * gap + 30;
  const rows = [118, 118 + ph + 80];
  const HGT = rows[1] + ph + 80;
  const lerp = (a, z, u) => a + (z - a) * u;
  const half = (() => {
    const o = C.bracketStages(true), s = C.bracketStages(false), u = 0.45;
    return { outer: [lerp(o.outer[0], s.outer[0], u), lerp(o.outer[1], s.outer[1], u)], inner: [lerp(o.inner[0], s.inner[0], u), lerp(o.inner[1], s.inner[1], u)] };
  })();
  const nMid = nOf(335);
  const steps = [
    { n: 0, out: false, title: '01 收着' },
    { n: 0, out: true, title: '02 托架伸出来', mv: 'bracketOut' },
    { n: BEND_LINKS, out: true, title: '03 链子往下送，拐过来', mv: 'down' },
    { n: N_MIN, out: true, title: '04 托架夹住，成台', mv: 'outward' },
    { n: nMid, out: true, title: '05 伸到要的长度', mv: 'outward' },
    { n: nOf(275), out: true, title: '06 托架上的小齿轮往里推', mv: 'inward' },
    { n: BEND_LINKS - 1, out: true, title: '07 链子退回柱子', mv: 'up' },
    { n: 0, out: true, stages: half, title: '08 托架缩回去', mv: 'bracketIn' },
  ];
  let b = head('6  伸出与收回');
  steps.forEach((s, i) => {
    const ox = 30 + (i % 4) * (pw + gap), oy = rows[Math.floor(i / 4)];
    const pins = C.chainPinsAt(s.n);
    const { g, P2 } = bracketSection({ ox, oy, k, win, id: `cy${i}`, pins, out: s.out, stages: s.stages, platform: s.n > BEND_LINKS, title: '' });
    b += g;
    b += t(ox, oy - 12, s.title, { size: 14, bold: true });
    const tipX = pins[0].x;
    if (s.mv === 'bracketOut') b += arrow(P2({ x: 60, y: -H - 30 }), P2({ x: 150, y: -H - 30 }), INK, 1.6);
    if (s.mv === 'bracketIn') b += arrow(P2({ x: 170, y: -H - 30 }), P2({ x: 80, y: -H - 30 }), INK, 1.6);
    if (s.mv === 'down') b += arrow(P2({ x: R_OUT + 24, y: 150 }), P2({ x: R_OUT + 24, y: 80 }), INK, 1.6);
    if (s.mv === 'up') b += arrow(P2({ x: R_OUT + 24, y: 80 }), P2({ x: R_OUT + 24, y: 150 }), INK, 1.6);
    if (s.mv === 'outward') b += arrow(P2({ x: tipX + 8, y: -H / 2 }), P2({ x: tipX + 58, y: -H / 2 }), INK, 1.6);
    if (s.mv === 'inward') {
      b += arrow(P2({ x: tipX + 70, y: -H / 2 }), P2({ x: tipX + 10, y: -H / 2 }), INK, 1.6);
      const gx = C.bracketStages(true).outer[0] + BRK.GEAR_DX;
      b += circ(P2({ x: gx, y: BTOP - 0.5 }), 3.2, KEY, 'none', 0);
    }
    if (i === 7) b += t(ox + pw - 4, oy + ph + 22, '回到 01', { size: 12, fill: MUTE, anchor: 'end' });
    if (i < 7 && i % 4 !== 3) b += arrowHead({ x: ox + pw + gap - 6, y: oy + ph / 2 }, { x: ox + pw + 4, y: oy + ph / 2 }, MUTE, 7);
  });
  b += legend(HGT, '示意 · 单位 mm · 箭头 = 这一步谁在动 · 橙点 = 小齿轮咬住链节底下的齿 · 绿 = 当台面的那段 · 没有做过样件');
  return { svg: wrap(b, W, HGT), W, HGT };
}

// ── 07 每条带伸多远都行 ───────────────────────────────────────────────────────
function fig7() {
  const W = 1260, HGT = 500;
  const k = 0.2;
  let b = head('7  每条带伸多远都行：二十条各送各的');
  const TMIN = C.BRACKET_TIP_MIN;
  const fit = (rho) => {
    const r = Array.from({ length: COUNT }, (_, i) => rho(C.bandAngle(i)));
    const s = TIP_FAR / Math.max(...r);
    return r.map((v) => Math.max(TMIN, Math.min(TIP_FAR, v * s)) - X_EXIT);
  };
  const sq = (th) => (TIP_FAR / Math.SQRT2) / Math.max(Math.abs(Math.cos(th)), Math.abs(Math.sin(th)));
  const square = fit(sq);
  const keep = CHAIN.BODY + 150;
  const person = { x: CHAIN.HALF_PITCH, y: 0 };
  const yielding = square.map((e, i) => {
    const a = C.bandAngle(i);
    const u = { x: Math.cos(a), y: Math.sin(a) };
    const s = Math.min(X_EXIT + e, Math.max(R_OUT, person.x * u.x + person.y * u.y));
    return Math.hypot(person.x - s * u.x, person.y - s * u.y) < keep ? 0 : e;
  });
  const panels = [
    ['圆', Array(COUNT).fill(E_MAX)],
    ['方', square],
    ['五角星', fit(rhoOf('star'))],
    ['让路', yielding],
  ];
  const cy = 270;
  panels.forEach(([name, reach], i) => {
    const cx = 170 + i * 300;
    b += t(cx, 116, name, { size: 15, bold: true, anchor: 'middle' });
    b += circ({ x: cx, y: cy }, TMIN * k, 'none', MUTE, 0.6, ' stroke-dasharray="2 3"');
    b += circ({ x: cx, y: cy }, TIP_FAR * k, 'none', MUTE, 0.6, ' stroke-dasharray="2 3"');
    b += unitPlan(cx, cy, reach, { k, from: R_OUT, collar: false, envelope: false });
    // 外端连起来的轮廓（整条收回的那几条落在柱子表面上）
    const tips = reach.map((e, j) => rot({ x: e > 0.5 ? X_EXIT + e : R_OUT, y: 0 }, C.bandAngle(j)));
    b += poly(tips.map((p) => ({ x: cx + p.x * k, y: cy - p.y * k })), 'none', GREEN, 0.6, ' stroke-opacity="0.55"');
    b += circ({ x: cx, y: cy }, CORE_R * k, PART, HAIR, 0.8);
    if (i === 3) {
      const px = cx + person.x * k;
      b += circ({ x: px, y: cy }, keep * k, 'none', MUTE, 0.7, ' stroke-dasharray="2 3"');
      b += circ({ x: px, y: cy }, CHAIN.BODY * k, '#d9d4ca', 'none', 0);
      b += circ({ x: px, y: cy }, 5, INK, 'none', 0);
      b += t(px, cy + CHAIN.BODY * k + 18, '人', { size: 12, anchor: 'middle' });
    }
  });
  b += t(30, HGT - 52, `虚线两圈：外端最近 ${r0(TMIN)}（过靠外那对滚轮再一节）· 最远 ${r0(TIP_FAR)}`, { size: 12, fill: MUTE });
  b += legend(HGT, '示意 · 单位 mm · 绿 = 伸出去当台面的链子 · 让路按 Lab 2-15：带离人身体不到 0.15 m 就整条收回 · 没有做过样件');
  return { svg: wrap(b, W, HGT), W, HGT };
}

const sheets = { '01-unit': fig1(), '02-layers': fig2(), '03-link': fig3(), '04-bend': fig4(), '05-hold': fig5(), '06-cycle': fig6(), '07-plan': fig7() };
await writeSheets(OUT, sheets);
console.log('写出', Object.keys(sheets).map((n) => `${n}.{svg,png}`).join(' '), '→', OUT);
