// 决定性瞬间的线稿 · 画记号与平面图的那几样（从 sheet.mjs 抽出来，2026-11-29）。
// 图版（sheet.mjs）与案例页（web.mjs）用同一份：改记号只改这里，两边不会走样。
// 颜色从参数来：图版用默认的黑白，案例页传 CSS 变量，页面自己定明暗。输出都是 SVG 字符串。

/** 图版的黑白：INK 线 · MID 次要的线 · PALE 最淡的线 · TONE 被调动的台的底 · DOWN 落着的台的底 · DIM 没触发的人与猫 · PAPER 纸 */
export const PLATE = { INK: '#181818', MID: '#929292', PALE: '#c9c9c9', TONE: '#e5e5e5', DIM: '#b4b4b4', PAPER: '#fff', DOWN: '#ececec' };

export const f1 = (v) => Math.round(v * 10) / 10;

/** C = 颜色；idp = 平面图里 clipPath / pattern 的 id 前缀（同一页放几组时各用各的）；
 *  page = 案例页的画法（2026-12-08，图版不用）：图上的字不小于 10 px，平面图里的落下 / 收回画成与图例一样的小箭头、放在台面的一角。
 *  只有案例页认的写法：pc 记号放在台面的哪个角（'tl' 'tr' 'bl' 'br'）· plan: {dx, dy, anchor} 平面图里尺寸数字的位置 */
export function makeDraw(C = PLATE, idp = 'kp', page = false) {
  const { INK, MID, PALE, TONE, DIM } = C;
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  /** 一格线稿的几何：世界点（z 朝上）怎么取、怎么投到图上 */
  function geom(d) {
    const { n, pitch: p, cam } = d;
    const half = (n - 1) / 2;
    const P = (w) => {
      const v = [w[0] - cam.c[0], w[1] - cam.c[1], w[2] - cam.c[2]];
      return [dot3(v, cam.r) * cam.s + cam.W / 2 - cam.ox, -dot3(v, cam.u) * cam.s + cam.H / 2 - cam.oy];
    };
    const cellXY = (r, c) => [(c - half) * p, -(r - half) * p];
    const mid = (b) => [(b.lo[0] + b.hi[0]) / 2, (b.lo[1] + b.hi[1]) / 2];
    const eye = () => { const b = d.people[0]; return [...mid(b), b.hi[2] - p * 0.12]; };
    const catTop = (i = 0) => { const b = d.cats[i]; return [...mid(b), b.hi[2] - p * 0.05]; };
    /** 点的写法：[行, 列, 离地几米] · 'p0' 人的脚下 / 'p0e' 眼 / 'p0c' 胸 · 'c0' 猫 / 'c0t' 顶 / 'c0b' 底 ·
     *  'u:行,列' 那台的台面中心 / 'u:行,列@行,列' 台面高度上的另一点 · 'gaze' 视线中点 */
    const W = (s) => {
      if (Array.isArray(s)) {
        const lim = d.room - p * 0.06; // 路线不画到房间外面
        const [x, y] = cellXY(s[0], s[1]);
        return [Math.max(-lim, Math.min(lim, x)), Math.max(-lim, Math.min(lim, y)), cam.floor + (s[2] ?? 0) * cam.m];
      }
      if (s === 'gaze') { const a = eye(), b = catTop(); return a.map((v, i) => (v + b[i]) / 2); }
      let m = /^p(\d)([a-z]?)$/.exec(s);
      if (m) {
        const b = d.people[+m[1]];
        const z = m[2] === 'e' ? b.hi[2] - p * 0.12 : m[2] === 'h' ? b.hi[2] : m[2] === 'c' ? b.lo[2] + 0.6 * (b.hi[2] - b.lo[2]) : b.lo[2];
        return [...mid(b), z];
      }
      m = /^c(\d)([a-z]?)$/.exec(s);
      if (m) {
        const b = d.cats[+m[1]];
        return [...mid(b), m[2] === 't' ? b.hi[2] - p * 0.05 : m[2] === 'b' ? b.lo[2] : (b.lo[2] + b.hi[2]) / 2];
      }
      m = /^u:(\d),(\d)(?:@([\d.]+),([\d.]+))?$/.exec(s);
      if (m) {
        const u = d.units[`${m[1]},${m[2]}`];
        const xy = m[3] ? cellXY(+m[3], +m[4]) : cellXY(+m[1], +m[2]);
        return [...xy, u ? u.plat + (m[3] ? 0.1 * cam.m : 0) : cam.floor + 1.05 * cam.m];
      }
      throw new Error('点的写法不认识：' + s);
    };
    /** 一台单元在图上的外框 */
    const ubox = (r, c) => {
      const u = d.units[`${r},${c}`];
      if (!u) return null;
      const q = [];
      for (const x of [u.lo[0], u.hi[0]]) for (const y of [u.lo[1], u.hi[1]]) for (const z of [u.lo[2], u.hi[2]]) q.push(P([x, y, z]));
      const xs = q.map((v) => v[0]), ys = q.map((v) => v[1]);
      return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.max(0, Math.min(...ys)), y1: Math.max(...ys), plat: P([...cellXY(r, c), u.plat])[1] };
    };
    return { P, W, ubox, cellXY, half, p, cam };
  }

  // —— NOTE：画在线稿上的记号 ——
  // { k:'down' | 'up', u:[行,列], side?:'l', label? }   单元旁一支竖箭头：落下 / 收回
  // { k:'spread', u:[行,列], label? }                    台面两侧一对向外的箭头：成形
  // { k:'x', at }                                        ✕：不落
  // { k:'clash', at }                                    小圈：台角会碰到人的那一点
  // { k:'walk', pts:[点…], dash? }                       地面上的折线：人或猫的路线
  // { k:'hop', a, b, dash?, lift? }                      弧线：猫从一台到另一台
  // { k:'step', at, n }                                  带数字的小圈：引猫的第几步
  // { k:'tag', at, label, clock?, dx?, dy? }             数：0.74 m、3 s
  // { k:'dimh', u:[行,列], label }                       台面离地的高度
  // { k:'dim', a, b, label }                              两点之间的距离
  function overlay(d, notes, cssW) {
    const g = geom(d);
    const [iw, ih] = [d.cam.W - 0, Math.round(d.cam.H * (d.crop ? d.crop[3] - d.crop[1] : 1))];
    const k = iw / cssW; // 一个版面像素合多少图像素：记号的大小按版面定
    const sw = 1.15 * k;
    const line = (a, b, dash) => `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="${INK}" stroke-width="${f1(sw)}"${dash ? ` stroke-dasharray="${f1(4.5 * k)} ${f1(3.5 * k)}"` : ''}/>`;
    const head = (tip, from, s = 6.5) => {
      const L = Math.hypot(tip[0] - from[0], tip[1] - from[1]) || 1;
      const ux = (tip[0] - from[0]) / L, uy = (tip[1] - from[1]) / L;
      const b = [tip[0] - ux * s * k, tip[1] - uy * s * k];
      const w = s * 0.42 * k;
      return `<polygon points="${f1(tip[0])},${f1(tip[1])} ${f1(b[0] - uy * w)},${f1(b[1] + ux * w)} ${f1(b[0] + uy * w)},${f1(b[1] - ux * w)}" fill="${INK}"/>`;
    };
    const text = (x, y, t, anchor = 'start') => `<text x="${f1(x)}" y="${f1(y)}" font-size="${f1((page ? 10.5 : 10) * k)}" text-anchor="${anchor}" class="mono" fill="${INK}" stroke="${C.PAPER}" stroke-width="${f1(3.2 * k)}" paint-order="stroke" stroke-linejoin="round">${t}</text>`;
    const clock = (x, y) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(4.4 * k)}" fill="${C.PAPER}" stroke="${INK}" stroke-width="${f1(sw)}"/><path d="M${f1(x)} ${f1(y - 2.8 * k)}V${f1(y)}H${f1(x + 2.2 * k)}" fill="none" stroke="${INK}" stroke-width="${f1(sw)}"/>`;
    let s = '';
    for (const nt of notes ?? []) {
      if (nt.planOnly) continue;
      if (nt.k === 'down' || nt.k === 'up') {
        let x, cy, len;
        if (nt.at) {
          [x, cy] = g.P(g.W(nt.at)); len = 30 * k;
        } else {
          const b = g.ubox(nt.u[0], nt.u[1]);
          if (!b) continue;
          x = nt.side === 'l' ? b.x0 - 9 * k : b.x1 + 9 * k;
          len = Math.min(44 * k, Math.max(28 * k, (b.y1 - b.y0) * 0.45));
          cy = Math.max(b.y0 + len / 2, Math.min(b.y1 - len / 2, b.plat - len * 0.25));
        }
        x += (nt.dx ?? 0) * k; cy = Math.max(len / 2 + 6 * k, cy + (nt.dy ?? 0) * k);
        const top = [x, cy - len / 2], bot = [x, cy + len / 2];
        const [from, tip] = nt.k === 'down' ? [top, bot] : [bot, top];
        s += line(from, [tip[0], tip[1] + (nt.k === 'down' ? -4 : 4) * k]) + head(tip, from, 8);
        if (nt.label) s += text(x + (nt.side === 'l' ? -7 : 7) * k, cy + 3.5 * k, nt.label, nt.side === 'l' ? 'end' : 'start');
      } else if (nt.k === 'spread') {
        const b = g.ubox(nt.u[0], nt.u[1]);
        if (!b) continue;
        const y = b.plat - 13 * k;
        for (const [x, dx] of [[b.x0, -1], [b.x1, 1]]) {
          const a = [x - dx * 14 * k, y], t = [x + dx * 4 * k, y];
          s += line(a, [t[0] - dx * 4 * k, y]) + head(t, a, 8);
        }
        if (nt.label) s += text(b.x1 + 10 * k, y + 3.5 * k, nt.label);
      } else if (nt.k === 'x') {
        const c = g.P(g.W(nt.at)), r = 6.5 * k;
        const dd = `M${f1(c[0] - r)} ${f1(c[1] - r)}L${f1(c[0] + r)} ${f1(c[1] + r)}M${f1(c[0] + r)} ${f1(c[1] - r)}L${f1(c[0] - r)} ${f1(c[1] + r)}`;
        s += `<path d="${dd}" stroke="${C.PAPER}" stroke-width="${f1(5 * k)}" fill="none" stroke-linecap="round"/><path d="${dd}" stroke="${INK}" stroke-width="${f1(1.9 * k)}" fill="none"/>`;
      } else if (nt.k === 'clash') {
        const c = g.P(g.W(nt.at));
        s += `<circle cx="${f1(c[0])}" cy="${f1(c[1])}" r="${f1(7 * k)}" fill="none" stroke="${C.PAPER}" stroke-width="${f1(4.4 * k)}"/><circle cx="${f1(c[0])}" cy="${f1(c[1])}" r="${f1(7 * k)}" fill="none" stroke="${INK}" stroke-width="${f1(1.6 * k)}"/>`;
      } else if (nt.k === 'walk') {
        const q = nt.pts.map((p) => g.P(g.W(p)));
        for (let i = 0; i + 1 < q.length; i++) {
          const last = i + 2 === q.length;
          const L = Math.hypot(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]) || 1;
          const e = last ? [q[i + 1][0] - ((q[i + 1][0] - q[i][0]) / L) * 4 * k, q[i + 1][1] - ((q[i + 1][1] - q[i][1]) / L) * 4 * k] : q[i + 1];
          s += line(q[i], e, nt.dash);
          if (last) s += head(q[i + 1], q[i]);
        }
      } else if (nt.k === 'hop') {
        const a = g.P(g.W(nt.a)), b = g.P(g.W(nt.b));
        const c = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - (nt.lift ?? 26) * k];
        const L = Math.hypot(b[0] - c[0], b[1] - c[1]) || 1;
        const e = [b[0] - ((b[0] - c[0]) / L) * 4 * k, b[1] - ((b[1] - c[1]) / L) * 4 * k];
        s += `<path d="M${f1(a[0])} ${f1(a[1])}Q${f1(c[0])} ${f1(c[1])} ${f1(e[0])} ${f1(e[1])}" fill="none" stroke="${INK}" stroke-width="${f1(sw)}"${nt.dash ? ` stroke-dasharray="${f1(4.5 * k)} ${f1(3.5 * k)}"` : ''}/>` + head(b, c);
      } else if (nt.k === 'step') {
        const c = g.P(g.W(nt.at)), z = page ? 1.1 : 1; // 案例页的步数放大一成，数字才到 10 px
        s += `<circle cx="${f1(c[0])}" cy="${f1(c[1])}" r="${f1(6.6 * z * k)}" fill="${C.PAPER}" stroke="${INK}" stroke-width="${f1(sw)}"/><text x="${f1(c[0])}" y="${f1(c[1] + 3.4 * z * k)}" font-size="${f1(9.5 * z * k)}" text-anchor="middle" class="mono" fill="${INK}">${nt.n}</text>`;
      } else if (nt.k === 'tag') {
        const c = g.P(g.W(nt.at));
        const x = c[0] + (nt.dx ?? 0) * k, y = c[1] + (nt.dy ?? -9) * k;
        if (nt.clock) s += clock(x, y - 3.4 * k) + text(x + 8 * k, y, nt.label);
        else s += text(x, y, nt.label, 'middle');
      } else if (nt.k === 'dim') {
        const a = g.P(g.W(nt.a)), b = g.P(g.W(nt.b));
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, t = 3.5 * k;
        s += line(a, b) + line([a[0] - nx * t, a[1] - ny * t], [a[0] + nx * t, a[1] + ny * t]) + line([b[0] - nx * t, b[1] - ny * t], [b[0] + nx * t, b[1] + ny * t]);
        s += text(Math.max(a[0], b[0]) + (nt.dx ?? 9) * k, (a[1] + b[1]) / 2 + (nt.dy ?? 3.5) * k, nt.label);
      } else if (nt.k === 'dimh') {
        const b = g.ubox(nt.u[0], nt.u[1]);
        if (!b) continue;
        const x = b.x1 + 10 * k;
        const y0 = g.P([...g.cellXY(nt.u[0], nt.u[1]), g.cam.floor])[1], y1 = b.plat, t = 3.5 * k;
        s += line([x, y0], [x, y1]) + line([x - t, y0], [x + t, y0]) + line([x - t, y1], [x + t, y1]) + text(x + 7 * k, (y0 + y1) / 2 + 3.5 * k, nt.label);
      }
    }
    return `<svg class="ov" viewBox="0 0 ${iw} ${ih}">${s}</svg>`;
  }

  /** 平面图：行 0 在上。世界单位（一格 = pitch）。线稿上的记号在这里再画一遍（落下 ▼ · 收回 ▲ · 不落 ✕ · 路线 · 视线）。
   *  big = 放大时的版面像素（0 = 画在线稿角上的小图）。放大的平面图按真实尺寸画（11-26 作者：步数、让人、头顶重叠这些
   *  是平面上的关系，轴测里看不准，平面图要放大、多担信息）：台面 0.69 m、人的身体 ⌀0.44 m、落着的台填浅灰、
   *  没落的台与身体重叠的那一块涂黑、让路时收回的带画成台面的缺口，另有只画在平面上的记号：
   *  { k:'cand', cells:[[行,列]…] } 候选 / 将要落的台（点线框）· { k:'ring', at, r:[米…], label? } 以某点为心的距离圈 ·
   *  { k:'step', at:[行,列], n } 引猫的第几步（写在那一格的角上）· 右下角 1 m 比例尺
   *  where（只有案例页给）= 人和猫在平面上的位置 { p0: [行,列], c0: [行,列] }：线稿的包围盒中心会偏到膝前、台边，
   *  要量距离的那几格改用仿真里的位置（人 = 座位点，台上的猫 = 台心）；pad = 图框比单元的场地宽出几格（案例页） */
  let planUid = 0;
  function keyplan(d, notes, attrs = 'class="key"', big = 0, pose = 'stand', where = {}, pad = 0.14) {
    const { n, pitch: p } = d;
    const g = geom(d);
    const m = d.cam.m;
    const R = (n / 2) * p + p * pad;
    const V = R + p * (page ? 0.02 : big ? 0.16 : 0.08);
    const id = `${idp}${planUid++}`;
    const has = (list, r, c) => list.some((u) => u[0] === r && u[1] === c);
    const at = (r, c) => [(c - (n - 1) / 2) * p, (r - (n - 1) / 2) * p];
    const lim = R - p * 0.05;
    const xy = (spec) => { const w = g.W((typeof spec === 'string' && where[spec.slice(0, 2)]) || spec); return [Math.max(-lim, Math.min(lim, w[0])), Math.max(-lim, Math.min(lim, -w[1]))]; };
    const u = big ? ((2 * V) / big) * 0.34 : p / 100; // 线宽单位：放大时按版面像素定（1u ≈ 0.34 px）
    const px = big ? (2 * V) / big : 0;               // 一个版面像素合多少世界单位
    const h = big ? 0.345 * m : p * 0.4;              // 台面半边长
    const bodyR = big ? 0.22 * m : p * 0.15, catR = big ? 0.1 * m : p * 0.085;
    const text = (x, y, t, anchor = 'start', sz = page ? 10.5 : 8.5) => `<text x="${f1(x)}" y="${f1(y)}" font-size="${f1(sz * px)}" text-anchor="${anchor}" class="mono" fill="${INK}" stroke="${C.PAPER}" stroke-width="${f1(2.6 * px)}" paint-order="stroke" stroke-linejoin="round">${t}</text>`;
    const bodies = (list, key) => list.map((a, i) => { const q = where[key + i]; return q ? { ...a, c: g.cellXY(q[0], q[1]) } : a; });
    const people = bodies(d.anchors.people, 'p'), cats = bodies(d.anchors.cats, 'c');
    // 收着的台画一个点；案例页上被人压着的、已经有点线框的不画
    const noDot = (r, c, x, y) => page && ((notes ?? []).some((nt) => nt.k === 'cand' && has(nt.cells, r, c)) || people.some((a) => Math.hypot(a.c[0] - x, -a.c[1] - y) < bodyR));
    let defs = `<clipPath id="${id}r"><rect x="${-R}" y="${-R}" width="${2 * R}" height="${2 * R}"/></clipPath>`;
    let s = `<rect x="${-R}" y="${-R}" width="${2 * R}" height="${2 * R}" fill="${C.PAPER}" stroke="${MID}" stroke-width="${2.2 * u}"/>`;
    for (const f of d.furn) s += `<rect x="${f[0]}" y="${-f[3]}" width="${f[2] - f[0]}" height="${f[3] - f[1]}" fill="none" stroke="${big ? MID : PALE}" stroke-width="${2.2 * u}"/>`;
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++) {
        const [x, y] = at(r, c);
        const box = (extra) => `<rect x="${x - h}" y="${y - h}" width="${2 * h}" height="${2 * h}" ${extra}/>`;
        if (has(d.marked, r, c) && !d.bands) s += box(`fill="${TONE}" stroke="${INK}" stroke-width="${4.5 * u}"`);
        else if (has(d.down, r, c)) s += box(`fill="${big ? C.DOWN : 'none'}" stroke="${MID}" stroke-width="${2.2 * u}"`);
        else if (has(d.ghosts, r, c)) s += box(`fill="none" stroke="${INK}" stroke-width="${2.8 * u}" stroke-dasharray="${9 * u} ${7 * u}"`);
        else if (!noDot(r, c, x, y)) s += `<circle cx="${x}" cy="${y}" r="${p * 0.04}" fill="${PALE}"/>`;
        // 让路时收回的带：台面上朝那几个方位的缺口
        const ang = (d.retracted?.[`${r},${c}`] ?? []).slice().sort((a, b) => a - b);
        if (ang.length) {
          defs += `<clipPath id="${id}u${r}${c}"><rect x="${x - h - 3 * u}" y="${y - h - 3 * u}" width="${2 * h + 6 * u}" height="${2 * h + 6 * u}"/></clipPath>`;
          const runs = [];
          for (const a of ang) (runs.length && a - runs[runs.length - 1][1] <= 20 ? (runs[runs.length - 1][1] = a) : runs.push([a, a]));
          if (runs.length > 1 && runs[0][0] + 360 - runs[runs.length - 1][1] <= 20) { runs[0][0] = runs.pop()[0] - 360; }
          for (const [a0, a1] of runs) {
            const pts = [[x, y]];
            for (let a = a0 - 9; a <= a1 + 9 + 1e-6; a += 6) pts.push([x + Math.cos((a * Math.PI) / 180) * p * 0.7, y + Math.sin((a * Math.PI) / 180) * p * 0.7]);
            // 缺口涂白，两条切边描黑
            s += `<g clip-path="url(#${id}u${r}${c})"><polygon points="${pts.map((q) => `${f1(q[0])},${f1(q[1])}`).join(' ')}" fill="${C.PAPER}"/>` +
              (big ? [pts[1], pts[pts.length - 1]] : []).map((q) => `<line x1="${x}" y1="${y}" x2="${f1(q[0])}" y2="${f1(q[1])}" stroke="${INK}" stroke-width="${3.4 * u}"/>`).join('') + '</g>';
          }
        }
      }
    const ln = (a, b, dash, w = 3) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${INK}" stroke-width="${w * u}"${dash ? ` stroke-dasharray="${8 * u} ${6 * u}"` : ''}/>`;
    const hd = (tip, from, sz = 15) => {
      const L = Math.hypot(tip[0] - from[0], tip[1] - from[1]) || 1;
      const ux = (tip[0] - from[0]) / L, uy = (tip[1] - from[1]) / L;
      const b = [tip[0] - ux * sz * u, tip[1] - uy * sz * u], w = sz * 0.45 * u;
      return `<polygon points="${tip[0]},${tip[1]} ${b[0] - uy * w},${b[1] + ux * w} ${b[0] + uy * w},${b[1] - ux * w}" fill="${INK}"/>`;
    };
    // 只画在平面上的：候选台、距离圈
    for (const nt of notes ?? []) {
      if (nt.k === 'cand') {
        for (const [r, c] of nt.cells) { const [x, y] = at(r, c); s += `<rect x="${x - h}" y="${y - h}" width="${2 * h}" height="${2 * h}" fill="none" stroke="${INK}" stroke-width="${2.2 * u}" stroke-dasharray="${2.5 * u} ${6 * u}" stroke-linecap="round"/>`; }
      } else if (nt.k === 'ring' && big) {
        const [x, y] = xy(nt.at);
        nt.r.forEach((rm) => { s += `<circle clip-path="url(#${id}r)" cx="${x}" cy="${y}" r="${rm * m}" fill="none" stroke="${INK}" stroke-width="${2.2 * u}" stroke-dasharray="${7 * u} ${6 * u}"/>`; });
      }
    }
    if (d.gaze && d.people.length && d.cats.length) s += ln(xy('p0'), xy('c0'), true, 2.4);
    for (const nt of notes ?? []) {
      if (nt.k === 'dim') {
        s += ln(xy(nt.a), xy(nt.b), false, 2.4);
      } else if (nt.k === 'walk' || nt.k === 'hop') {
        const pts = nt.k === 'hop' ? [nt.a, nt.b] : nt.pts, q = pts.map(xy), end = pts[pts.length - 1];
        if (page && typeof end === 'string') { // 案例页：路线停在小人的身体圈外、猫头前面，箭头才看得见
          const [b, a] = q.slice(-2).reverse(), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, e = Math.min(L * 0.6, end[0] === 'p' ? bodyR : 9 * px);
          q[q.length - 1] = [b[0] - ((b[0] - a[0]) / L) * e, b[1] - ((b[1] - a[1]) / L) * e];
        }
        for (let i = 0; i + 1 < q.length; i++) s += ln(q[i], q[i + 1], nt.dash);
        s += hd(q[q.length - 1], q[q.length - 2]);
      }
    }
    // 没落的台与人的身体重叠的那一块
    // 没落的台与人的身体重叠的那一块：斜线
    if (big && d.ghosts.length) {
      defs += `<pattern id="${id}h" patternUnits="userSpaceOnUse" width="${f1(3.4 * px)}" height="${f1(3.4 * px)}" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="${f1(3.4 * px)}" stroke="${INK}" stroke-width="${f1(1.7 * px)}"/></pattern>`;
      d.ghosts.forEach(([r, c], gi) => {
        const [x, y] = at(r, c);
        defs += `<clipPath id="${id}g${gi}"><rect x="${x - h}" y="${y - h}" width="${2 * h}" height="${2 * h}"/></clipPath>`;
        for (const a of d.anchors.people) s += `<circle clip-path="url(#${id}g${gi})" cx="${a.c[0]}" cy="${-a.c[1]}" r="${bodyR}" fill="url(#${id}h)" stroke="${INK}" stroke-width="${3 * u}"/>`;
      });
    }
    // 台面的一角（离两边各 e 个版面像素）
    const corner = (u, pc, e) => { const [x, y] = at(u[0], u[1]), q = h - e * px; return [x + (pc[1] === 'l' ? -q : q), y + (pc[0] === 't' ? -q : q)]; };
    // 人 = 小人图标（走 / 站 / 坐按这一章），猫 = 猫头；触发的涂黑、其余涂灰。放大的平面图另画一圈身体的真实占地（⌀0.44 m）
    const put = (kind, a, hgt) => {
      const box = kind === 'cat' ? 24 : 28, k = hgt / box;
      return `<g transform="translate(${f1(a.c[0] - 12 * k)} ${f1(-a.c[1] - (box / 2) * k)}) scale(${k.toFixed(4)})">${glyph(kind, a.trigger ? INK : DIM, true)}</g>`;
    };
    for (const a of people) {
      if (big) s += `<circle cx="${a.c[0]}" cy="${-a.c[1]}" r="${bodyR}" fill="none" stroke="${a.trigger ? INK : MID}" stroke-width="${2 * u}" stroke-dasharray="${2 * u} ${4.5 * u}" stroke-linecap="round"/>`;
      s += put(pose === 'walk' || pose === 'sit' ? pose : 'stand', a, p * (big ? 0.5 : 0.62));
    }
    for (const a of cats) s += put('cat', a, p * (big ? 0.3 : 0.4));
    for (const nt of notes ?? []) {
      if (page && (nt.k === 'down' || nt.k === 'up') && nt.u) {
        const [x, y] = corner(nt.u, nt.pc ?? 'br', 10), dy = (nt.k === 'up' ? -1 : 1) * px;
        s += `<path d="M${f1(x)} ${f1(y - 7 * dy)}V${f1(y + 1 * dy)}" stroke="${INK}" stroke-width="${f1(1.3 * px)}"/><polygon points="${f1(x)},${f1(y + 7 * dy)} ${f1(x - 3.6 * px)},${f1(y)} ${f1(x + 3.6 * px)},${f1(y)}" fill="${INK}"/>`;
      } else if ((nt.k === 'down' || nt.k === 'up') && nt.u) {
        const [x, y] = at(nt.u[0], nt.u[1]);
        const t = p * (big ? 0.12 : 0.15), dy = nt.k === 'up' ? -1 : 1;
        s += `<polygon points="${x - t},${y - dy * t * 0.8} ${x + t},${y - dy * t * 0.8} ${x},${y + dy * t * 0.9}" fill="${INK}"/>`;
      } else if (nt.k === 'x') {
        let [x, y] = xy(nt.at), t = p * 0.17;
        // 放大的平面图里人正好在这台正下方：✕ 让到台的左上角，不压在小人上
        if (big && d.anchors.people.some((a) => Math.hypot(a.c[0] - x, -a.c[1] - y) < p * 0.3)) { x -= h * 0.6; y -= h * 0.6; t = p * 0.1; }
        const dd = `M${x - t} ${y - t}L${x + t} ${y + t}M${x + t} ${y - t}L${x - t} ${y + t}`;
        s += (big ? `<path d="${dd}" stroke="${C.PAPER}" stroke-width="${11 * u}" fill="none" stroke-linecap="round"/>` : '') + `<path d="${dd}" stroke="${INK}" stroke-width="${4.5 * u}" fill="none"/>`;
      } else if (nt.k === 'clash' && !big) {
        const [x, y] = xy(nt.at);
        s += `<circle cx="${x}" cy="${y}" r="${p * 0.11}" fill="none" stroke="${INK}" stroke-width="${3.4 * u}"/>`;
      } else if (nt.k === 'step' && page) {
        const [x, y] = corner(nt.at, nt.pc ?? 'tl', 9.5);
        s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(7 * px)}" fill="${C.PAPER}" stroke="${INK}" stroke-width="${2.6 * u}"/><text x="${f1(x)}" y="${f1(y + 3.7 * px)}" font-size="${f1(10.5 * px)}" text-anchor="middle" class="mono" fill="${INK}">${nt.n}</text>`;
      } else if (nt.k === 'step' && big) {
        const [x, y] = at(nt.at[0], nt.at[1]), q = h - 7.5 * px;
        s += `<circle cx="${f1(x - q)}" cy="${f1(y - q)}" r="${f1(5.6 * px)}" fill="${C.PAPER}" stroke="${INK}" stroke-width="${2.6 * u}"/>` + `<text x="${f1(x - q)}" y="${f1(y - q + 2.9 * px)}" font-size="${f1(8 * px)}" text-anchor="middle" class="mono" fill="${INK}">${nt.n}</text>`;
      } else if (nt.k === 'ring' && big && nt.label) {
        const [x, y] = xy(nt.at), rr = nt.r[nt.r.length - 1] * m, a = ((nt.la ?? 215) * Math.PI) / 180;
        s += text(x + Math.cos(a) * rr + (nt.dx ?? 0) * px, y + Math.sin(a) * rr + (nt.dy ?? -4) * px, nt.label, nt.anchor ?? 'middle');
      } else if (nt.k === 'dim' && big && nt.label) {
        const a = xy(nt.a), b = xy(nt.b), o = nt.plan ?? { dx: 5, dy: -4 };
        s += text((a[0] + b[0]) / 2 + o.dx * px, (a[1] + b[1]) / 2 + o.dy * px, nt.label, o.anchor);
      } else if (nt.k === 'tag' && big && nt.plan !== false && nt.at !== 'gaze') {
        const [x, y] = xy(nt.at);
        s += text(x + 9 * px, y - 7 * px, nt.label);
      } else if (nt.k === 'tag' && big && nt.at === 'gaze' && !page) { // 案例页上时长只写在线稿上
        const a = xy('p0'), b = xy('c0');
        s += text((a[0] + b[0]) / 2 + 6 * px, (a[1] + b[1]) / 2 + 10 * px, nt.label);
      }
    }
    let extra = 0;
    if (big) { // 比例尺：画在框外的右下角
      extra = (page ? 15 : 13) * px;
      const x1 = R, y1 = V + (page ? 11 : 8) * px;
      s += `<path d="M${f1(x1 - m)} ${f1(y1 - 3 * px)}V${f1(y1)}H${f1(x1)}V${f1(y1 - 3 * px)}" fill="none" stroke="${INK}" stroke-width="${2.6 * u}"/>` + text(x1 - m - 5 * px, y1 + 1 * px, '1 m', 'end', page ? 10.5 : 7.5);
    }
    return `<svg ${attrs} viewBox="${-V} ${-V} ${2 * V} ${2 * V + extra}"><defs>${defs}</defs>${s}</svg>`;
  }

  /** 图标（11-26 作者：平面上的人用公共标识那种小人，猫用一个圆加两只三角耳朵；用图标代替成段的解释）。
   *  小人画在 24 × 28 的格子里、猫头在 24 × 24 的格子里，都是实心剪影；halo = 垫一圈白边，压在别的线上也分得开。 */
  function glyph(kind, fill = INK, halo = false) {
    const a = `fill="${fill}"` + (halo ? ` stroke="${C.PAPER}" stroke-width="1.5" paint-order="stroke" stroke-linejoin="round"` : '');
    const chair = `fill="${DIM}"`;
    return {
      stand: `<circle cx="12" cy="4" r="3.4" ${a}/><path d="M8.6 8.6h6.8a2.4 2.4 0 0 1 2.4 2.4v6.6h-2v-5.4h-.7V27.4h-2.5v-8.6h-1.2v8.6H8.9V12.2h-.7v5.4h-2V11a2.4 2.4 0 0 1 2.4-2.4z" ${a}/>`,
      walk: `<circle cx="12.6" cy="4" r="3.4" ${a}/><path d="M9.4 8.6h5.6a2 2 0 0 1 1.9 1.3l2.6 6-1.8.9-2-4.2v4.6l3.6 9.6-2.5.9-3.6-8.6-3.3 8.8-2.5-.9 3-9.4v-5.2l-2.6 4.4-1.8-1 3.4-6.2a2 2 0 0 1 2-1z" ${a}/>`,
      sit: `<rect x="2.6" y="8" width="1.5" height="19.4" ${chair}/><rect x="2.6" y="19.6" width="11.4" height="1.5" ${chair}/><rect x="12.5" y="19.6" width="1.5" height="7.8" ${chair}/>` +
        `<circle cx="9.4" cy="4.4" r="3.3" ${a}/><path d="M7.4 8.8h4a2.2 2.2 0 0 1 2.2 2.2v4h4.6a2 2 0 0 1 2 2v10.4h-2.8v-8.6H8.6a2 2 0 0 1-2-2V11a2.2 2.2 0 0 1 .8-2.2z" ${a}/>`,
      cat: `<path d="M4.4 12.6 5.2 2.6 11 7.2a8 8 0 0 1 2 0L18.8 2.6l.8 10a7.9 7.9 0 1 1-15.2 0z" ${a}/>`,
      unit: `<g fill="none" stroke="${INK}" stroke-width="1.5"><path d="M12 0V13M3 2H21"/><rect x="4" y="13" width="16" height="4.5"/><path d="M2 27H22" stroke-dasharray="2 2"/></g>`,
    }[kind];
  }
  function icon(kind, sz = 26, fill = INK) {
    const hgt = kind === 'cat' ? 24 : 28;
    return `<svg width="${sz}" height="${f1((sz * hgt) / 24)}" viewBox="0 0 24 ${hgt}">${glyph(kind, fill)}</svg>`;
  }

  return { geom, overlay, keyplan, glyph, icon };
}
