// 案例页的规则图（2026-11-29 重做三张，2026-12-07 补到六张）：不再把图版的格子截下来贴进页面，
// 改成页面里现画——线稿用原图（不带记号），记号与平面图用 draw.mjs 出成矢量，标题、阶段、说明是页面上的字（中英两份）。
// 画法与图版是同一份（draw.mjs），颜色换成 CSS 变量，由页面定。
//
//   node scripts/moments/web.mjs
//
// 线稿先在 项目二_决定性瞬间/panels-web 里找（案例页另画的格，2026-12-08），没有的用图版那份 panels。
// 一格与图版不同的地方写在 rows/letting-agent.json 那一格的 web 里：geo / opt 另取的几何与选项 · notes 换掉的记号 · where 平面图里人和猫的位置。
//
// 写出：public/work/letting-agent/rules/<行号>-<格>.webp（线稿原图）
//       src/lib/site/rule-figures.data.json（每格的记号、平面图两段 SVG，与图的宽高）
// 页面上的字在 src/lib/site/rule-figures.ts，组件 components/site/case/RuleFigure.tsx。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { makeDraw } from './draw.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const find = (file) => ['panels-web', 'panels'].map((d) => join(root, '项目二_决定性瞬间', d, file)).find(existsSync);
const plate = JSON.parse(readFileSync(join(root, 'scripts/moments/rows/letting-agent.json'), 'utf8'));

/** 放进案例页的六行。cssW = 一格线稿在页面上大约多宽（记号的大小按它定）；plan = 平面图多宽（0 = 这一行不配平面图）；
 *  pad = 平面图的框比单元的场地宽出几格（让路那一行人走在场地边上，框要宽些） */
const ROWS = {
  '01': { cssW: 232, plan: 0 },
  '02': { cssW: 318, plan: 170, icon: 'cat' },
  '03': { cssW: 318, plan: 170, pad: 0.42 },
  '05': { cssW: 318, plan: 170 },
  '06': { cssW: 318, plan: 170 },
  '08': { cssW: 232, plan: 206 },
};
const VARS = { INK: 'var(--rf-ink)', MID: 'var(--rf-mid)', PALE: 'var(--rf-pale)', TONE: 'var(--rf-tone)', DIM: 'var(--rf-dim)', PAPER: 'var(--rf-paper)', DOWN: 'var(--rf-down)' };
const { overlay, keyplan, icon } = makeDraw(VARS, 'rf', true);

const outImg = join(root, 'public/work/letting-agent/rules');
mkdirSync(outImg, { recursive: true });
const data = {};
/** 题头用的小人与猫（图版版头同一套图标） */
const icons = Object.fromEntries(['walk', 'stand', 'sit', 'cat', 'unit'].map((k) => [k, icon(k, 20)]));
for (const s of plate.sections)
  for (const r of s.rows) {
    const cfg = ROWS[r.no];
    if (!cfg) continue;
    const panels = [];
    for (let i = 0; i < r.panels.length; i++) {
      const { notes, where } = { ...r.panels[i], ...r.panels[i].web };
      const id = `${r.no}-${i + 1}`;
      const d = JSON.parse(readFileSync(find(`${id}.json`), 'utf8'));
      const png = find(`${id}.png`);
      const { width: w, height: h } = await sharp(png).metadata();
      await sharp(png).webp({ quality: 90 }).toFile(join(outImg, `${id}.webp`));
      panels.push({ file: id, w, h, overlay: overlay(d, notes, cfg.cssW), plan: cfg.plan ? keyplan(d, notes, 'class="rf-plan"', cfg.plan, s.icon, where, cfg.pad ?? 0.24) : '' });
    }
    data[r.no] = { pose: cfg.icon ?? s.icon, cols: r.cols ?? 3, planW: cfg.plan, panels };
    console.log(r.no, panels.length, '格');
  }
writeFileSync(join(root, 'src/lib/site/rule-figures.data.json'), JSON.stringify({ icons, rows: data }, null, 1) + '\n');
