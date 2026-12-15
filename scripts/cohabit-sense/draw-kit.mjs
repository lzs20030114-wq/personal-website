// 项目二 · 感知层出图的公用画法（2026-12-13 从 principle-draft.mjs 抽出，rule-camera-sample.mjs 同用）。
// 两个脚本画的是同一间房、同一套摄像头：取站上模块、房间平面、摄像头画面、画面里的身体、出 PNG 这几样只留这一份。
// 抽出前后 principle-draft.mjs 出的 principle.svg 逐字节相同；以后改这里，先重跑它到临时目录比一遍：
//   node scripts/cohabit-sense/principle-draft.mjs <临时目录> && cmp <临时目录>/principle.svg 项目二_感知层/principle.svg
// 新加的选项一律是可选的，不给时输出与抽出前相同。
import { createRequire } from 'node:module';
import { createServer } from 'vite';

export const FONT = `font-family="'Noto Sans CJK SC','PingFang SC','Source Han Sans SC',sans-serif"`;
export const MONO = `font-family="'JetBrains Mono','DejaVu Sans Mono',monospace"`;
export const INK = '#1f1f1f';
export const MUTE = '#8a847a';
export const FAINT = '#cfc8ba';
export const PAPER = '#fbfaf7';
export const ACC = '#5b3fa6'; // 项目二的紫，只给要盯住的那一样
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
export const f1 = (v) => v.toFixed(1);

/** 天花板离地（米）：画面里墙角线与单元的芯画到这个高度 */
export const CEIL = 3.74;

/** 站上的模块（vite ssrLoadModule，不另写一份）：平面模型 · 立体那一层 · 感知层 · 画面模型 · 读数 · 解算 · 规则的读法 */
export async function openSpace(root) {
  const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
  try {
    const m = await server.ssrLoadModule('/src/lib/space/cohabit.ts');
    const solid = await server.ssrLoadModule('/src/lib/space/cohabit-solid.ts');
    const S = await server.ssrLoadModule('/src/lib/space/cohabit-sense.ts');
    const V = await server.ssrLoadModule('/src/lib/space/sense-view.ts');
    const O = await server.ssrLoadModule('/src/lib/space/sense-observer.ts');
    const SV = await server.ssrLoadModule('/src/lib/space/sense-solve.ts');
    const R = await server.ssrLoadModule('/src/lib/space/cohabit-reasons.ts');
    return { server, m, solid, S, V, O, SV, R };
  } catch (e) {
    await server.close();
    throw e;
  }
}

/**
 * 案例页用：把一段按纸面配色画的 SVG 换成页面上的 CSS 变量（颜色由页面定，见 components/site/case/figs/sense-figs.css），
 * 字体交给页面的样式（等宽的字留 class="m"），id 加前缀免得一页里重名。2026-12-14。
 */
const WEB_VARS = [
  [INK, 'var(--sc-ink)'],
  [MUTE, 'var(--sc-mute)'],
  [FAINT, 'var(--sc-faint)'],
  ['#e6e1d6', 'var(--sc-grid)'],
  ['#efebe3', 'var(--sc-down)'],
  ['#ddd6c8', 'var(--sc-roof)'],
  ['#b9b2a6', 'var(--sc-light)'],
  [ACC, 'var(--sc-acc)'],
  [PAPER, 'var(--sc-bg)'],
  ['#fff', 'var(--sc-bg)'],
  ['#555', 'var(--sc-mute)'],
  ['#666', 'var(--sc-mute)'],
  ['#444', 'var(--sc-mute)'],
];
export const toWeb = (svg, idPrefix) => {
  let o = svg.split(` ${FONT}`).join('').split(FONT).join('').split(MONO).join('class="m"');
  for (const [from, to] of WEB_VARS) o = o.split(`"${from}"`).join(`"${to}"`);
  // 字的颜色改写成 style：页面的样式表给图里的字统一上色，属性压不过它
  o = o.replace(/<text\b([^>]*?)\sfill="([^"]*)"/g, '<text$1 style="fill:$2"');
  return o.replace(/\bid="([^"]+)"/g, `id="${idPrefix}$1"`).replace(/url\(#([^)]+)\)/g, `url(#${idPrefix}$1)`);
};

/** 一条线、一个点（2026-12-14 从 principle-plain.mjs 搬来，principle-chain.mjs 同用） */
export const ln = (x1, y1, x2, y2, col, sw, dash = '', op = 1) => `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${col}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''}${op < 1 ? ` opacity="${op}"` : ''}/>`;
export const dot = (x, y, r, fill, stroke = 'none', sw = 0, op = 1) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="${fill}"${stroke !== 'none' ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}${op < 1 ? ` opacity="${op}"` : ''}/>`;

export const arrowHead = (x, y, a, col, s = 6) => `<path d="M${f1(x)},${f1(y)} L${f1(x - Math.cos(a - 0.42) * s)},${f1(y - Math.sin(a - 0.42) * s)} L${f1(x - Math.cos(a + 0.42) * s)},${f1(y - Math.sin(a + 0.42) * s)} Z" fill="${col}"/>`;

/**
 * 图上的字与几样小记号（2026-12-14 从 rule-camera-sample.mjs 抽出，rule-camera-sheets.mjs 同用；抽出前后样张的两张 SVG 逐字节相同）。
 * text：o.size / anchor / col / mono / halo（白描边）/ weight / raw（s 已是 SVG 片段，不转义）。
 */
export const text = (x, y, s, o = {}) =>
  `<text x="${f1(x)}" y="${f1(y)}" font-size="${o.size ?? 10.5}" ${o.anchor ? `text-anchor="${o.anchor}"` : ''} fill="${o.col ?? INK}" ${o.mono ? MONO : FONT}${o.halo ? ` stroke="#fff" stroke-width="3" paint-order="stroke" stroke-linejoin="round"` : ''}${o.weight ? ` font-weight="${o.weight}"` : ''}>${o.raw ? s : esc(s)}</text>`;
export const tagW = (n) => String(n).length * 6.4 + 8;
/** 单元的编号签：这一步涉及的那一台 = 紫底白字，别的 = 白底黑框 */
export const unitTag = (x, y, n, acc) => {
  const w = tagW(n);
  return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="14" fill="${acc ? ACC : '#fff'}" stroke="${acc ? ACC : INK}" stroke-width="0.9"/>` + text(x + w / 2, y + 10.4, String(n), { size: 9.5, anchor: 'middle', mono: true, col: acc ? '#fff' : INK });
};
export const stepCircle = (x, y, n, r = 6.4) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="1"/>` + text(x, y + 3.4, String(n), { size: 9, anchor: 'middle', mono: true });
export const downArrow = (x, y, len, col) => `<line x1="${f1(x)}" y1="${f1(y)}" x2="${f1(x)}" y2="${f1(y + len - 5)}" stroke="${col}" stroke-width="1.3"/>` + arrowHead(x, y + len, Math.PI / 2, col, 7);
export const hitRect = (r, o) => r.x1 < o.x2 && r.x2 > o.x1 && r.y1 < o.y2 && r.y2 > o.y1;
/** 人和猫的图标（决定性瞬间 draw.mjs 的 glyph）摆到 (cx, cy)、高 hgt */
export const makeGlyphAt = (MD) => (kind, cx, cy, hgt, fill) => {
  const box = kind === 'cat' ? 24 : 28;
  const k = hgt / box;
  return `<g transform="translate(${f1(cx - 12 * k)} ${f1(cy - (box / 2) * k)}) scale(${k.toFixed(4)})">${MD.glyph(kind, fill, true)}</g>`;
};

/**
 * 同一刻的画法。L = 平面布局 · cams = 摄像头 · furn = 家具块（S.furnitureScene）· deployed = 落下的单元 ·
 * topOf(u) = 那台的台面高度 · V = sense-view 模块 · AR = 画面的宽高比。
 */
export function makeKit({ L, cams, furn, deployed, topOf, V, AR }) {
  const half = L.roomM / 2;
  let clipN = 0;

  // ── 平面 ──
  const plan = (x0, y0, size, opts = {}) => {
    const sc = size / L.roomM;
    const X = (x) => x0 + (x + half) * sc;
    const Y = (y) => y0 + (y + half) * sc;
    let s = `<rect x="${x0}" y="${y0}" width="${size}" height="${size}" fill="#fff" stroke="${INK}" stroke-width="${opts.thin ? 0.7 : 1}"/>`;
    if (!opts.bare) {
      for (const b of furn) {
        if (b.z1 < 0.3) continue;
        const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => `${f1(X(b.cx + u * b.hx * b.c + v * b.hy * b.s))},${f1(Y(b.cy - u * b.hx * b.s + v * b.hy * b.c))}`);
        s += `<polygon points="${pts.join(' ')}" fill="none" stroke="${FAINT}" stroke-width="0.7"/>`;
      }
      for (const u of deployed) s += `<rect x="${f1(X(u.x - L.platR))}" y="${f1(Y(u.y - L.platR))}" width="${f1(2 * L.platR * sc)}" height="${f1(2 * L.platR * sc)}" fill="none" stroke="${MUTE}" stroke-width="0.8"/>`;
    }
    cams.forEach((c, ci) => {
      const on = opts.cams ? opts.cams.includes(ci) : true;
      const cx = X(c.x);
      const cy = Y(c.y);
      const r = opts.camR ?? 5;
      s += `<rect x="${f1(cx - r)}" y="${f1(cy - r)}" width="${2 * r}" height="${2 * r}" fill="${on ? (opts.accCams?.includes(ci) ? ACC : INK) : '#fff'}" stroke="${INK}" stroke-width="0.8"/>`;
      if (opts.camNo) {
        const ox = c.x < 0 ? r + 3 : -r - 3;
        const oy = c.y < 0 ? r + 11 : -r - 4;
        s += `<text x="${f1(cx + ox)}" y="${f1(cy + oy)}" font-size="9.5" text-anchor="${c.x < 0 ? 'start' : 'end'}" fill="${INK}" ${MONO}>${ci + 1}</text>`;
      }
    });
    return { X, Y, sc, svg: s };
  };
  /** 平面上的一个身体：人 = 圆（坐着实心），猫 = 三角（在台上实心）。opts.acc 用紫；opts.col 另给颜色；opts.est 画在解出的位置上 */
  const planBody = (pl, b, opts = {}) => {
    const q = opts.est && b.fix[2] !== 'none' ? b.est[2] : b.truth[2];
    const cx = pl.X(q.x);
    const cy = pl.Y(q.y);
    const col = opts.col ?? (opts.acc ? ACC : INK);
    if (b.kind === 'person') {
      const r = Math.max(2.2, 0.2 * pl.sc);
      return `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}" fill="${b.seated ? col : '#fff'}" stroke="${col}" stroke-width="1.1"/>`;
    }
    const r = Math.max(1.8, 0.13 * pl.sc);
    return `<path d="M${f1(cx - r)},${f1(cy + r * 0.8)} L${f1(cx)},${f1(cy - r)} L${f1(cx + r)},${f1(cy + r * 0.8)} Z" fill="${b.onTop ? col : '#fff'}" stroke="${col}" stroke-width="1.1"/>`;
  };

  // ── 摄像头的画面 ──
  const image = (ci, x0, y0, w) => {
    const h = w / AR;
    const cam = cams[ci];
    const id = `clip${clipN++}`;
    const px = (p) => {
      const q = V.camProject(cam, p);
      return { x: x0 + ((q.u + 1) / 2) * w, y: y0 + ((1 - q.v) / 2) * h, ok: q.front && Math.abs(q.u) <= 1.6 && Math.abs(q.v) <= 1.6, inside: q.front && Math.abs(q.u) <= 1 && Math.abs(q.v) <= 1 };
    };
    const seg = (a, b, stroke, sw, dash = '') => {
      let d = '';
      let pen = false;
      const N = 24;
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const q = px({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
        if (!q.ok) {
          pen = false;
          continue;
        }
        d += `${pen ? 'L' : 'M'}${f1(q.x)},${f1(q.y)} `;
        pen = true;
      }
      return d ? `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" ${dash ? `stroke-dasharray="${dash}"` : ''}/>` : '';
    };
    const P3 = (x, y, z) => ({ x, y, z });
    let s = `<clipPath id="${id}"><rect x="${x0}" y="${y0}" width="${w}" height="${f1(h)}"/></clipPath><rect x="${x0}" y="${y0}" width="${w}" height="${f1(h)}" fill="#fff"/><g clip-path="url(#${id})">`;
    // 地面的格线（一格一台单元）、墙脚、墙角
    const n = L.n ?? 8;
    for (let i = 0; i <= n; i++) {
      const v = -half + (i * L.roomM) / n;
      const edge = i === 0 || i === n;
      s += seg(P3(v, -half, 0), P3(v, half, 0), edge ? MUTE : '#e6e1d6', edge ? 0.9 : 0.5);
      s += seg(P3(-half, v, 0), P3(half, v, 0), edge ? MUTE : '#e6e1d6', edge ? 0.9 : 0.5);
    }
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s += seg(P3(sx * half, sy * half, 0), P3(sx * half, sy * half, CEIL), MUTE, 0.7);
    // 家具顶面
    for (const b of furn) {
      if (b.z1 < 0.3) continue;
      const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => P3(b.cx + u * b.hx * b.c + v * b.hy * b.s, b.cy - u * b.hx * b.s + v * b.hy * b.c, b.z1));
      for (let k = 0; k < 4; k++) s += seg(c[k], c[(k + 1) % 4], FAINT, 0.7);
    }
    // 落下的单元：台面一圈 + 芯
    for (const u of deployed) {
      const z = topOf(u.i);
      const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => P3(u.x + a * L.platR, u.y + b * L.platR, z));
      for (let k = 0; k < 4; k++) s += seg(c[k], c[(k + 1) % 4], MUTE, 0.9);
      s += seg(P3(u.x, u.y, z), P3(u.x, u.y, CEIL), MUTE, 0.6);
    }
    s += `</g>`;
    // seg / x0 / y0 / w：给调用的脚本在这幅画面上接着画（同一套投影）
    return { s, px, h, cam, id, frame: `<rect x="${x0}" y="${y0}" width="${w}" height="${f1(h)}" fill="none" stroke="${INK}" stroke-width="1"/>`, seg, x0, y0, w };
  };
  /** 画面里的一个身体：骨架线 + 关键点（这台看见 = 实心，在框里却被挡 = 空心）；opts.box 画检测框与编号；opts.col / opts.sw 另给颜色与线宽 */
  const imageBody = (im, ci, b, opts = {}) => {
    const links = b.kind === 'person' ? V.PERSON_LINKS : V.CAT_LINKS;
    const col = opts.col ?? (opts.acc ? ACC : opts.mute ? MUTE : INK);
    const pts = b.truth.map((p) => im.px(p));
    const sees = (k) => b.seen.by[k].includes(ci);
    let s = `<g clip-path="url(#${im.id})">`;
    for (const [a, c] of links) {
      if (!pts[a].ok || !pts[c].ok) continue;
      const vis = sees(a) && sees(c);
      s += `<line x1="${f1(pts[a].x)}" y1="${f1(pts[a].y)}" x2="${f1(pts[c].x)}" y2="${f1(pts[c].y)}" stroke="${col}" stroke-width="${vis ? (opts.sw ?? 1.1) : 0.6}" ${vis ? '' : 'stroke-dasharray="2 2"'}/>`;
    }
    pts.forEach((q, k) => {
      if (!q.inside) return;
      if (sees(k)) s += `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${opts.dot ?? 1.8}" fill="${col}"/>`;
      else if (b.seen.blocked[k].includes(ci)) s += `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${opts.dot ?? 1.8}" fill="#fff" stroke="${col}" stroke-width="0.7"/>`;
    });
    s += `</g>`;
    if (opts.box) {
      const vis = pts.filter((q, k) => q.inside && sees(k));
      if (vis.length >= 3) {
        const x1 = Math.min(...vis.map((q) => q.x)) - 5;
        const x2 = Math.max(...vis.map((q) => q.x)) + 5;
        const y1 = Math.min(...vis.map((q) => q.y)) - 5;
        const y2 = Math.max(...vis.map((q) => q.y)) + 5;
        s += `<rect x="${f1(x1)}" y="${f1(y1)}" width="${f1(x2 - x1)}" height="${f1(y2 - y1)}" fill="none" stroke="${col}" stroke-width="0.6" stroke-dasharray="3 2"/>`;
        // 人的编号写在框上方，猫的写在框下方，挤在一起时不叠
        s += `<text x="${f1(x1)}" y="${f1(b.kind === 'person' ? y1 - 3 : y2 + 10)}" font-size="8.5" fill="${col}" ${FONT}>${b.kind === 'person' ? '人' : '猫'} ${b.n}</text>`;
      }
    }
    return s;
  };
  const camTag = (x, y, ci, acc = false) => `<rect x="${x}" y="${y}" width="15" height="15" fill="${acc ? ACC : INK}"/><text x="${x + 7.5}" y="${y + 11.3}" font-size="10" text-anchor="middle" fill="#fff" ${MONO}>${ci + 1}</text>`;

  /** 从一台摄像头看 p 的那条线：起点、方向、到 p 的距离、碰到地面或墙的那一点（2026-12-14 从 principle-plain.mjs 搬来） */
  const sight = (ci, p) => {
    const o = { x: cams[ci].x, y: cams[ci].y, z: cams[ci].z };
    const D = Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z);
    const d = { x: (p.x - o.x) / D, y: (p.y - o.y) / D, z: (p.z - o.z) / D };
    let tEnd = d.z < 0 ? o.z / -d.z : Infinity;
    for (const ax of ['x', 'y']) {
      if (Math.abs(d[ax]) < 1e-9) continue;
      const tw = ((d[ax] > 0 ? half : -half) - o[ax]) / d[ax];
      if (tw > 0) tEnd = Math.min(tEnd, tw);
    }
    return { ci, o, d, D, tEnd, end: { x: o.x + d.x * tEnd, y: o.y + d.y * tEnd, z: o.z + d.z * tEnd } };
  };

  /**
   * 正立面（从 y 的负方向看，横轴与同宽的平面对位；同上搬来）：房间的框、落下的台（台面一条线 + 芯）、摄像头。
   * active = 这一步用到的摄像头（实心）；同一面墙上的两台在立面里重合，编号并排写。opts.halo：编号的字加白描边（不给时与搬来前相同）。
   * opts.bare：不画落下的台；opts.noHgt：摄像头旁不写离地高度；opts.noLab：编号也不写，由调用的脚本写在框外（2026-12-14 principle-rays.mjs 用，不给时照旧）。
   */
  const elev = (x, y, size, active, opts = {}) => {
    const sc = size / L.roomM;
    const EH = CEIL * sc;
    const LIGHT = '#b9b2a6';
    const EX = (wx) => x + (wx + half) * sc;
    const EZ = (z) => y + EH - z * sc;
    let s = `<rect x="${x}" y="${f1(y)}" width="${size}" height="${f1(EH)}" fill="#fff" stroke="${INK}" stroke-width="0.7"/>` + ln(x, y + EH, x + size, y + EH, INK, 1.4);
    if (!opts.bare) for (const u of deployed) s += ln(EX(u.x - L.platR), EZ(topOf(u.i)), EX(u.x + L.platR), EZ(topOf(u.i)), LIGHT, 1.6) + ln(EX(u.x), EZ(topOf(u.i)), EX(u.x), EZ(CEIL), FAINT, 0.7);
    for (const side of [-1, 1]) {
      const here = cams.map((c, ci) => ({ c, ci })).filter((k) => Math.sign(k.c.x) === side);
      if (!here.length) continue;
      const on = here.filter((k) => active.includes(k.ci));
      const cx = EX(here[0].c.x);
      const cy = EZ(here[0].c.z);
      s += `<rect x="${f1(cx - 5)}" y="${f1(cy - 5)}" width="10" height="10" fill="${on.length ? INK : '#fff'}" stroke="${INK}" stroke-width="0.8"/>`;
      const lab = (on.length ? on : here).map((k) => k.ci + 1).join(' · ');
      const hgt = `${here[0].c.z.toFixed(2)} m`;
      if (!opts.noLab) s += text(cx + (side < 0 ? 11 : -11), cy + 3.5, side < 0 && !opts.noHgt ? `${lab}   ${hgt}` : lab, { size: 9.5, mono: true, anchor: side < 0 ? 'start' : 'end', col: on.length ? INK : MUTE, halo: opts.halo });
    }
    return { s, EX, EZ, EH };
  };

  return { plan, planBody, image, imageBody, camTag, sight, elev };
}

/** SVG → PNG（2 倍像素）。没有 playwright 时抛错，由调用的脚本决定怎么说 */
export async function svgToPng(svg, W, H, file) {
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ deviceScaleFactor: 2 });
    await p.setViewportSize({ width: W, height: H });
    await p.setContent(`<html><body style="margin:0">${svg}</body></html>`);
    await p.screenshot({ path: file, clip: { x: 0, y: 0, width: W, height: H } });
  } finally {
    await b.close();
  }
}
