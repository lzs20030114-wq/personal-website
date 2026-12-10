// 项目三 · 床架机构图（课后清单 3-A3，2026-12-10）。数全部来自 frame.mjs（它再从 src/lib/sleep/backrest.ts 现算）。
//
// 四张（出图原则：只画正投影，黑白为主；墨线 = 放平，石板蓝 = 动作做到头；点划线 = 在床垫里的转轴）：
//   bed-frame-plan  平面：床板下面的件摆在哪（从上往下透过床板看），编号对零件表
//   bed-frame-hip   髋处纵剖：两层 R 300 圆弧槽、滚轮、背推杆与腿推杆，床垫底面的横槽
//   bed-frame-tip   斜线处的剖面：R 280 圆弧板、滚轮、锥销；中线剖面：翻身杠杆与万向球
//   bed-frame-slat  第 1 根板条处的横剖：R 270 圆弧板、钢杆上的滚轮
//
// 用法：node scripts/sleep-backrest/frame-draw.mjs [输出目录=项目三_床架机构]
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { createServer } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const OUT = resolve(process.argv[2] ?? join(root, '项目三_床架机构'));
mkdirSync(OUT, { recursive: true });
const tmp = join(tmpdir(), `frame-${process.pid}.json`);
const run = spawnSync(process.execPath, [join(here, 'frame.mjs'), tmp], { stdio: 'pipe' });
if (run.status !== 0) throw new Error(String(run.stderr));
const F = JSON.parse(readFileSync(tmp, 'utf-8'));
rmSync(tmp);
const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const BR = await server.ssrLoadModule('/src/lib/sleep/backrest.ts');
await server.close();
const { HIP, KNEE, LEN, HALF, T_MAT, PELVIS_EDGE: b, lineX, slatGeom, bedPieces } = BR;
const H = F.h, PLATE = 25;
const G = slatGeom(b, 6);
const d2r = (d) => (d * Math.PI) / 180;

const FONT = `font-family="'Noto Sans CJK SC','Microsoft YaHei','PingFang SC','Source Han Sans SC',sans-serif"`;
const PAPER = '#fbfaf7', INK = '#222', MUTE = '#8a847a', HAIR = '#cfc8ba', SOFT = '#e4dfd5', ACC = '#315b72', ACC_L = '#c9d8e2';
const T = (x, y, s, o = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${o.size ?? 11}" fill="${o.fill ?? INK}" text-anchor="${o.anchor ?? 'start'}" ${o.bold ? 'font-weight="700"' : ''} ${FONT}>${s}</text>`;
const L = (x1, y1, x2, y2, o = {}) => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 0.8}" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''} stroke-linecap="round"/>`;
const poly = (pts, o = {}) => (pts.length ? `<path d="M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}${o.open ? '' : 'Z'}" fill="${o.fill ?? 'none'}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 0.9}" stroke-linejoin="round" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''}/>` : '');
const C = (x, y, r, o = {}) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${o.fill ?? 'none'}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 0.9}"/>`;
const tag = (x, y, n, o = {}) => C(x, y, 7, { fill: PAPER, stroke: o.stroke ?? INK, w: 0.8 }) + T(x, y + 3.5, String(n), { size: 9, anchor: 'middle', fill: o.stroke ?? INK });
const head = (W, Hh) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Hh}" viewBox="0 0 ${W} ${Hh}"><rect width="${W}" height="${Hh}" fill="${PAPER}"/>` +
  `<defs><pattern id="hx" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="${INK}" stroke-width="0.6"/></pattern></defs>`;
const DASH = '9 3 2 3';
const legend = (x, y) => L(x, y, x + 22, y, { w: 1.4 }) + T(x + 28, y + 4, '放平', { size: 10, fill: MUTE }) +
  L(x + 70, y, x + 92, y, { stroke: ACC, w: 1.4 }) + T(x + 98, y + 4, '做到头', { size: 10, fill: MUTE }) +
  L(x + 150, y, x + 180, y, { stroke: ACC, w: 1.2, dash: DASH }) + T(x + 186, y + 4, '转轴（在床垫里）', { size: 10, fill: MUTE });
/** 圆弧槽板的剖面：圆心 (cx, cy) 屏幕坐标，半径 R（mm）、从 a0 到 a1（φ，从正下方量），点 = (cx + dir·R sinφ·s, cy + R cosφ·s) */
function arcBand(cx, cy, s, R, a0, a1, dir = 1, rr = 13, wall = 10) {
  const cap = ((rr + 1 + wall) / R) * (180 / Math.PI);
  const pts = (r, from, to) => { const o = []; for (let i = 0; i <= 40; i++) { const p = d2r(from + ((to - from) * i) / 40); o.push([cx + dir * r * Math.sin(p) * s, cy + r * Math.cos(p) * s]); } return o; };
  const lo = Math.min(a0, a1) - cap, hi = Math.max(a0, a1) + cap;
  const outer = pts(R + rr + 1 + wall, lo, hi), inner = pts(R - rr - 1 - wall, hi, lo);
  const slotO = pts(R + rr + 1, Math.min(a0, a1) - (rr / R) * 57.3, Math.max(a0, a1) + (rr / R) * 57.3);
  const slotI = pts(R - rr - 1, Math.max(a0, a1) + (rr / R) * 57.3, Math.min(a0, a1) - (rr / R) * 57.3);
  return poly([...outer, ...inner], { fill: 'url(#hx)', w: 0.8 }) + poly([...slotO, ...slotI], { fill: PAPER, w: 0.7 });
}
const files = [];

// ───────────────────────── 1. 平面 ─────────────────────────
{
  const W = 1000, Hh = 900, s = 0.36;
  const ox = 80 + HALF * s, oy = 90;
  const X = (x) => ox + x * s, Y = (y) => oy + y * s;
  let g = head(W, Hh);
  g += T(40, 36, '床架：床板下面的件（往 +X 那边翻；往另一边翻的件取镜像）', { size: 14, bold: true });
  g += T(40, 54, '平面，从上往下透过床板看。床宽 1200 以内，下床那一侧床边上不出任何件', { size: 10, fill: MUTE });
  for (const pc of bedPieces(b, G)) g += poly(pc.poly.map(([x, y]) => [X(x), Y(y)]), { stroke: HAIR, w: 0.7 });
  g += poly([[X(-HALF), Y(0)], [X(HALF), Y(0)], [X(HALF), Y(LEN)], [X(-HALF), Y(LEN)]], { w: 1.0 });
  // 转轴
  g += L(X(-HALF - 30), Y(HIP), X(HALF + 30), Y(HIP), { stroke: ACC, w: 1.1, dash: DASH });
  for (const sd of [1, -1]) g += L(X(-sd * b), Y(HIP), X(sd * lineX(0, 1, b)), Y(0), { stroke: ACC, w: 1.1, dash: DASH });
  g += L(X(-b), Y(HIP), X(-b), Y(KNEE), { stroke: ACC, w: 1.0, dash: DASH });
  g += L(X(-HALF - 30), Y(KNEE), X(HALF + 30), Y(KNEE), { stroke: MUTE, w: 0.9, dash: '3 3' });
  // ① 托架（随背转）：x ±455 两根纵梁，到髋往床尾伸到最后一只滚轮
  const carEnd = HIP + 300 * Math.sin(d2r(28 + 4.6));
  g += poly([[X(-455), Y(40)], [X(455), Y(40)], [X(455), Y(carEnd)], [X(-455), Y(carEnd)]], { w: 1.0, dash: '6 3' });
  // ② 髋处两层圆弧槽板（固定在床架上）
  const span = (lo, hi) => [HIP - 300 * Math.sin(d2r(hi)), HIP - 300 * Math.sin(d2r(lo))];
  for (const sd of [1, -1]) {
    const [a0, a1] = span(-28 - 4.6, 28 + 4.6), [c0, c1] = span(-28 - 4.6, 18 + 4.6);
    g += poly([[X(sd * 450), Y(a0)], [X(sd * 460), Y(a0)], [X(sd * 460), Y(a1)], [X(sd * 450), Y(a1)]], { fill: INK, w: 0.5 });
    g += poly([[X(sd * 480), Y(c0)], [X(sd * 490), Y(c0)], [X(sd * 490), Y(c1)], [X(sd * 480), Y(c1)]], { fill: INK, w: 0.5 });
    for (const ph of [-28, -2]) g += C(X(sd * 445), Y(HIP - 300 * Math.sin(d2r(ph))), 13 * s + 1.2);
    for (const ph of [18, -18]) g += C(X(sd * 495), Y(HIP - 300 * Math.sin(d2r(ph))), 13 * s + 1.2);
  }
  // ③ 背推杆、④ 腿推杆
  const act = (A, o = {}) => poly([[X(A.tail[0] - 18), Y(A.tail[1])], [X(A.tail[0] + 18), Y(A.tail[1])], [X(A.head[0] + 18), Y(A.head[1])], [X(A.head[0] - 18), Y(A.head[1])]], { fill: o.fill ?? SOFT, w: 0.9 });
  g += act(F.backAct) + act(F.legAct);
  // ⑤ ⑧ 翻身的圆弧板（每条斜线上半段两块、下半段一块，板面垂直于斜线）+ ⑥ 锥销
  const perp = F.tipStations.perp;
  for (const st of F.tipStations.rows) for (const sd of [1, -1]) {
    const x0 = st.x * sd, y0 = st.y, pp = [perp[0] * sd, perp[1]];
    const ends = [-16 - 4.9, 18 + 4.9].map((ph) => [x0 + pp[0] * 280 * Math.sin(d2r(ph)), y0 + pp[1] * 280 * Math.sin(d2r(ph))]);
    g += L(X(ends[0][0]), Y(ends[0][1]), X(ends[1][0]), Y(ends[1][1]), { w: 4.2, stroke: INK });
    g += L(X(ends[0][0]), Y(ends[0][1]), X(ends[1][0]), Y(ends[1][1]), { w: 2.2, stroke: PAPER });
  }
  for (const q of F.lock.pins) g += C(X(q.p[0]), Y(q.p[1]), 3.2, { fill: INK, w: 0 });
  // 托架平放时的落座：床架床头横梁内侧的两只托
  for (const sd of [1, -1]) { const Lg = F.headLedge; g += poly([[X(sd * Lg.x[0]), Y(Lg.y[0])], [X(sd * Lg.x[1]), Y(Lg.y[0])], [X(sd * Lg.x[1]), Y(Lg.y[1])], [X(sd * Lg.x[0]), Y(Lg.y[1])]], { fill: PAPER, w: 0.9 }); }
  // 侧板的落座：托架纵梁顶上的垫（床头外侧的座、髋外侧的平垫）
  for (const sd of [1, -1]) for (const [c, h] of [[F.sideRest.seat, 40], [F.sideRest.pad, 20]]) g += poly([[X(sd * c[0] - 12), Y(c[1] - h)], [X(sd * c[0] + 12), Y(c[1] - h)], [X(sd * c[0] + 12), Y(c[1] + h)], [X(sd * c[0] - 12), Y(c[1] + h)]], { fill: MUTE, w: 0 });
  // ⑦ 凸轮鼓与推拉线
  const D = F.lock.drum;
  for (const q of F.lock.pins) g += L(X(D[0]), Y(D[1]), X(q.p[0]), Y(q.p[1]), { stroke: MUTE, w: 0.7, dash: '2 3' });
  g += poly([[X(D[0] - 45), Y(D[1] - 22)], [X(D[0] + 45), Y(D[1] - 22)], [X(D[0] + 45), Y(D[1] + 22)], [X(D[0] - 45), Y(D[1] + 22)]], { fill: PAPER, w: 1.0 });
  // ⑨ 翻身杠杆、推杆、万向球与钢垫
  const Lv = F.tipLever;
  g += poly([[X(-14), Y(Lv.tail[1])], [X(14), Y(Lv.tail[1])], [X(14), Y(Lv.pivot[1])], [X(-14), Y(Lv.pivot[1])]], { fill: SOFT, w: 0.9 });
  g += L(X(0), Y(Lv.pivot[1]), X(0), Y(Lv.pivot[1] + Lv.ballArm[1]), { w: 2.2 });
  g += C(X(0), Y(Lv.pivot[1] + Lv.ballArm[1]), 20 * s);
  const st0 = Lv.flatStop; g += poly([[X(st0[0] - 15), Y(st0[1] - 12)], [X(st0[0] + 15), Y(st0[1] - 12)], [X(st0[0] + 15), Y(st0[1] + 12)], [X(st0[0] - 15), Y(st0[1] + 12)]], { fill: INK, w: 0 });
  g += poly([[X(-80), Y(180)], [X(80), Y(180)], [X(80), Y(280)], [X(-80), Y(280)]], { stroke: ACC, w: 0.9, dash: '3 2' });
  // ⑩ 板条：每根一对圆弧板（座板框上）；⑪ 凸轮轴、凸轮、减速电机
  const Cm = F.slats.cam;
  const midNear = (k) => { const c0 = G.cut(k - 1), c1 = G.cut(k); return HIP + (c0.near + c1.near) / 2; };
  for (let k = 1; k <= 6; k++) for (const dy of [-F.slats.pairGap / 2, F.slats.pairGap / 2]) g += L(X(F.slats.plateX[0]), Y(midNear(k) + dy), X(F.slats.plateX[1]), Y(midNear(k) + dy), { w: 1.6 });
  g += L(X(Cm.x), Y(Cm.y0), X(Cm.x), Y(Cm.y1), { w: 2.0 });
  for (const c of F.slats.cams) g += poly([[X(Cm.x - 12), Y(c.y - Cm.width / 2)], [X(Cm.x + 12), Y(c.y - Cm.width / 2)], [X(Cm.x + 12), Y(c.y + Cm.width / 2)], [X(Cm.x - 12), Y(c.y + Cm.width / 2)]], { fill: INK, w: 0 });
  { const m = Cm.motor; g += poly([[X(m[0] - 40), Y(m[1] - 30)], [X(m[0] + 40), Y(m[1] - 30)], [X(m[0] + 40), Y(m[1] + 30)], [X(m[0] - 40), Y(m[1] + 30)]], { fill: SOFT, w: 0.9, dash: '4 2' }); }
  // ⑫ 膝铰（板面）、⑬ 床尾滚轮与导轨
  for (const sd of [1, -1]) { g += L(X(sd * 560), Y(LEN - 60), X(sd * 560), Y(LEN + 30), { w: 2.0 }); g += C(X(sd * 560), Y(LEN - 10), 12 * s + 1, { fill: PAPER }); }
  for (const x of [-130, -45, 45, 130]) g += poly([[X(x - 40), Y(KNEE - 6)], [X(x + 40), Y(KNEE - 6)], [X(x + 40), Y(KNEE + 6)], [X(x - 40), Y(KNEE + 6)]], { fill: INK, w: 0 });
  // 编号
  const tg = [
    [1, -455, 300, -1], [2, 470, HIP + 130, 1], [3, 40, 1250, 1], [4, -40, 1080, -1], [5, 284, 100, 1], [6, -335, 128, -1],
    [7, F.lock.drum[0], F.lock.drum[1], 1], [8, -F.tipStations.rows.find((q) => q.k === 'lower').x, F.tipStations.rows.find((q) => q.k === 'lower').y, 1], [9, 0, 430, -1], [10, -150, 1150, 1], [11, F.slats.cam.x, 1200, -1], [12, 130, KNEE, 1], [13, 560, LEN - 10, 1],
  ];
  for (const [n, x, y, sd] of tg) { const tx = sd > 0 ? X(HALF) + 40 : X(-HALF) - 40; g += L(X(x), Y(y), tx + (sd > 0 ? -7 : 7), Y(y), { stroke: MUTE, w: 0.5 }); g += tag(tx, Y(y), n); }
  // 尺寸
  g += T(X(-HALF), Y(LEN) + 22, '1200', { size: 10, fill: MUTE });
  g += T(X(HALF) + 70, Y(HIP) + 4, '髋 935', { size: 10, fill: MUTE }) + T(X(HALF) + 70, Y(KNEE) + 4, '膝 1334', { size: 10, fill: MUTE });
  g += legend(40, Hh - 26);
  files.push(['bed-frame-plan', { svg: g + '</svg>', W, H: Hh }]);
}

// ───────────────────────── 2. 髋处纵剖 ─────────────────────────
{
  const W = 1000, Hh = 560, s = 0.62;
  const y0 = 560, ox = 60, oz = 320; // 屏幕 = (ox + (y − y0)·s, oz − z·s)
  const P = (y, z) => [ox + (y - y0) * s, oz - z * s];
  const rot = ([y, z], deg) => { const a = d2r(deg); const dy = y - HIP, dz = z - H; return [HIP + dy * Math.cos(a) + dz * Math.sin(a) * -1 * -1 * 1 - 0, H + dz * Math.cos(a) - dy * Math.sin(a)]; };
  // 绕髋轴转：背往上（床头那头抬）= 负 y 一侧往上；腿往上 = 正 y 一侧往上
  const rB = (p, deg) => { const a = d2r(deg); const dy = p[0] - HIP, dz = p[1] - H; return [HIP + dy * Math.cos(a) + dz * Math.sin(a), H + dz * Math.cos(a) - dy * Math.sin(a)]; };
  const rS = (p, deg) => rB(p, -deg);
  void rot;
  let g = head(W, Hh);
  g += T(40, 36, '髋处纵剖（x = 455 / 485 两层槽板，投影重叠）', { size: 14, bold: true });
  g += T(40, 54, '背 30°、腿 10° 都绕同一根转轴：高出床板面 195，在床垫里；床板下面用圆心落在这根轴上的圆弧槽带着板转', { size: 10, fill: MUTE });
  const toS = (pts) => pts.map(([y, z]) => P(y, z));
  // 床垫（放平）与底面横槽
  g += poly(toS([[y0, 0], [1450, 0], [1450, T_MAT], [y0, T_MAT]]), { stroke: HAIR, w: 0.8 });
  g += L(...P(HIP, 0), ...P(HIP, H - 25), { w: 1.6 });
  // 床板（放平）：背板与座板，在髋线断开
  g += poly(toS([[y0, -PLATE], [HIP, -PLATE], [HIP, 0], [y0, 0]]), { fill: SOFT, w: 0.9 });
  g += poly(toS([[HIP, -PLATE], [1450, -PLATE], [1450, 0], [HIP, 0]]), { fill: SOFT, w: 0.9 });
  // 做到头：背 30°、腿 10°
  g += poly(toS([[y0, -PLATE], [HIP, -PLATE], [HIP, 0], [y0, 0]].map((p) => rB(p, 30))), { stroke: ACC, w: 1.1 });
  g += poly(toS([[HIP, -PLATE], [KNEE, -PLATE], [KNEE, 0], [HIP, 0]].map((p) => rS(p, 10))), { stroke: ACC, w: 1.1 });
  // 槽板（两层同一个圆）
  const [cx, cy] = P(HIP, H);
  g += arcBand(cx, cy, s, 300, -28, 28, -1);
  // 滚轮：托架 φ −28 / −2 → 2 / 28；座板 18 / −18 → 8 / −28（φ 往床头为正 ⇒ 屏幕往左）
  const roll = (ph, col) => C(cx - 300 * Math.sin(d2r(ph)) * s, cy + 300 * Math.cos(d2r(ph)) * s, 13 * s, { stroke: col, w: 1.1, fill: col === INK ? PAPER : ACC_L });
  for (const ph of [-28, -2, 18, -18]) g += roll(ph, INK);
  for (const ph of [2, 28, 8, -28]) g += roll(ph, ACC);
  // 背推杆、腿推杆（投影）
  const A = F.backAct, Lg = F.legAct;
  const head30 = rB([A.head[1], A.head[2]], 30), leg10 = rS([Lg.head[1], Lg.head[2]], 10);
  const rod = (p, q, col, w) => L(...P(...p), ...P(...q), { stroke: col, w });
  g += rod([A.tail[1], A.tail[2]], [A.head[1], A.head[2]], INK, 5) + rod([A.tail[1], A.tail[2]], [A.head[1], A.head[2]], SOFT, 3);
  g += rod([A.tail[1], A.tail[2]], head30, ACC, 1.4);
  g += L(...P(HIP, H), ...P(A.head[1], A.head[2]), { stroke: MUTE, w: 0.6, dash: '2 2' }) + L(...P(HIP, H), ...P(...head30), { stroke: ACC, w: 0.6, dash: '2 2' });
  g += rod([Lg.tail[1], Lg.tail[2] - 8], [Lg.head[1], Lg.head[2] - 8], MUTE, 1.2);
  g += rod([Lg.tail[1], Lg.tail[2] - 8], [leg10[0], leg10[1] - 8], ACC, 0.9);
  for (const p of [[A.tail[1], A.tail[2]], [A.head[1], A.head[2]], head30]) g += C(...P(...p), 3, { fill: INK, w: 0 });
  // 转轴
  g += C(cx, cy, 4, { fill: ACC, w: 0 }) + L(cx - 40, cy, cx + 40, cy, { stroke: ACC, w: 1.0, dash: DASH });
  g += T(cx + 10, cy - 10, '转轴', { size: 10, fill: ACC });
  // 尺寸
  const dim = (yA, zA, yB, zB, txt, o = {}) => { const [a, bb] = [P(yA, zA), P(yB, zB)]; return L(...a, ...bb, { stroke: MUTE, w: 0.6 }) + T((a[0] + bb[0]) / 2 + (o.dx ?? 6), (a[1] + bb[1]) / 2 + (o.dy ?? 4), txt, { size: 10, fill: MUTE }); };
  g += dim(HIP + 330, 0, HIP + 330, H, '195');
  g += dim(HIP - 300 * Math.sin(d2r(-40)), H - 300 * Math.cos(d2r(-40)), HIP, H, 'R 300', { dx: 14, dy: 10 });
  g += T(...P(HIP + 8, 40), '床垫底面横槽', { size: 10, fill: MUTE });
  g += T(...P(A.tail[1] - 40, A.tail[2] - 36), '背推杆', { size: 10 }) + T(...P(Lg.tail[1] - 60, Lg.tail[2] - 44), '腿推杆（在另一侧，投影）', { size: 10, fill: MUTE });
  g += T(...P(y0 + 10, -150), `槽板最低 z ${F.hip.carrier.slot.zBottom.toFixed(0)}；槽壁上沿离床板底 ${F.hip.carrier.slot.clear.toFixed(1)}`, { size: 10, fill: MUTE });
  g += legend(40, Hh - 24);
  files.push(['bed-frame-hip', { svg: g + '</svg>', W, H: Hh }]);
}

// ───────────────────────── 3. 斜线处剖面 + 中线剖面（翻身杠杆）─────────────────────────
{
  const W = 1000, Hh = 560, s = 0.62;
  let g = head(W, Hh);
  g += T(40, 36, '翻身：斜线上一站（左）· 中线上的杠杆（右）', { size: 14, bold: true });
  g += T(40, 54, '左：垂直于 +X 斜线、在 y 100 处剖开，顺着斜线往床头看。右：中线处，从 +X 那边看（翻过去的 T 画的是球顶着的那一条）', { size: 10, fill: MUTE });
  // 左：u 往 T 那边为正（屏幕往右），z 往上
  const cx = 260, cy = 300 - H * s;
  const P = (u, z) => [cx + u * s, 300 - z * s];
  const rT = ([u, z], deg) => { const a = d2r(deg); const du = u, dz = z - H; return [du * Math.cos(a) + dz * Math.sin(a), H + dz * Math.cos(a) - du * Math.sin(a)]; };
  // T 往上翻：T 在 u > 0，绕 (0, H) 转、外缘抬起 ⇒ 用 −deg
  const boardT = [[0, -PLATE], [230, -PLATE], [230, 0], [0, 0]], boardP = [[-300, -PLATE], [0, -PLATE], [0, 0], [-300, 0]];
  g += poly(boardP.map((p) => P(...p)), { fill: SOFT, w: 0.9 }) + poly(boardT.map((p) => P(...p)), { fill: SOFT, w: 0.9 });
  g += poly(boardT.map((p) => P(...rT(p, -20))), { stroke: ACC, w: 1.1 });
  g += L(...P(-300, T_MAT), ...P(230, T_MAT), { stroke: HAIR, w: 0.8 });
  // 圆弧板（在 Pp 上）：φ 往 T 那边为正 ⇒ 屏幕 x = cx + R sinφ·s（frame.mjs 里 φ −22 在 Pp 下面）
  g += arcBand(cx, 300 - H * s, s, 280, -16, 18, 1);
  const roll = (ph, col) => C(cx + 280 * Math.sin(d2r(ph)) * s, 300 - (H - 280 * Math.cos(d2r(ph))) * s, 13 * s, { stroke: col, w: 1.1, fill: col === INK ? PAPER : ACC_L });
  for (const ph of [-16, -2]) g += roll(ph, INK);
  for (const ph of [4, 18]) g += roll(ph, ACC);
  // 滚轮架（第七版）：滚轮平放时在缝的另一边（Pp 底下），所以滚轮架是一块和弧板同心的弧形板（半径 254–296），
  // 在 φ +12（T 自己那一侧）一根短柱接到 T 的底面，沿同一个圆伸过缝去托住两只滚轮；在弧板后面，这里画虚线
  const band = (r0, r1, a0, a1) => { const pts = []; for (let k = 0; k <= 16; k++) { const ph = d2r(a0 + ((a1 - a0) * k) / 16); pts.push(P(r1 * Math.sin(ph), H - r1 * Math.cos(ph))); } for (let k = 16; k >= 0; k--) { const ph = d2r(a0 + ((a1 - a0) * k) / 16); pts.push(P(r0 * Math.sin(ph), H - r0 * Math.cos(ph))); } return pts; };
  g += poly(band(254, 296, -20, 16), { w: 0.9, dash: '3 2' });
  { const ph = d2r(12), p = [254 * Math.sin(ph), H - 254 * Math.cos(ph)]; g += L(...P(p[0], p[1]), ...P(p[0], -PLATE), { w: 1.4 }); }
  // 锥销：顺着斜线方向（垂直于这张剖面），从弧板内壁的厚度里（半径 R − 19）穿过去插进滚轮架
  const pin = [261 * Math.sin(d2r(-9)), H - 261 * Math.cos(d2r(-9))];
  g += C(...P(pin[0], pin[1]), 3.4, { fill: INK, w: 0 });
  g += C(cx, cy, 4, { fill: ACC, w: 0 }) + T(cx + 8, cy - 8, '斜线（转轴）', { size: 10, fill: ACC });
  g += T(...P(-290, -50), 'Pp（不动）', { size: 10 }) + T(...P(120, -50), 'T', { size: 10, bold: true }) + T(...P(60, 150), 'T 翻 20°', { size: 10, fill: ACC });
  g += T(...P(-160, -150), 'R 280 圆弧板（装在 Pp 上）', { size: 10, fill: MUTE }) + T(...P(-300, -95), '锥销（Ø10，穿弧板内壁）', { size: 10 }) + T(...P(70, -118), '滚轮架（在弧板后面，接到 T）', { size: 10, fill: MUTE });
  g += T(...P(-290, -215), '每条斜线三块这样的弧板：上半段两块（沿斜线相隔 275），下半段一块', { size: 10, fill: MUTE });
  g += T(...P(-290, -185), `槽壁上沿离板底 ${F.tipStations.rows[0].slot.clear.toFixed(1)}，弧板最低 z ${F.tipStations.rows[0].slot.zBottom.toFixed(0)}`, { size: 10, fill: MUTE });
  // 右：中线剖面，y 往右，z 往上
  const Lv = F.tipLever;
  const ox = 590, oy = 300;
  const Q = (y, z) => [ox + (y - 60) * s * 0.95, oy - z * s * 0.95];
  g += poly([[0, -PLATE], [640, -PLATE], [640, 0], [0, 0]].map((p) => Q(...p)), { fill: SOFT, w: 0.9 });
  g += poly([[180, -PLATE - Lv.pad], [280, -PLATE - Lv.pad], [280, -PLATE], [180, -PLATE]].map((p) => Q(...p)), { fill: INK, w: 0 });
  const ball = (psi) => { const a = d2r(psi); const [, y, z] = Lv.ballArm; return [Lv.pivot[1] + y * Math.cos(a) - z * Math.sin(a), Lv.pivot[2] + y * Math.sin(a) + z * Math.cos(a)]; };
  const low = (psi) => { const a = d2r(psi); return [Lv.pivot[1] + Lv.down * Math.sin(a), Lv.pivot[2] - Lv.down * Math.cos(a)]; };
  for (const [psi, col] of [[Lv.psiRest, INK], [Lv.psiEnd, ACC]]) {
    const bl = ball(psi), lo = low(psi), pv = [Lv.pivot[1], Lv.pivot[2]];
    g += poly([Q(...bl), Q(...pv), Q(...lo)], { open: true, stroke: col, w: col === INK ? 2.4 : 1.2 });
    g += C(...Q(...bl), Lv.ballR * s * 0.95, { stroke: col, w: 1.0, fill: col === INK ? PAPER : ACC_L });
    g += L(...Q(Lv.tail[1], Lv.tail[2]), ...Q(...lo), { stroke: col, w: col === INK ? 5 : 1.4 });
    if (col === INK) g += L(...Q(Lv.tail[1], Lv.tail[2]), ...Q(...lo), { stroke: SOFT, w: 3 });
  }
  { // T 翻 20° 后，x = 0 那一条（在托架坐标里，背放平）
    // 画 T 上球顶着的那一条（T 自己坐标里 x = 接触点的 x；翻过去以后它正好落在 x ≈ 0 的上方）
    const xc = Lv.contact[2][0];
    const tp = [[0, -PLATE], [611, -PLATE], [611, 0], [0, 0]].map(([y, z]) => BR.xf([xc, y, z], 'T', { back: 0, knee: 0, tip: 20, side: 1 }, b, H));
    g += poly(tp.map((q) => Q(q[1], q[2])), { stroke: ACC, w: 1.1 });
    const pd = [[180, -PLATE - Lv.pad], [280, -PLATE - Lv.pad], [280, -PLATE], [180, -PLATE]].map(([y, z]) => BR.xf([xc, y, z], 'T', { back: 0, knee: 0, tip: 20, side: 1 }, b, H));
    g += poly(pd.map((q) => Q(q[1], q[2])), { fill: ACC, w: 0 });
  }
  g += poly([[Lv.flatStop[1] - 15, -PLATE - 30], [Lv.flatStop[1] + 15, -PLATE - 30], [Lv.flatStop[1] + 15, -PLATE], [Lv.flatStop[1] - 15, -PLATE]].map((p) => Q(...p)), { fill: INK, w: 0 }) + T(...Q(Lv.flatStop[1] - 60, -PLATE - 75), '下挡（定平位，可调）', { size: 10, fill: MUTE });
  g += C(...Q(Lv.pivot[1], Lv.pivot[2]), 3.5, { fill: INK, w: 0 }) + C(...Q(Lv.tail[1], Lv.tail[2]), 3.5, { fill: INK, w: 0 });
  g += T(...Q(Lv.tail[1] - 30, Lv.tail[2] - 30), '翻身推杆', { size: 10 }) + T(...Q(420, -45), '← 钢垫在 T 底面', { size: 10, fill: MUTE });
  g += T(...Q(20, -200), `推杆 ${Lv.Lrest.toFixed(0)} → ${Lv.Lend.toFixed(0)}，行程 ${Lv.stroke.toFixed(0)}；球顶着 T、不连死，翻回靠自重`, { size: 10, fill: MUTE });
  g += legend(40, Hh - 24);
  files.push(['bed-frame-tip', { svg: g + '</svg>', W, H: Hh }]);
}

// ───────────────────────── 4. 第 1 根板条处横剖 ─────────────────────────
{
  const W = 1000, Hh = 510, s = 0.82;
  let g = head(W, Hh);
  g += T(40, 36, '板条：第 1 根处的横剖，从床头往床尾看', { size: 14, bold: true });
  g += T(40, 54, '板条绕纵线 x −180（高出床板面 195）转；一对 R 270 圆弧板管住它，一根凸轮轴把它顶起来', { size: 10, fill: MUTE });
  const ox = 560, oz = 300;
  const P = (x, z) => [ox + x * s * -1 * -1 + 0, oz - z * s]; // 屏幕 x 与床的 x 同向（−X 在左）
  const AX = -b;
  const rot = ([x, z], deg) => { const a = d2r(deg); const dx = x - AX, dz = z - H; return [AX + dx * Math.cos(a) + dz * Math.sin(a), H + dz * Math.cos(a) - dx * Math.sin(a)]; };
  const th = F.slats.design[0];
  const slat = [[-HALF, -PLATE], [AX, -PLATE], [AX, 0], [-HALF, 0]];
  g += poly([[AX, -PLATE], [520, -PLATE], [520, 0], [AX, 0]].map((p) => P(...p)), { fill: SOFT, w: 0.9 });
  g += poly(slat.map((p) => P(...p)), { fill: SOFT, w: 0.9 });
  g += poly(slat.map((p) => P(...rot(p, th))), { stroke: ACC, w: 1.1 });
  g += L(...P(-HALF, T_MAT), ...P(520, T_MAT), { stroke: HAIR, w: 0.8 });
  // 耐磨条
  const Cm = F.slats.cam, off = Math.max(...F.slats.cams.map((c) => c.offset));
  g += poly([[Cm.x - off - 10, -PLATE - 3], [Cm.x + F.slats.slide + 10, -PLATE - 3], [Cm.x + F.slats.slide + 10, -PLATE], [Cm.x - off - 10, -PLATE]].map((p) => P(...p)), { fill: INK, w: 0 });
  // 圆弧板（在座板中段下面）：φ 往外（−x）为正，x = AX − R sinφ
  g += arcBand(...P(AX, H), s, 270, -18, -6 + F.slats.thMax, -1, 10, 6);
  const roll = (ph, col) => C(...P(AX - 270 * Math.sin(d2r(ph)), H - 270 * Math.cos(d2r(ph))), 10 * s, { stroke: col, w: 1.1, fill: col === INK ? PAPER : ACC_L });
  for (const ph of [-18, -6]) g += roll(ph, INK);
  for (const ph of [-18 + th, -6 + th]) g += roll(ph, ACC);
  // 凸轮（第 1 根那片）：轮廓点在凸轮自己的坐标里（frame.mjs 按平底从动件算），逆时针转 ψ；平时停在 −5°，做到头转到对应的角
  const pts0 = F.slats.camPts[0];
  const a0 = Math.atan2(-pts0[pts0.length - 1][0], pts0[pts0.length - 1][1]);
  const back = []; for (let i = 1; i <= 40; i++) { const a = a0 - d2r(15) - ((2 * Math.PI - d2r(15) - (Math.abs(a0) + d2r(15))) * i) / 40; back.push([-Cm.r0 * Math.sin(a), Cm.r0 * Math.cos(a)]); }
  const shape = [...pts0, ...back];
  const turn = (deg) => shape.map(([x, z]) => { const q = d2r(deg); return P(Cm.x + x * Math.cos(q) - z * Math.sin(q), Cm.z + x * Math.sin(q) + z * Math.cos(q)); });
  const psiEnd = Cm.travel * (F.slats.design[0] / F.slats.thMax);
  g += poly(turn(-Cm.dwell), { fill: PAPER, w: 1.0 }) + poly(turn(psiEnd), { stroke: ACC, w: 1.1 });
  g += C(...P(Cm.x, Cm.z), 3, { fill: INK, w: 0 });
  g += T(...P(Cm.x + 60, Cm.z - 40), '逆时针', { size: 10, fill: MUTE });
  g += C(...P(AX, H), 4, { fill: ACC, w: 0 }) + T(...P(AX + 8, H + 12), '纵线（转轴）', { size: 10, fill: ACC });
  g += T(...P(-HALF, -60), '第 1 根板条', { size: 10 }) + T(...P(-60, -60), '座板中段（不动）', { size: 10 });
  g += T(...P(-HALF, 150), `转 ${th.toFixed(1)}°`, { size: 11, fill: ACC, bold: true });
  g += T(...P(-HALF + 10, -150), '凸轮轴（每侧一根，蜗杆减速电机带）· 板条底贴淬硬钢条', { size: 10, fill: MUTE }) + T(...P(-170, -120), 'R 270 圆弧板（每根板条一对，分在两条边下）', { size: 10, fill: MUTE });
  g += T(...P(-HALF, -180), `六片凸轮各按自己的升程走，六根板条都到设计角：${F.slats.design.map((v) => v.toFixed(1)).join(' / ')}°（背 30°、腿 10°、翻 20°）`, { size: 10, fill: MUTE });
  g += legend(40, Hh - 24);
  files.push(['bed-frame-slat', { svg: g + '</svg>', W, H: Hh }]);
}

// ───────────────────────── 5. 硬件装在哪、线从哪过（平面）─────────────────────────
{
  const HW = F.hardware;
  const W = 1000, Hh = 960, s = 0.36;
  const ox = 80 + HALF * s, oy = 140;
  const X = (x) => ox + x * s, Y = (y) => oy + y * s;
  const box = (x0, x1, y0, y1, o = {}) => poly([[X(x0), Y(y0)], [X(x1), Y(y0)], [X(x1), Y(y1)], [X(x0), Y(y1)]], o);
  const route = (pts, o = {}) => poly(pts.map(([x, y]) => [X(x), Y(y)]), { open: true, stroke: o.stroke ?? INK, w: o.w ?? 1.1, dash: o.dash });
  // 过活动处的弯：一个小圈里一道下垂的弧
  const loop = (x, y) => C(X(x), Y(y), 9, { fill: PAPER, stroke: ACC, w: 1.2 }) + `<path d="M${(X(x) - 5).toFixed(1)} ${(Y(y) - 2).toFixed(1)}Q${X(x).toFixed(1)} ${(Y(y) + 8).toFixed(1)} ${(X(x) + 5).toFixed(1)} ${(Y(y) - 2).toFixed(1)}" fill="none" stroke="${ACC}" stroke-width="1.2"/>`;
  let g = head(W, Hh);
  g += T(40, 36, '硬件装在哪、线从哪过', { size: 14, bold: true });
  g += T(40, 54, '平面，从上往下透过床板看。圈 = 线过活动处留的下垂弯；蓝线 = 跟着板一起动的那一段', { size: 10, fill: MUTE });
  // 床板与转轴
  for (const pc of bedPieces(b, G)) g += poly(pc.poly.map(([x, y]) => [X(x), Y(y)]), { stroke: HAIR, w: 0.7 });
  g += poly([[X(-HALF), Y(0)], [X(HALF), Y(0)], [X(HALF), Y(LEN)], [X(-HALF), Y(LEN)]], { w: 1.0 });
  g += L(X(-HALF - 30), Y(HIP), X(HALF + 30), Y(HIP), { stroke: MUTE, w: 0.8, dash: DASH });
  for (const sd of [1, -1]) g += L(X(-sd * b), Y(HIP), X(sd * lineX(0, 1, b)), Y(0), { stroke: MUTE, w: 0.8, dash: DASH });
  // 机构件只画轮廓（淡）：托架、翻身的弧板、中线上的翻身推杆与凸轮鼓、两根推杆、凸轮轴
  g += box(-455, 455, 40, HIP + 160, { stroke: HAIR, w: 0.9, dash: '6 3' });
  for (const st of F.tipStations.rows) for (const sd of [1, -1]) {
    const pp = [F.tipStations.perp[0] * sd, F.tipStations.perp[1]];
    const e = [-21, 23].map((ph) => [st.x * sd + pp[0] * 280 * Math.sin(d2r(ph)), st.y + pp[1] * 280 * Math.sin(d2r(ph))]);
    g += L(X(e[0][0]), Y(e[0][1]), X(e[1][0]), Y(e[1][1]), { w: 3, stroke: HAIR });
  }
  g += box(-14, 14, F.tipLever.pivot[1], F.tipLever.tail[1], { stroke: HAIR, fill: SOFT, w: 0.7 });
  g += box(-30, 30, F.lock.drum[1] - 22, F.lock.drum[1] + 22, { stroke: HAIR, fill: SOFT, w: 0.7 });
  for (const A of [F.backAct, F.legAct]) g += box(A.tail[0] - 16, A.tail[0] + 16, Math.min(A.tail[1], A.head[1]), Math.max(A.tail[1], A.head[1]), { stroke: HAIR, fill: SOFT, w: 0.7 });
  for (const sd of [1, -1]) { g += L(X(sd * 400), Y(F.slats.cam.y0), X(sd * 400), Y(F.slats.cam.y1), { stroke: HAIR, w: 2 }); const m = F.slats.cam.motor; g += box(-sd * m[0] - 40, -sd * m[0] + 40, m[1] - 30, m[1] + 30, { stroke: HAIR, fill: SOFT, w: 0.7 }); }
  // 线：床架上的（墨线）
  const cx = (HW.controller.x[0] + HW.controller.x[1]) / 2, px = (HW.psu.x[0] + HW.psu.x[1]) / 2, cy = 1600;
  const camM = F.slats.cam.motor;
  const pin = (side, st) => F.lock.pins.find((q) => q.side === side && q.station === st).p;
  g += route([[HW.psu.x[1], cy], [530, cy], [530, 1075], [HW.loops[0].at[0], HW.loops[0].at[1]]]);
  for (const sd of [1, -1]) g += route([[sd > 0 ? HW.psu.x[1] : HW.controller.x[0], cy + 25], [sd * 548, cy + 25], [sd * 548, 1160], [sd * 520, 1120]]);
  g += route([[HW.controller.x[0], cy - 25], [-566, cy - 25], [-566, -50], [HW.lamp.x[0], HW.lamp.y]]);
  g += route([[F.backAct.tail[0], HW.psu.y[0]], [F.backAct.tail[0], F.backAct.tail[1]]]) + route([[F.legAct.tail[0], HW.controller.y[0]], [F.legAct.tail[0], F.legAct.tail[1]]]);
  for (const sd of [1, -1]) g += route([[sd * 548, 1160], [sd * 578, 1160], [sd * 578, HW.keys.at[1] + HW.keys.len / 2]], { w: 0.8 });
  // 线：跟着托架、座板框、侧板、T 动的（蓝）
  const B_ = { stroke: ACC, w: 1.1 };
  g += route([[HW.loops[0].at[0], HW.loops[0].at[1]], [443, 960], [443, 870], [HW.node.x[1], 830]], B_);
  for (const sd of [1, -1]) g += route([[sd * 520, 1120], [sd * 500, 1050], [-sd * camM[0], camM[1] + 30]], B_);
  g += route([[HW.node.x[0], 820], [-434, 820], [-434, 200], [pin(1, 'seat')[0] + 30, pin(1, 'seat')[1]]], B_) + route([[HW.node.x[1], 800], [434, 800], [434, 200], [pin(-1, 'seat')[0] - 30, pin(-1, 'seat')[1]]], B_);
  g += route([[HW.node.x[0], 790], [30, 790], [30, F.lock.drum[1]]], B_) + route([[30, 790], [30, F.tipLever.tail[1]]], B_) + route([[30, 790], [HW.puck.at[0], HW.puck.at[1]]], B_);
  for (const sd of [1, -1]) {
    const lp = [sd * 230, 720];
    g += route([[sd > 0 ? HW.node.x[0] : -230, sd > 0 ? 775 : 820], lp], B_);
    g += route([lp, [sd * HW.shaker.at[0], HW.shaker.at[1] + 60]], B_);
    g += route([lp, [sd * 400, 640], [sd * 490, HW.strip.preamp.y[1]]], B_);
    g += route([lp, [sd * 205, 480], [sd * 330, 300], [pin(sd, 'upper')[0], pin(sd, 'upper')[1]]], { ...B_, w: 0.8 });
  }
  g += route([[30, F.lock.drum[1] - 60], [HW.loops[3].at[0], HW.loops[3].at[1]], [22, 540], [70, 420], [125, 150], [HW.speaker.x[1] - 10, HW.speaker.y[1]]], B_);
  // 硬件
  for (const sd of [1, -1]) {
    g += C(X(sd * HW.shaker.at[0]), Y(HW.shaker.at[1]), HW.shaker.r * s, { fill: SOFT, w: 1.1 }) + C(X(sd * HW.shaker.at[0]), Y(HW.shaker.at[1]), 3, { fill: INK, w: 0 });
    g += box(sd > 0 ? HW.strip.x[0] : -HW.strip.x[1], sd > 0 ? HW.strip.x[1] : -HW.strip.x[0], HW.strip.y - 10, HW.strip.y + 10, { fill: ACC_L, stroke: ACC, w: 0.9 });
    const q = HW.strip.preamp; g += box(sd > 0 ? q.x[0] : -q.x[1], sd > 0 ? q.x[1] : -q.x[0], q.y[1] - 4, q.y[1] + 36, { fill: INK, w: 0 });
    g += box(sd * HW.keys.at[0] - 9, sd * HW.keys.at[0] + 9, HW.keys.at[1] - HW.keys.len / 2, HW.keys.at[1] + HW.keys.len / 2, { fill: PAPER, w: 1.0, dash: '3 2' });
    g += L(X(sd * HW.night.x), Y(HW.night.y[0]), X(sd * HW.night.x), Y(HW.night.y[1]), { stroke: MUTE, w: 2.2, dash: '1 5' });
    for (const st of ['upper', 'seat']) { const q2 = pin(sd, st); g += C(X(q2[0]), Y(q2[1]), 3.4, { fill: INK, w: 0 }); }
  }
  g += C(X(HW.puck.at[0]), Y(HW.puck.at[1]), HW.puck.r * s, { fill: SOFT, w: 1.1 });
  g += box(HW.speaker.x[0], HW.speaker.x[1], HW.speaker.y[0], HW.speaker.y[1], { fill: SOFT, w: 1.1 });
  g += box(HW.node.x[0], HW.node.x[1], HW.node.y[0], HW.node.y[1], { fill: INK, w: 0 });
  g += box(HW.controller.x[0], HW.controller.x[1], HW.controller.y[0], HW.controller.y[1], { fill: INK, w: 0 }) + box(HW.psu.x[0], HW.psu.x[1], HW.psu.y[0], HW.psu.y[1], { fill: PAPER, w: 1.4 });
  g += box(HW.lamp.x[0], HW.lamp.x[1], HW.lamp.y - 14, HW.lamp.y + 6, { fill: ACC_L, stroke: ACC, w: 0.9 });
  g += box(-HALF - 20, HALF + 20, HW.lamp.y - 30, HW.lamp.y - 14, { stroke: MUTE, w: 0.8 });
  // 过活动处的弯
  for (const lp of HW.loops) for (const sd of lp.mirror ? [1, -1] : [1]) g += loop(sd * lp.at[0], lp.at[1]);
  // 编号：A 传感条 B 换能器 C 扬声器 D 床头灯 E 起夜光 F 按键 G 节点板 H 主控 I 电源；1–4 是四处弯
  const tg = [
    ['A', HW.strip.x[1] - 60, HW.strip.y, 1], ['B', HW.shaker.at[0], HW.shaker.at[1] + 30, 1], ['B', HW.puck.at[0] - 20, HW.puck.at[1] + 6, -1], ['C', HW.speaker.x[0], 30, -1], ['D', HW.lamp.x[1], HW.lamp.y - 4, 1],
    ['E', HW.night.x, 1750, 1], ['F', HW.keys.at[0], HW.keys.at[1] + 48, 1], ['G', HW.node.x[1], 842, 1], ['H', HW.controller.x[0], 1650, -1], ['I', HW.psu.x[1], 1680, 1],
    ['1', HW.loops[0].at[0], HW.loops[0].at[1], 1], ['2', -HW.loops[1].at[0], HW.loops[1].at[1], 1], ['2', HW.loops[1].at[0], HW.loops[1].at[1], -1], ['3', -HW.loops[2].at[0], HW.loops[2].at[1] - 14, -1], ['3', HW.loops[2].at[0], HW.loops[2].at[1] - 26, 1], ['4', HW.loops[3].at[0] - 30, HW.loops[3].at[1], -1],
  ];
  for (const [n, x, y, sd] of tg) { const tx = sd > 0 ? X(HALF) + 46 : X(-HALF) - 46; g += L(X(x), Y(y), tx + (sd > 0 ? -7 : 7), Y(y), { stroke: MUTE, w: 0.5 }); g += tag(tx, Y(y), n, /\d/.test(n) ? { stroke: ACC } : {}); }
  // 右侧：编号对什么（只留名字）
  const LX = 640, names = [['A', '传感条 ×2'], ['B', '触觉换能器 ×3'], ['C', '扬声器'], ['D', '床头灯'], ['E', '起夜光'], ['F', '按键（位置待定）'], ['G', '托架节点板'], ['H', '主控'], ['I', '电源 24 V']];
  names.forEach(([n, t], i) => { g += tag(LX, 150 + i * 22, n) + T(LX + 14, 154 + i * 22, t, { size: 10.5 }); });
  HW.loops.forEach((lp, i) => { const y = 150 + (names.length + 1 + i) * 22; g += tag(LX, y, i + 1, { stroke: ACC }) + T(LX + 14, y + 4, `${lp.from === 'frame' ? '床架' : '托架'} → ${{ carrier: '托架', seat: '座板框', panel: '侧板', T: '床头三角' }[lp.to]}　${lp.deg}°　${lp.cores} 芯`, { size: 10.5 }); });
  g += L(40, Hh - 28, 62, Hh - 28, { w: 1.2 }) + T(68, Hh - 24, '床架上的线', { size: 10, fill: MUTE }) + L(150, Hh - 28, 172, Hh - 28, { stroke: ACC, w: 1.2 }) + T(178, Hh - 24, '随板动的线', { size: 10, fill: MUTE }) + loop((292 - ox) / s, (Hh - 28 - oy) / s) + T(306, Hh - 24, '下垂弯', { size: 10, fill: MUTE }) + L(370, Hh - 28, 392, Hh - 28, { stroke: HAIR, w: 3 }) + T(398, Hh - 24, '机构件', { size: 10, fill: MUTE });
  files.push(['bed-hardware-plan', { svg: g + '</svg>', W, H: Hh }]);
}

// ───────────────────────── 6. 接线框图：哪件在哪一块上、过每处弯的有几芯 ─────────────────────────
{
  const HW = F.hardware;
  const W = 1180, Hh = 590;
  let g = head(W, Hh);
  g += T(40, 36, '接线：每件接到哪、过活动处的线有几芯', { size: 14, bold: true });
  g += T(40, 54, '一列是一块一起动的东西；列与列之间的圈是线过活动处留的弯，数字是芯数', { size: 10, fill: MUTE });
  const cols = [{ k: 'frame', t: '床架（不动）', x: 40, w: 300 }, { k: 'seat', t: '座板框（腿 10°）', x: 400, w: 170 }, { k: 'carrier', t: '托架（背 30°）', x: 630, w: 220 }, { k: 'tip', t: '侧板 ×2 · 床头三角（翻 20°）', x: 910, w: 230 }];
  for (const c of cols) { g += poly([[c.x, 80], [c.x + c.w, 80], [c.x + c.w, Hh - 50], [c.x, Hh - 50]], { stroke: HAIR, w: 0.9, dash: c.k === 'frame' ? undefined : '6 3' }); g += T(c.x + 8, 98, c.t, { size: 11, bold: true }); }
  const node = (x, y, w, t, o = {}) => poly([[x, y], [x + w, y], [x + w, y + 26], [x, y + 26]], { fill: o.fill ?? PAPER, stroke: o.stroke ?? INK, w: o.w ?? 0.9 }) + T(x + 8, y + 17, t, { size: 10.5, fill: o.ink ?? INK });
  const wire = (x1, y1, x2, y2, n, o = {}) => L(x1, y1, x2, y2, { stroke: o.stroke ?? INK, w: 1.0 }) + (n ? T((x1 + x2) / 2, Math.min(y1, y2) - 4 + (y1 === y2 ? 0 : (Math.abs(y2 - y1)) / 2), String(n), { size: 9.5, anchor: 'middle', fill: MUTE }) : '');
  const loopAt = (x, y, n, r = 11) => C(x, y, r, { fill: PAPER, stroke: ACC, w: 1.2 }) + T(x, y + 3.5, String(n), { size: 9.5, anchor: 'middle', fill: ACC, bold: true });
  // 床架
  const fx = 56;
  g += node(fx + 30, 120, 120, '电源 24 V') + node(fx + 30, 170, 120, '主控', { fill: INK, ink: PAPER }) + node(fx + 30, 220, 120, '后备电池');
  g += L(fx + 90, 146, fx + 90, 170, { w: 1 }) + L(fx + 90, 196, fx + 90, 220, { w: 1 });
  const fr = [['背推杆：电机 + 位置', 6], ['腿推杆：电机 + 位置', 6], ['床头灯：两路', 4], ['起夜光', 2], ['按键 ×5', 6]];
  fr.forEach(([t, n], i) => { const y = 290 + i * 44; g += node(fx + 40, y, 180, t) + L(fx + 10, y + 13, fx + 40, y + 13, { w: 1 }) + T(fx + 232, y + 17, `${n}`, { size: 9.5, fill: MUTE }); });
  g += L(fx + 10, 183, fx + 30, 183, { w: 1 }) + L(fx + 10, 183, fx + 10, 290 + 4 * 44 + 13, { w: 1 });
  // 座板框
  const sx = 416; [0, 1].forEach((i) => { const y = 170 + i * 60; g += node(sx, y, 138, `凸轮轴电机 + 编码器`) ; });
  // 托架
  const kx = 646;
  g += node(kx, 170, 110, '节点板', { fill: INK, ink: PAPER });
  const car = [['翻身推杆：电机 + 位置', 6], ['凸轮鼓：电机 + 编码器', 5], ['座上的销开关 ×4', 5], ['小号换能器', 2]];
  car.forEach(([t, n], i) => { const y = 250 + i * 44; g += node(kx + 30, y, 160, t) + L(kx + 14, y + 13, kx + 30, y + 13, { w: 1 }) + T(kx + 196, y + 17, `${n}`, { size: 9.5, fill: MUTE }); });
  g += L(kx + 14, 196, kx + 14, 250 + 3 * 44 + 13, { w: 1 });
  // 侧板与床头三角
  const tx = 926;
  const pan = [['中号换能器', 2], ['传感条 + 采样板', 4], ['上半段销的开关 ×2', 3]];
  g += T(tx, 132, '每块侧板', { size: 10, fill: MUTE });
  pan.forEach(([t, n], i) => { const y = 142 + i * 40; g += node(tx + 24, y, 150, t) + L(tx + 8, y + 13, tx + 24, y + 13, { w: 1 }) + T(tx + 180, y + 17, `${n}`, { size: 9.5, fill: MUTE }); });
  g += L(tx + 8, 155, tx + 8, 142 + 2 * 40 + 13, { w: 1 });
  g += T(tx, 320, '床头三角', { size: 10, fill: MUTE }) + node(tx + 24, 330, 150, '扬声器') + T(tx + 180, 347, '2', { size: 9.5, fill: MUTE });
  // 过弯的连线
  const sum = (k) => HW.cores[k].reduce((a, q) => a + q[1], 0);
  const mx = fx + 150; // 主控的右边
  g += L(mx, 176, sx, 176, { w: 1 }) + poly([[mx, 190], [370, 190], [370, 243], [sx, 243]], { open: true, w: 1.0 });
  g += loopAt(372, 176, sum('seat')) + loopAt(372, 243, sum('seat'));
  g += poly([[mx, 183], [350, 183], [350, 140], [600, 140], [600, 183], [kx, 183]], { open: true, w: 1.0 }) + loopAt(600, 140, sum('hip'));
  g += L(kx + 110, 176, tx + 8, 176, { w: 1 }) + loopAt(890, 176, `${sum('panel')} ×2`, 15);
  g += poly([[kx + 110, 190], [866, 190], [866, 343], [tx + 24, 343]], { open: true, w: 1.0 }) + loopAt(866, 290, sum('T'));
  // 下面一行：不设节点板时过髋要几芯
  g += T(40, Hh - 26, `过髋那一处：${HW.cores.hip.map(([t, n]) => `${t} ${n}`).join(' + ')} = ${sum('hip')} 芯。不设节点板、每根线都拉回主控要 ${sum('hipRaw')} 芯`, { size: 10, fill: MUTE });
  files.push(['bed-hardware-wiring', { svg: g + '</svg>', W, H: Hh }]);
}

for (const [name, p] of files) writeFileSync(join(OUT, `${name}.svg`), p.svg);
const browsers = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'];
const exe = browsers.find((p) => existsSync(p));
if (!exe) console.log('（没有找到 Chrome / Edge，只出 SVG）');
else {
  // 中间的 HTML 写到系统临时目录，不落在仓库里（12-10 有四个被一起提交过）
  const tmpPng = mkdtempSync(join(tmpdir(), 'frame-draw-'));
  const extra = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
  for (const [name, p] of files) {
    const html = join(tmpPng, `${name}.html`);
    writeFileSync(html, `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;overflow:hidden}svg{display:block}</style></head><body>${p.svg}</body></html>`);
    const r = spawnSync(exe, ['--headless=new', ...extra, '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2', `--window-size=${Math.ceil(p.W)},${Math.ceil(p.H)}`, `--screenshot=${join(OUT, `${name}.png`)}`, pathToFileURL(html).href], { stdio: 'pipe' });
    if (r.status !== 0) console.log(name, 'PNG 失败', String(r.stderr).slice(0, 300));
  }
  try { rmSync(tmpPng, { recursive: true, force: true }); } catch { /* Windows 上浏览器可能还占着文件，留在临时目录里无妨 */ }
}
console.log('已出', files.map(([n]) => n).join(', '), '→', OUT);
