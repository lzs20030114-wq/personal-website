// 项目二 · 四幅画面怎么变成房间里的一个位置：三步连起来的一张图（2026-12-14，作者把原理问清以后「原理是比较清晰的，可以直接出图了」）。
// 作者在对话里确认过的三步，就是六步里的第 02–04 步，一格一步，从左到右：
//   01 检测：每幅画面各自找出带名字的点（人 15 个、猫 7 个）→
//   02 配对：同名的点在两幅画面里对上，并且落在另一台的那条视线上 →
//   03 求位置：每幅画面给一条视线，几条视线交在一点；身上每个点都这样求。
// 与另外三张的分工：principle.png 是六步的全图；principle-plain.png 只讲「求位置」为什么成立（一条线 → 两条线 → 四条线）；
// principle-overlay.png 是同一步的另一种画法（铺到同一个高度）；这一张把求位置之前的两步画出来，三步连成一条。
// 画的是九张里第 05 张那一刻（特写「站立注视」，sense-vignette 的 CAMERA_CASES / runCase），摄像头、投影、遮挡、解算与那几张同一套，
// 画法在 draw-kit.mjs，人和猫的图标取决定性瞬间的 draw.mjs。
// 画法照出图原则：只画平面的图，黑白为主，项目二的紫只给跟着看的那个点（人的头）和它的视线。
//
// 图上要说明的：
//   - 01、02 画的是这两步要做的事。站上的模型把这两步当成已知：看得见的点都认得出（位置偏约 5 像素），哪个点是谁的也知道，
//     没有模拟认错和配错。画面里的点画在真实位置上，没有另加检测误差。
//   - 03 的骨架、读出的姿势和所在的面是观测器那一刻解出来的（与 facts.json 的第 05 张同一组数）。
//   - 放大的画面只是把同一幅画面放大，没有另算。
//
// 用法：node scripts/cohabit-sense/principle-chain.mjs [输出目录=项目二_感知层]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACC, FAINT, FONT, INK, MONO, MUTE, PAPER, arrowHead, dot, downArrow, esc, f1, ln, makeGlyphAt, makeKit, openSpace, svgToPng, text } from './draw-kit.mjs';
import { makeDraw } from '../moments/draw.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [OUT = join(root, '项目二_感知层')] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });

const { server, S, V } = await openSpace(root);
try {
  const X = await server.ssrLoadModule('/src/lib/space/sense-vignette.ts');
  const AR = Math.tan(S.CAM.HFOV / 2) / Math.tan(S.CAM.VFOV / 2);
  const DOWN = '#efebe3';
  const LIGHT = '#b9b2a6';
  const MD = makeDraw({ INK, MID: MUTE, PALE: FAINT, TONE: DOWN, DIM: LIGHT, PAPER: '#fff', DOWN });
  const glyphAt = makeGlyphAt(MD);
  const n2 = (v) => v.toFixed(2);

  // ── 那一刻 ──
  const CASE = X.CAMERA_CASES.find((k) => k.no === '05');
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
  const PR = judge.people[0];
  const CR = judge.cats[0];
  const HEAD = V.PERSON_KP.indexOf('head');
  const head = PB.truth[HEAD];
  const seeing = PB.seen.by[HEAD];
  if (seeing.length < 4) throw new Error(`这一刻头只被 ${seeing.length} 台看见，这张图要四台都看见`);
  const at = (o, d, t) => ({ x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t });

  // 两台：第一台取离头最近的，第二台取对面那面墙上、和它夹角最接近 90° 的（与 principle-plain.mjs 同一种取法）
  const rays = seeing.map((ci) => kit.sight(ci, head));
  const A = [...rays].sort((p, q) => p.D - q.D)[0];
  const angTo = (r) => Math.acos(Math.max(-1, Math.min(1, A.d.x * r.d.x + A.d.y * r.d.y + A.d.z * r.d.z)));
  const across = rays.filter((r) => Math.sign(r.o.x) !== Math.sign(A.o.x));
  const B = (across.length ? across : rays.filter((r) => r !== A)).sort((p, q) => Math.abs(angTo(p) - Math.PI / 2) - Math.abs(angTo(q) - Math.PI / 2))[0];

  // ── 版式 ──
  const ML = 44;
  const MR = 40;
  const GAP = 58;
  const W1 = 400;
  const W2 = 548;
  const W3 = 320;
  const TOP = 92;
  const y0 = TOP + 40; // 上一行（整幅画面）的顶
  const HA = 238; // 上一行的高
  const yB = y0 + HA + 32; // 下一行（放大）的顶
  const HB = 330;
  const x1 = ML;
  const x2 = x1 + W1 + GAP;
  const x3 = x2 + W2 + GAP;
  const W = x3 + W3 + MR;
  const yEnd = yB + HB;
  const H = yEnd + 96;

  const headLine = (x, w, nn, name, sub) =>
    `<text x="${x}" y="${TOP + 18}" font-size="15" font-weight="600" fill="${INK}" ${FONT}><tspan ${MONO}>${nn}</tspan>  ${esc(name)}<tspan font-weight="400" font-size="12" fill="${MUTE}" dx="10">${esc(sub)}</tspan></text><line x1="${x}" y1="${TOP + 26}" x2="${x + w}" y2="${TOP + 26}" stroke="${INK}" stroke-width="0.8"/>`;
  const gapArrow = (x, y) => ln(x + 14, y, x + GAP - 20, y, INK, 1) + arrowHead(x + GAP - 13, y, 0, INK, 7);

  // ── 一幅画面里的一个点（单位画面里的坐标：宽 = 1）──
  const unit = (ci, p) => {
    const q = V.camProject(cams[ci], p);
    return { x: (q.u + 1) / 2, y: (1 - q.v) / 2 / AR };
  };
  let cropN = 0;
  /**
   * 放大的画面：把第 ci 台的画面放大，让 pts 这些点落在 (x, y, w, h) 的窗口里（四边留 pad）。
   * 返回 im（同一套投影，接着画用）、open / close（包住要裁在窗口里的内容）、frame（窗口的框）、
   * mark(fx, fy, fw)（这个窗口在一幅宽 fw 的整幅画面上是哪一块）。
   */
  const crop = (ci, x, y, w, h, pts, pad = {}) => {
    const us = pts.map((p) => unit(ci, p));
    const ux0 = Math.min(...us.map((q) => q.x));
    const ux1 = Math.max(...us.map((q) => q.x));
    const uy0 = Math.min(...us.map((q) => q.y));
    const uy1 = Math.max(...us.map((q) => q.y));
    const pl = pad.l ?? 30;
    const pr = pad.r ?? 30;
    const pt = pad.t ?? 26;
    const pb = pad.b ?? 26;
    const wf = Math.min((w - pl - pr) / Math.max(1e-6, ux1 - ux0), (h - pt - pb) / Math.max(1e-6, uy1 - uy0), pad.max ?? Infinity);
    let fx = x + pl + (w - pl - pr) / 2 - ((ux0 + ux1) / 2) * wf;
    let fy = y + pt + (h - pt - pb) / 2 - ((uy0 + uy1) / 2) * wf;
    fx = Math.min(x, Math.max(x + w - wf, fx));
    fy = Math.min(y, Math.max(y + h - wf / AR, fy));
    const im = kit.image(ci, fx, fy, wf);
    const id = `crop${cropN++}`;
    return {
      im,
      wf,
      open: `<clipPath id="${id}"><rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}"/></clipPath><g clip-path="url(#${id})">`,
      close: `</g>`,
      frame: `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="none" stroke="${INK}" stroke-width="1"/>`,
      mark: (mx, my, mw) => `<rect x="${f1(mx + ((x - fx) / wf) * mw)}" y="${f1(my + ((y - fy) / wf) * mw)}" width="${f1((w / wf) * mw)}" height="${f1((h / wf) * mw)}" fill="none" stroke="${INK}" stroke-width="0.8" stroke-dasharray="3 2"/>`,
    };
  };
  const sees = (b, k, ci) => b.seen.by[k].includes(ci);
  const kpP = (name) => V.PERSON_KP.indexOf(name);
  const kpC = (name) => V.CAT_KP.indexOf(name);

  // 整幅画面：身体 + 头上一个圈
  const frame = (ci, x, y, w, o = {}) => {
    const im = kit.image(ci, x, y, w);
    let s = im.s;
    if (o.line) s += `<g clip-path="url(#${im.id})">${im.seg(at(o.line.o, o.line.d, 0.25), o.line.end, ACC, o.lineW ?? 1.1)}</g>`;
    for (const b of [CB, PB]) s += kit.imageBody(im, ci, b, { sw: o.sw ?? 1, dot: o.dot ?? 1.2 });
    if (o.ring !== false) {
      const q = im.px(head);
      s += dot(q.x, q.y, o.ringR ?? 5.5, 'none', ACC, 1.5);
    }
    s += im.frame + kit.camTag(x + 5, y + 5, ci, false);
    return { s, im };
  };

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${f1(H)}" viewBox="0 0 ${W} ${f1(H)}"><rect width="${W}" height="${f1(H)}" fill="${PAPER}"/>`;
  svg += text(ML, 44, '四幅画面怎么变成房间里的一个位置', { size: 21, weight: 600 });
  svg += text(ML, 66, `画的是特写「站立注视」第 ${run.t.toFixed(1)} s（九张的第 05 张）：人 1 站着，猫 1 在第 ${CR.unit + 1} 台上。紫色 = 跟着看的那个点（人的头）和看它的视线。`, { size: 11.5, col: MUTE });

  // ════ 01 检测：每幅画面各自找出带名字的点 ════
  const facts = {};
  {
    const x = x1;
    svg += headLine(x, W1, '01', '检测', '每幅画面各自找出带名字的点');
    // 下一行：第一台的画面放大，人和猫都在窗口里；右边留一列写点的名字，左下角另放大一次猫
    const NAMEW = 64;
    const zc = crop(A.ci, x, yB, W1, HB, [...PB.truth, ...CB.truth], { l: 34, r: NAMEW + 44, t: 30, b: 30 });
    // 上一行：四幅画面
    const g = 8;
    const w = (W1 - g) / 2;
    const h = w / AR;
    const ys = y0 + (HA - (2 * h + g)) / 2;
    let markAt = null;
    cams.forEach((_, ci) => {
      const fx = x + (ci % 2) * (w + g);
      const fy = ys + Math.floor(ci / 2) * (h + g);
      const fr = frame(ci, fx, fy, w, { ring: false });
      svg += fr.s;
      if (ci === A.ci) {
        svg += zc.mark(fx, fy, w);
        markAt = { fx, fy };
      }
    });
    svg += downArrow(x + W1 / 2, y0 + HA + 7, 20, INK);
    // 放大的画面
    let s = `<rect x="${x}" y="${yB}" width="${W1}" height="${HB}" fill="#fff"/>` + zc.open + zc.im.s;
    s += kit.imageBody(zc.im, A.ci, CB, { sw: 1.5, dot: 2.6 }) + kit.imageBody(zc.im, A.ci, PB, { sw: 1.6, dot: 3 });
    s += zc.close;
    // 人：右边一列名字，各引一条细线到点上
    const q = PB.truth.map((p) => zc.im.px(p));
    const pick = (a, b) => {
      const cand = [a, b].filter((k) => k >= 0 && sees(PB, k, A.ci));
      if (!cand.length) return -1;
      return cand.sort((m, n) => q[n].x - q[m].x)[0]; // 两个里取画面上靠右的那个
    };
    const names = [
      ['头', pick(kpP('head'), -1)],
      ['颈', pick(kpP('neck'), -1)],
      ['肩', pick(kpP('shL'), kpP('shR'))],
      ['肘', pick(kpP('elL'), kpP('elR'))],
      ['腕', pick(kpP('wrL'), kpP('wrR'))],
      ['胯', pick(kpP('hipL'), kpP('hipR'))],
      ['膝', pick(kpP('knL'), kpP('knR'))],
      ['踝', pick(kpP('anL'), kpP('anR'))],
    ].filter(([, k]) => k >= 0);
    names.sort((m, n) => q[m[1]].y - q[n[1]].y);
    const bodyR = Math.max(...q.map((p) => p.x));
    const nx = Math.min(x + W1 - NAMEW, bodyR + 46);
    const ysp = 19;
    const yMid = (q[names[0][1]].y + q[names[names.length - 1][1]].y) / 2;
    const yTop = Math.max(yB + 22, Math.min(yB + HB - 14 - (names.length - 1) * ysp, yMid - ((names.length - 1) * ysp) / 2));
    names.forEach(([nm, k], i) => {
      const ly = yTop + i * ysp;
      const isHead = k === HEAD;
      s += ln(q[k].x + 4, q[k].y, nx - 5, ly - 4, isHead ? ACC : MUTE, 0.6);
      s += text(nx, ly, nm, { size: 12, col: isHead ? ACC : INK, weight: isHead ? 600 : undefined, halo: true });
    });
    s += dot(q[HEAD].x, q[HEAD].y, 9, 'none', ACC, 1.6);
    s += text(x + W1 - 10, yTop - 24, `人 ${PB.n} · ${V.PERSON_KP.length} 个点`, { size: 10.5, col: MUTE, anchor: 'end', halo: true });
    // 猫：窗口里一个虚线框，左下角再放大一次
    const cq = CB.truth.map((p) => zc.im.px(p));
    const cb = { x1: Math.min(...cq.map((p) => p.x)) - 7, x2: Math.max(...cq.map((p) => p.x)) + 7, y1: Math.min(...cq.map((p) => p.y)) - 7, y2: Math.max(...cq.map((p) => p.y)) + 7 };
    s += `<rect x="${f1(cb.x1)}" y="${f1(cb.y1)}" width="${f1(cb.x2 - cb.x1)}" height="${f1(cb.y2 - cb.y1)}" fill="none" stroke="${INK}" stroke-width="0.7" stroke-dasharray="3 2"/>`;
    const IW = 168;
    const IH = 124;
    // 放在离猫和人都远的那个角（左上或左下）
    const corners = [
      { ix: x + 10, iy: yB + HB - IH - 10 },
      { ix: x + 10, iy: yB + 10 },
    ];
    const clearOf = (c) => {
      const r = { x1: c.ix, x2: c.ix + IW, y1: c.iy, y2: c.iy + IH };
      const d = (p) => Math.max(r.x1 - p.x, 0, p.x - r.x2) + Math.max(r.y1 - p.y, 0, p.y - r.y2);
      return Math.min(...[...q, ...cq].map(d));
    };
    const ins = corners.sort((m, n) => clearOf(n) - clearOf(m))[0];
    const ic = crop(A.ci, ins.ix, ins.iy, IW, IH, CB.truth, { l: 34, r: 40, t: 26, b: 28, max: zc.wf * 3.2 });
    // 虚线框到小窗的引线
    const icx = ins.ix + IW / 2;
    const icy = ins.iy + IH / 2;
    const bcx = (cb.x1 + cb.x2) / 2;
    const bcy = (cb.y1 + cb.y2) / 2;
    const from = { x: bcx, y: bcy < icy ? cb.y2 : cb.y1 };
    const to = { x: Math.max(ins.ix + 12, Math.min(ins.ix + IW - 12, bcx)), y: bcy < icy ? ins.iy : ins.iy + IH };
    s += ln(from.x, from.y, to.x, to.y, INK, 0.6, '2 2.5');
    s += `<rect x="${f1(ins.ix)}" y="${f1(ins.iy)}" width="${IW}" height="${IH}" fill="#fff"/>` + ic.open + ic.im.s + kit.imageBody(ic.im, A.ci, CB, { sw: 1.6, dot: 3 }) + ic.close + ic.frame;
    const iq = CB.truth.map((p) => ic.im.px(p));
    const cm = { x: iq.reduce((a, p) => a + p.x, 0) / iq.length, y: iq.reduce((a, p) => a + p.y, 0) / iq.length };
    const catNames = [
      ['头', kpC('head')],
      ['背', kpC('back')],
      ['臀', kpC('rump')],
      ['尾', kpC('tailTip')],
      ['脚', kpC('feet')],
    ].filter(([, k]) => k >= 0 && sees(CB, k, A.ci));
    const placed = [];
    const mids = V.CAT_LINKS.map(([a, b]) => ({ x: (iq[a].x + iq[b].x) / 2, y: (iq[a].y + iq[b].y) / 2 }));
    for (const [nm, k] of catNames) {
      const rad = Math.atan2(iq[k].y - cm.y, iq[k].x - cm.x);
      let best = null;
      for (let i = 0; i < 16; i++) {
        const a = rad + (i * Math.PI) / 8;
        const c = { x: iq[k].x + Math.cos(a) * 16, y: iq[k].y + Math.sin(a) * 16 };
        if (c.x < ins.ix + 10 || c.x > ins.ix + IW - 10 || c.y < ins.iy + 24 || c.y > ins.iy + IH - 9) continue;
        const near = Math.min(...iq.filter((_, j) => j !== k).map((p) => Math.hypot(p.x - c.x, p.y - c.y)), ...mids.map((p) => Math.hypot(p.x - c.x, p.y - c.y)), ...placed.map((p) => Math.hypot(p.x - c.x, p.y - c.y) - 5));
        const score = near - (Math.min(i, 16 - i) * 0.6); // 同样远时取朝外的那个方向
        if (!best || score > best.score) best = { ...c, score };
      }
      if (!best) continue;
      placed.push(best);
      s += text(best.x, best.y + 4, nm, { size: 11.5, anchor: 'middle', halo: true });
    }
    s += text(ins.ix + 7, ins.iy + 15, `猫 ${CB.n}`, { size: 10.5, col: MUTE, halo: true }) + text(ins.ix + 35, ins.iy + 15, `${V.CAT_KP.length} 个点`, { size: 10.5, col: MUTE, halo: true });
    s += zc.frame + (ins.iy > yB + HB / 2 ? kit.camTag(x + 5, yB + 5, A.ci, false) : kit.camTag(x + W1 - 20, yB + 5, A.ci, false));
    svg += s;
    svg += gapArrow(x + W1, yB + HB / 2);
    facts.zoom01 = +(zc.wf / w).toFixed(2);
    facts.catInset = +(ic.wf / w).toFixed(2);
    void markAt;
  }

  // ════ 02 配对：同名的点在两幅画面里对上 ════
  {
    const x = x2;
    svg += headLine(x, W2, '02', '配对', '同名的点对上，而且落在另一台的那条视线上');
    // 下一行：两台的画面各放大一次（只框住人），同名的点连起来
    const g = 28;
    const cw = (W2 - g) / 2;
    const za = crop(A.ci, x, yB, cw, HB, PB.truth, { l: 44, r: 44, t: 46, b: 40 });
    const zb = crop(B.ci, x + cw + g, yB, cw, HB, PB.truth, { l: 44, r: 44, t: 46, b: 40 });
    // 上一行：第一台的小画面 → 平面上的那条视线 → 第二台的画面里是一条线
    const sw = 128;
    const sh = sw / AR;
    const bw = HA * AR > W2 - sw - 40 ? W2 - sw - 40 : HA * AR;
    const bh = bw / AR;
    const bx = x + W2 - bw;
    const by = y0 + (HA - bh) / 2;
    const mp = Math.min(sw, HA - sh - 26 - 14);
    const sx = x;
    const sy = y0 + (HA - (sh + 26 + mp + 14)) / 2;
    const fa = frame(A.ci, sx, sy, sw, { ringR: 4.2, sw: 0.8, dot: 0.9 });
    svg += fa.s;
    svg += downArrow(sx + sw / 2, sy + sh + 4, 18, INK);
    const pl = kit.plan(sx + (sw - mp) / 2, sy + sh + 26, mp, { bare: true, thin: true, camR: 3.5, cams: [A.ci, B.ci] });
    svg += pl.svg + ln(pl.X(A.o.x), pl.Y(A.o.y), pl.X(A.end.x), pl.Y(A.end.y), ACC, 1.1) + dot(pl.X(head.x), pl.Y(head.y), 3, ACC);
    for (const r of [A, B]) svg += text(pl.X(r.o.x), pl.Y(r.o.y) + (r.o.y < 0 ? -8 : 15), String(r.ci + 1), { size: 9.5, mono: true, anchor: 'middle' });
    svg += ln(sx + sw + 8, by + bh / 2, bx - 14, by + bh / 2, INK, 1) + arrowHead(bx - 7, by + bh / 2, 0, INK, 7);
    const fb = frame(B.ci, bx, by, bw, { line: A, ringR: 8, sw: 1.3, dot: 1.8 });
    svg += fb.s + zb.mark(bx, by, bw);
    svg += za.mark(sx, sy, sw);
    svg += downArrow(x + W2 / 2, y0 + HA + 7, 20, INK);
    // 放大的两幅
    let s = '';
    for (const [z, r, cx] of [
      [za, A, x],
      [zb, B, x + cw + g],
    ]) {
      s += `<rect x="${f1(cx)}" y="${yB}" width="${f1(cw)}" height="${HB}" fill="#fff"/>` + z.open + z.im.s;
      if (r === B) s += `<g clip-path="url(#${z.im.id})">${z.im.seg(at(A.o, A.d, 0.25), A.end, ACC, 1.1)}</g>`;
      s += kit.imageBody(z.im, r.ci, CB, { sw: 1.2, dot: 2.2, mute: true }) + kit.imageBody(z.im, r.ci, PB, { sw: 1.6, dot: 3 });
      s += z.close;
    }
    // 同名的点连线：两台都看见的才连
    const qa = PB.truth.map((p) => za.im.px(p));
    const qb = PB.truth.map((p) => zb.im.px(p));
    let linked = 0;
    let links = '';
    PB.truth.forEach((_, k) => {
      if (k === HEAD || !sees(PB, k, A.ci) || !sees(PB, k, B.ci)) return;
      links += ln(qa[k].x, qa[k].y, qb[k].x, qb[k].y, MUTE, 0.6, '', 0.75);
      linked++;
    });
    s += links;
    // 头：紫
    const mx = x + cw + g / 2;
    const tHead = (mx - qa[HEAD].x) / (qb[HEAD].x - qa[HEAD].x);
    const my = qa[HEAD].y + (qb[HEAD].y - qa[HEAD].y) * tHead;
    s += ln(qa[HEAD].x, qa[HEAD].y, qb[HEAD].x, qb[HEAD].y, ACC, 1.4);
    s += dot(qa[HEAD].x, qa[HEAD].y, 9, 'none', ACC, 1.6) + dot(qb[HEAD].x, qb[HEAD].y, 9, 'none', ACC, 1.6);
    s += dot(mx, my, 8.5, '#fff', ACC, 1.2) + text(mx, my + 4.2, '=', { size: 12, anchor: 'middle', mono: true, col: ACC });
    s += text(qa[HEAD].x, qa[HEAD].y - 15, '头', { size: 12, anchor: 'middle', col: ACC, weight: 600, halo: true });
    s += text(qb[HEAD].x, qb[HEAD].y - 15, '头', { size: 12, anchor: 'middle', col: ACC, weight: 600, halo: true });
    s += za.frame + zb.frame + kit.camTag(x + 5, yB + 5, A.ci, false) + kit.camTag(x + cw + g + 5, yB + 5, B.ci, false);
    svg += s;
    svg += gapArrow(x + W2, yB + HB / 2);
    facts.first = A.ci + 1;
    facts.second = B.ci + 1;
    facts.linked = linked + 1;
    facts.angleDeg = +((angTo(B) * 180) / Math.PI).toFixed(1);
  }

  // ════ 03 求位置：每幅画面一条视线，交在一点 ════
  {
    const x = x3;
    svg += headLine(x, W3, '03', '求位置', '每幅画面一条视线，交在一点');
    const PS = W3;
    const pl = kit.plan(x, y0, PS, { camNo: true, camR: 5, cams: seeing });
    let s = pl.svg;
    for (const r of rays) s += ln(pl.X(r.o.x), pl.Y(r.o.y), pl.X(head.x), pl.Y(head.y), ACC, 1);
    // 身上别的点：解出来的位置
    const ok = (b, k) => b.fix[k] !== 'none';
    for (const b of [PB, CB])
      b.est.forEach((p, k) => {
        if (ok(b, k) && !(b === PB && k === HEAD)) s += dot(pl.X(p.x), pl.Y(p.y), 1.7, INK);
      });
    s += dot(pl.X(head.x), pl.Y(head.y), 4.8, ACC);
    const yE = y0 + PS + 14;
    const el = kit.elev(x, yE, PS, seeing, { halo: true });
    s += el.s;
    for (const r of rays) s += ln(el.EX(r.o.x), el.EZ(r.o.z), el.EX(head.x), el.EZ(head.z), ACC, 1);
    for (const [b, links] of [
      [PB, V.PERSON_LINKS],
      [CB, V.CAT_LINKS],
    ]) {
      for (const [p, q] of links) if (ok(b, p) && ok(b, q)) s += ln(el.EX(b.est[p].x), el.EZ(b.est[p].z), el.EX(b.est[q].x), el.EZ(b.est[q].z), INK, 1);
      b.est.forEach((p, k) => {
        if (ok(b, k) && !(b === PB && k === HEAD)) s += dot(el.EX(p.x), el.EZ(p.z), 1.7, INK);
      });
    }
    s += dot(el.EX(head.x), el.EZ(head.z), 4.8, ACC);
    // 头的高度
    const side = head.x > 0 ? -1 : 1;
    const dx = el.EX(head.x) + side * 30;
    s += ln(dx, el.EZ(0), dx, el.EZ(head.z), INK, 0.7) + ln(dx - 3, el.EZ(head.z), dx + 3, el.EZ(head.z), INK, 0.7) + ln(el.EX(head.x) + side * 7, el.EZ(head.z), dx, el.EZ(head.z), INK, 0.5, '2 2');
    s += text(dx + side * 5, (el.EZ(0) + el.EZ(head.z)) / 2 + 4, `${n2(head.z)} m`, { size: 10.5, mono: true, anchor: side > 0 ? 'start' : 'end', halo: true });
    // 平面与立面对位的那条线
    s += ln(pl.X(head.x), pl.Y(head.y) + 6, el.EX(head.x), el.EZ(head.z) - 6, ACC, 0.5, '1.5 3');
    svg += s;
    // 读出来的
    s = text(x + PS, yE + el.EH + 15, '黑点 = 身上别的点，同样求出来', { size: 10.5, col: MUTE, anchor: 'end' });
    svg += s;
    const ry = yE + el.EH + 26;
    const gl = PR.posture === 'sit' ? 'sit' : PR.posture === 'walk' ? 'walk' : 'stand';
    const POST = { walk: '走', stand: '站', sit: '坐' };
    let r = ln(x, ry + 2, x + PS, ry + 2, FAINT, 0.7);
    const rb = Math.min(yEnd, ry + 62);
    const rm = (ry + 2 + rb) / 2;
    r += glyphAt(gl, x + 16, rm, 30, INK) + text(x + 36, rm - 3, `人 ${PB.n}`, { size: 12, weight: 600 }) + text(x + 36, rm + 14, POST[PR.posture] ?? '看不清', { size: 12 });
    r += glyphAt('cat', x + PS / 2 + 14, rm, 23, INK) + text(x + PS / 2 + 32, rm - 3, `猫 ${CB.n}`, { size: 12, weight: 600 }) + text(x + PS / 2 + 32, rm + 14, CR.place === 'unit' ? `在第 ${CR.unit + 1} 台上` : CR.place === 'floor' ? '在地面' : '在家具上', { size: 12 });
    svg += r;
    facts.headZ = +head.z.toFixed(3);
    facts.posture = PR.posture;
    facts.catPlace = CR.place;
    facts.catUnit = CR.unit + 1;
  }

  // ── 图例与一句说明 ──
  {
    const ly = yEnd + 40;
    let lx = ML;
    const item = (draw, label, w) => {
      const s = draw(lx, ly) + text(lx + 28, ly + 4, label, { size: 10.5, col: MUTE });
      lx += w;
      return s;
    };
    svg += item((x, y) => dot(x + 10, y, 3, INK), '这台看见的点', 116);
    svg += item((x, y) => dot(x + 10, y, 3, '#fff', INK, 0.8), '在画面里、被挡住的点', 162);
    svg += item((x, y) => `<rect x="${x + 2}" y="${y - 6}" width="18" height="12" fill="none" stroke="${INK}" stroke-width="0.8" stroke-dasharray="3 2"/>`, '放大的那一块', 118);
    svg += item((x, y) => ln(x, y, x + 22, y, MUTE, 0.8), '同名的点', 92);
    svg += item((x, y) => dot(x + 10, y, 6, 'none', ACC, 1.5), '跟着看的那个点', 128);
    svg += item((x, y) => ln(x, y, x + 22, y, ACC, 1.2), '看它的视线', 104);
    svg += item((x, y) => dot(x + 10, y, 4.6, ACC), '解出的位置', 104);
    svg += item((x, y) => `<rect x="${x + 5}" y="${y - 5}" width="10" height="10" fill="${INK}"/>`, '摄像头', 80);
    svg += text(ML, ly + 30, '01、02 画的是这两步要做的事（示意）：站上的模型把它们当成已知，看得见的点都认得出，哪个点是谁的也知道。03 是真算的。', { size: 10.5, col: MUTE });
  }
  svg += `</svg>`;

  writeFileSync(join(OUT, 'principle-chain.svg'), svg);
  await svgToPng(svg, W, Math.ceil(H), join(OUT, 'principle-chain.png'));
  console.log(JSON.stringify({ t: +run.t.toFixed(2), ...facts, size: [W, Math.ceil(H)] }, null, 1));
} finally {
  await server.close();
}
