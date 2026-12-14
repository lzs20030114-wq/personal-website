// 项目二 · 四台摄像头怎么定出人和猫的位置：四格的直白图解（2026-12-14，作者看过九张后「我想再确认一下是什么原理……
// 能不能用一种比较直白的方式，或者是图像图解的方式把这个原理解释出来」）。
// 四格从左到右，一格只讲一步：
//   01 一幅画面只知道这个点在哪条线上 → 02 第二幅画面给第二条线，两条线交在一点 →
//   03 四幅画面互相校对（线交不拢，取离每条线都最近的点）→ 04 身上每个点都这样求，从高度读出姿势和所在的面。
// 每格上面是摄像头的画面，中间是平面，下面是正立面，上下对位。
// 画的是九张里第 05 张那一刻（特写「站立注视」，sense-vignette 的 CAMERA_CASES / runCase），摄像头、投影、遮挡、解算
// 与 principle-draft.mjs / rule-camera-sheets.mjs 同一套，画法在 draw-kit.mjs，人和猫的图标取决定性瞬间的 draw.mjs。
// 六步的完整图解仍是 principle-draft.mjs（principle.png）；这一张只讲其中「求位置」这一步为什么成立。
// 画法照出图原则：只画平面的图，黑白为主，项目二的紫只给正在求的那个点和它的视线。
//
// 图上两处要说明的：
//   - 画面里的关键点画在真实位置上（没有另加检测误差）；第 03 格放大镜里的四条线是按站上同一档检测误差（SOLVE.rayAng，约 5 像素）
//     用本脚本自己的随机数抽的一次，「中位差」是同一档误差抽 4000 次的中位数，都不是观测器那一刻的那一次。
//   - 第 04 格的骨架、胯高、背高是观测器那一刻解出来的（与 facts.json 的第 05 张同一组数）。
//
// 用法：node scripts/cohabit-sense/principle-plain.mjs [输出目录=项目二_感知层]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACC, CEIL, FAINT, FONT, INK, MONO, MUTE, PAPER, arrowHead, downArrow, esc, f1, makeGlyphAt, makeKit, openSpace, svgToPng, text } from './draw-kit.mjs';
import { makeDraw } from '../moments/draw.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [OUT = join(root, '项目二_感知层')] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });

const { server, S, V, SV } = await openSpace(root);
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
  const half = L.roomM / 2;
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
  if (seeing.length < 4) throw new Error(`这一刻头只被 ${seeing.length} 台看见，四格图要四台都看见`);

  // ── 小工具 ──
  const ln = (x1, y1, x2, y2, col, sw, dash = '', op = 1) => `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${col}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''}${op < 1 ? ` opacity="${op}"` : ''}/>`;
  const dot = (x, y, r, fill, stroke = 'none', sw = 0, op = 1) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="${fill}"${stroke !== 'none' ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}${op < 1 ? ` opacity="${op}"` : ''}/>`;
  const sub3 = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
  const len3 = (a) => Math.hypot(a.x, a.y, a.z);
  const at = (o, d, t) => ({ x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t });
  /** 从一台摄像头看 p 的那条线：起点、方向、到 p 的距离、碰到地面或墙的那一点 */
  const sight = (ci, p) => {
    const o = { x: cams[ci].x, y: cams[ci].y, z: cams[ci].z };
    const D = len3(sub3(p, o));
    const d = { x: (p.x - o.x) / D, y: (p.y - o.y) / D, z: (p.z - o.z) / D };
    let tEnd = d.z < 0 ? o.z / -d.z : Infinity;
    for (const ax of ['x', 'y']) {
      if (Math.abs(d[ax]) < 1e-9) continue;
      const tw = ((d[ax] > 0 ? half : -half) - o[ax]) / d[ax];
      if (tw > 0) tEnd = Math.min(tEnd, tw);
    }
    return { ci, o, d, D, tEnd, end: at(o, d, tEnd) };
  };
  const rays = seeing.map((ci) => sight(ci, head));
  // 第一台取离头最近的（画面里人最大）；第二台取对面那面墙上、和它夹角最接近 90° 的（立面里两条线才分得开）
  const A = [...rays].sort((p, q) => p.D - q.D)[0];
  const angTo = (r) => Math.acos(Math.max(-1, Math.min(1, A.d.x * r.d.x + A.d.y * r.d.y + A.d.z * r.d.z)));
  const across = rays.filter((r) => Math.sign(r.o.x) !== Math.sign(A.o.x));
  const B = (across.length ? across : rays.filter((r) => r !== A)).sort((p, q) => Math.abs(angTo(p) - Math.PI / 2) - Math.abs(angTo(q) - Math.PI / 2))[0];
  // 第一条线上三个「可能的位置」，中间那个是真的
  const kFar = Math.min(1.45, (A.tEnd / A.D) * 0.93);
  const fracs = kFar >= 1.2 ? [0.55, 1, kFar] : [0.45, 0.72, 1];
  const cands = fracs.map((k) => ({ p: at(A.o, A.d, A.D * k), real: k === 1 }));

  // ── 误差：与观测器同一档（每条视线横竖各偏 N(0, rayAng)），本脚本自己的随机数 ──
  const mulberry = (a) => () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rng = mulberry(20261214);
  const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, rng()))) * Math.cos(2 * Math.PI * rng());
  const solveOnce = (cis) => {
    const rs = cis.map((ci) => SV.rayTo(cams[ci], head, gauss() * SV.SOLVE.rayAng, gauss() * SV.SOLVE.rayAng));
    return { rs, p: SV.triangulate(rs) };
  };
  const median = (cis, n = 4000) => {
    const e = [];
    for (let i = 0; i < n; i++) {
      const { p } = solveOnce(cis);
      if (p) e.push(len3(sub3(p, head)));
    }
    e.sort((a, b) => a - b);
    return e[e.length >> 1];
  };
  const one = solveOnce(seeing); // 放大镜里画的那一次
  const med2 = median([A.ci, B.ci]);
  const med4 = median(seeing);

  // ── 版式 ──
  const ML = 62;
  const MR = 36;
  const GAP = 50;
  const PS = 320;
  const sc = PS / L.roomM;
  const FH = PS / AR;
  const EH = CEIL * sc;
  const TOP = 92;
  const yF = TOP + 38;
  const yP = yF + FH + 30;
  const yE = yP + PS + 14;
  const xs = [0, 1, 2, 3].map((k) => ML + k * (PS + GAP));
  const W = xs[3] + PS + MR;
  const H = yE + EH + 80;

  const headLine = (x, nn, name) => `<text x="${x}" y="${TOP + 18}" font-size="15" font-weight="600" fill="${INK}" ${FONT}><tspan ${MONO}>${nn}</tspan>  ${esc(name)}</text><line x1="${x}" y1="${TOP + 26}" x2="${x + PS}" y2="${TOP + 26}" stroke="${INK}" stroke-width="0.8"/>`;
  const rowLabel = (y, h, s) => `<text transform="translate(${ML - 22} ${f1(y + h / 2)}) rotate(-90)" font-size="11" text-anchor="middle" fill="${MUTE}" ${FONT}>${esc(s)}</text>`;
  const under = (x, s) => text(x + PS, yE + EH + 16, s, { size: 10.5, anchor: 'end' });
  const gapArrow = (x, y) => ln(x + 12, y, x + GAP - 18, y, INK, 1) + arrowHead(x + GAP - 11, y, 0, INK, 7);

  // ── 摄像头的画面 ──
  const frame = (ci, x, y, w, o = {}) => {
    const im = kit.image(ci, x, y, w);
    let s = im.s;
    for (const b of [CB, PB]) s += kit.imageBody(im, ci, b, { col: o.accBodies ? ACC : INK, sw: o.sw ?? 1.4, dot: o.dot ?? 2 });
    let g = '';
    if (o.line) {
      // 另一台的那条线，在这幅画面里也是一条线
      g += im.seg(at(o.line.o, o.line.d, 0.25), o.line.end, ACC, 1);
    }
    s += `<g clip-path="url(#${im.id})">${g}</g>`;
    if (o.cands)
      for (const k of o.cands) {
        const q = im.px(k.p);
        if (!q.inside) continue;
        if (k.real) s += dot(q.x, q.y, 3.2, ACC);
        else s += dot(q.x, q.y, 3.6, '#fff', ACC, 1.2) + text(q.x + 7, q.y + 4, '?', { size: 11, mono: true, col: ACC, halo: true });
      }
    if (o.ring !== false) {
      const q = im.px(head);
      s += dot(q.x, q.y, o.ringR ?? 9, 'none', ACC, 1.6);
    }
    s += im.frame + kit.camTag(x + 5, y + 5, ci, false);
    return s;
  };

  // ── 平面 ──
  const plan = (x, y, active) => {
    const pl = kit.plan(x, y, PS, { camNo: true, camR: 5, cams: active });
    return pl;
  };
  const planRay = (pl, r, o = {}) => ln(pl.X(r.o.x), pl.Y(r.o.y), pl.X(o.stop ? head.x : r.end.x), pl.Y(o.stop ? head.y : r.end.y), ACC, o.sw ?? 1, o.dash ?? '', o.op ?? 1);
  const planCands = (pl, solved) => {
    let s = '';
    // 「?」写在线的同一侧
    const nl = Math.hypot(A.d.x, A.d.y) || 1;
    const clear = (sg) => Math.min(...cands.flatMap((k) => deployed.map((u) => Math.hypot(k.p.x + ((sg * -A.d.y) / nl) * 0.3 - u.x, k.p.y + ((sg * A.d.x) / nl) * 0.3 - u.y))), 9);
    const sg = clear(1) >= clear(-1) ? 1 : -1;
    const nx = (sg * -A.d.y) / nl;
    const ny = (sg * A.d.x) / nl;
    for (const k of cands) {
      const cx = pl.X(k.p.x);
      const cy = pl.Y(k.p.y);
      if (solved) {
        if (!k.real) s += dot(cx, cy, 4, '#fff', ACC, 1, 0.4);
        continue;
      }
      s += dot(cx, cy, 4.6, '#fff', ACC, 1.4) + text(cx + nx * 13, cy + ny * 13 + 4, '?', { size: 12, anchor: 'middle', mono: true, col: ACC, halo: true });
    }
    return s;
  };

  // ── 正立面（从 y 的负方向看，横轴与平面的横轴对位）──
  const elev = (x, y, active) => {
    const EX = (wx) => x + (wx + half) * sc;
    const EZ = (z) => y + EH - z * sc;
    let s = `<rect x="${x}" y="${f1(y)}" width="${PS}" height="${f1(EH)}" fill="#fff" stroke="${INK}" stroke-width="0.7"/>` + ln(x, y + EH, x + PS, y + EH, INK, 1.4);
    // 落下的台：台面一条线 + 芯
    for (const u of deployed) s += ln(EX(u.x - L.platR), EZ(topOf(u.i)), EX(u.x + L.platR), EZ(topOf(u.i)), LIGHT, 1.6) + ln(EX(u.x), EZ(topOf(u.i)), EX(u.x), EZ(CEIL), FAINT, 0.7);
    // 摄像头：同一面墙上的两台在立面里重合，编号并排写
    for (const side of [-1, 1]) {
      const here = cams.map((c, ci) => ({ c, ci })).filter((k) => Math.sign(k.c.x) === side);
      if (!here.length) continue;
      const on = here.filter((k) => active.includes(k.ci));
      const cx = EX(here[0].c.x);
      const cy = EZ(here[0].c.z);
      s += `<rect x="${f1(cx - 5)}" y="${f1(cy - 5)}" width="10" height="10" fill="${on.length ? INK : '#fff'}" stroke="${INK}" stroke-width="0.8"/>`;
      const lab = (on.length ? on : here).map((k) => k.ci + 1).join(' · ');
      const hgt = `${n2(here[0].c.z)} m`;
      s += text(cx + (side < 0 ? 11 : -11), cy + 3.5, side < 0 ? `${lab}   ${hgt}` : lab, { size: 9.5, mono: true, anchor: side < 0 ? 'start' : 'end', col: on.length ? INK : MUTE });
    }
    return { s, EX, EZ };
  };
  const elevRay = (el, r, o = {}) => ln(el.EX(r.o.x), el.EZ(r.o.z), el.EX(o.stop ? head.x : r.end.x), el.EZ(o.stop ? head.z : r.end.z), ACC, o.sw ?? 1, o.dash ?? '', o.op ?? 1);
  const elevCands = (el, solved) => {
    let s = '';
    for (const k of cands) {
      const cx = el.EX(k.p.x);
      const cy = el.EZ(k.p.z);
      if (solved) {
        if (!k.real) s += dot(cx, cy, 4, '#fff', ACC, 1, 0.4);
        continue;
      }
      s += dot(cx, cy, 4.6, '#fff', ACC, 1.4) + text(cx + 12, cy - 5, '?', { size: 12, anchor: 'middle', mono: true, col: ACC, halo: true });
    }
    return s;
  };
  /** 立面里的高度：从地面到这个点的一根尺寸线 */
  const heightDim = (el, p, label, side = 1) => {
    const x = el.EX(p.x) + side * 16;
    const y0 = el.EZ(0);
    const y1 = el.EZ(p.z);
    return ln(x, y0, x, y1, INK, 0.7) + ln(x - 3, y1, x + 3, y1, INK, 0.7) + ln(el.EX(p.x) + side * 6, y1, x, y1, INK, 0.5, '2 2') + text(x + side * 5, (y0 + y1) / 2 + 4, label, { size: 10.5, mono: true, anchor: side > 0 ? 'start' : 'end', halo: true });
  };
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${f1(H)}" viewBox="0 0 ${W} ${f1(H)}"><rect width="${W}" height="${f1(H)}" fill="${PAPER}"/>`;
  svg += text(ML, 44, '四台摄像头怎么定出一个点在房间里的位置', { size: 21, weight: 600 });
  svg += text(ML, 66, `画的是特写「站立注视」第 ${run.t.toFixed(1)} s（九张的第 05 张）：人 1 站着，猫 1 在第 ${CR.unit + 1} 台上。紫色 = 正在求的那个点（人的头）和看它的视线。`, { size: 11.5, col: MUTE });
  svg += rowLabel(yF, FH, '摄像头的画面') + rowLabel(yP, PS, '平面') + rowLabel(yE, EH, '正立面');

  // ════ 01 一幅画面：只知道在哪条线上 ════
  {
    const x = xs[0];
    svg += headLine(x, '01', '一幅画面：只知道在哪条线上');
    svg += frame(A.ci, x, yF, PS);
    svg += downArrow(x + PS / 2, yF + FH + 6, 19, INK);
    const pl = plan(x, yP, [A.ci]);
    svg += pl.svg + planRay(pl, A, { sw: 1.2 }) + planCands(pl, false);
    const el = elev(x, yE, [A.ci]);
    svg += el.s + elevRay(el, A, { sw: 1.2 }) + elevCands(el, false);
    svg += gapArrow(x + PS, yP + PS / 2);
  }

  // ════ 02 第二幅画面：两条线交在一点 ════
  {
    const x = xs[1];
    svg += headLine(x, '02', '第二幅画面：两条线交在一点');
    svg += frame(B.ci, x, yF, PS, { line: A, cands });
    svg += downArrow(x + PS / 2, yF + FH + 6, 19, INK);
    const pl = plan(x, yP, [A.ci, B.ci]);
    svg += pl.svg + planRay(pl, A) + planRay(pl, B, { sw: 1.2 }) + planCands(pl, true) + dot(pl.X(head.x), pl.Y(head.y), 4.8, ACC);
    const el = elev(x, yE, [A.ci, B.ci]);
    svg += el.s + elevRay(el, A) + elevRay(el, B, { sw: 1.2 }) + elevCands(el, true) + dot(el.EX(head.x), el.EZ(head.z), 4.8, ACC);
    svg += under(x, `两台看见：解出的点与真实位置中位差 ${(med2 * 100).toFixed(1)} cm`);
    svg += gapArrow(x + PS, yP + PS / 2);
  }

  // ════ 03 四幅画面：互相校对 ════
  {
    const x = xs[2];
    svg += headLine(x, '03', '四幅画面：线交不拢，取最近的点');
    const g = 8;
    const w = (PS - g) / 2;
    const h = w / AR;
    const y0 = yF + (FH - (2 * h + g)) / 2;
    seeing.forEach((ci, k) => {
      svg += frame(ci, x + (k % 2) * (w + g), y0 + Math.floor(k / 2) * (h + g), w, { sw: 0.9, dot: 1.1, ringR: 5.5 });
    });
    svg += downArrow(x + PS / 2, yF + FH + 6, 19, INK);
    const pl = plan(x, yP, seeing);
    let s = pl.svg;
    for (const r of rays) s += planRay(pl, r, { stop: true });
    s += dot(pl.X(head.x), pl.Y(head.y), 4.8, ACC);
    // 放大镜：过解出的那个高度的水平面上，四条线各自经过哪里
    const est = one.p;
    const cuts = one.rs.map((r) => {
      const t = (est.z - r.o.z) / r.d.z;
      const q = at(r.o, r.d, t);
      const hl = Math.hypot(r.d.x, r.d.y) || 1;
      return { q, dx: r.d.x / hl, dy: r.d.y / hl };
    });
    const reach = Math.max(0.03, ...cuts.map((k) => Math.hypot(k.q.x - est.x, k.q.y - est.y)), Math.hypot(head.x - est.x, head.y - est.y));
    const span = Math.ceil((reach * 1.7) / 0.02) * 0.02; // 放大镜的半径代表多少米
    const R = 50;
    const mz = R / span;
    // 放在离头最远的那条边的中点内侧
    const spots = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([ux, uy]) => ({ x: ux * (half - (R + 16) / sc), y: uy * (half - (R + 16) / sc) }));
    const sp = spots.sort((p, q) => Math.hypot(q.x - head.x, q.y - head.y) - Math.hypot(p.x - head.x, p.y - head.y))[0];
    const mx = pl.X(sp.x);
    const my = pl.Y(sp.y);
    const MX = (wx) => mx + (wx - est.x) * mz;
    const MY = (wy) => my + (wy - est.y) * mz;
    const hx = pl.X(head.x);
    const hy = pl.Y(head.y);
    const la = Math.atan2(my - hy, mx - hx);
    s += ln(hx + Math.cos(la) * 7, hy + Math.sin(la) * 7, mx - Math.cos(la) * R, my - Math.sin(la) * R, INK, 0.6, '2 2.5');
    s += `<clipPath id="mag"><circle cx="${f1(mx)}" cy="${f1(my)}" r="${R}"/></clipPath>` + dot(mx, my, R, '#fff', INK, 1);
    let mg = '';
    for (const k of cuts) mg += ln(MX(k.q.x) - k.dx * 3 * R, MY(k.q.y) - k.dy * 3 * R, MX(k.q.x) + k.dx * 3 * R, MY(k.q.y) + k.dy * 3 * R, ACC, 1);
    mg += dot(MX(est.x), MY(est.y), 4.2, ACC);
    mg += ln(MX(head.x) - 7, MY(head.y), MX(head.x) + 7, MY(head.y), INK, 1.5) + ln(MX(head.x), MY(head.y) - 7, MX(head.x), MY(head.y) + 7, INK, 1.5);
    s += `<g clip-path="url(#mag)">${mg}</g>` + dot(mx, my, R, 'none', INK, 1);
    // 放大镜下的比例尺
    const barM = span >= 0.08 ? 0.05 : 0.02;
    const bw = barM * mz;
    s += ln(mx - bw / 2, my + R + 9, mx + bw / 2, my + R + 9, INK, 1) + ln(mx - bw / 2, my + R + 6, mx - bw / 2, my + R + 12, INK, 1) + ln(mx + bw / 2, my + R + 6, mx + bw / 2, my + R + 12, INK, 1);
    s += text(mx + bw / 2 + 5, my + R + 13, `${Math.round(barM * 100)} cm`, { size: 9.5, mono: true, halo: true });
    svg += s;
    const el = elev(x, yE, seeing);
    let e = el.s;
    for (const r of rays) e += elevRay(el, r, { stop: true });
    e += dot(el.EX(head.x), el.EZ(head.z), 4.8, ACC) + heightDim(el, head, `${n2(head.z)} m`, head.x > 0 ? -1 : 1);
    svg += e;
    svg += under(x, `四台看见：中位差 ${(med4 * 100).toFixed(1)} cm`);
    svg += gapArrow(x + PS, yP + PS / 2);
  }

  // ════ 04 每个点都这样求：读出姿势和所在的面 ════
  {
    const x = xs[3];
    svg += headLine(x, '04', '每个点都这样求：读出姿势和所在的面');
    svg += frame(A.ci, x, yF, PS, { accBodies: true, ring: false, dot: 2.2 });
    svg += downArrow(x + PS / 2, yF + FH + 6, 19, INK);
    // 放大的立面：解出来的骨架。猫按它的侧面画、人按正面画，各看各的，中间断开（不表示两者的距离）
    const pp = PR.pos;
    const cp = CR.pos;
    const kp = (b, list, name) => b.est[list.indexOf(name)];
    const axis = (p, q) => {
      const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      return { x: (q.x - p.x) / l, y: (q.y - p.y) / l };
    };
    const ca = axis(kp(CB, V.CAT_KP, 'rump'), kp(CB, V.CAT_KP, 'head'));
    const pa = axis(kp(PB, V.PERSON_KP, 'shR'), kp(PB, V.PERSON_KP, 'shL'));
    const zs = 128;
    const fy = yP + PS - 18;
    const SZ = (z) => fy - z * zs;
    const cu = L.units[CR.unit];
    const top = topOf(CR.unit);
    const hw = L.platR * (Math.abs(ca.x) + Math.abs(ca.y));
    const cxC = x + 38 + hw * zs;
    const cxP = x + PS - 76 - 0.27 * zs;
    const CX = (p) => cxC + ((p.x - cu.x) * ca.x + (p.y - cu.y) * ca.y) * zs;
    const HX = (p) => cxP + ((p.x - pp.x) * pa.x + (p.y - pp.y) * pa.y) * zs;
    const bx = (cxC + hw * zs + cxP - 0.3 * zs) / 2;
    let s = `<rect x="${x}" y="${f1(yP)}" width="${PS}" height="${PS}" fill="#fff" stroke="${INK}" stroke-width="0.7"/>`;
    // 地面（中间断开）与左边一把尺
    s += ln(x, fy, bx - 5, fy, INK, 1.4) + ln(bx + 5, fy, x + PS, fy, INK, 1.4) + ln(bx - 8, fy + 6, bx - 2, fy - 6, INK, 1) + ln(bx + 2, fy + 6, bx + 8, fy - 6, INK, 1);
    for (const z of [0.5, 1, 1.5, 2]) s += ln(x, SZ(z), x + 6, SZ(z), MUTE, 0.7) + text(x + 9, SZ(z) + 3.5, z.toFixed(1), { size: 9, mono: true, col: MUTE });
    // 猫所在的那一台：芯 + 台面
    s += ln(cxC, SZ(top), cxC, yP, FAINT, 1) + `<rect x="${f1(cxC - hw * zs)}" y="${f1(SZ(top))}" width="${f1(2 * hw * zs)}" height="${f1(0.065 * zs)}" fill="${DOWN}" stroke="${INK}" stroke-width="1"/>`;
    const skel = (b, links, SX) => {
      let o = '';
      const ok = (k) => b.fix[k] !== 'none';
      for (const [p, q] of links) if (ok(p) && ok(q)) o += ln(SX(b.est[p]), SZ(b.est[p].z), SX(b.est[q]), SZ(b.est[q].z), ACC, 1.4);
      b.est.forEach((p, k) => {
        if (ok(k)) o += dot(SX(p), SZ(p.z), 2.8, ACC);
      });
      return o;
    };
    s += skel(CB, V.CAT_LINKS, CX) + skel(PB, V.PERSON_LINKS, HX);
    // 猫：背的高度对台面的高度
    const back = kp(CB, V.CAT_KP, 'back');
    const catTop = Math.max(...CB.est.map((p) => p.z));
    s += dot(CX(back), SZ(back.z), 5.2, 'none', INK, 1);
    s += ln(CX(back), SZ(back.z) - 5.2, CX(back), SZ(catTop) - 12, INK, 0.6) + text(CX(back), SZ(catTop) - 17, `背 ${n2(CR.backZ)} m`, { size: 10.5, anchor: 'middle', halo: true });
    s += text(cxC, SZ(top) + 0.065 * zs + 15, `台面 ${n2(top)} m`, { size: 10.5, anchor: 'middle', halo: true });
    // 人：胯的高度对读成坐的分界
    const hipL = kp(PB, V.PERSON_KP, 'hipL');
    const hipR = kp(PB, V.PERSON_KP, 'hipR');
    const hx = (HX(hipL) + HX(hipR)) / 2;
    const hipY = SZ(PR.hipZ);
    const sitY = SZ(SV.SOLVE.sitHip);
    const lx = cxP + 0.27 * zs + 8;
    s += ln(cxP - 0.42 * zs, sitY, lx - 3, sitY, INK, 0.9, '5 3');
    s += dot(hx, hipY, 5.2, 'none', INK, 1) + ln(hx + 5.2, hipY, lx - 3, hipY, INK, 0.6);
    s += text(lx, hipY + 4, `胯 ${n2(PR.hipZ)} m`, { size: 10.5, halo: true }) + text(lx, sitY + 4, `分界 ${n2(SV.SOLVE.sitHip)} m`, { size: 10.5, col: MUTE, halo: true });
    svg += s;
    // 读出来的：整间房的小平面 + 两行
    const mp = EH;
    const my = yE;
    const sm = mp / L.roomM;
    const QX = (wx) => x + (wx + half) * sm;
    const QY = (wy) => my + (wy + half) * sm;
    let r = `<rect x="${x}" y="${f1(my)}" width="${f1(mp)}" height="${f1(mp)}" fill="#fff" stroke="${INK}" stroke-width="0.8"/>`;
    for (const u of deployed) r += `<rect x="${f1(QX(u.x - L.platR))}" y="${f1(QY(u.y - L.platR))}" width="${f1(2 * L.platR * sm)}" height="${f1(2 * L.platR * sm)}" fill="${DOWN}" stroke="${MUTE}" stroke-width="0.8"/>`;
    for (const c of cams) r += `<rect x="${f1(QX(c.x) - 3.5)}" y="${f1(QY(c.y) - 3.5)}" width="7" height="7" fill="${INK}"/>`;
    const gl = PR.posture === 'sit' ? 'sit' : PR.posture === 'walk' ? 'walk' : 'stand';
    r += glyphAt(gl, QX(pp.x), QY(pp.y), 0.85 * sm, ACC) + glyphAt('cat', QX(cp.x), QY(cp.y), 0.5 * sm, ACC);
    const tx = x + mp + 16;
    const POST = { walk: '走', stand: '站', sit: '坐' };
    r += glyphAt(gl, tx + 9, my + 34, 28, INK) + text(tx + 27, my + 30, `人 ${PB.n}`, { size: 12, weight: 600 }) + text(tx + 27, my + 47, POST[PR.posture] ?? '看不清', { size: 12 });
    r += glyphAt('cat', tx + 9, my + 98, 22, INK) + text(tx + 27, my + 94, `猫 ${CB.n}`, { size: 12, weight: 600 }) + text(tx + 27, my + 111, CR.place === 'unit' ? `在第 ${CR.unit + 1} 台上` : CR.place === 'floor' ? '在地面' : '在家具上', { size: 12 });
    svg += r;
    svg += under(x, '上图里猫按侧面、人按正面各画各的，中间断开');
  }

  // ── 图例 ──
  {
    const ly = yE + EH + 48;
    let lx = ML;
    const item = (draw, label, w) => {
      const s = draw(lx, ly) + text(lx + 26, ly + 4, label, { size: 10.5, col: MUTE });
      lx += w;
      return s;
    };
    svg += item((x, y) => `<rect x="${x + 4}" y="${y - 5}" width="10" height="10" fill="${INK}"/>`, '这一步用到的摄像头', 150);
    svg += item((x, y) => `<rect x="${x + 4}" y="${y - 5}" width="10" height="10" fill="#fff" stroke="${INK}" stroke-width="0.8"/>`, '还没用到的', 100);
    svg += item((x, y) => ln(x, y, x + 20, y, ACC, 1.2), '视线', 70);
    svg += item((x, y) => dot(x + 10, y, 4.4, '#fff', ACC, 1.4), '可能的位置', 104);
    svg += item((x, y) => dot(x + 10, y, 4.6, ACC), '解出的位置', 104);
    svg += item((x, y) => ln(x + 5, y, x + 15, y, INK, 1.2) + ln(x + 10, y - 5, x + 10, y + 5, INK, 1.2), '真实位置（放大镜里）', 160);
  }
  svg += `</svg>`;

  writeFileSync(join(OUT, 'principle-plain.svg'), svg);
  await svgToPng(svg, W, Math.ceil(H), join(OUT, 'principle-plain.png'));
  console.log(
    JSON.stringify(
      {
        t: +run.t.toFixed(2),
        first: A.ci + 1,
        second: B.ci + 1,
        angleDeg: +((angTo(B) * 180) / Math.PI).toFixed(1),
        headZ: +head.z.toFixed(3),
        distA: +A.D.toFixed(2),
        med2cm: +(med2 * 100).toFixed(2),
        med4cm: +(med4 * 100).toFixed(2),
        magnifierErrCm: +(len3(sub3(one.p, head)) * 100).toFixed(2),
        hipZ: PR.hipZ,
        backZ: CR.backZ,
        catUnit: CR.unit + 1,
        size: [W, Math.ceil(H)],
      },
      null,
      1,
    ),
  );
} finally {
  await server.close();
}
