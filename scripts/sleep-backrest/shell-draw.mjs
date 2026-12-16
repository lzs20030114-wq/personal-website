// 项目三 · 灯、扬声器、触觉层、外壳的试做图（2026-12-16）。数全部来自 shell-trial.mjs（它再从 backrest.ts / frame.mjs 现算）。
//
// 三张（出图原则：只画正投影，黑白为主，每张只有一样用点缀色 = 项目三的石板蓝，与 frame-draw 同一个色值）：
//   shell-headboard  床头板：正立面 + 中线剖面。点缀色 = 发光面（竖的一块、顶上探出那条的底面）
//   shell-skirt      围板：床的侧立面 + 侧边的横剖。点缀色 = 板底和围板顶面之间那道缝（夹手的地方）
//   shell-vibration  触觉层：过换能器的横剖，振动从板往下走到地板的路。点缀色 = 振动的路
//
// 用法：node scripts/sleep-backrest/shell-draw.mjs [输出目录=项目三_灯声振动与外壳]
import { mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createServer } from 'vite';
import { compute } from './shell-trial.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const OUT = resolve(process.argv[2] ?? join(root, '项目三_灯声振动与外壳'));
mkdirSync(OUT, { recursive: true });
const R = await compute({ quiet: true });
const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const BR = await server.ssrLoadModule('/src/lib/sleep/backrest.ts');
const CS = await server.ssrLoadModule('/src/lib/site/case-sleep.ts');
await server.close();
const { HIP, KNEE, LEN, HALF, T_MAT, PELVIS_EDGE: b, lineX } = BR;
const H = R.F.h, PLATE = 25, FLOOR = R.floor, A = R.A;
const st = (back, knee, tip = 0, side = 1) => ({ back, knee, tip, side });

const FONT = `font-family="'Noto Sans CJK SC','Microsoft YaHei','PingFang SC','Source Han Sans SC',sans-serif"`;
const PAPER = '#fbfaf7', INK = '#222', MUTE = '#8a847a', HAIR = '#cfc8ba', SOFT = '#e4dfd5', ACC = '#315b72', ACC_L = '#c9d8e2';
const T = (x, y, s, o = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${o.size ?? 11}" fill="${o.fill ?? INK}" text-anchor="${o.anchor ?? 'start'}" ${o.bold ? 'font-weight="700"' : ''} ${FONT}>${s}</text>`;
const L = (x1, y1, x2, y2, o = {}) => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 0.8}" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''} stroke-linecap="round"/>`;
const poly = (pts, o = {}) => (pts.length ? `<path d="M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}${o.open ? '' : 'Z'}" fill="${o.fill ?? 'none'}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 0.9}" stroke-linejoin="round" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''}/>` : '');
const C = (x, y, r, o = {}) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${o.fill ?? 'none'}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 0.9}" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''}/>`;
const tag = (x, y, n, o = {}) => C(x, y, 7, { fill: PAPER, stroke: o.stroke ?? INK, w: 0.8 }) + T(x, y + 3.5, String(n), { size: 9, anchor: 'middle', fill: o.stroke ?? INK });
const head = (W, Hh) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Hh}" viewBox="0 0 ${W} ${Hh}"><rect width="${W}" height="${Hh}" fill="${PAPER}"/>` +
  `<defs><pattern id="hx" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="${INK}" stroke-width="0.6"/></pattern>` +
  `<marker id="ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8Z" fill="${ACC}"/></marker></defs>`;
const rectP = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** 尺寸线（屏幕坐标，竖的）：从 (x, y0) 到 (x, y1)，字写在旁边 */
const dimV = (x, y0, y1, s, o = {}) => L(x, y0, x, y1, { stroke: MUTE, w: 0.6 }) + L(x - 3, y0, x + 3, y0, { stroke: MUTE, w: 0.6 }) + L(x - 3, y1, x + 3, y1, { stroke: MUTE, w: 0.6 }) + T(x + (o.left ? -5 : 5), (y0 + y1) / 2 + 3.5, s, { size: 9.5, fill: MUTE, anchor: o.left ? 'end' : 'start' });
const dimH = (x0, x1, y, s, o = {}) => L(x0, y, x1, y, { stroke: MUTE, w: 0.6 }) + L(x0, y - 3, x0, y + 3, { stroke: MUTE, w: 0.6 }) + L(x1, y - 3, x1, y + 3, { stroke: MUTE, w: 0.6 }) + T((x0 + x1) / 2, y + (o.below ? 12 : -4), s, { size: 9.5, fill: MUTE, anchor: 'middle' });
const files = [];
const lp = R.lamp, can = lp.can, spk = R.spk, hd = R.head, sk = R.skirt;
const HB = { face: A.hbFace, back: A.hbFace - A.hbThick, top: spk.hbTop, bot: sk.bottom };

// ───────────────────────── 1. 床头板 ─────────────────────────
{
  const W = 1140, Hh = 650, s = 0.36;
  let o = head(W, Hh);
  o += T(28, 34, '床头板', { size: 16, bold: true }) + T(100, 34, '试做 · 正立面与中线剖面 · 床宽 1200', { size: 11, fill: MUTE });
  // 左：正立面（从床尾看床头板）。x 往右、z 往上
  const ox = 80 + HALF * s, oz = 90 + HB.top * s; // 屏幕上 z = HB.top 处在 y = 90
  const X = (x) => ox + x * s, Z = (z) => oz - z * s;
  const fl = Z(FLOOR);
  o += L(X(-HALF - 60), fl, X(HALF + 60), fl, { w: 1 });
  // 床头板外形、往后让的一段（虚线是让开的面）、顶上探出那条的前脸
  o += poly(rectP(X(-HALF), Z(HB.top), X(HALF), Z(HB.bot)), { w: 1.3 });
  o += L(X(-HALF), Z(hd.recessTop), X(HALF), Z(hd.recessTop), { w: 0.7 });
  o += poly(rectP(X(-HALF), Z(hd.recessTop), X(HALF), Z(HB.bot)), { fill: SOFT, w: 0 });
  o += L(X(-HALF), Z(can.zc), X(HALF), Z(can.zc), { w: 0.9 });
  // 床垫与床板在床头板前面的投影（细线）
  o += poly(rectP(X(-HALF), Z(T_MAT), X(HALF), Z(-PLATE)), { stroke: MUTE, w: 0.6, dash: '4 3' });
  // 发光面：竖的一块（点缀色）；探出那条底面在正立面上只看得到前脸，底面用细的点缀色虚线示意
  o += poly(rectP(X(-HALF + 6), Z(lp.z1), X(HALF - 6), Z(lp.z0)), { fill: ACC_L, stroke: ACC, w: 1.1 });
  o += L(X(-HALF + 6), Z(can.zc) + 3, X(HALF - 6), Z(can.zc) + 3, { stroke: ACC, w: 2.2 });
  // 扬声器（在探出那条底面，从下往上看是一圈；正立面上在前脸后面，虚线）
  o += poly(rectP(X(-23), Z(can.zc + 22), X(23), Z(can.zc)), { dash: '2 2', w: 0.7 });
  // 按键
  for (const k of R.keys.at) o += C(X(k[0]), Z(k[2]), 20 * s * 1.6, { w: 1.1, fill: PAPER }) + C(X(k[0]), Z(k[2]), 17.5 * s * 1.6, { w: 0.6 });
  // 标注（构件名 + 编号）
  o += tag(X(HALF) + 22, Z(can.zc + 15), 1) + tag(X(HALF) + 22, Z((lp.z0 + lp.z1) / 2), 2) + tag(X(0), Z(can.zc) + 16, 3) + tag(X(R.keys.at[1][0]) + 22, Z(R.keys.at[1][2]), 4) + tag(X(HALF) + 22, Z((hd.recessTop + HB.bot) / 2), 5);
  // 尺寸（离地）
  const dx = X(-HALF) - 30;
  for (const [z, lab] of [[HB.top, ''], [can.zc, ''], [lp.z1, ''], [lp.z0, ''], [hd.recessTop, ''], [T_MAT, ''], [HB.bot, '']]) o += L(dx - 4, Z(z), X(-HALF), Z(z), { stroke: HAIR, w: 0.5 }) + T(dx - 7, Z(z) + 3.5, String(z - FLOOR), { size: 9.5, fill: MUTE, anchor: 'end' });
  o += T(dx - 7, fl + 3.5, '0', { size: 9.5, fill: MUTE, anchor: 'end' });
  o += dimH(X(-HALF), X(HALF), fl + 16, '1200', { below: true });
  o += T(X(0), fl + 46, '正立面（离地高度，mm）', { size: 10, fill: MUTE, anchor: 'middle' });

  // 右：中线剖面（x = 0）。y 往右（床尾），z 往上；墨线 = 平躺，虚线 = 背 30°、腿 10°
  const sx0 = 700, s2 = 0.36;
  const Y = (y) => sx0 + (y + 160) * s2, Z2 = (z) => oz - z * s2;
  o += L(Y(-160), Z2(FLOOR), Y(820), Z2(FLOOR), { w: 1 });
  // 床头板剖面：上段在 face，下段让到 recessY；探出那条
  const hbSec = [[Y(HB.back), Z2(HB.top)], [Y(HB.face + can.w), Z2(HB.top)], [Y(HB.face + can.w), Z2(can.zc)], [Y(HB.face), Z2(can.zc)], [Y(HB.face), Z2(hd.recessTop)], [Y(hd.recessY), Z2(hd.recessTop)], [Y(hd.recessY), Z2(HB.bot)], [Y(HB.back), Z2(HB.bot)]];
  o += poly(hbSec, { fill: 'url(#hx)', w: 1.2 });
  // 发光面（点缀色）
  o += L(Y(HB.face) + 1.5, Z2(lp.z0), Y(HB.face) + 1.5, Z2(lp.z1), { stroke: ACC, w: 3 });
  o += L(Y(HB.face), Z2(can.zc) + 1.5, Y(HB.face + can.w - 50), Z2(can.zc) + 1.5, { stroke: ACC, w: 3 });
  // 扬声器
  o += poly(rectP(Y(spk.at[1] - 23), Z2(can.zc + 22), Y(spk.at[1] + 23), Z2(can.zc)), { fill: PAPER, w: 0.9 });
  // 床（x = 0 的剖面）：板 + 床垫，平躺与背 30°
  const bedSec = (bk, kn) => {
    const ys = []; for (let y = 0; y <= 820; y += 20) ys.push(y);
    const pc = (y) => (y < HIP ? 'T' : 'seat');
    const top = ys.map((y) => BR.xf([0, y, T_MAT], pc(y), st(bk, kn), b, H));
    const bot = ys.map((y) => BR.xf([0, y, -PLATE], pc(y), st(bk, kn), b, H)).reverse();
    return [...top, ...bot].map((p) => [Y(p[1]), Z2(p[2])]);
  };
  o += poly(bedSec(0, 0), { w: 1.1 });
  const plate0 = []; for (let y = 0; y <= 820; y += 20) plate0.push([Y(y), Z2(0)]);
  o += poly(plate0, { open: true, w: 0.6 });
  o += poly(bedSec(30, 10), { w: 0.9, dash: '5 3' });
  // 头（中间那个人）：平躺一圈、背 30° 一圈；耳、眼
  const k = 1, eyeY = R.persons.eyeY[k], earY = R.persons.earY[k];
  const headC = (bk) => BR.xf([0, CS.bodyAt('top', k) + 105, T_MAT + 95], 'T', st(bk, 10), b, H);
  for (const bk of [0, 30]) { const c = headC(bk); o += C(Y(c[1]), Z2(c[2]), 98 * s2, { w: bk ? 0.7 : 1, dash: bk ? '5 3' : undefined }); }
  const eye0 = [eyeY, T_MAT + A.eyeUp], ear0 = [earY, T_MAT + A.earUp];
  const ear30 = BR.xf([0, earY, T_MAT + A.earUp], 'T', st(30, 10), b, H);
  o += C(Y(eye0[0]), Z2(eye0[1]), 2.6, { fill: INK, w: 0 });
  // 扬声器到耳：平躺与背 30°
  o += L(Y(spk.at[1]), Z2(spk.at[2]), Y(ear0[0]), Z2(ear0[1]), { stroke: MUTE, w: 0.6, dash: '1.5 2.5' });
  o += L(Y(spk.at[1]), Z2(spk.at[2]), Y(ear30[1]), Z2(ear30[2]), { stroke: MUTE, w: 0.6, dash: '1.5 2.5' });
  // 背 30° 时坐着的眼越过抬起的床垫头端，看不到竖的灯面上沿（看到的最低一点）
  const edge30 = BR.xf([0, 0, T_MAT], 'T', st(30, 10), b, H);
  const neck30 = BR.xf([0, R.persons.neckY[2], T_MAT + 60], 'T', st(30, 10), b, H);
  const eyeUp = [neck30[1] + A.upright[1], neck30[2] + A.upright[2]];
  const t = (HB.face - eyeUp[0]) / (edge30[1] - eyeUp[0]);
  o += L(Y(eyeUp[0]), Z2(eyeUp[1]), Y(HB.face), Z2(eyeUp[1] + (edge30[2] - eyeUp[1]) * t), { w: 0.6, dash: '6 2 1 2' });
  o += C(Y(eyeUp[0]), Z2(eyeUp[1]), 2.6, { fill: PAPER, w: 1 });
  // 编号
  o += tag(Y(HB.face + can.w) + 14, Z2(can.zc + 15), 1) + tag(Y(HB.face) - 22, Z2((lp.z0 + lp.z1) / 2), 2) + tag(Y(spk.at[1]) + 22, Z2(can.zc - 18), 3) + tag(Y(hd.recessY) - 22, Z2((hd.recessTop + HB.bot) / 2), 5);
  // 尺寸
  o += dimH(Y(HB.face), Y(HB.face + can.w), Z2(HB.top) - 10, String(can.w));
  o += T(Y(HB.face) + 6, Z2(hd.recessTop) + 14, `让 ${HB.face - hd.recessY}`, { size: 9.5, fill: MUTE });
  o += dimH(Y(HB.face), Y(0), Z2(-PLATE) + 30, String(-HB.face), { below: true });
  o += dimV(Y(820) + 12, Z2(can.zc), Z2(T_MAT), String(can.zc - T_MAT));
  o += T(Y(330), Z2(FLOOR) + 22, '中线剖面', { size: 10, fill: MUTE, anchor: 'middle' }) + T(Y(330), Z2(FLOOR) + 38, '墨线 平躺 · 虚线 背 30°、腿 10° · 点线 扬声器到耳 · 点划线 靠坐时的视线', { size: 9.5, fill: MUTE, anchor: 'middle' });
  // 图例：编号
  const ly = Hh - 30;
  o += [['1', '顶上探出的一条（底面发光）'], ['2', '竖的灯面'], ['3', '扬声器'], ['4', '按键'], ['5', '下段往后让']].map(([n, s3], i) => tag(40 + i * 210, ly - 4, n) + T(52 + i * 210, ly, s3, { size: 10.5 })).join('');
  o += '</svg>';
  files.push(['shell-headboard', { svg: o, W, H: Hh }]);
}

// ───────────────────────── 2. 围板 ─────────────────────────
{
  const W = 1260, Hh = 640, s = 0.36;
  let o = head(W, Hh);
  o += T(28, 34, '两侧与床尾的围板', { size: 16, bold: true }) + T(170, 34, '试做 · 侧立面与侧边横剖', { size: 11, fill: MUTE });
  // 左：侧立面（从 +X 那侧看）。y 往右、z 往上
  const oy = 70 + 200 * s, oz = 80 + HB.top * s;
  const Y = (y) => oy + y * s, Z = (z) => oz - z * s;
  o += L(Y(-200), Z(FLOOR), Y(2150), Z(FLOOR), { w: 1 });
  // 床头板
  o += poly([[Y(HB.back), Z(HB.top)], [Y(HB.face + can.w), Z(HB.top)], [Y(HB.face + can.w), Z(can.zc)], [Y(HB.face), Z(can.zc)], [Y(HB.face), Z(hd.recessTop)], [Y(hd.recessY), Z(hd.recessTop)], [Y(hd.recessY), Z(HB.bot)], [Y(HB.back), Z(HB.bot)]], { w: 1.2 });
  // 床垫、床板边（平躺）
  o += poly(rectP(Y(0), Z(T_MAT), Y(LEN), Z(0)), { w: 1.1 });
  o += poly(rectP(Y(0), Z(0), Y(LEN), Z(-PLATE)), { w: 0.9, fill: SOFT });
  // 缝（点缀色）与围板
  o += poly(rectP(Y(0), Z(-PLATE), Y(LEN), Z(sk.top)), { fill: ACC_L, stroke: 'none', w: 0 });
  o += L(Y(0), Z(sk.top), Y(LEN), Z(sk.top), { stroke: ACC, w: 1.4 });
  o += poly(rectP(Y(hd.recessY + 5), Z(sk.top), Y(LEN), Z(sk.bottom)), { w: 1.2 });
  // 起夜光：围板下沿里面（只朝地），画一条短线 + 地上的光斑
  o += L(Y(150), Z(sk.bottom) - 5, Y(1900), Z(sk.bottom) - 5, { w: 2.2, stroke: INK, dash: '8 4' }); // 在围板后面，虚线
  // 背 30°、腿 10° 时床垫的轮廓（虚线），看板往上走、离开围板
  const out = []; for (let y = 0; y <= LEN; y += 25) { const pc = y < HIP ? 'T' : y < KNEE ? 'seat' : 'leg'; out.push(BR.xf([HALF, y, T_MAT], pc, st(30, 10), b, H)); }
  const bot = []; for (let y = LEN; y >= 0; y -= 25) { const pc = y < HIP ? 'T' : y < KNEE ? 'seat' : 'leg'; bot.push(BR.xf([HALF, y, -PLATE], pc, st(30, 10), b, H)); }
  o += poly([...out, ...bot].map((p) => [Y(p[1]), Z(p[2])]), { w: 0.8, dash: '5 3' });
  // 尺寸
  o += dimV(Y(LEN) + 26, Z(-PLATE), Z(sk.top), String(-PLATE - sk.top));
  o += dimV(Y(LEN) + 26, Z(sk.top), Z(sk.bottom), String(sk.top - sk.bottom));
  o += dimV(Y(LEN) + 26, Z(sk.bottom), Z(FLOOR), String(sk.bottom - FLOOR));
  o += dimV(Y(LEN) + 60, Z(T_MAT), Z(FLOOR), String(T_MAT - FLOOR));
  o += tag(Y(1000), Z((sk.top - PLATE) / 2) - 1, 1, { stroke: ACC }) + tag(Y(700), Z((sk.top + sk.bottom) / 2), 2) + tag(Y(1950), Z(sk.bottom) + 16, 3) + tag(Y(HB.back) - 18, Z((hd.recessTop + HB.bot) / 2), 4);
  o += T(Y(1000), Z(FLOOR) + 30, '侧立面（墨线 平躺 · 虚线 背 30°、腿 10°）', { size: 10, fill: MUTE, anchor: 'middle' });

  // 右：侧边横剖，过 y = 600（背板这一段），看 −X 那一侧；往 +X 翻时这一侧的板翻起来伸出床宽
  const s2 = 0.5, cx = 1010, cz = Z(FLOOR) - (0 - FLOOR) * s2; // 两块的地面线对齐
  const X2 = (x) => cx + (x + 600) * s2, Z2 = (z) => cz - z * s2; // x = −600 在 cx
  const ySec = 600;
  o += L(X2(-760), Z2(FLOOR), X2(-330), Z2(FLOOR), { w: 1 });
  // 平放的板与床垫（只画外侧这一截）
  o += poly(rectP(X2(-600), Z2(T_MAT), X2(-340), Z2(0)), { w: 1.1 }) + poly(rectP(X2(-600), Z2(0), X2(-340), Z2(-PLATE)), { w: 0.9, fill: SOFT });
  // 翻到头（背放平就翻 20°，伸出最多的那一刻）时这一截的板与床垫
  const flip = (x, z) => BR.xf([x, ySec, z], 'Pm', st(0, 0, 20, 1), b, H);
  const fp = [flip(-600, T_MAT), flip(-340, T_MAT), flip(-340, -PLATE), flip(-600, -PLATE)].map((p) => [X2(p[0]), Z2(p[2])]);
  o += poly(fp, { w: 0.8, dash: '5 3' });
  // 缝（点缀色）
  o += poly(rectP(X2(-600), Z2(-PLATE), X2(-340), Z2(sk.top)), { fill: ACC_L, stroke: 'none', w: 0 }) + L(X2(-600), Z2(sk.top), X2(-340), Z2(sk.top), { stroke: ACC, w: 1.4 });
  // 围板
  o += poly(rectP(X2(-600), Z2(sk.top), X2(-sk.inner), Z2(sk.bottom)), { w: 1.2, fill: 'url(#hx)' });
  // 纵梁：原位置（虚线）与往里挪 22 以后
  o += poly(rectP(X2(-600), Z2(-135), X2(-560), Z2(-175)), { w: 0.7, dash: '3 2', stroke: MUTE });
  o += poly(rectP(X2(-sk.inner + 4), Z2(-135), X2(-sk.inner + 44), Z2(-175)), { w: 1, fill: SOFT });
  // 围板挂在纵梁上：一只软垫（小方块）
  o += poly(rectP(X2(-sk.inner), Z2(-145), X2(-sk.inner + 4), Z2(-165)), { w: 0.6, fill: INK });
  // 起夜光：围板下沿里面，朝地
  o += poly(rectP(X2(-sk.inner + 2), Z2(sk.bottom + 18), X2(-sk.inner + 14), Z2(sk.bottom + 4)), { w: 0.8, fill: INK });
  o += L(X2(-sk.inner + 8), Z2(sk.bottom + 2), X2(-650), Z2(FLOOR) - 1, { stroke: MUTE, w: 0.6, dash: '2 2' }) + L(X2(-sk.inner + 8), Z2(sk.bottom + 2), X2(-560), Z2(FLOOR) - 1, { stroke: MUTE, w: 0.6, dash: '2 2' });
  // 尺寸
  o += dimH(X2(-600 - sk.outMax), X2(-600), Z2(T_MAT) - 18, String(Math.round(sk.outMax)));
  o += dimH(X2(-600), X2(-sk.inner), Z2(sk.bottom) + 16, String(A.skirtT), { below: true });
  o += dimV(X2(-330) + 8, Z2(-PLATE), Z2(sk.top), String(-PLATE - sk.top));
  o += tag(X2(-470), Z2((sk.top - PLATE) / 2), 1, { stroke: ACC }) + tag(X2(-560), Z2(-230), 2) + tag(X2(-575), Z2(sk.bottom + 40), 3) + tag(X2(-470), Z2(-155), 5);
  o += T(X2(-545), Z2(FLOOR) + 30, `侧边横剖 y ${ySec}（虚线 翻到头 · 纵梁原位）`, { size: 10, fill: MUTE, anchor: 'middle' });
  const ly = Hh - 26;
  o += [['1', `缝 ${-PLATE - sk.top}（板底与围板顶面）`], ['2', '围板'], ['3', '起夜光'], ['4', '床头板下段'], ['5', `纵梁往里挪 ${600 - sk.inner + 4}`]].map(([n, s3], i) => tag(40 + i * 230, ly - 4, n, n === '1' ? { stroke: ACC } : {}) + T(52 + i * 230, ly, s3, { size: 10.5 })).join('');
  o += '</svg>';
  files.push(['shell-skirt', { svg: o, W, H: Hh }]);
}

// ───────────────────────── 3. 触觉层：振动往哪走 ─────────────────────────
{
  const W = 1000, Hh = 620, s = 0.62;
  let o = head(W, Hh);
  o += T(28, 34, '触觉层：振动从板往下走到地板的路', { size: 16, bold: true }) + T(320, 34, `试做 · 横剖 y 553（侧板上两只换能器的中心）· 示意`, { size: 11, fill: MUTE });
  const cx = W / 2, cz = 120 + 300 * s;
  const X = (x) => cx + x * s, Z = (z) => cz - z * s;
  const y = 553, xl = lineX(y, 1, b); // 两条斜线在这一处离中线多远
  o += L(X(-720), Z(FLOOR), X(720), Z(FLOOR), { w: 1 });
  // 人（躯干的剖面，示意）
  o += `<ellipse cx="${X(0)}" cy="${Z(T_MAT + 95)}" rx="${180 * s}" ry="${95 * s}" fill="none" stroke="${INK}" stroke-width="1"/>`;
  // 床垫与三块板（T 在中间、两侧侧板）
  o += poly(rectP(X(-HALF), Z(T_MAT), X(HALF), Z(0)), { w: 1.1 });
  for (const [x0, x1] of [[-HALF, -Math.abs(xl) - 1], [-Math.abs(xl) + 1, Math.abs(xl) - 1], [Math.abs(xl) + 1, HALF]]) o += poly(rectP(X(x0), Z(0), X(x1), Z(-PLATE)), { w: 0.9, fill: SOFT });
  // 换能器（侧板上的 BST-1，⌀160 × 59）
  for (const sg of [-1, 1]) o += poly(rectP(X(sg * 180 - 80), Z(-PLATE), X(sg * 180 + 80), Z(-PLATE - 59)), { w: 1, fill: INK });
  // 斜线处的滚轮站（示意：缝下面一只滚轮在弧板槽里）
  for (const sg of [-1, 1]) o += C(X(sg * Math.abs(xl)), Z(-70), 13 * s, { w: 1 }) + poly(rectP(X(sg * Math.abs(xl)) - 4, Z(-45), X(sg * Math.abs(xl)) + 4, Z(-120)), { w: 0.7 });
  // 托架与下挡（示意）
  o += poly(rectP(X(-200), Z(-125), X(200), Z(-150)), { w: 0.8 }) + poly(rectP(X(-30), Z(-95), X(30), Z(-115)), { w: 0.8, fill: SOFT });
  // 传感条（在这一处往床头 92，虚线）
  o += L(X(-575), Z(1.5), X(575), Z(1.5), { w: 1.4, dash: '6 3' });
  // 床架纵梁（往里挪 22 以后）、脚、隔振垫
  for (const sg of [-1, 1]) {
    o += poly(rectP(X(sg * (sk.inner - 4)), Z(-135), X(sg * (sk.inner - 44)), Z(-175)), { w: 1, fill: SOFT });
    o += poly(rectP(X(sg * (sk.inner - 4)), Z(-175), X(sg * (sk.inner - 44)), Z(FLOOR + 22)), { w: 0.9 });
    o += poly(rectP(X(sg * (sk.inner + 2)), Z(FLOOR + 22), X(sg * (sk.inner - 50)), Z(FLOOR)), { w: 0.9, fill: 'url(#hx)' });
    o += poly(rectP(X(sg * HALF), Z(sk.top), X(sg * sk.inner), Z(sk.bottom)), { w: 0.9 });
  }
  // 振动的路（点缀色）：换能器 → 板 → 床垫 → 人（要的）；换能器 → 板 → 滚轮 → 托架 → 纵梁 → 脚 → 地（不要的）
  const arr = (pts, o2 = {}) => `<path d="M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}" fill="none" stroke="${ACC}" stroke-width="${o2.w ?? 1.6}" ${o2.dash ? `stroke-dasharray="${o2.dash}"` : ''} marker-end="url(#ar)"/>`;
  for (const sg of [-1, 1]) {
    o += arr([[X(sg * 180), Z(-PLATE - 5)], [X(sg * 180), Z(T_MAT + 40)]], { w: 2.2 });
    o += arr([[X(sg * 260), Z(-PLATE - 30)], [X(sg * Math.abs(xl) + sg * 40), Z(-70)], [X(sg * 300), Z(-140)], [X(sg * (sk.inner - 24)), Z(-155)], [X(sg * (sk.inner - 24)), Z(FLOOR + 30)]], { w: 1.1, dash: '5 3' });
  }
  // 编号：要处理的地方
  o += tag(X(-Math.abs(xl)) - 4, Z(-140), 1) + tag(X(0), Z(-80) + 18, 2) + tag(X(sk.inner + 2) + 18, Z(FLOOR + 11), 3) + tag(X(HALF) + 16, Z((sk.top + sk.bottom) / 2), 4) + tag(X(-180) - 62, Z(-PLATE - 30), 5) + tag(X(420), Z(14), 6);
  const ly = Hh - 26;
  o += [['1', '滚轮压紧'], ['2', '下挡垫胶'], ['3', '床脚隔振垫'], ['4', '围板软挂'], ['5', '换能器'], ['6', '传感条']].map(([n, s3], i) => tag(40 + i * 155, ly - 4, n) + T(52 + i * 155, ly, s3, { size: 10.5 })).join('');
  o += L(W - 250, 60, W - 222, 60, { stroke: ACC, w: 2.2 }) + T(W - 216, 64, '要的：到人', { size: 10, fill: MUTE }) + L(W - 250, 80, W - 222, 80, { stroke: ACC, w: 1.1, dash: '5 3' }) + T(W - 216, 84, '不要的：到地板', { size: 10, fill: MUTE });
  o += '</svg>';
  files.push(['shell-vibration', { svg: o, W, H: Hh }]);
}

// ───────────────────────── 写文件 + 截 PNG ─────────────────────────
for (const [name, p] of files) writeFileSync(join(OUT, `${name}.svg`), p.svg);
// 有 Playwright（云端容器里全局装着）就用它截图；没有就照 frame-draw 的做法找本机的 Chrome / Edge
let pw = null;
try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = null; }
if (pw) {
  const browser = await pw.chromium.launch();
  for (const [name, p] of files) {
    const page = await browser.newPage({ viewport: { width: p.W, height: p.H }, deviceScaleFactor: 2 });
    await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;overflow:hidden}svg{display:block}</style></head><body>${p.svg}</body></html>`);
    await page.screenshot({ path: join(OUT, `${name}.png`) });
    await page.close();
  }
  await browser.close();
} else {
  const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((q) => existsSync(q));
  if (!exe) console.log('没找到浏览器，只写了 SVG');
  else for (const [name, p] of files) {
    const html = join(tmpdir(), `shell-${name}-${process.pid}.html`);
    writeFileSync(html, `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;overflow:hidden}svg{display:block}</style></head><body>${p.svg}</body></html>`);
    spawnSync(exe, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2', `--window-size=${Math.ceil(p.W)},${Math.ceil(p.H)}`, `--screenshot=${join(OUT, `${name}.png`)}`, pathToFileURL(html).href], { stdio: 'pipe' });
    rmSync(html);
  }
}
console.log(`写好 ${files.length} 张：${files.map(([n]) => n).join('、')} → ${OUT}`);
