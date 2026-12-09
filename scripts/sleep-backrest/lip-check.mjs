// 项目三 · 座板远侧那块三角（髋线到第一刀之间）要不要抬（2026-12-09，作者问「它到底需不需要抬起来，不抬的话几何成立吗」）。
//
// 把床板加床垫的每一块当成刚体（床板 25 + 床垫 220），沿整套动作（腿 10° → 背 30° → 翻 20° → 一起放平）
// 逐步查它们互相穿不穿：三角不动 / 三角单独抬一个小角 / 三角跟第一根板条一起抬。
// 几何取 src/lib/sleep/backrest.ts（与 Lab 3-1、draft.mjs 同一份），一个数不改。
// 另出一张剖面图 backrest-lip：在远侧床边里面 40 mm 处顺着床长切一刀，座板摆平画。
// 泡沫是软的，这里算的是刚体重叠，只说明形状上让不让得开，不是受力。
//
// 用法：node scripts/sleep-backrest/lip-check.mjs [输出目录=项目三_背板分块]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = process.argv[2] ?? join(root, '项目三_背板分块');
mkdirSync(OUT, { recursive: true });
const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const BR = await server.ssrLoadModule('/src/lib/sleep/backrest.ts');
await server.close();
const { HIP, KNEE, HALF, T_MAT, PELVIS_EDGE: b, GETUP, sub, dot, deg, xf, slatPt, slatGeom, slatState, slatPoly, pieces, clipPoly } = BR;
const PLATE = 25;
const N = 6;
const R = HALF - b; // 三角与板条从骨盆外缘到床边的宽 420

// ───────────────────────── 刚体、坐标系 ─────────────────────────
const frameOf = (f) => { const o = f([0, 0, 0]); return { o, ex: sub(f([1, 0, 0]), o), ey: sub(f([0, 1, 0]), o), ez: sub(f([0, 0, 1]), o) }; };
const toWorld = (F, p) => [0, 1, 2].map((i) => F.o[i] + p[0] * F.ex[i] + p[1] * F.ey[i] + p[2] * F.ez[i]);
const toLocal = (F, q) => { const d = sub(q, F.o); return [dot(d, F.ex), dot(d, F.ey), dot(d, F.ez)]; };
/** 凸多边形：在里面返回离最近一条边多远（> 0），在外面返回负数 */
function inPoly(poly, x, y) {
  let area = 0;
  for (let i = 0; i < poly.length; i++) { const a = poly[i], c = poly[(i + 1) % poly.length]; area += a[0] * c[1] - c[0] * a[1]; }
  const sg = Math.sign(area);
  let m = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], c = poly[(i + 1) % poly.length];
    const ex = c[0] - a[0], ey = c[1] - a[1];
    m = Math.min(m, (sg * (ex * (y - a[1]) - ey * (x - a[0]))) / Math.hypot(ex, ey));
  }
  return m;
}
const segDist = (p, a, c) => { const vx = c[0] - a[0], vy = c[1] - a[1]; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (vx * vx + vy * vy))); return Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy); };
const bbox = (poly) => ({ x0: Math.min(...poly.map((p) => p[0])), x1: Math.max(...poly.map((p) => p[0])), y0: Math.min(...poly.map((p) => p[1])), y1: Math.max(...poly.map((p) => p[1])) });

/** A 有多少体积落在 B 里（升），最深穿进去多少（mm） */
function overlap(A, Bd, step = 5) {
  const FA = frameOf(A.f), FB = frameOf(Bd.f), bb = bbox(A.poly);
  let cnt = 0, deep = 0;
  for (let x = bb.x0 + step / 2; x < bb.x1; x += step) for (let y = bb.y0 + step / 2; y < bb.y1; y += step) {
    if (inPoly(A.poly, x, y) < 0) continue;
    for (let z = A.z0 + step / 2; z < A.z1; z += step) {
      const l = toLocal(FB, toWorld(FA, [x, y, z]));
      if (l[2] <= Bd.z0 || l[2] >= Bd.z1) continue;
      const d = inPoly(Bd.poly, l[0], l[1]);
      if (d <= 0) continue;
      cnt++;
      deep = Math.max(deep, Math.min(d, l[2] - Bd.z0, Bd.z1 - l[2]));
    }
  }
  return { L: (cnt * step ** 3) / 1e6, deep };
}
/** A 的顶面离 B 最近多远（两者不相交时） */
function clearance(A, Bd, keep = () => true, step = 3) {
  const FA = frameOf(A.f), FB = frameOf(Bd.f), bb = bbox(A.poly);
  let m = Infinity;
  for (let x = bb.x0; x <= bb.x1 + 1e-6; x += step) for (let y = bb.y0; y <= bb.y1 + 1e-6; y += step) {
    if (inPoly(A.poly, x, y) < -1e-6 || !keep(x, y)) continue;
    const l = toLocal(FB, toWorld(FA, [x, y, A.z1]));
    const din = inPoly(Bd.poly, l[0], l[1]);
    const d2 = din >= 0 ? 0 : Math.min(...Bd.poly.map((a, i) => segDist([l[0], l[1]], a, Bd.poly[(i + 1) % Bd.poly.length])));
    const dz = l[2] < Bd.z0 ? Bd.z0 - l[2] : l[2] > Bd.z1 ? l[2] - Bd.z1 : 0;
    m = Math.min(m, Math.hypot(d2, dz));
  }
  return m;
}

/**
 * 一个姿态下的各块。Z = 背板与翻身的转轴在哪一层；lip = 三角怎么办（'fixed' 不动 / 'slat1' 跟第一根板条 / 数字 = 单独抬几度）；
 * slatHinge = 板条的铰在哪一层（省略 = 和 Z 同一层，台架现在的画法）。
 */
function scene(Z, pose, lip = 'fixed', slatHinge = Z) {
  const st = { ...pose, side: 1 };
  const G = slatGeom(b, N, { back: GETUP.back, knee: GETUP.knee, tip: GETUP.tip, side: 1 }, Z);
  const S = slatState(st, G);
  const P = pieces(b);
  const mk = (name, poly, f) => ({ name, poly, z0: -PLATE, z1: T_MAT, f });
  // 板条绕骨盆外缘那条纵线转：铰和转轴同一层时用模块里的 slatPt；铰另放一层时自己转，再随座板
  const tilt = (th) => (slatHinge === Z
    ? (p) => slatPt(p, th, st, b, Z)
    : (p) => { const u = -b - p[0], w = p[2] - slatHinge; return xf([-b - (u * Math.cos(th) - w * Math.sin(th)), p[1], slatHinge + u * Math.sin(th) + w * Math.cos(th)], 'seat', st, b, Z); });
  const seat = (p) => xf(p, 'seat', st, b, Z);
  const th = lip === 'fixed' ? 0 : lip === 'slat1' ? S.ang[0] : deg(lip);
  return {
    st, G, S, seatF: frameOf(seat),
    Pm: mk('背板远侧块', P.Pm, (p) => xf(p, 'Pm', st, b, Z)),
    seatC: mk('座板中间', [[-b, HIP], [b, HIP], [b, KNEE], [-b, KNEE]], seat),
    lip: mk('三角', [[-HALF, HIP], [-b, HIP], [-HALF, HIP + G.F]], th ? tilt(th) : seat),
    slats: Array.from({ length: N }, (_, i) => mk(`板条${i + 1}`, slatPoly(G, i + 1), tilt(S.ang[i]))),
  };
}

// 整套动作：腿 → 背 → 翻 → 三样一起放平（台架 SEQ 的顺序）
const PATH = [];
for (let i = 0; i <= 10; i += 2) PATH.push(['腿 ' + i, { knee: i, back: 0, tip: 0 }]);
for (let i = 3; i <= 30; i += 3) PATH.push(['背 ' + i, { knee: 10, back: i, tip: 0 }]);
for (let i = 1; i <= 20; i++) PATH.push(['翻 ' + i, { knee: 10, back: 30, tip: i }]);
for (let i = 1; i < 20; i++) { const e = 1 - i / 20; PATH.push([`放平 ${i}/20`, { knee: 10 * e, back: 30 * e, tip: 20 * e }]); }
const END = { knee: GETUP.knee, back: GETUP.back, tip: GETUP.tip };

const TOP = T_MAT;
const fm = (o) => `${o.L.toFixed(2)} L，最深 ${o.deep.toFixed(0)} mm`;
function sweep(label, mkScene, pairs) {
  console.log(`\n── ${label} ──`);
  const worst = {};
  for (const [tag, pose] of PATH) {
    const sc = mkScene(pose);
    for (const [name, pick] of pairs) { const [A, Bd] = pick(sc); const o = overlap(A, Bd); if (!worst[name] || o.L > worst[name].L) worst[name] = { ...o, tag }; }
  }
  for (const [name, w] of Object.entries(worst)) console.log(`  ${name.padEnd(18)} 全程最多 ${fm(w)}${w.L > 0.005 ? `（${w.tag}°）` : ''}`);
  return worst;
}

console.log('转轴都在床垫顶面（设计稿 §5 的设定，Lab 3-1 默认）');
const wFixed = sweep('三角不动', (p) => scene(TOP, p, 'fixed'), [
  ['三角 ∩ 背板远侧块', (s) => [s.lip, s.Pm]],
  ['三角 ∩ 第一根板条', (s) => [s.lip, s.slats[0]]],
  ['第一根板条 ∩ 背板远侧块', (s) => [s.slats[0], s.Pm]],
  ['第一根 ∩ 第二根板条', (s) => [s.slats[0], s.slats[1]]],
  ['第一根板条 ∩ 座板中间', (s) => [s.slats[0], s.seatC]],
]);
const wSlat = sweep('三角跟第一根板条一起抬', (p) => scene(TOP, p, 'slat1'), [['三角 ∩ 背板远侧块', (s) => [s.lip, s.Pm]]]);

console.log('\n── 做到底（腿 10° · 背 30° · 翻 20°）──');
const E = scene(TOP, END, 'fixed');
console.log(`  背板远侧角：往脚 ${E.G.F.toFixed(1)}、往上 ${E.G.Hh.toFixed(1)}、往里 ${(E.G.a0[0] + HALF).toFixed(1)}；第一根板条转 ${((E.S.ang[0] * 180) / Math.PI).toFixed(1)}°`);
console.log(`  三角（不动）顶面离背板远侧块：骨盆外缘那一点挨着（两条转轴都过这一点）；远侧床边那条边上最近 ${clearance(E.lip, E.Pm, (x) => x < -HALF + 2).toFixed(0)} mm`);
const lifts = [1, 2, 2.5, 3, 4, 6, 9, 12.3].map((phi) => ({ phi, up: R * Math.sin(deg(phi)), o: overlap(scene(TOP, END, phi).lip, scene(TOP, END, phi).Pm, 3) }));
for (const l of lifts) console.log(`  三角单独抬 ${l.phi}°（床边处 ${l.up.toFixed(0)} mm）：穿进背板远侧块 ${fm(l.o)}`);
const maxFree = lifts.filter((l) => l.o.deep < 0.5).pop();

console.log('\n── 翻的过程里，背板的边和第一根板条之间露出来的那道沟（远侧床边处）──');
for (const tip of [5, 10, 15, 20]) {
  const s = scene(TOP, { knee: 10, back: 30, tip }, 'fixed');
  console.log(`  翻 ${tip}°：宽 ${Math.max(0, s.G.F - s.S.a[1]).toFixed(0)}，深 ${s.S.barTop(s.G.F).toFixed(0)}`);
}

console.log('\n── 换一种装法对照 ──');
const wHinge = sweep('板条的铰放在床板面（背板与翻身的转轴仍在床垫顶面）', (p) => scene(TOP, p, 'fixed', 0), [
  ['三角 ∩ 第一根板条', (s) => [s.lip, s.slats[0]]],
  ['第一根板条 ∩ 座板中间', (s) => [s.slats[0], s.seatC]],
  ['第一根板条 ∩ 背板远侧块', (s) => [s.slats[0], s.Pm]],
]);
const wDeck = sweep('所有转轴都放在床板面（Lab 3-1 的另一档）', (p) => scene(0, p, 'fixed'), [
  ['三角 ∩ 背板远侧块', (s) => [s.lip, s.Pm]],
  ['第一根板条 ∩ 背板远侧块', (s) => [s.slats[0], s.Pm]],
]);

// ───────────────────────── 剖面图 ─────────────────────────
const XS = -HALF + 40; // 远侧床边里面 40 mm
/** 一块刚体被「座板坐标里 x = XS」这张竖面切到的截面（往脚 fwd，高 z） */
function section(body, seatF) {
  const FB = frameOf(body.f);
  const V = (p) => toLocal(seatF, toWorld(FB, p));
  const top = body.poly.map(([x, y]) => V([x, y, body.z1]));
  const bot = body.poly.map(([x, y]) => V([x, y, body.z0]));
  const pts = [];
  const cut = (p, q) => { if ((p[0] - XS) * (q[0] - XS) > 0 || p[0] === q[0]) return; const t = (XS - p[0]) / (q[0] - p[0]); pts.push([p[1] + (q[1] - p[1]) * t - HIP, p[2] + (q[2] - p[2]) * t]); };
  const n = top.length;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; cut(top[i], top[j]); cut(bot[i], bot[j]); cut(top[i], bot[i]); }
  if (pts.length < 3) return [];
  // 凸包
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const crs = (o, a, c) => (a[0] - o[0]) * (c[1] - o[1]) - (a[1] - o[1]) * (c[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length > 1 && crs(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.slice().reverse()) { while (up.length > 1 && crs(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}

const FONT = `font-family="'Noto Sans CJK SC','PingFang SC','Source Han Sans SC','WenQuanYi Zen Hei',sans-serif"`;
const PAPER = '#fbfaf7', INK = '#222', MUTE = '#8a847a', HAIR = '#cfc8ba', SOFT = '#e4dfd5', ACC = '#315b72', ACC_L = '#c9d8e2';
const K = 0.62; // px / mm
const PW = 292, PH = 300, M = 34, GAP = 14;
const W = M * 2 + PW * 4 + GAP * 3, H = 484;
const T = (x, y, s, o = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${o.size ?? 11}" fill="${o.fill ?? INK}" text-anchor="${o.anchor ?? 'start'}" ${o.bold ? 'font-weight="700"' : ''} ${FONT}>${s}</text>`;
const PANELS = [
  { name: '翻到一半 · 三角不动', pose: { knee: 10, back: 30, tip: 10 }, lip: 'fixed', note: (s) => `沟 宽 ${Math.max(0, s.G.F - s.S.a[1]).toFixed(0)} · 深 ${s.S.barTop(s.G.F).toFixed(0)}` },
  { name: '做到底 · 三角不动', pose: END, lip: 'fixed', note: () => `碰背板 0 · 被第一根板条切进 ${wFixed['三角 ∩ 第一根板条'].deep.toFixed(0)}` },
  { name: `做到底 · 三角抬 ${maxFree.phi}°`, pose: END, lip: maxFree.phi, note: () => `床边处抬 ${maxFree.up.toFixed(0)} · 刚好不碰背板` },
  { name: '做到底 · 跟第一根板条抬', pose: END, lip: 'slat1', note: () => `穿进背板 ${lifts[lifts.length - 1].o.L.toFixed(2)} L · 最深 ${lifts[lifts.length - 1].o.deep.toFixed(0)}` },
];
let g = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${PAPER}"/>`;
g += `<defs><pattern id="hx" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="${INK}" stroke-width="0.8"/></pattern></defs>`;
g += T(M, 30, '座板远侧那块三角 · 抬不抬', { size: 14, bold: true });
g += T(M, 48, `剖面：远侧床边里面 40，顺着床长切 · 座板摆平画 · 单位 mm`, { size: 10, fill: MUTE });
PANELS.forEach((pn, i) => {
  const x0 = M + i * (PW + GAP), y0 = 92;
  const s = scene(TOP, pn.pose, pn.lip);
  const ox = x0 + 150, oy = y0 + PH - 52; // 髋线、床板面
  const X = (f) => ox + f * K, Y = (z) => oy - z * K;
  const path = (poly, o = {}) => (poly.length ? `<path d="M${poly.map((p) => `${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('L')}Z" fill="${o.fill ?? 'none'}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 0.9}" stroke-linejoin="round"/>` : '');
  g += `<clipPath id="c${i}"><rect x="${x0}" y="${y0}" width="${PW}" height="${PH}"/></clipPath><g clip-path="url(#c${i})">`;
  const sPm = section(s.Pm, s.seatF), sLip = section(s.lip, s.seatF);
  const sSl = s.slats.map((sl) => section(sl, s.seatF));
  // 座板与床架的基线
  g += `<line x1="${x0}" y1="${Y(-PLATE)}" x2="${x0 + PW}" y2="${Y(-PLATE)}" stroke="${HAIR}" stroke-width="1"/>`;
  sSl.forEach((p) => { g += path(p, { fill: '#ffffff' }); });
  g += path(sPm, { fill: ACC_L, stroke: ACC, w: 1.1 });
  g += path(sLip, { fill: SOFT }) + path(sLip, { fill: 'url(#hx)', stroke: 'none' });
  // 互相穿进去的部分涂黑
  for (const other of [sPm, sSl[0]]) { const ov = sLip.length && other.length ? clipPoly(sLip, other) : []; if (ov.length > 2) g += path(ov, { fill: INK, stroke: 'none' }); }
  // 髋线
  g += `<line x1="${X(0)}" y1="${y0 + 6}" x2="${X(0)}" y2="${Y(-PLATE) + 12}" stroke="${MUTE}" stroke-width="0.7" stroke-dasharray="3 3"/>`;
  g += `</g>`;
  g += `<rect x="${x0}" y="${y0}" width="${PW}" height="${PH}" fill="none" stroke="${HAIR}"/>`;
  g += T(x0, y0 - 9, `0${i + 1}`, { size: 11, fill: ACC, bold: true }) + T(x0 + 22, y0 - 9, pn.name, { size: 11, bold: true });
  g += T(X(0), Y(-PLATE) + 26, '髋', { size: 10, fill: MUTE, anchor: 'middle' });
  if (i === 1) {
    g += T(X(-118), Y(250), '背板', { size: 10, fill: ACC, anchor: 'middle' });
    g += T(X(36), Y(96), '三角', { size: 10, anchor: 'middle' });
    g += T(X(170), Y(318), '板条', { size: 10, fill: MUTE, anchor: 'middle' });
  }
  g += T(x0 + 8, y0 + PH + 18, pn.note(s), { size: 10.5 });
});
const ly = H - 26;
g += `<rect x="${M}" y="${ly - 8}" width="16" height="11" fill="${ACC_L}" stroke="${ACC}"/>` + T(M + 22, ly + 1, '翻起的背板', { size: 10 });
g += `<rect x="${M + 96}" y="${ly - 8}" width="16" height="11" fill="${SOFT}" stroke="${INK}" stroke-width="0.8"/><rect x="${M + 96}" y="${ly - 8}" width="16" height="11" fill="url(#hx)"/>` + T(M + 118, ly + 1, '三角', { size: 10 });
g += `<rect x="${M + 160}" y="${ly - 8}" width="16" height="11" fill="#fff" stroke="${INK}" stroke-width="0.8"/>` + T(M + 182, ly + 1, '板条', { size: 10 });
g += `<rect x="${M + 224}" y="${ly - 8}" width="16" height="11" fill="${INK}"/>` + T(M + 246, ly + 1, '两块互相穿进去的部分', { size: 10 });
g += T(W - M, ly + 1, '按刚体算，泡沫的软硬没有算。', { size: 10, fill: MUTE, anchor: 'end' });
g += `</svg>`;
writeFileSync(join(OUT, 'backrest-lip.svg'), g);
try {
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const br = await chromium.launch();
  const pg = await br.newPage({ deviceScaleFactor: 2 });
  await pg.setViewportSize({ width: W, height: H });
  await pg.setContent(`<html><body style="margin:0">${g}</body></html>`);
  await pg.screenshot({ path: join(OUT, 'backrest-lip.png'), clip: { x: 0, y: 0, width: W, height: H } });
  await br.close();
  console.log(`\n图 → ${join(OUT, 'backrest-lip.png')}`);
} catch (e) {
  console.log('（没有 playwright，只出 SVG）', e.message);
}
void wSlat; void wHinge; void wDeck;
