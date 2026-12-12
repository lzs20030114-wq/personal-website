// 作品集分镜（P-2 试做，2026-12-12）：storyboard.json → 一张可看的分镜页 + 分镜稿里的逐页表。
// 一个横页 = 一张 A3 横向，从中间分成左右两个 A4（课后记录第 9 条）；每个项目 6 个横页。
//
//   node scripts/portfolio/capture.mjs <缩略图目录>        （先起生产服务；截案例页里的图）
//   node scripts/portfolio/build.mjs <缩略图目录> [输出目录=作品集_分镜]
//
// 写出：<输出目录>/index.html + img/*.webp（缩略图），并把逐页表写进 作品集_分镜.md 两个标记之间。
// 图的出处写法：case:<slug>:FIG.xx = 案例页那张图（截图）· case:<slug>:<构件> = 没有图号的构件 · file:<仓库里的路径>。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [THUMBS, OUT = join(root, '作品集_分镜')] = process.argv.slice(2);
if (!THUMBS) throw new Error('要给缩略图目录（capture.mjs 的输出）');
const data = JSON.parse(readFileSync(join(root, 'scripts/portfolio/storyboard.json'), 'utf8'));
mkdirSync(join(OUT, 'img'), { recursive: true });
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** 出处 → 缩略图文件（webp，宽 900） */
const made = new Map();
async function thumb(src) {
  if (!src) return null;
  if (made.has(src)) return made.get(src);
  let path = null;
  let m = /^case:([a-z0-9-]+):FIG\.(\d\d)$/.exec(src);
  if (m) path = join(THUMBS, `${m[1]}-fig${m[2]}.png`);
  else if ((m = /^case:([a-z0-9-]+):([a-z]+)$/.exec(src))) path = join(THUMBS, `${m[1]}-${m[2]}.png`);
  else if (src.startsWith('file:')) path = join(root, src.slice(5));
  if (!path || !existsSync(path)) {
    console.log('没有图：', src);
    made.set(src, null);
    return null;
  }
  const name = `${made.size.toString().padStart(2, '0')}-${src.replace(/^[a-z]+:/, '').replace(/[^\w.-]+/g, '_').slice(-48)}.webp`;
  await sharp(path, { density: 150 }).flatten({ background: '#ffffff' }).resize({ width: 900, withoutEnlargement: true }).webp({ quality: 78 }).toFile(join(OUT, 'img', name));
  made.set(src, `img/${name}`);
  return `img/${name}`;
}

const STATUS = data.status;
const count = { ready: 0, adapt: 0, new: 0 };
const blockHtml = async (b) => {
  const w = b.w ?? 1;
  const st = b.kind === 'new' ? 'new' : b.status;
  if (st) count[st]++;
  const chip = st ? `<span class="chip chip--${st}">${esc({ ready: '现成', adapt: '要改', new: '新画' }[st])}</span>` : '';
  if (b.kind === 'fig') {
    const t = await thumb(b.src);
    const img = t ? `<img src="${t}" alt=""${b.src.startsWith('case:') ? ' class="dark"' : ''}>` : `<div class="miss">没有图</div>`;
    return `<div class="blk blk--fig" style="flex:${w}" title="${esc(b.note)}">${img}<div class="cap">${chip}${esc(b.label)}</div></div>`;
  }
  if (b.kind === 'new') {
    const t = b.src ? await thumb(b.src) : null;
    return `<div class="blk blk--new" style="flex:${w}" title="${esc(b.note)}">${t ? `<img src="${t}" alt="">` : ''}<div class="cap">${chip}${esc(b.label)}</div></div>`;
  }
  if (b.kind === 'title') return `<div class="blk blk--title" style="flex:${w}"><div class="t1">${esc(b.label)}</div></div>`;
  return `<div class="blk blk--text" style="flex:${w}"><div class="lines"><i></i><i></i><i></i></div><div class="cap">${esc(b.label)}</div></div>`;
};
const halfHtml = async (rows) => {
  let s = '<div class="half">';
  for (const r of rows) {
    s += `<div class="row" style="flex:${r.h}">`;
    for (const b of r.blocks) s += await blockHtml(b);
    s += '</div>';
  }
  return s + '</div>';
};
const notesHtml = (sp) => {
  const all = sp.full
    ? sp.full.flatMap((r) => r.blocks.map((b) => ['整页', b]))
    : [...sp.L.flatMap((r) => r.blocks.map((b) => ['左', b])), ...sp.R.flatMap((r) => r.blocks.map((b) => ['右', b]))];
  return `<table class="notes">${all
    .map(([side, b]) => {
      const st = b.kind === 'new' ? 'new' : b.status;
      return `<tr><td class="side">${side}</td><td>${esc(b.label)}</td><td class="st">${st ? `<span class="chip chip--${st}">${esc({ ready: '现成', adapt: '要改', new: '新画' }[st])}</span>` : ''}</td><td class="note">${esc(b.note)}${b.src ? `<div class="src">${esc(b.src)}</div>` : ''}</td></tr>`;
    })
    .join('')}</table>`;
};

let body = '';
let md = '';
for (const pr of data.projects) {
  body += `<section class="proj"><h2><span class="pk">${esc(pr.key)}</span>${esc(pr.name)} <small>${esc(pr.zh)}</small></h2><p class="pline">${esc(pr.line)}</p>`;
  md += `\n### ${pr.key} · ${pr.zh}\n\n${pr.line}\n\n| 横页 | 标题（PDF 上用英文） | 讲什么 | 左页 A4 | 右页 A4 |\n|---|---|---|---|---|\n`;
  for (const sp of pr.spreads) {
    // full = 整张横页一组（跨过对折线），否则左右两个 A4
    const inner = sp.full ? `${await halfHtml(sp.full)}<div class="fold fold--over"></div>` : `${await halfHtml(sp.L)}<div class="fold"></div>${await halfHtml(sp.R)}`;
    body += `<article class="spread" id="${esc(sp.id)}"><header><span class="sid">${esc(sp.id)}</span><span class="en">${esc(sp.en)}</span><span class="zh">${esc(sp.zh)}</span></header><p class="point">${esc(sp.point)}</p><div class="a3">${inner}</div><details><summary>每一块用什么图、要做什么</summary>${notesHtml(sp)}</details></article>`;
    const cell = (rows) =>
      rows
        .flatMap((r) => r.blocks)
        .map((b) => {
          const st = b.kind === 'new' ? '新画' : b.status === 'adapt' ? '要改' : b.status === 'ready' ? '现成' : '';
          return `${b.label}${st ? `（${st}）` : ''}`;
        })
        .join('<br>');
    md += sp.full ? `| ${sp.id} | ${sp.en} | ${sp.point} | 整张横页：${cell(sp.full)} | （同左） |\n` : `| ${sp.id} | ${sp.en} | ${sp.point} | ${cell(sp.L)} | ${cell(sp.R)} |\n`;
  }
  body += `</section>`;
}

const summary = `<div class="sum"><span><b>${data.projects.reduce((a, p) => a + p.spreads.length, 0)}</b> 个横页</span><span class="chip chip--adapt">要改</span> ${count.adapt}<span class="chip chip--new">新画</span> ${count.new}<span class="chip chip--ready">现成</span> ${count.ready}</div>`;
const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>作品集分镜 · 试做</title><meta name="claude:search" content="A storyboard for a design portfolio PDF: three projects, six A3 landscape spreads each, drawn as wireframes split into two A4 halves. Each spread shows a headline, the point it argues and thumbnails of the figures it would use, tagged as needing adaptation or a new drawing."><style>
:root{--ink:#1d1d1b;--mid:#77736b;--pale:#d9d4c8;--paper:#f6f3ec;--sheet:#fff;--acc:#5b3fa6;--adapt:#b7791f;--new:#2f7d6a;--ready:#4b4b4b}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:14px/1.55 'Noto Sans CJK SC','PingFang SC',system-ui,sans-serif}
.wrap{max-width:1180px;margin:0 auto;padding:40px 28px 80px}
h1{font-size:26px;margin:0 0 6px}.lede{color:var(--mid);margin:0 0 18px;max-width:780px}
.sum{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 8px;color:var(--mid)}.sum b{color:var(--ink);font-size:18px}
.toc{display:flex;flex-wrap:wrap;gap:6px;margin:14px 0 30px}.toc a{font:12px 'JetBrains Mono',monospace;color:var(--ink);text-decoration:none;border:1px solid var(--pale);padding:2px 7px;background:var(--sheet)}
.proj{margin:0 0 50px}h2{font-size:20px;margin:0 0 4px;display:flex;align-items:baseline;gap:10px}h2 small{font-size:13px;color:var(--mid);font-weight:400}
.pk{font:600 13px 'JetBrains Mono',monospace;background:var(--ink);color:#fff;padding:1px 7px}.pline{color:var(--mid);margin:0 0 18px}
.spread{margin:0 0 34px}.spread header{display:flex;gap:12px;align-items:baseline;border-top:1px solid var(--ink);padding-top:8px}
.sid{font:600 12px 'JetBrains Mono',monospace}.en{font-weight:600;font-size:16px}.zh{color:var(--mid);font-size:13px}
.point{margin:4px 0 10px;max-width:880px}
.a3{aspect-ratio:420/297;background:var(--sheet);border:1px solid var(--pale);display:flex;position:relative;box-shadow:0 1px 0 rgba(0,0,0,.04)}
.fold{width:0;border-left:1px dashed var(--pale)}.fold--over{position:absolute;left:50%;top:0;bottom:0;border-left-color:rgba(0,0,0,.18);pointer-events:none}
.half{flex:1;display:flex;flex-direction:column;gap:2.2%;padding:4.2% 4%}
.row{display:flex;gap:3%;min-height:0}
.blk{position:relative;min-width:0;display:flex;flex-direction:column;border:1px solid #ebe6db;background:#fbfaf7;overflow:hidden}
.blk img{flex:1;min-height:0;width:100%;object-fit:contain;background:#fff}.blk img.dark{background:#0f1214}
.cap{font-size:11px;line-height:1.35;padding:4px 6px;background:var(--sheet);border-top:1px solid #ebe6db}
.blk--new{background:repeating-linear-gradient(135deg,#fbfaf7 0 7px,#eef5f2 7px 8px);border-style:dashed;border-color:var(--new)}
.blk--new .cap{margin-top:auto}
.blk--title{border:0;background:none;justify-content:flex-end}.t1{font-weight:700;font-size:15px;border-bottom:2px solid var(--ink);padding-bottom:4px}
.blk--text{border:0;background:none}.lines{display:flex;flex-direction:column;gap:5px;padding:6px 0}.lines i{display:block;height:4px;background:#e4dfd3}.lines i:nth-child(3){width:62%}
.blk--text .cap{border:0;background:none;padding:2px 0;color:var(--mid)}
.chip{display:inline-block;font-size:10px;line-height:1;padding:3px 5px;margin-right:5px;color:#fff;vertical-align:1px;white-space:nowrap}
.chip--adapt{background:var(--adapt)}.chip--new{background:var(--new)}.chip--ready{background:var(--ready)}
.miss{flex:1;display:flex;align-items:center;justify-content:center;color:var(--mid);font-size:11px}
details{margin-top:8px}summary{cursor:pointer;color:var(--mid);font-size:12.5px}
.notes{width:100%;border-collapse:collapse;margin-top:6px;font-size:12.5px;background:var(--sheet)}.notes td{border-top:1px solid #ece7dc;padding:5px 8px;vertical-align:top}
.notes .side{width:28px;color:var(--mid)}.notes .st{width:56px}.notes .note{color:#4a4741;width:46%}.src{font:11px 'JetBrains Mono',monospace;color:var(--mid);margin-top:2px;word-break:break-all}
.front{background:var(--sheet);border:1px solid var(--pale);padding:14px 18px;margin:0 0 26px;font-size:13px}.front table{border-collapse:collapse}.front td{padding:3px 14px 3px 0}
</style></head><body><div class="wrap">
<h1>作品集分镜 · 试做</h1>
<p class="lede">一个横页 = 一张 A3 横向，中间虚线是对折线，左右各一个 A4。每个项目 6 个横页，每页只讲一件事。缩略图取自现在的案例页和仓库里的图，底色、语言都还是网页版；色块注明这张图要怎么处理。点开每页下面的「每一块用什么图」看出处和要做的事。</p>
${summary}
<div class="front"><b>整份 PDF 怎么排（按 12-08 的页数核对）</b><table>
<tr><td>封面 1 · 目录 1</td><td>GSD 不计、MIT 计入</td></tr>
<tr><td>三个主项目 × 6 = 18</td><td>本页</td></tr>
<tr><td>第四个项目 2–3</td><td>题还没定</td></tr>
<tr><td>其他作品 2–3</td><td>绘画、B365、The Slice 等</td></tr>
<tr><td><b>完整版 24–26 页</b></td><td>GSD / MIT / CMU MSCD（CMU 写 25–30，至少做到 25）</td></tr>
<tr><td><b>20 页版</b></td><td>Berkeley / RCA IDE / Cornell：封面 + 目录 + 三个项目 × 6，放不下第四个项目</td></tr>
</table></div>
<nav class="toc">${data.projects.flatMap((p) => p.spreads.map((s) => `<a href="#${esc(s.id)}">${esc(s.id)}</a>`)).join('')}</nav>
${body}
</div></body></html>`;
writeFileSync(join(OUT, 'index.html'), html);

// 分镜稿里的逐页表
const docPath = join(root, '作品集_分镜.md');
if (existsSync(docPath)) {
  const doc = readFileSync(docPath, 'utf8');
  const a = '<!-- storyboard:start -->';
  const b = '<!-- storyboard:end -->';
  const i = doc.indexOf(a);
  const j = doc.indexOf(b);
  if (i >= 0 && j > i) writeFileSync(docPath, doc.slice(0, i + a.length) + '\n' + md + '\n' + doc.slice(j));
}
console.log('横页', data.projects.reduce((a, p) => a + p.spreads.length, 0), '· 要改', count.adapt, '· 新画', count.new, '· 现成', count.ready);
console.log('写出', join(OUT, 'index.html'));
