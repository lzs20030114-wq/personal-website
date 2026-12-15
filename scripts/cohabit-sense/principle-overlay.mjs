// 项目二 · 四台摄像头怎么定出位置：把四幅画面铺到同一个高度（2026-12-14，作者看过四格图后「能不能用一种更巧妙的图解方式，
// 就像是叠图或者是什么样的别的方式，把两个角度相交取出相交点的这种表现形式给传达出来」）。
// 画法：每幅画面里的每个点，沿着从那台摄像头出发的视线，落到离地 h 的一个水平面上。四幅画面叠在同一张平面上：
//   这个点真在 h 这么高，四幅画面里它落在同一处；不在这么高，就落在四处，各自偏向背着摄像头的一侧。
// 从左到右切三层：脚踝的高度（人的脚踝合上）→ 台面的高度（猫的脚合上）→ 头的高度（人的头合上）。
// 每层上面是平面，下面是正立面，上下对位：立面里看头的两条视线在哪个高度相交，平面里头的四个落点就在哪一层合上。
// 这和 principle-plain.mjs 讲的是同一件事（两条以上视线求交点），只换了画法。站上解算时不一层一层切，
// 直接求离几条视线最近的点（sense-solve.ts 的 triangulate）。
//
// 画的是九张里第 05 张那一刻（特写「站立注视」，sense-vignette 的 CAMERA_CASES / runCase），摄像头与遮挡同一套，画法在 draw-kit.mjs。
// 画法照出图原则：只画平面的图，黑白为主，项目二的紫只给「四幅画面在这一层合到一起的点」。
//
// 图上三处要说明的：
//   - 落点按关键点的真实位置算，没有另加检测误差，所以合上的点是正好合上。有误差时四个落点在这个比例下差几个像素，
//     取离几条线最近的点（principle-plain.png 第 03 格）。
//   - 一台摄像头没看见的点（被挡住的），它那一幅里不画。
//   - 墙外的浅色部分是把视线延长画出来的，实际视线到墙为止。
//
// 用法：node scripts/cohabit-sense/principle-overlay.mjs [输出目录=项目二_感知层]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACC, CEIL, FAINT, FONT, INK, MONO, MUTE, PAPER, arrowHead, esc, f1, makeKit, openSpace, svgToPng, text } from './draw-kit.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [OUT = join(root, '项目二_感知层')] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });

const { server, S, V } = await openSpace(root);
try {
  const X = await server.ssrLoadModule('/src/lib/space/sense-vignette.ts');
  const AR = Math.tan(S.CAM.HFOV / 2) / Math.tan(S.CAM.VFOV / 2);
  const DOWN = '#efebe3';
  const LIGHT = '#b9b2a6';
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
  const CR = judge.cats[0];
  const pk = (name) => V.PERSON_KP.indexOf(name);
  const ck = (name) => V.CAT_KP.indexOf(name);
  const head = PB.truth[pk('head')];
  if (PB.seen.by[pk('head')].length < cams.length) throw new Error('这一刻头没有被四台都看见，这张图要四台都看见');

  // ── 小工具 ──
  const ln = (x1, y1, x2, y2, col, sw, dash = '', op = 1) => `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${col}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''}${op < 1 ? ` opacity="${op}"` : ''}/>`;
  const dot = (x, y, r, fill, stroke = 'none', sw = 0) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="${fill}"${stroke !== 'none' ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}/>`;
  /** 摄像头 ci 看 p 的那条视线，落到离地 h 的水平面上的那一点 */
  const land = (ci, p, h) => {
    const c = cams[ci];
    const k = (c.z - h) / (c.z - p.z);
    return { x: c.x + (p.x - c.x) * k, y: c.y + (p.y - c.y) * k };
  };
  /** 一幅画面里的一个身体铺到 h 这一层：没被这台看见的点 = null */
  const laid = (ci, b, h) => b.truth.map((p, k) => (b.seen.by[k].includes(ci) ? land(ci, p, h) : null));
  /** 这一层上合到一起的关键点：真实高度离这一层 6 mm 以内（落点相差不到 2 cm），且至少两台看见 */
  const TOL = 0.006;
  const meet = (b, h) => b.truth.map((p, k) => ({ p, k })).filter(({ p, k }) => Math.abs(p.z - h) <= TOL && b.seen.by[k].length >= 2);
  const spread = (h) => {
    const q = cams.map((_, ci) => land(ci, head, h));
    let m = 0;
    for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) m = Math.max(m, Math.hypot(q[i].x - q[j].x, q[i].y - q[j].y));
    return m;
  };

  // ── 三层 ──
  const hAnk = (PB.truth[pk('anL')].z + PB.truth[pk('anR')].z) / 2;
  const hCat = CB.truth[ck('feet')].z;
  const hHead = head.z;
  const elbows = meet(PB, hCat).length;
  const LAYERS = [
    { no: '01', h: hAnk, name: '脚踝合上', tag: '脚踝', at: () => ({ x: (PB.truth[pk('anL')].x + PB.truth[pk('anR')].x) / 2, y: (PB.truth[pk('anL')].y + PB.truth[pk('anR')].y) / 2 }), ring: 13, note: (d) => `头的四个落点最远相距 ${n2(d)} m` },
    { no: '02', h: hCat, name: '猫的脚合上', tag: '猫的脚', at: () => CB.truth[ck('feet')], ring: 9, fillUnit: true, note: (d) => `头的落点相距 ${n2(d)} m${elbows ? ' · 人的两肘也在这一层合上' : ''}` },
    { no: '03', h: hHead, name: '头合上', tag: '头', at: () => head, ring: 9, note: () => '头的四个落点合在一点' },
  ];

  // ── 版式 ──
  const ML = 40;
  const FW = 200;
  const G0 = 112;
  const PS = 340;
  const GAP = 66;
  const MR = 44;
  const sc = PS / L.roomM;
  const FH = FW / AR;
  const EH = CEIL * sc;
  const TOP = 92;
  const yP = TOP + 40;
  const VG = 70;
  const yE = yP + PS + VG;
  const x0 = ML + FW + G0;
  const xs = [0, 1, 2].map((k) => x0 + k * (PS + GAP));
  const W = xs[2] + PS + MR;
  const H = yE + EH + 84;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${f1(H)}" viewBox="0 0 ${W} ${f1(H)}"><rect width="${W}" height="${f1(H)}" fill="${PAPER}"/>`;
  svg += text(ML, 44, '把四幅画面铺到同一个高度：合到一起的那一点，就在这个高度上', { size: 21, weight: 600 });
  svg += text(ML, 66, `画的是特写「站立注视」第 ${run.t.toFixed(1)} s（九张的第 05 张）：人 1 站着，猫 1 在第 ${CR.unit + 1} 台上。紫色 = 四幅画面在这一层合到一起的点。`, { size: 11.5, col: MUTE });
  const headLine = (x, w, nn, name) => `<text x="${x}" y="${TOP + 18}" font-size="15" font-weight="600" fill="${INK}" ${FONT}>${nn ? `<tspan ${MONO}>${nn}</tspan>  ` : ''}${esc(name)}</text><line x1="${x}" y1="${TOP + 26}" x2="${x + w}" y2="${TOP + 26}" stroke="${INK}" stroke-width="0.8"/>`;
  const rowLabel = (y, h, s) => `<text transform="translate(${W - MR + 26} ${f1(y + h / 2)}) rotate(90)" font-size="11" text-anchor="middle" fill="${MUTE}" ${FONT}>${esc(s)}</text>`;
  svg += rowLabel(yP, PS, '平面') + rowLabel(yE, EH, '正立面');

  // ════ 四幅画面 ════
  {
    svg += headLine(ML, FW, '', '四幅画面');
    const g = (yE + EH - yP - 4 * FH) / 3;
    cams.forEach((_, ci) => {
      const y = yP + ci * (FH + g);
      const im = kit.image(ci, ML, y, FW);
      svg += im.s;
      for (const b of [CB, PB]) svg += kit.imageBody(im, ci, b, { col: INK, sw: 1.1, dot: 1.4 });
      svg += im.frame + kit.camTag(ML + 5, y + 5, ci, false);
    });
    // 画面 → 铺到平面上
    const ay = TOP + 12;
    svg += ln(ML + FW + 14, ay, x0 - 22, ay, INK, 1) + arrowHead(x0 - 14, ay, 0, INK, 7);
    svg += text(ML + FW + G0 / 2 - 4, ay - 9, '沿视线铺下去', { size: 10.5, anchor: 'middle', col: MUTE });
  }

  // ════ 三层 ════
  const facts = [];
  LAYERS.forEach((ly, i) => {
    const x = xs[i];
    const h = ly.h;
    svg += headLine(x, PS, ly.no, `离地 ${n2(h)} m：${ly.name}`);

    // ── 平面 ──
    const pl = kit.plan(x, yP, PS, { camNo: true, camR: 5 });
    let s = pl.svg;
    if (ly.fillUnit) for (const u of deployed) s += `<rect x="${f1(pl.X(u.x - L.platR))}" y="${f1(pl.Y(u.y - L.platR))}" width="${f1(2 * L.platR * sc)}" height="${f1(2 * L.platR * sc)}" fill="${DOWN}" stroke="${MUTE}" stroke-width="0.8"/>`;
    // 四幅画面铺到这一层：先画一遍浅色的（墙外也画），再在房间里面盖一遍深色的
    const clip = `ov${i}`;
    s += `<clipPath id="${clip}"><rect x="${x}" y="${yP}" width="${PS}" height="${PS}"/></clipPath>`;
    let pale = '';
    let dark = '';
    let lead = '';
    cams.forEach((c, ci) => {
      for (const b of [CB, PB]) {
        const q = laid(ci, b, h);
        const links = b.kind === 'person' ? V.PERSON_LINKS : V.CAT_LINKS;
        for (const [a, d] of links) {
          if (!q[a] || !q[d]) continue;
          pale += ln(pl.X(q[a].x), pl.Y(q[a].y), pl.X(q[d].x), pl.Y(q[d].y), LIGHT, 0.9);
          dark += ln(pl.X(q[a].x), pl.Y(q[a].y), pl.X(q[d].x), pl.Y(q[d].y), INK, b.kind === 'person' ? 1.25 : 1.05, '', 0.62);
        }
        q.forEach((p) => {
          if (!p) return;
          pale += dot(pl.X(p.x), pl.Y(p.y), 1.3, LIGHT);
          dark += `<circle cx="${f1(pl.X(p.x))}" cy="${f1(pl.Y(p.y))}" r="1.5" fill="${INK}" opacity="0.62"/>`;
        });
        // 从摄像头过来的视线：画到这个身体离摄像头最近的那个落点为止
        if (b.kind === 'person') {
          const near = q.filter(Boolean).sort((m, n) => Math.hypot(m.x - c.x, m.y - c.y) - Math.hypot(n.x - c.x, n.y - c.y))[0];
          if (near) lead += ln(pl.X(c.x), pl.Y(c.y), pl.X(near.x), pl.Y(near.y), MUTE, 0.6, '1.5 3');
        }
      }
    });
    s += lead + pale + `<g clip-path="url(#${clip})">${dark}</g>`;
    // 头在这一层的四个落点
    const lands = cams.map((_, ci) => land(ci, head, h));
    const d = spread(h);
    const together = d < 0.02;
    if (!together) lands.forEach((p, ci) => (s += dot(pl.X(p.x), pl.Y(p.y), 6.2, '#fff', INK, 1) + text(pl.X(p.x), pl.Y(p.y) + 3.3, String(ci + 1), { size: 9, anchor: 'middle', mono: true })));
    // 合到一起的点
    const hits = [...meet(PB, h), ...meet(CB, h)];
    for (const { p } of hits) s += dot(pl.X(p.x), pl.Y(p.y), 3.3, ACC);
    const m = ly.at();
    s += dot(pl.X(m.x), pl.Y(m.y), ly.ring, 'none', ACC, 1.5);
    s += text(pl.X(m.x) + ly.ring + 5, pl.Y(m.y) - ly.ring + 2, ly.tag, { size: 11, col: ACC, weight: 600, halo: true });
    svg += s;

    // ── 正立面（从 y 的负方向看，横轴与平面的横轴对位）──
    const EX = (wx) => x + (wx + half) * sc;
    const EZ = (z) => yE + EH - z * sc;
    let e = `<rect x="${x}" y="${f1(yE)}" width="${PS}" height="${f1(EH)}" fill="#fff" stroke="${INK}" stroke-width="0.7"/>` + ln(x, yE + EH, x + PS, yE + EH, INK, 1.4);
    for (const u of deployed) e += ln(EX(u.x - L.platR), EZ(topOf(u.i)), EX(u.x + L.platR), EZ(topOf(u.i)), LIGHT, 1.6) + ln(EX(u.x), EZ(topOf(u.i)), EX(u.x), EZ(CEIL), FAINT, 0.7);
    // 人和猫（真实位置的侧面）
    for (const b of [CB, PB]) {
      const links = b.kind === 'person' ? V.PERSON_LINKS : V.CAT_LINKS;
      for (const [a, c] of links) e += ln(EX(b.truth[a].x), EZ(b.truth[a].z), EX(b.truth[c].x), EZ(b.truth[c].z), MUTE, 1);
      b.truth.forEach((p) => (e += dot(EX(p.x), EZ(p.z), 1.3, MUTE)));
    }
    // 看头的两条视线（同一面墙上的两台在立面里重合），延长到地面；墙外的一段画浅
    let guide = '';
    for (const side of [-1, 1]) {
      const here = cams.map((c, ci) => ({ c, ci })).filter((k) => Math.sign(k.c.x) === side);
      if (!here.length) continue;
      const c = here[0].c;
      const k0 = c.z / (c.z - head.z);
      const fx = c.x + (head.x - c.x) * k0; // 落到地面时的 x
      const wallX = -side * half;
      const px = land(here[0].ci, head, h).x; // 这条视线穿过这一层时的 x
      const out = side < 0 ? fx > wallX : fx < wallX;
      if (out) {
        const kw = (wallX - c.x) / (fx - c.x);
        const wz = c.z * (1 - kw);
        e += ln(EX(c.x), EZ(c.z), EX(wallX), EZ(wz), INK, 0.8);
        if (side < 0 ? px > wallX : px < wallX) e += ln(EX(wallX), EZ(wz), EX(px), EZ(h), LIGHT, 0.8);
      } else e += ln(EX(c.x), EZ(c.z), EX(fx), EZ(0), INK, 0.8);
      const cx = EX(c.x);
      const cy = EZ(c.z);
      e += `<rect x="${f1(cx - 5)}" y="${f1(cy - 5)}" width="10" height="10" fill="${INK}"/>`;
      const lab = here.map((k) => k.ci + 1).join(' · ');
      e += text(side < 0 ? x + 3 : x + PS - 3, cy - 8.5, side < 0 ? lab : `${n2(c.z)} m   ${lab}`, { size: 9.5, mono: true, anchor: side < 0 ? 'start' : 'end', halo: true });
      // 向上对到平面里的落点
      if (!together) {
        const top = Math.min(...here.map((k) => pl.Y(land(k.ci, head, h).y)));
        guide += ln(EX(px), top + 7, EX(px), EZ(h) - 4, MUTE, 0.6, '1.5 3');
        e += dot(EX(px), EZ(h), 3.6, '#fff', INK, 1);
      }
    }
    if (together) guide += ln(EX(head.x), pl.Y(head.y) + ly.ring + 1, EX(head.x), EZ(h) - 5, MUTE, 0.6, '1.5 3');
    // 这一层
    const xl = Math.min(x, ...lands.map((p) => EX(p.x) - 10));
    e += ln(xl, EZ(h), x + PS, EZ(h), INK, 1, '7 3 1.5 3');
    e += text(x + PS - 6, EZ(h) - 5, `${n2(h)} m`, { size: 10.5, mono: true, anchor: 'end', halo: true });
    for (const b of [PB, CB]) for (const { p } of meet(b, h)) e += dot(EX(p.x), EZ(p.z), 3.3, ACC);
    if (together) e += dot(EX(head.x), EZ(h), 8, 'none', ACC, 1.5);
    svg += guide + e;
    svg += text(x + PS, yE + EH + 17, ly.note(d), { size: 10.5, anchor: 'end' });
    if (i < LAYERS.length - 1) svg += ln(x + PS + 14, TOP + 12, x + PS + GAP - 20, TOP + 12, INK, 1) + arrowHead(x + PS + GAP - 12, TOP + 12, 0, INK, 7);
    facts.push({ layer: ly.no, h: +h.toFixed(3), headSpreadM: +d.toFixed(2), meet: hits.length });
  });

  // ── 图例 ──
  {
    const y = yE + EH + 52;
    let lx = ML;
    const item = (draw, label, w) => {
      const s = draw(lx, y) + text(lx + 28, y + 4, label, { size: 10.5, col: MUTE });
      lx += w;
      return s;
    };
    svg += item((x, yy) => `<rect x="${x + 5}" y="${yy - 5}" width="10" height="10" fill="${INK}"/>`, '摄像头', 82);
    svg += item((x, yy) => ln(x, yy, x + 22, yy, INK, 1.25, '', 0.62) + dot(x + 4, yy, 1.5, INK) + dot(x + 18, yy, 1.5, INK), '一幅画面铺到这一层（关键点和连线）', 236);
    svg += item((x, yy) => ln(x, yy, x + 22, yy, MUTE, 0.7, '1.5 3'), '从摄像头过来的视线 · 上下对位的线', 226);
    svg += item((x, yy) => dot(x + 11, yy, 6.2, '#fff', INK, 1) + text(x + 11, yy + 3.3, '1', { size: 9, anchor: 'middle', mono: true }), '头在这一层的落点（数字 = 哪台摄像头）', 252);
    svg += item((x, yy) => dot(x + 11, yy, 3.3, ACC) + dot(x + 11, yy, 8, 'none', ACC, 1.5), '四幅画面合到一起的点', 160);
    svg += item((x, yy) => ln(x, yy, x + 22, yy, INK, 1, '7 3 1.5 3'), '这一层的高度', 116);
    svg += item((x, yy) => ln(x, yy, x + 22, yy, LIGHT, 0.9), '墙外：视线延长画出', 150);
  }
  svg += `</svg>`;

  writeFileSync(join(OUT, 'principle-overlay.svg'), svg);
  await svgToPng(svg, W, Math.ceil(H), join(OUT, 'principle-overlay.png'));
  console.log(JSON.stringify({ t: +run.t.toFixed(2), layers: facts, elbowsAtCatLayer: elbows, size: [W, Math.ceil(H)] }, null, 1));
} finally {
  await server.close();
}
