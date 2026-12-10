// 项目三 · 背板的运动表配图（课后清单 3-A2，2026-12-10）。数与 motion.mjs 同源：src/lib/sleep/backrest.ts。
//
// 三张（出图原则：只画正投影，黑白为主，石板蓝只给正在动的那几块，少写字）：
//   backrest-motion-plan  平面：每块板挂在谁上、绕哪条轴，下面一条时间轴（先后与时长）
//   backrest-motion-side  中线剖面：平 → 背 10° → 腿 10° → 背 30°，最后一格看向床头的翻 20°
//   backrest-hip-gap      髋线处放大：转轴高出板面 0 / 110 / 195 / 220 时，床垫上面挤多少、下面拉开多少
//
// 用法：node scripts/sleep-backrest/motion-draw.mjs [输出目录=项目三_背板分块] [--h 195]
//   --h 前两张图按转轴高出床板面多少画，缺省取 backrest.ts 的 Z_PIVOT（195，作者 12-10 选定的做法一）；第三张四档并排，不受它影响。
//   PNG 用本机的 Chrome（或 Edge）无头截图；找不到就只出 SVG。
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const flag = (k, d) => { const i = process.argv.indexOf(k); return i > 1 ? process.argv[i + 1] : d; };
const OUT = resolve(process.argv.slice(2).find((a, i, all) => !a.startsWith('--') && all[i - 1] !== '--h') ?? join(root, '项目三_背板分块'));
mkdirSync(OUT, { recursive: true });
const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const BR = await server.ssrLoadModule('/src/lib/sleep/backrest.ts');
await server.close();
const { HIP, KNEE, LEN, HALF, T_MAT, A_HEAD, Z_PIVOT, PELVIS_EDGE: b, GETUP, xf: xf0, lineX, yCross, slatGeom, slatState, bedPieces, pieceMap, clipPoly, sub } = BR;
const PLATE = 25;
const HZ = Number(flag('--h', Z_PIVOT)); // 前两张图的转轴高度
const WHERE = HZ === T_MAT ? '床垫顶面' : HZ === 0 ? '床板面' : `床垫顶面往下 ${T_MAT - HZ}`;
const xf = (p, piece, st, bHip, z = HZ) => xf0(p, piece, st, bHip, z); // 第三张图各格自己传 h
const G = slatGeom(b, 6, { back: GETUP.back, knee: GETUP.knee, tip: GETUP.tip, side: 1 }, HZ);
// 两条直线的交点（画面坐标）
const meet = (a, b2, c, d) => { const r = [b2[0] - a[0], b2[1] - a[1]], q = [d[0] - c[0], d[1] - c[1]]; const den = r[0] * q[1] - r[1] * q[0]; if (Math.abs(den) < 1e-9) return b2; const t = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / den; return [a[0] + r[0] * t, a[1] + r[1] * t]; };

const FONT = `font-family="'Noto Sans CJK SC','Microsoft YaHei','PingFang SC','Source Han Sans SC',sans-serif"`;
const PAPER = '#fbfaf7', INK = '#222', MUTE = '#8a847a', HAIR = '#cfc8ba', SOFT = '#e4dfd5', ACC = '#315b72', ACC_L = '#c9d8e2';
const T = (x, y, s, o = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${o.size ?? 11}" fill="${o.fill ?? INK}" text-anchor="${o.anchor ?? 'start'}" ${o.bold ? 'font-weight="700"' : ''} ${FONT}>${s}</text>`;
const L = (x1, y1, x2, y2, o = {}) => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 0.8}" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''} stroke-linecap="round"/>`;
const poly = (pts, o = {}) => (pts.length ? `<path d="M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}${o.open ? '' : 'Z'}" fill="${o.fill ?? 'none'}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 0.9}" stroke-linejoin="round" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''}/>` : '');
const head = (W, H) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${PAPER}"/>` +
  `<defs><pattern id="hx" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="${INK}" stroke-width="0.7"/></pattern></defs>`;
const files = [];

// ───────────────────────── 1. 平面 + 时间轴 ─────────────────────────
{
  const W = 760, H = 860, s = 0.3; // px/mm
  const ox = 70 + HALF * s, oy = 70;
  const X = (x) => ox + x * s, Y = (y) => oy + y * s;
  let g = head(W, H);
  g += T(40, 34, '背板的运动：每块板挂在谁上、绕哪条轴', { size: 14, bold: true });
  g += T(40, 52, '平面（往 +X 那边翻；往另一边翻时整张取镜像）', { size: 10, fill: MUTE });
  const pcs = bedPieces(b, G);
  const style = (pc) => {
    if (pc.role === 'tip') return { fill: ACC_L, stroke: ACC, w: 1.1 };
    if (pc.role === 'slat') return { fill: '#fff', stroke: ACC, w: 1.0 };
    if (pc.key === 'lip-1') return { fill: 'url(#hx)', stroke: INK, w: 0.8 };
    if (pc.role === 'back') return { fill: '#fff', stroke: INK, w: 1.0 };
    return { fill: SOFT, stroke: INK, w: 0.9 };
  };
  for (const pc of pcs) g += poly(pc.poly.map(([x, y]) => [X(x), Y(y)]), style(pc));
  // 转轴：髋横线、翻身斜线、板条纵线、膝线
  const dash = '9 3 2 3';
  g += L(X(-HALF - 40), Y(HIP), X(HALF + 40), Y(HIP), { stroke: INK, w: 1.2, dash });
  g += L(X(-b), Y(HIP), X(A_HEAD), Y(0), { stroke: ACC, w: 1.4, dash });
  g += L(X(-b), Y(HIP), X(-b), Y(KNEE), { stroke: ACC, w: 1.1, dash });
  g += L(X(-HALF - 40), Y(KNEE), X(HALF + 40), Y(KNEE), { stroke: MUTE, w: 0.9, dash: '3 3' });
  // 角度
  const lx = X(HALF + 48);
  g += T(lx, Y(HIP) + 4, '髋 · 背 30° / 腿 10°', { size: 11, bold: true });
  g += T(lx, Y(HIP) + 18, `轴高出板面 ${HZ}`, { size: 10, fill: MUTE });
  g += T(lx, Y(KNEE) + 4, '膝 · 板面铰', { size: 11 });
  g += T(lx, Y(LEN) + 4, '床尾 · 搭在床架上滑', { size: 10, fill: MUTE });
  g += T(X(lineX(330, 1, b)) + 10, Y(330), '翻 20°', { size: 12, bold: true, fill: ACC });
  const S = slatState({ back: GETUP.back, knee: GETUP.knee, tip: GETUP.tip }, G);
  const angs = S.ang.map((a) => (a * 180) / Math.PI);
  for (let k = 1; k <= 6; k++) {
    const c = G.cut(k - 1), c1 = G.cut(k);
    const y = HIP + (c.far + c1.far) / 2;
    g += T(X(-HALF) - 8, Y(y) + 4, `${angs[k - 1].toFixed(1)}°`, { size: 9.5, fill: ACC, anchor: 'end' });
  }
  g += T(X(-HALF) - 8, Y(HIP + G.cut(0).far / 2) + 4, '不抬', { size: 9.5, fill: MUTE, anchor: 'end' });
  // 块名（只写一次）
  g += T(X(0), Y(yCross(b) / 3) + 4, 'T', { size: 11, anchor: 'middle', fill: ACC, bold: true });
  g += T(X(-HALF / 2 - 60), Y(500), 'Pm', { size: 11, anchor: 'middle', fill: ACC, bold: true });
  g += T(X(HALF / 2 + 60), Y(500), 'Pp', { size: 11, anchor: 'middle', bold: true });
  g += T(X(0), Y(HIP) - 8, 'B', { size: 11, anchor: 'middle', bold: true });
  g += T(X(0), Y((HIP + KNEE) / 2) + 4, '座板', { size: 11, anchor: 'middle' });
  g += T(X(0), Y((KNEE + LEN) / 2) + 4, '小腿板', { size: 11, anchor: 'middle' });
  // 推杆
  g += `<circle cx="${X(0)}" cy="${Y(yCross(b) / 3) + 14}" r="3.2" fill="${INK}"/>`;
  g += T(X(0) + 7, Y(yCross(b) / 3) + 17, '推杆', { size: 9.5, fill: MUTE });
  // 出口
  g += T(X(HALF) + 8, Y(200), '出口 →', { size: 10, fill: MUTE });
  // 图例
  const ly = Y(LEN) + 40;
  g += `<rect x="40" y="${ly - 9}" width="16" height="11" fill="#fff" stroke="${INK}"/>` + T(62, ly, '背板托架（B、Pp）', { size: 10 });
  g += `<rect x="176" y="${ly - 9}" width="16" height="11" fill="${ACC_L}" stroke="${ACC}"/>` + T(198, ly, 'T + Pm 翻', { size: 10 });
  g += `<rect x="270" y="${ly - 9}" width="16" height="11" fill="#fff" stroke="${ACC}"/>` + T(292, ly, '远侧板条', { size: 10 });
  g += `<rect x="360" y="${ly - 9}" width="16" height="11" fill="url(#hx)" stroke="${INK}"/>` + T(382, ly, '三角，不抬', { size: 10 });
  g += L(462, ly - 4, 492, ly - 4, { w: 1.2, dash }) + T(498, ly, '转轴', { size: 10 });

  // 时间轴：先后与时长（三小步在到点前，压缩画）
  const ty = ly + 50, tx0 = 40, px = 15; // px/s
  g += T(tx0, ty - 14, '先后与时长', { size: 12, bold: true });
  const seg = [
    { zh: '−9 / −6 / −3 min', dur: 9, kind: 'pre', sub: '背各 +3.3°（假设）' },
    { zh: '腿 0→10°', dur: 5, sub: '约 5 s' },
    { zh: '背 10→30°', dur: 7, sub: '约 7 s' },
    { zh: '解锁', dur: 3, sub: '约 3 s', kind: 'flat' },
    { zh: '翻 0→20°', dur: 7, sub: '约 7 s', acc: true },
    { zh: '躺着', dur: 3, kind: 'gap' },
    { zh: '翻回 → 锁 → 背 → 腿', dur: 10, sub: '倒着放平', kind: 'flat' },
  ];
  let x = tx0;
  for (const s of seg) {
    const w = s.dur * px;
    if (s.kind === 'pre') {
      for (let i = 0; i < 3; i++) g += `<rect x="${x + i * 44 + 8}" y="${ty}" width="10" height="16" fill="${SOFT}" stroke="${INK}" stroke-width="0.8"/>`;
      g += L(x, ty + 24, x + w, ty + 24, { stroke: MUTE, dash: '2 3' });
    } else if (s.kind === 'gap') {
      g += L(x + 4, ty + 8, x + w - 4, ty + 8, { stroke: MUTE, dash: '2 3' });
    } else {
      g += `<rect x="${x}" y="${ty}" width="${w - 3}" height="16" fill="${s.acc ? ACC_L : s.kind === 'flat' ? '#fff' : SOFT}" stroke="${s.acc ? ACC : INK}" stroke-width="0.9"/>`;
    }
    g += T(x, ty + 34, s.zh, { size: 10 });
    if (s.sub) g += T(x, ty + 47, s.sub, { size: 9.5, fill: MUTE });
    x += w + 6;
  }
  g += '</svg>';
  files.push(['backrest-motion-plan', { svg: g, W, H }]);
}

// ───────────────────────── 2. 中线剖面四格 + 翻身一格 ─────────────────────────
{
  const s = 0.27, cw = 2120 * s, RH = 270, W = Math.ceil(40 + 2 * (cw + 40)), H = 90 + 3 * RH;
  let g = head(W, H);
  g += T(40, 30, '中线剖面（x = 0）：先腿，再背；最后一格看向床头的翻身', { size: 14, bold: true });
  const poses = [
    { zh: '平', st: { back: 0, knee: 0, tip: 0, side: 1 } },
    { zh: '背 10°（到点时）', st: { back: 10, knee: 0, tip: 0, side: 1 } },
    { zh: '+ 腿 10°', st: { back: 10, knee: 10, tip: 0, side: 1 } },
    { zh: '+ 背 30°', st: { back: 30, knee: 10, tip: 0, side: 1 } },
  ];
  poses.forEach((q, i) => {
    const base = 90 + Math.floor(i / 2) * RH + 225; // 床板面的 y 像素
    const ox = 40 + (i % 2) * (cw + 40) + 60 * s;
    const P2 = (p) => [ox + p[1] * s, base - p[2] * s];
    // 床架（不动）
    g += L(ox - 40 * s, base + PLATE * s + 3, ox + (LEN + 60) * s, base + PLATE * s + 3, { stroke: HAIR, w: 1 });
    // 三段板（中线：B / 座板 / 小腿板；背板在 x = 0 取 B 与 T 的那条，两者都挂托架，背 0 翻 0 时同一个平面）
    const seg = (piece, y0, y1, moving) => {
      const pts = [[0, y0, 0], [0, y1, 0], [0, y1, -PLATE], [0, y0, -PLATE]].map((p) => P2(xf(p, piece, q.st, b)));
      return poly(pts, { fill: moving ? ACC_L : '#fff', stroke: moving ? ACC : INK, w: 1 });
    };
    g += seg('B', 0, HIP, q.st.back > 0);
    g += seg('seat', HIP, KNEE, q.st.knee > 0);
    g += seg('leg', KNEE, LEN, q.st.knee > 0);
    // 床垫顶面：背板一段 + 座板一段 + 小腿板一段；转轴不在顶面时，髋处取两段延长线的交点（顶面在那里被挤短一点）
    const tb0 = P2(xf([0, 0, T_MAT], 'B', q.st, b)), tb1 = P2(xf([0, HIP, T_MAT], 'B', q.st, b));
    const ts0 = P2(xf([0, HIP, T_MAT], 'seat', q.st, b)), ts1 = P2(xf([0, KNEE, T_MAT], 'seat', q.st, b));
    const top = [tb0, meet(tb0, tb1, ts0, ts1), ts1, P2(xf([0, LEN, T_MAT], 'leg', q.st, b))];
    g += poly(top, { open: true, stroke: INK, w: 0.8, dash: '4 3' });
    // 转轴
    const ax = P2([0, HIP, HZ]);
    g += `<circle cx="${ax[0]}" cy="${ax[1]}" r="3" fill="${PAPER}" stroke="${INK}" stroke-width="1"/>`;
    // 两块板在髋处板面的缝
    const pb = xf([0, HIP, 0], 'B', q.st, b), ps = xf([0, HIP, 0], 'seat', q.st, b);
    const gap = Math.hypot(...sub(pb, ps));
    if (gap > 1) {
      const a = P2(pb), c = P2(ps);
      g += L(a[0], a[1] + 14, c[0], c[1] + 14, { stroke: ACC, w: 1 }) + L(a[0], a[1] + 9, a[0], a[1] + 19, { stroke: ACC }) + L(c[0], c[1] + 9, c[0], c[1] + 19, { stroke: ACC });
      g += T((a[0] + c[0]) / 2, a[1] + 32, `${gap.toFixed(0)}`, { size: 10.5, fill: ACC, anchor: 'middle', bold: true });
    }
    g += T(ox, base - 222, `${String(i + 1).padStart(2, '0')}  ${q.zh}`, { size: 12, bold: true });
  });
  // 第五格：托架上看向床头，过 y = 300 的剖面，翻 20°
  {
    const base = 90 + 2 * RH + 225, s2 = 0.3, ox = 40 + 60 * s + HALF * s2, yS = 300;
    const st = { back: 0, knee: 0, tip: GETUP.tip, side: 1 };
    const P2 = (p) => [ox - p[0] * s2, base - p[2] * s2]; // 看向床头：+X 在画面左边
    const xl = lineX(yS, 1, b);
    const band = (piece, x0, x1, moving) => {
      const pts = [];
      const n = 12;
      for (let i = 0; i <= n; i++) pts.push(P2(xf([x0 + ((x1 - x0) * i) / n, yS, 0], piece, st, b)));
      for (let i = n; i >= 0; i--) pts.push(P2(xf([x0 + ((x1 - x0) * i) / n, yS, -PLATE], piece, st, b)));
      const top = [];
      for (let i = 0; i <= n; i++) top.push(P2(xf([x0 + ((x1 - x0) * i) / n, yS, T_MAT], piece, st, b)));
      return poly(pts, { fill: moving ? ACC_L : '#fff', stroke: moving ? ACC : INK, w: 1 }) + poly(top, { open: true, stroke: INK, w: 0.8, dash: '4 3' });
    };
    g += L(ox - (HALF + 30) * s2, base + PLATE * s2 + 3, ox + (HALF + 30) * s2, base + PLATE * s2 + 3, { stroke: HAIR, w: 1 });
    g += band('Pp', xl, HALF, false);
    g += band('T', lineX(yS, -1, b), xl, true);
    g += band('Pm', -HALF, lineX(yS, -1, b), true);
    const ax = P2([xl, yS, HZ]);
    g += `<circle cx="${ax[0]}" cy="${ax[1]}" r="3" fill="${PAPER}" stroke="${ACC}" stroke-width="1.1"/>`;
    const far = xf([-HALF, yS, 0], 'Pm', st, b);
    const fp = P2(far);
    g += L(fp[0] - 10, fp[1], fp[0] - 10, base, { stroke: ACC, w: 1 }) + T(fp[0] - 14, (fp[1] + base) / 2 + 4, `${far[2].toFixed(0)}`, { size: 10.5, fill: ACC, anchor: 'end', bold: true });
    g += T(ox - HALF * s2, base - 222, '05  + 翻 20°（在托架上量，过 y = 300 看向床头）', { size: 12, bold: true });
    g += T(ox + (HALF - 10) * s2, base + PLATE * s2 + 20, '远侧', { size: 9.5, fill: MUTE, anchor: 'middle' });
    g += T(ox - (HALF - 10) * s2, base + PLATE * s2 + 20, '出口', { size: 9.5, fill: MUTE, anchor: 'middle' });
  }
  {
    const lx = 40 + cw + 40 + 20, ly = 90 + 2 * RH + 90;
    g += `<circle cx="${lx + 6}" cy="${ly - 4}" r="3" fill="${PAPER}" stroke="${INK}"/>` + T(lx + 18, ly, `转轴（高出板面 ${HZ}，${WHERE}）`, { size: 11 });
    g += L(lx, ly + 22, lx + 28, ly + 22, { dash: '4 3' }) + T(lx + 36, ly + 26, '床垫顶面', { size: 11 });
    g += `<rect x="${lx}" y="${ly + 40}" width="16" height="11" fill="${ACC_L}" stroke="${ACC}"/>` + T(lx + 24, ly + 50, '这一步在动的板', { size: 11 });
    g += T(lx, ly + 76, '蓝色数字：髋处两块板板面的缝；05 里是远侧抬高（mm）', { size: 11, fill: MUTE });
  }
  g += '</svg>';
  files.push(['backrest-motion-side', { svg: g, W, H }]);
}

// ───────────────────────── 3. 髋线处：转轴高度决定 150 mm 落在哪 ─────────────────────────
{
  const hs = [0, 110, 195, 220];
  const s = 0.55, cw = 300, W = 40 + hs.length * (cw + 20) + 20, H = 470;
  let g = head(W, H);
  g += T(40, 30, '髋线处：床垫上面被挤、下面被拉开，合起来恒为约 150 mm（背 30° + 腿 10°）', { size: 14, bold: true });
  g += T(40, 48, '转轴高出板面 h：板缝 ≈ 0.68 h，顶面挤短 ≈ 0.68 (220 − h)', { size: 10, fill: MUTE });
  const st = { back: 30, knee: 10, tip: 0, side: 1 };
  const Ya = 700, Yb = 1170;
  hs.forEach((h, i) => {
    const ox = 40 + i * (cw + 20), base = 330;
    const P2 = (p) => [ox + cw / 2 + (p[1] - HIP) * s, base - p[2] * s];
    const blockB = [[0, Ya, 0], [0, HIP, 0], [0, HIP, T_MAT], [0, Ya, T_MAT]].map((p) => xf(p, 'B', st, b, h));
    const blockS = [[0, HIP, 0], [0, Yb, 0], [0, Yb, T_MAT], [0, HIP, T_MAT]].map((p) => xf(p, 'seat', st, b, h));
    const to2 = (pts) => pts.map(P2);
    const bb = to2(blockB), ss = to2(blockS);
    g += poly(bb, { fill: '#fff', stroke: INK, w: 0.9 });
    g += poly(ss, { fill: '#fff', stroke: INK, w: 0.9 });
    // 板
    const plB = to2([[0, Ya, 0], [0, HIP, 0], [0, HIP, -PLATE], [0, Ya, -PLATE]].map((p) => xf(p, 'B', st, b, h)));
    const plS = to2([[0, HIP, 0], [0, Yb, 0], [0, Yb, -PLATE], [0, HIP, -PLATE]].map((p) => xf(p, 'seat', st, b, h)));
    g += poly(plB, { fill: SOFT, stroke: INK, w: 0.9 }) + poly(plS, { fill: SOFT, stroke: INK, w: 0.9 });
    // 上面挤（两块重叠）
    const ov = clipPoly(bb, ss);
    if (ov.length > 2) g += poly(ov, { fill: 'url(#hx)', stroke: INK, w: 0.8 });
    // 下面拉开（楔形缺口）
    const axp = P2([0, HIP, h]);
    if (h > 0) g += poly([axp, bb[1], ss[0]], { fill: ACC_L, stroke: ACC, w: 1 });
    g += `<circle cx="${axp[0]}" cy="${axp[1]}" r="3.2" fill="${PAPER}" stroke="${INK}" stroke-width="1.1"/>`;
    const gapB = Math.hypot(...sub(xf([0, HIP, 0], 'B', st, b, h), xf([0, HIP, 0], 'seat', st, b, h)));
    const gapT = Math.hypot(...sub(xf([0, HIP, T_MAT], 'B', st, b, h), xf([0, HIP, T_MAT], 'seat', st, b, h)));
    const back = HIP - xf([0, HIP, 0], 'B', st, b, h)[1];
    g += T(ox, 80, `h = ${h}`, { size: 13, bold: true });
    g += T(ox, 98, h === 0 ? '普通铰（对照）' : h === 110 ? '床垫厚度一半' : h === 195 ? '上面 50 的连续层中间（12-10 选定）' : '床垫顶面（第一版的设定）', { size: 10, fill: MUTE });
    g += T(ox, base + 52, `下面拉开 ${gapB.toFixed(0)}`, { size: 11, fill: ACC, bold: true });
    g += T(ox, base + 68, `上面挤短 ${gapT.toFixed(0)}`, { size: 11, bold: true });
    g += T(ox, base + 84, `背板往床头退 ${back.toFixed(0)}`, { size: 10, fill: MUTE });
  });
  const ly = H - 14;
  g += `<rect x="40" y="${ly - 9}" width="16" height="11" fill="url(#hx)" stroke="${INK}"/>` + T(62, ly, '上面被挤', { size: 10 });
  g += `<rect x="140" y="${ly - 9}" width="16" height="11" fill="${ACC_L}" stroke="${ACC}"/>` + T(162, ly, '下面被拉开 = 板面的缝', { size: 10 });
  g += `<circle cx="300" cy="${ly - 4}" r="3.2" fill="${PAPER}" stroke="${INK}"/>` + T(310, ly, '转轴', { size: 10 });
  g += T(360, ly, '床垫按粘在板上画；不粘时它会自己滑，挤与拉的分法由床垫自己定', { size: 10, fill: MUTE });
  g += '</svg>';
  files.push(['backrest-hip-gap', { svg: g, W, H }]);
}

for (const [name, p] of files) writeFileSync(join(OUT, `${name}.svg`), p.svg);

// PNG：本机无头 Chrome / Edge
const browsers = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'];
const exe = browsers.find((p) => existsSync(p));
if (!exe) console.log('（没有找到 Chrome / Edge，只出 SVG）');
else {
  // 中间的 HTML 写到系统临时目录，不落在仓库里（12-10 有四个被一起提交过）
  const tmp = mkdtempSync(join(tmpdir(), 'motion-draw-'));
  const extra = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
  for (const [name, p] of files) {
    const html = join(tmp, `${name}.html`);
    writeFileSync(html, `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;overflow:hidden}svg{display:block}</style></head><body>${p.svg}</body></html>`);
    const r = spawnSync(exe, ['--headless=new', ...extra, '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2', `--window-size=${Math.ceil(p.W)},${Math.ceil(p.H)}`, `--screenshot=${join(OUT, `${name}.png`)}`, pathToFileURL(html).href], { stdio: 'pipe' });
    if (r.status !== 0) console.log(name, 'PNG 失败', String(r.stderr).slice(0, 300));
  }
  try { rmSync(tmp, { recursive: true, force: true }); } catch { /* Windows 上浏览器可能还占着文件，留在临时目录里无妨 */ }
}
console.log('已出', files.map(([n]) => n).join(', '), '→', OUT);
