// 项目二 · 四台摄像头定位原理：每台摄像头给一条视线，叠在一起交在一点（2026-12-14）。
// 作者看过三步连起来那张（principle-chain）：「不直观……我想要那种能看出来，一个视角里有一条连线，另一个视角里有一条连线，
// 这两条连线一叠图，结果发现相交，就找出了立体位置……起码得是 3 个、4 个摄像头，因为 2 个有些特定角度还是识别不出来」。
// 画法：四台各一列，自上而下是这台的画面（要求的那个点圈出来）、只画这台那条视线的一张平面、同一条视线的正立面；
// 四张片相加，等号右边是叠在一起的那一张：四条线交在一点，平面与正立面上下对位，交点的高度写在立面里。
// 最右一块讲为什么不止两台：同一刻猫的头被人挡住一台，另外三条照样交出来。
//
// 取的是九张里第 03 张那一刻（特写「路过」）：人的头四台都看见，四条视线在平面上互不重合；猫的头恰好被人挡住一台。
// 视线按真实位置画，没有加检测误差（图上写明）；房间、摄像头、遮挡与九张、Lab 2-17 同一份（sense-vignette · sense-view）。
// 画法照出图原则：只画平面的图，黑白为主，项目二的紫只给正在求的那个点。
//
// 用法：node scripts/cohabit-sense/principle-rays.mjs [输出目录=项目二_感知层] [web]
//   出 principle-rays.svg / .png；带 web 时另写 src/lib/site/figs/sight-rays.json（案例页那张可点的图用，见 components/site/case/figs/SightRays.tsx）。
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACC, CEIL, FAINT, FONT, INK, MUTE, PAPER, dot, downArrow, esc, f1, ln, makeKit, openSpace, svgToPng, text, toWeb } from './draw-kit.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2);
const WEB = argv.includes('web');
const OUT = argv.find((a) => a !== 'web') ?? join(root, '项目二_感知层');
mkdirSync(OUT, { recursive: true });

const { server, S, V } = await openSpace(root);
try {
  const X = await server.ssrLoadModule('/src/lib/space/sense-vignette.ts');
  const AR = Math.tan(S.CAM.HFOV / 2) / Math.tan(S.CAM.VFOV / 2);
  const n2 = (v) => v.toFixed(2);

  // ── 那一刻 ──
  const CASE = X.CAMERA_CASES.find((k) => k.no === '03');
  const run = X.runCase(CASE);
  const { room, obs, judge } = run;
  const L = room.layout;
  const cams = obs.cams;
  const furn = S.furnitureScene(room);
  const deployed = L.units.filter((u) => room.act.degree[u.i] >= 0.5);
  const topOf = (i) => room.topOf(i);
  const kit = makeKit({ L, cams, furn, deployed, topOf, V, AR });
  const PB = obs.bodies.find((b) => b.kind === 'person');
  const CB = obs.bodies.find((b) => b.kind === 'cat');
  const CR = judge.cats[0];

  /** 要求的一个点：四台各自的视线；被挡的那台另记挡在哪 */
  const target = (b, owner) => {
    const p = b.truth[0];
    const rays = cams.map((cam, ci) => {
      const seen = b.seen.by[0].includes(ci);
      return { ...kit.sight(ci, p), seen, hit: seen ? null : V.hitPoint(obs.scene, cam, p, owner) };
    });
    return { b, p, rays };
  };
  /** 名字与高度的数各写在哪一侧（出图时定，案例页那张照着写） */
  const placed = { person: {}, cat: {} };
  const TP = target(PB, PB.id);
  const TC = target(CB, -1);
  if (TP.rays.some((r) => !r.seen)) throw new Error('这一刻人的头没有被四台都看见，这张图要四条视线');
  const lost = TC.rays.filter((r) => !r.seen);
  if (lost.length !== 1 || !CB.seen.blocked[0].includes(lost[0].ci)) throw new Error(`这一刻猫的头应当恰好被挡住一台，现在是 ${lost.length} 台`);
  const BC = lost[0].ci;
  const at = (r, t) => ({ x: r.o.x + r.d.x * t, y: r.o.y + r.d.y * t, z: r.o.z + r.d.z * t });
  /** 只凭一台时，点可能在的三处（沿视线，近、真、远） */
  const maybe = (r) => [0.5, 1, Math.min(1.5, (r.tEnd / r.D) * 0.92)].map((k) => at(r, r.D * k));

  // ── 版式 ──
  const ML = 58;
  const MR = 34;
  const CW = 204;
  const sc = CW / L.roomM;
  const FH = CW / AR;
  const EH = CEIL * sc;
  const GP = 30; // 两张片之间（写 +）
  const GE = 42; // 写 = 的那一格
  const GS = 56; // 与「被挡住一台」那一块之间
  const xs = [0, 1, 2, 3].map((k) => ML + k * (CW + GP));
  const xo = xs[3] + CW + GE;
  const xb = xo + CW + GS;
  const W = xb + CW + MR;
  const TOP = 92;
  const yF = TOP + 40;
  const yP = yF + FH + 32;
  const yE = yP + CW + 26;
  const H = yE + EH + 96;

  const head = (x, w, s, ci = -1) => (ci >= 0 ? kit.camTag(x, TOP + 5, ci) : '') + text(x + (ci >= 0 ? 21 : 0), TOP + 17, s, { size: 13, weight: 600 }) + ln(x, TOP + 27, x + w, TOP + 27, INK, 0.8);
  const rowLabel = (y, h, s) => `<text transform="translate(${ML - 20} ${f1(y + h / 2)}) rotate(-90)" font-size="11" text-anchor="middle" fill="${MUTE}" ${FONT}>${esc(s)}</text>`;
  const sign = (x, y, s) => text(x, y + 7, s, { size: 20, anchor: 'middle', mono: true });
  const cross = (cx, cy, r, col, sw = 1.4) => `<path d="M${f1(cx - r)},${f1(cy - r)} L${f1(cx + r)},${f1(cy + r)} M${f1(cx + r)},${f1(cy - r)} L${f1(cx - r)},${f1(cy + r)}" stroke="${col}" stroke-width="${sw}" fill="none"/>`;
  const ring = (x, y, r, dash = '') => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="none" stroke="${ACC}" stroke-width="1.6"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;

  // ── 一台的画面：人和猫，圈出要求的那个点（被挡住时画虚线圈）──
  const frame = (ci, x, y, tg) => {
    const im = kit.image(ci, x, y, CW);
    let s = im.s;
    for (const b of [CB, PB]) s += kit.imageBody(im, ci, b, { col: INK, sw: 1.1, dot: 1.5 });
    const q = im.px(tg.p);
    s += ring(q.x, q.y, 7.5, tg.rays[ci].seen ? '' : '2.5 2.5');
    return s + im.frame;
  };

  // ── 一张片：只画这台那条视线（平面 / 正立面）──
  const planSheet = (x, y, ci, tg) => {
    const pl = kit.plan(x, y, CW, { bare: true, thin: true, cams: [ci], camR: 4.5 });
    const r = tg.rays[ci];
    let s = pl.svg + ln(pl.X(r.o.x), pl.Y(r.o.y), pl.X(r.end.x), pl.Y(r.end.y), INK, 1.3);
    for (const q of maybe(r)) s += dot(pl.X(q.x), pl.Y(q.y), 3.6, '#fff', INK, 1.1);
    return s;
  };
  /** 立面里摄像头的编号：写在框的上方、它所在的那一角（同一面墙上的两台重合，并排写）；muted = 没用到的那一侧也写 */
  const elevNos = (x, y, active, muted) => {
    let s = '';
    for (const side of [-1, 1]) {
      const here = cams.map((c, ci) => ci).filter((ci) => Math.sign(cams[ci].x) === side);
      const on = here.filter((ci) => active.includes(ci));
      if (!on.length && !muted) continue;
      s += text(side < 0 ? x - 4 : x + CW + 4, y - 6, (on.length ? on : here).map((ci) => ci + 1).join(' · '), { size: 9.5, mono: true, anchor: side < 0 ? 'start' : 'end', col: on.length ? INK : MUTE });
    }
    return s;
  };
  const elevSheet = (x, y, ci, tg) => {
    const el = kit.elev(x, y, CW, [ci], { bare: true, noLab: true });
    const r = tg.rays[ci];
    let s = el.s + elevNos(x, y, [ci], false) + ln(el.EX(r.o.x), el.EZ(r.o.z), el.EX(r.end.x), el.EZ(r.end.z), INK, 1.3);
    for (const q of maybe(r)) s += dot(el.EX(q.x), el.EZ(q.z), 3.6, '#fff', INK, 1.1);
    return s;
  };

  // ── 叠在一起：看得见的几条交在一点；被挡的那条画到挡住的地方 ──
  /** 点到线段的距离（图上的像素） */
  const segD = (px, py, a, b) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px - a.x - dx * t, py - a.y - dy * t);
  };
  /** 立面里的高度：从地面到这个点的一根尺寸线。线放在点的哪一侧、数写在半高还是贴近地面，取离几条视线最远又不出框的一处 */
  const heightDim = (x0, el, p, label, segs, key) => {
    const w = label.length * 6.4;
    const y0 = el.EZ(0);
    const y1 = el.EZ(p.z);
    let best = null;
    for (const side of [-1, 1])
      for (const ty of [(y0 + y1) / 2 + 4, y0 - 5]) {
        const x = el.EX(p.x) + side * 17;
        const x1 = side > 0 ? x + 5 : x - 5 - w;
        if (x1 < x0 + 3 || x1 + w > x0 + CW - 3) continue;
        let c = Infinity;
        for (let k = 0; k <= 6; k++) for (const yy of [ty - 9, ty + 1]) for (const sg of segs) c = Math.min(c, segD(x1 + (w * k) / 6, yy, sg[0], sg[1]));
        if (!best || c > best.c) best = { side, ty, x, c };
      }
    best ??= { side: 1, ty: (y0 + y1) / 2 + 4, x: el.EX(p.x) + 17 };
    const { side, ty, x } = best;
    placed[key].dim = { side, low: ty > (y0 + y1) / 2 + 5 };
    return ln(x, y0, x, y1, INK, 0.7) + ln(x - 3, y1, x + 3, y1, INK, 0.7) + ln(el.EX(p.x) + side * 7, y1, x, y1, INK, 0.5, '2 2') + text(x + side * 5, ty, label, { size: 10.5, mono: true, anchor: side > 0 ? 'start' : 'end', halo: true });
  };
  const skeleton = (el, b) => {
    const links = b.kind === 'person' ? V.PERSON_LINKS : V.CAT_LINKS;
    let s = '';
    for (const [a, c] of links) s += ln(el.EX(b.truth[a].x), el.EZ(b.truth[a].z), el.EX(b.truth[c].x), el.EZ(b.truth[c].z), MUTE, 0.9);
    return s;
  };
  /** 名字写在哪：点的左右两侧各试几处，取离几条视线最远、又不出框的一处 */
  const nameAt = (x0, y0, px, py, label, segs, key) => {
    const w = label.length * 10.5 * 0.86;
    const opts = [];
    for (const side of [1, -1]) for (const dy of [4, 15, -8]) opts.push({ x: px + side * 15, y: py + dy, side });
    let best = null;
    for (const o of opts) {
      const x1 = o.side > 0 ? o.x : o.x - w;
      if (x1 < x0 + 3 || x1 + w > x0 + CW - 3 || o.y - 10 < y0 + 3 || o.y + 3 > y0 + CW - 3) continue;
      let c = Infinity;
      for (let k = 0; k <= 6; k++) for (const yy of [o.y - 9, o.y + 2]) for (const sg of segs) c = Math.min(c, segD(x1 + (w * k) / 6, yy, sg[0], sg[1]));
      if (!best || c > best.c) best = { ...o, c };
    }
    best ??= opts[0];
    placed[key].name = { side: best.side, dy: Math.round(best.y - py) };
    return text(best.x, best.y, label, { size: 10.5, anchor: best.side > 0 ? 'start' : 'end', halo: true, col: ACC, weight: 600 });
  };
  const stacked = (x, tg, label, key) => {
    const seen = tg.rays.filter((r) => r.seen).map((r) => r.ci);
    const pl = kit.plan(x, yP, CW, { camR: 4.5, cams: seen });
    let s = pl.svg;
    const segs = [];
    for (const r of tg.rays) {
      const b = r.seen ? r.end : r.hit;
      segs.push([{ x: pl.X(r.o.x), y: pl.Y(r.o.y) }, { x: pl.X(b.x), y: pl.Y(b.y) }]);
      if (r.seen) s += ln(pl.X(r.o.x), pl.Y(r.o.y), pl.X(r.end.x), pl.Y(r.end.y), INK, 1.1);
      else s += ln(pl.X(r.o.x), pl.Y(r.o.y), pl.X(r.hit.x), pl.Y(r.hit.y), INK, 1, '4 3') + cross(pl.X(r.hit.x), pl.Y(r.hit.y), 4.5, INK);
    }
    // 摄像头的编号写在框外
    cams.forEach((c, ci) => (s += text(pl.X(c.x) + (c.x < 0 ? -9 : 9), pl.Y(c.y) + 3.5, String(ci + 1), { size: 9.5, mono: true, anchor: c.x < 0 ? 'end' : 'start', col: seen.includes(ci) ? INK : MUTE })));
    const px = pl.X(tg.p.x);
    const py = pl.Y(tg.p.y);
    s += dot(px, py, 4.6, ACC) + ring(px, py, 9.5) + nameAt(x, yP, px, py, label, segs, key);
    const el = kit.elev(x, yE, CW, seen, { noLab: true });
    let e = el.s + skeleton(el, tg.b);
    for (const r of tg.rays) {
      if (r.seen) e += ln(el.EX(r.o.x), el.EZ(r.o.z), el.EX(r.end.x), el.EZ(r.end.z), INK, 1.1);
      // 被挡的那条：同一面墙上另有一台看得见时，立面里两条线重合，只画看得见的那条
      else if (!tg.rays.some((q) => q.seen && Math.sign(q.o.x) === Math.sign(r.o.x))) e += ln(el.EX(r.o.x), el.EZ(r.o.z), el.EX(r.hit.x), el.EZ(r.hit.z), INK, 1, '4 3') + cross(el.EX(r.hit.x), el.EZ(r.hit.z), 4.5, INK);
    }
    e += elevNos(x, yE, seen, true);
    const ex = el.EX(tg.p.x);
    const ez = el.EZ(tg.p.z);
    const esegs = tg.rays.filter((r) => r.seen).map((r) => [{ x: el.EX(r.o.x), y: el.EZ(r.o.z) }, { x: el.EX(r.end.x), y: el.EZ(r.end.z) }]);
    e += dot(ex, ez, 4.6, ACC) + ring(ex, ez, 9.5) + heightDim(x, el, tg.p, `${n2(tg.p.z)} m`, esegs, key);
    // 平面与正立面上下对位
    s += ln(px, py + 12, px, yP + CW, ACC, 0.7, '1.5 2.5') + ln(ex, yE, ex, ez - 12, ACC, 0.7, '1.5 2.5');
    return s + e;
  };

  // ── 四张片错开叠着的小图（等号右边那一列的顶上）──
  const pile = (x, y, tg) => {
    const s0 = 62;
    const off = 12;
    const k0 = s0 / L.roomM;
    const tw = s0 + off * 3;
    let s = '';
    tg.rays.forEach((r, k) => {
      const x0 = x + (CW - tw) / 2 + k * off;
      const y0 = y + (FH - tw) / 2 + (3 - k) * off;
      const PX = (wx) => x0 + (wx + L.roomM / 2) * k0;
      const PY = (wy) => y0 + (wy + L.roomM / 2) * k0;
      s += `<rect x="${f1(x0)}" y="${f1(y0)}" width="${s0}" height="${s0}" fill="#fff" stroke="${INK}" stroke-width="0.8"/>` + ln(PX(r.o.x), PY(r.o.y), PX(r.end.x), PY(r.end.y), INK, 1) + `<rect x="${f1(PX(r.o.x) - 2.5)}" y="${f1(PY(r.o.y) - 2.5)}" width="5" height="5" fill="${INK}"/>`;
    });
    return s;
  };

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${f1(H)}" viewBox="0 0 ${W} ${f1(H)}"><rect width="${W}" height="${f1(H)}" fill="${PAPER}"/>`;
  svg += text(ML, 44, '每台摄像头给一条视线，叠在一起交在一点', { size: 21, weight: 600 });
  svg += text(ML, 66, `画的是九张里第 03 张那一刻（特写「路过」第 ${run.t.toFixed(1)} s）：人 ${PB.n} 走着，猫 ${CB.n} 在第 ${CR.unit + 1} 台上。紫色 = 正在求的那个点。`, { size: 11.5, col: MUTE });
  svg += rowLabel(yF, FH, '画面') + rowLabel(yP, CW, '平面') + rowLabel(yE, EH, '正立面');

  // 四台各一列
  xs.forEach((x, ci) => {
    svg += head(x, CW, '号摄像头', ci);
    svg += frame(ci, x, yF, TP) + downArrow(x + CW / 2, yF + FH + 7, 19, INK);
    svg += planSheet(x, yP, ci, TP) + elevSheet(x, yE, ci, TP);
    if (ci < 3) svg += sign(x + CW + GP / 2, yP + CW / 2, '+') + sign(x + CW + GP / 2, yE + EH / 2, '+');
  });
  // 叠在一起
  svg += sign(xo - GE / 2, yP + CW / 2, '=') + sign(xo - GE / 2, yE + EH / 2, '=');
  svg += head(xo, CW, '四张叠在一起');
  svg += pile(xo, yF, TP) + downArrow(xo + CW / 2, yF + FH + 7, 19, INK);
  svg += stacked(xo, TP, `人 ${PB.n} 的头`, 'person');
  // 被挡住一台
  svg += ln(xb - GS / 2, TOP + 4, xb - GS / 2, yE + EH, FAINT, 0.8);
  svg += head(xb, CW, '一台被挡住时');
  svg += frame(BC, xb, yF, TC) + kit.camTag(xb + 5, yF + 5, BC) + downArrow(xb + CW / 2, yF + FH + 7, 19, INK);
  svg += stacked(xb, TC, `猫 ${CB.n} 的头`, 'cat');

  // 图例与一句说明
  {
    const ly = yE + EH + 40;
    let lx = ML;
    let g = ln(ML, ly - 20, W - MR, ly - 20, INK, 0.6);
    const leg = (sym, label, w) => {
      g += sym(lx) + text(lx + 24, ly + 4, label, { size: 10.5, col: '#444' });
      lx += w;
    };
    leg((x0) => `<rect x="${x0 + 3}" y="${ly - 5}" width="10" height="10" fill="${INK}"/>`, '摄像头', 76);
    leg((x0) => ln(x0, ly, x0 + 18, ly, INK, 1.3), '这台看这个点的视线', 150);
    leg((x0) => dot(x0 + 8, ly, 3.6, '#fff', INK, 1.1), '只凭这一台，点可能在的位置', 196);
    leg((x0) => dot(x0 + 8, ly, 4.6, ACC) + ring(x0 + 8, ly, 8.5), '几条视线交在的那一点', 166);
    leg((x0) => ln(x0 - 2, ly, x0 + 12, ly, INK, 1, '4 3') + cross(x0 + 15, ly, 4, INK), '被挡住的视线', 116);
    leg((x0) => ring(x0 + 8, ly, 6, '2.5 2.5'), '这台的画面里看不见它', 0);
    svg += g;
    svg += text(ML, ly + 30, `${BC + 1} 号看猫的头，中间隔着人。视线按人和猫此刻的真实位置画，没有加检测误差（示意）；真算时每条线偏零点几度，几条线差几厘米交不到一处，取离它们都最近的那一点。`, { size: 10.5, col: MUTE });
  }
  svg += `</svg>`;

  writeFileSync(join(OUT, 'principle-rays.svg'), svg);
  try {
    await svgToPng(svg, W, Math.ceil(H), join(OUT, 'principle-rays.png'));
  } catch (e) {
    console.log('（没有 playwright，只出 SVG）', e.message);
  }
  const deg = (v) => +((v * 180) / Math.PI).toFixed(1);
  console.log({
    t: +run.t.toFixed(2),
    person: { head: [TP.p.x, TP.p.y, TP.p.z].map((v) => +v.toFixed(3)), bearing: TP.rays.map((r) => deg(Math.atan2(r.d.y, r.d.x))) },
    cat: { head: [TC.p.x, TC.p.y, TC.p.z].map((v) => +v.toFixed(3)), unit: CR.unit + 1, blockedCam: BC + 1, hit: [lost[0].hit.x, lost[0].hit.y, lost[0].hit.z].map((v) => +v.toFixed(3)) },
    size: [W, Math.ceil(H)],
  });
  if (WEB) {
    // 案例页那张可点的图：四幅画面是画好的片段（颜色换成页面的变量），视线、交点、被挡在哪是数，由页面自己画
    const FW = 200;
    const k2 = makeKit({ L, cams, furn, deployed, topOf, V, AR }); // 另起一份，画面里裁切框的编号从 0 数
    const r3 = (v) => +v.toFixed(3);
    const P = (q) => [r3(q.x), r3(q.y), r3(q.z)];
    const frames = cams.map((_, ci) => {
      const im = k2.image(ci, 0, 0, FW);
      let s = im.s;
      for (const b of [CB, PB]) s += k2.imageBody(im, ci, b, { col: INK, sw: 1.1, dot: 1.5 });
      return toWeb(s + im.frame, 'sr-');
    });
    const inFrame = (ci, q) => {
      const c = V.camProject(cams[ci], q);
      return [+(((c.u + 1) / 2) * FW).toFixed(1), +(((1 - c.v) / 2) * (FW / AR)).toFixed(1)];
    };
    const out = (t, key) => ({
      p: P(t.p),
      name: placed[key].name,
      rays: t.rays.map((r) => ({ end: P(r.end), seen: r.seen, ...(r.hit ? { hit: P(r.hit) } : {}), at: inFrame(r.ci, t.p), maybe: maybe(r).map(P) })),
      skel: (t.b.kind === 'person' ? V.PERSON_LINKS : V.CAT_LINKS).map(([a, c]) => [r3(t.b.truth[a].x), r3(t.b.truth[a].z), r3(t.b.truth[c].x), r3(t.b.truth[c].z)]),
    });
    const data = {
      no: CASE.no,
      t: +run.t.toFixed(2),
      room: r3(L.roomM),
      ceil: CEIL,
      fw: FW,
      fh: +(FW / AR).toFixed(2),
      cams: cams.map((c) => P(c)),
      units: deployed.map((u) => ({ x: r3(u.x), y: r3(u.y), r: r3(L.platR), top: r3(topOf(u.i)) })),
      blocked: BC,
      person: out(TP, 'person'),
      cat: out(TC, 'cat'),
      frames,
    };
    const file = join(root, 'src/lib/site/figs/sight-rays.json');
    writeFileSync(file, JSON.stringify(data, null, 1) + '\n');
    console.log(`→ ${file}`);
  }
  console.log(`→ ${OUT}`);
} finally {
  await server.close();
}
