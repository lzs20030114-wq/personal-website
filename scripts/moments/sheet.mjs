// 决定性瞬间的线稿 · 第三步：按叙事顺序把各条规则排成一张白底的图版，并在线稿上画记号。
//
//   node scripts/moments/sheet.mjs <plate.json> <线稿目录> <out.png> [宽 2400] [带记号的单格出到哪个目录]
//
// plate.json：{ title, lede, map: { cols, icons, counts, bands, nodes: { 行号: [列, 带] }, edges: [[从, 到, 'under'?]] },
//               sections: [{ name, icon, note, rows: [row..] }] }
//   row = { no, short, title, judge?, count?, needs?: ['01'..], cols?: 3, thumb?: 1, plan?: 'big'（平面图放大，排在线稿下面）, panels: [{ img, geo, opt, stage, cap, notes }] }
//   geo / opt 是 line.py --plate 用的；notes 是这一层画在线稿上的记号（见 NOTE 一节）。
// 版式（2026-11-23 作者「学术一点、像竞赛图版、清新一些」；11-24「要有叙事逻辑」；
//       11-25「减少文字，多加图上的引导和图形说明，不读字也看得懂每组图的目的」）：
//   版头 = 一句目的 + 记号图例 + 一张关系图（人的状态 × 单元做什么，每个节点是那一行「干预」格的平面小图，箭头 = 前提）；
//   每行 = 行号与标题 + 几格线稿；每格左下角一张平面小图，格下一行短说明；格与格之间一个箭头表示先后。
//   平面上的关系为主的行（让路 · 台角 · 注视 · 头顶 · 引猫）平面图放大排在线稿下面，按真实尺寸画（见 keyplan）。
//   记号只有六种：▼ 落下 · ▲ 收回 · ✕ 不落 · 弧线 / 折线 = 移动（虚线 = 将要去、实线 = 已经走过）· 虚直线 = 视线 · 小钟 = 时长。
//   线稿上不写句子，只有数（0.74 m、3 s）。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { PLATE, f1, makeDraw } from './draw.mjs';

const [plateFile, dir, out, width = '2400', panelsOut] = process.argv.slice(2);
const plate = JSON.parse(readFileSync(plateFile, 'utf8'));
const uri = (f) => 'data:image/png;base64,' + readFileSync(join(dir, f)).toString('base64');
const side = (f) => JSON.parse(readFileSync(join(dir, f.replace(/\.png$/, '.json')), 'utf8'));
const { INK, MID, PALE, TONE, DIM } = PLATE;
// 记号、平面图、图标的画法在 draw.mjs（案例页的 web.mjs 用同一份）
const { overlay, keyplan, glyph, icon } = makeDraw();
const BODY = 1080, GAP = 22;
/** 版头的关系图：列 = 前提 + 人的三种状态，行 = 单元不妨碍人 / 单元落下的台；节点 = 那一行的平面小图；箭头 = 前提 */
function mapSvg(m, rows) {
  const Wd = 700, colX = [58, 226, 366, 506, 624], bandY = [96, 200], T = 58, HX = T / 2 + 4, HT = T / 2 + 19;
  const head = (i, x) => `<g transform="translate(${x - 44} 2)">${icon(m.icons[i], 22)}</g><text x="${x - 16}" y="20" font-size="12.5" font-weight="600" fill="${INK}">${m.cols[i]}</text>` +
    (m.counts[i] == null ? '' : `<g transform="translate(${x + 22} 9)">${m.counts[i] === 0 ? `<rect width="9" height="9" fill="none" stroke="${MID}" stroke-dasharray="2 2"/>` : Array.from({ length: m.counts[i] }, (_, j) => `<rect x="${j * 12}" width="9" height="9" fill="${TONE}" stroke="${INK}" stroke-width="1.2"/>`).join('')}</g>`);
  let s = `<line x1="0" y1="38" x2="${Wd}" y2="38" stroke="${INK}"/><line x1="128" y1="46" x2="128" y2="250" stroke="${PALE}"/>` +
    `<line x1="140" y1="146" x2="${Wd}" y2="146" stroke="${PALE}" stroke-dasharray="3 3"/>`;
  s += head(0, colX[0] + 14) + head(1, colX[1] + 8) + head(2, colX[2] + 8) + head(3, (colX[3] + colX[4]) / 2 + 8);
  m.bands.forEach((b, i) => { s += `<text x="140" y="${bandY[i] + 4}" font-size="10" fill="#888" letter-spacing="1.2">${b}</text>`; });
  const pos = {};
  for (const [no, [c, b]] of Object.entries(m.nodes)) pos[no] = [colX[c], bandY[b]];
  const tipOf = (tip, from) => {
    const L = Math.hypot(tip[0] - from[0], tip[1] - from[1]) || 1, ux = (tip[0] - from[0]) / L, uy = (tip[1] - from[1]) / L;
    const bq = [tip[0] - ux * 7, tip[1] - uy * 7];
    return `<polygon points="${f1(tip[0])},${f1(tip[1])} ${f1(bq[0] - uy * 3)},${f1(bq[1] + ux * 3)} ${f1(bq[0] + uy * 3)},${f1(bq[1] - ux * 3)}" fill="${INK}"/>`;
  };
  const arrow = (a, b, under) => {
    const [ax, ay] = pos[a], [bx, by] = pos[b];
    if (under) { // 从下面绕过去
      const y = Math.max(ay, by) + T / 2 + 14;
      return `<path d="M${ax} ${ay + T / 2 + 4}V${y}H${bx}V${by + T / 2 + 9}" fill="none" stroke="${INK}" stroke-width="1.1"/>` + tipOf([bx, by + T / 2 + 4], [bx, y]);
    }
    const L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L;
    // 节点的外框：小图四周留一点，上面多留出标签那一行
    const reach = (x, y) => Math.min(Math.abs(x) > 1e-6 ? HX / Math.abs(x) : 1e9, Math.abs(y) > 1e-6 ? (y < 0 ? HT : HX) / Math.abs(y) : 1e9);
    const s0 = reach(ux, uy), s1 = reach(-ux, -uy);
    const from = [ax + ux * s0, ay + uy * s0], tip = [bx - ux * s1, by - uy * s1];
    return `<path d="M${f1(from[0])} ${f1(from[1])}L${f1(tip[0] - ux * 4)} ${f1(tip[1] - uy * 4)}" fill="none" stroke="${INK}" stroke-width="1.1"/>` + tipOf(tip, from);
  };
  // 前提 → 其余各行：一支从左栏进到表里的箭头
  s += `<path d="M${colX[0] + T / 2 + 10} 146H134" fill="none" stroke="${INK}" stroke-width="1.1"/>` + tipOf([140, 146], [100, 146]);
  for (const e of m.edges) s += arrow(e[0], e[1], e[2] === 'under');
  for (const [no, [x, y]] of Object.entries(pos)) {
    const r = rows[no];
    const pn = r.panels[r.thumb ?? 1];
    s += keyplan(side(pn.img), pn.notes, `x="${x - T / 2}" y="${y - T / 2}" width="${T}" height="${T}"`, 0, r._pose);
    s += `<text x="${x - T / 2}" y="${y - T / 2 - 7}" font-size="10" fill="${INK}"><tspan class="mono" fill="#888">${no}</tspan> ${r.short}</text>`;
  }
  return `<svg class="map" viewBox="0 0 ${Wd} 252">${s}</svg>`;
}

/** 图例：一格一个图标，下面一两个字（11-26 作者：用图标代替开头成段的解释） */
const legend = () => {
  const sv = (inner, w = 26, hgt = 22) => `<svg width="${w}" height="${hgt}" viewBox="0 0 ${w} ${hgt}" fill="none" stroke="${INK}" stroke-width="1.2">${inner}</svg>`;
  const pair = (fill) => `<span class="pair">${icon('stand', 15, fill)}${icon('cat', 12, fill)}</span>`;
  const items = [
    [pair(INK), '触发'],
    [pair(DIM), '在场'],
    [sv(`<rect x="5" y="3" width="16" height="16" fill="${TONE}" stroke-width="1.8"/>`), '被调动的台'],
    [sv(`<rect x="5" y="3" width="16" height="16" fill="#ececec" stroke="${MID}"/>`), '落着的台'],
    [sv(`<circle cx="13" cy="11" r="1.6" fill="${PALE}" stroke="none"/>`), '收着的台'],
    [sv(`<path d="M13 2V13"/><polygon points="13,20 9.6,12 16.4,12" fill="${INK}" stroke="none"/>`), '落下'],
    [sv(`<path d="M13 20V9"/><polygon points="13,2 9.6,10 16.4,10" fill="${INK}" stroke="none"/>`), '收回'],
    [sv(`<rect x="5" y="3" width="16" height="16" stroke-dasharray="3 2.4"/><path d="M9 7L17 15M17 7L9 15" stroke-width="1.7"/>`), '不落'],
    [sv(`<rect x="5" y="3" width="16" height="16" stroke-dasharray="1.2 2.8" stroke-linecap="round"/>`), '将要落'],
    [sv(`<defs><pattern id="lgh" patternUnits="userSpaceOnUse" width="3.4" height="3.4" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="3.4" stroke="${INK}" stroke-width="1.6"/></pattern></defs><circle cx="13" cy="11" r="8" stroke="${MID}" stroke-dasharray="1.2 2.6" stroke-linecap="round"/><path d="M13 11V3A8 8 0 0 1 21 11Z" fill="url(#lgh)"/>`), '与身体重叠'],
    [sv(`<path d="M2 17Q11 -3 21 12" stroke-dasharray="3.5 2.6"/><polygon points="24,16 18,14 21.6,10" fill="${INK}" stroke="none"/>`), '将要去'],
    [sv(`<path d="M2 17Q11 -3 21 12"/><polygon points="24,16 18,14 21.6,10" fill="${INK}" stroke="none"/>`), '已走过'],
    [sv(`<path d="M1 11H25" stroke-dasharray="4 3"/>`), '视线'],
    [sv(`<circle cx="13" cy="11" r="6.4"/><path d="M13 6.6V11H16.6"/>`), '时长'],
    [sv(`<circle cx="13" cy="11" r="6.6"/><text x="13" y="14.6" font-size="10" text-anchor="middle" fill="${INK}" stroke="none" class="mono">1</text>`), '引猫第几步'],
  ];
  return `<div class="legend">${items.map(([g, t]) => `<span>${g}<em>${t}</em></span>`).join('')}</div>`;
};
/** 目的：坐着的人与台上的猫相距 1.0–1.5 m */
const goal = () => `<svg class="goal" viewBox="0 0 200 58" width="200" height="58"><g transform="translate(6 4) scale(1.75)">${glyph('sit')}</g>` +
  `<rect x="128" y="34" width="60" height="7" fill="${TONE}" stroke="${INK}" stroke-width="1.4"/><path d="M158 41V58" stroke="${INK}" stroke-width="1.2"/><g transform="translate(146 9) scale(1)">${glyph('cat')}</g>` +
  `<path d="M52 20H140M52 16V24M140 16V24" fill="none" stroke="${INK}" stroke-width="1.1"/><text x="96" y="14" font-size="10.5" text-anchor="middle" class="mono" fill="${INK}">1.0–1.5 m</text></svg>`;

const rowsByNo = {};
for (const s of plate.sections) for (const r of s.rows) { r._pose = s.icon; rowsByNo[r.no] = r; }

const row = (r) => {
  const cols = r.cols ?? 3;
  const cssW = (BODY - GAP * (cols - 1)) / cols;
  const meta = [
    r.judge ? `<span><i class="mono">理解</i>${r.judge}</span>` : '',
    r.count ? `<span><i class="mono">30 分钟</i>${r.count}</span>` : '',
    r.needs?.length ? `<span><i class="mono">前提</i><b class="mono">${r.needs.join(' · ')}</b></span>` : '',
  ].join('');
  const big = r.plan === 'big';
  const planPx = cols > 3 ? 146 : 190;
  return `<article><div class="rule"><span class="no mono">${r.no}</span><h3>${r.title}</h3><div class="meta">${meta}</div></div>
<div class="row${big ? ' big' : ''}" style="--n:${cols};--key:${cols > 3 ? 62 : 78}px;--plan:${planPx}px">${r.panels.map((p, i) => {
    const d = side(p.img);
    const idn = `${r.no}-${i + 1}`;
    const cap = `<figcaption><i class="mono">${i + 1}</i><b>${p.stage}</b><span>${p.cap}</span></figcaption>`;
    // 平面上的关系为主的行：线稿上不放小图，平面图放大排在线稿下面、说明在它右边
    if (big) return `<figure><div class="shot" data-id="${idn}"><img src="${uri(p.img)}">${overlay(d, p.notes, cssW)}</div><div class="under">${keyplan(d, p.notes, `class="plan" data-id="${idn}-plan"`, planPx, r._pose)}${cap}</div></figure>`;
    return `<figure><div class="shot" data-id="${idn}"><img src="${uri(p.img)}">${overlay(d, p.notes, cssW)}${keyplan(d, p.notes, 'class="key"', 0, r._pose)}</div>${cap}</figure>`;
  }).join('')}</div></article>`;
};

const html = `<!doctype html><meta charset="utf-8"><style>
  body{margin:0;background:#fff;color:${INK};font-family:"Noto Sans SC","Source Han Sans SC","PingFang SC","WenQuanYi Zen Hei",sans-serif;padding:56px 60px 44px;width:1200px;box-sizing:border-box}
  .mono{font-family:"JetBrains Mono","DejaVu Sans Mono",ui-monospace,monospace;font-style:normal}
  header{display:grid;grid-template-columns:1fr 2fr;column-gap:22px;padding-bottom:26px;align-items:start}
  h1{font-size:25px;line-height:1.3;font-weight:600;margin:0 0 12px}
  .lede{font-size:12px;line-height:1.75;color:#444;margin:0 0 18px}
  .goal{display:block;margin:2px 0 16px}
  .legend{display:grid;grid-template-columns:repeat(5,1fr);gap:10px 4px;border-top:1px solid ${PALE};padding-top:12px}
  .legend>span{display:flex;flex-direction:column;align-items:center;gap:3px}
  .legend svg{display:block}
  .legend .pair{display:flex;align-items:flex-end;gap:3px;height:22px}
  .legend em{font-style:normal;font-size:9.5px;color:#444;white-space:nowrap}
  .sw{display:inline-block;width:15px;height:11px;box-sizing:border-box}
  .map{display:block;width:100%;height:auto;font-family:inherit}
  section>h2 svg{flex:none}
  section>h2{display:flex;align-items:center;gap:12px;font-size:13px;font-weight:600;letter-spacing:.12em;margin:0;padding:8px 0;border-top:2.5px solid ${INK}}
  section>h2 span{font-weight:400;letter-spacing:0;font-size:11.5px;color:#555;margin-left:6px}
  article{border-top:1px solid ${INK};padding:11px 0 26px}
  .rule{display:flex;align-items:baseline;gap:12px;margin-bottom:10px}
  .rule .no{font-size:11px;letter-spacing:.14em;color:#777}
  .rule h3{font-size:16px;line-height:1.4;font-weight:600;margin:0}
  .meta{margin-left:auto;display:flex;gap:26px;font-size:11px;color:#333}
  .meta i{font-size:9.5px;letter-spacing:.14em;color:#999;margin-right:8px}
  .meta b{font-weight:400}
  .row{display:grid;grid-template-columns:repeat(var(--n),1fr);column-gap:${GAP}px}
  figure{margin:0;position:relative}
  .shot{position:relative;background:#fff}
  .shot img{display:block;width:100%;height:auto}
  .ov{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible}
  .key{position:absolute;left:0;bottom:0;width:var(--key,78px);height:var(--key,78px);background:#fff;padding:6px 6px 0 0}
  .under{display:grid;grid-template-columns:var(--plan) 1fr;column-gap:14px;align-items:start;border-top:1px solid ${PALE};margin-top:6px;padding-top:9px}
  .plan{display:block;width:var(--plan);height:auto}
  .row.big figcaption{border:0;margin:0;padding:2px 0 0}
  .row.big figcaption b{display:inline-block;margin-bottom:5px}
  .row.big figcaption span{display:block}
  .row.big figure:not(:last-child)::after{top:32%}
  figure:not(:last-child)::after{content:"";position:absolute;right:-${GAP / 2 + 5}px;top:44%;width:10px;height:10px;border-top:1.2px solid ${MID};border-right:1.2px solid ${MID};transform:rotate(45deg) scale(.8)}
  figcaption{border-top:1px solid ${PALE};margin-top:6px;padding-top:7px;font-size:11.5px;line-height:1.6;color:#333}
  figcaption i{color:#999;margin-right:8px;font-size:11px}
  figcaption b{font-weight:600;letter-spacing:.12em;color:${INK};margin-right:12px;font-size:11px}
  footer{border-top:1px solid ${INK};padding-top:10px;font-size:10.5px;color:#666}
</style>
<header><div><h1>${plate.title}</h1>${goal()}${legend()}</div>
<div>${mapSvg(plate.map, rowsByNo)}</div></header>
${plate.sections.map((s) => `<section><h2>${icon(s.icon, 20)}${s.name}<span>${s.note}</span></h2>${s.rows.map(row).join('')}</section>`).join('')}
<footer>地面一格 0.83 m。01 行画到天花板，其余各行只取到 2.4 m 高。</footer>`;
// 第三个参数以 .html 结尾：只写出这一页，不栅格化（不需要 playwright，浏览器里直接看，也用来核对改动前后的输出）
if (out.endsWith('.html')) {
  writeFileSync(resolve(out), html);
  process.exit(0);
}
const { chromium } = createRequire(import.meta.url)('playwright');
const br = await chromium.launch();
const pg = await br.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: Number(width) / 1200 });
await pg.setContent(html);
await pg.waitForTimeout(300);
writeFileSync(resolve(out), await (await pg.$('body')).screenshot());
if (panelsOut) {
  mkdirSync(panelsOut, { recursive: true });
  for (const el of await pg.$$('.shot, .plan')) writeFileSync(join(panelsOut, (await el.getAttribute('data-id')) + '.png'), await el.screenshot());
}
await br.close();
console.log(out);
