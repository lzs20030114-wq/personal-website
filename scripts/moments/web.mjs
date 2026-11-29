// 案例页「方法」节的三张规则图（FIG.02–04，2026-11-29 重做）：不再把图版的格子截下来贴进页面，
// 改成页面里现画——线稿用原图（不带记号），记号与平面图用 draw.mjs 出成矢量，标题、阶段、说明是页面上的字（中英两份）。
// 画法与图版是同一份（draw.mjs），颜色换成 CSS 变量，由页面定。
//
//   node scripts/moments/web.mjs [线稿目录 = 项目二_决定性瞬间/panels]
//
// 写出：public/work/letting-agent/rules/<行号>-<格>.webp（线稿原图）
//       src/lib/site/rule-figures.data.json（每格的记号、平面图两段 SVG，与图的宽高）
// 页面上的字在 src/lib/site/rule-figures.ts，组件 components/site/case/RuleFigure.tsx。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { makeDraw } from './draw.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = resolve(process.argv[2] ?? join(root, '项目二_决定性瞬间/panels'));
const plate = JSON.parse(readFileSync(join(root, 'scripts/moments/rows/letting-agent.json'), 'utf8'));

/** 放进案例页的三行，按人的状态各一行。cssW = 一格线稿在页面上大约多宽（记号的大小按它定）；plan = 平面图多宽 */
const ROWS = { '03': { cssW: 318, plan: 150 }, '05': { cssW: 318, plan: 150 }, '08': { cssW: 232, plan: 124 } };
const VARS = { INK: 'var(--rf-ink)', MID: 'var(--rf-mid)', PALE: 'var(--rf-pale)', TONE: 'var(--rf-tone)', DIM: 'var(--rf-dim)', PAPER: 'var(--rf-paper)', DOWN: 'var(--rf-down)' };
const { overlay, keyplan, icon } = makeDraw(VARS, 'rf');

const outImg = join(root, 'public/work/letting-agent/rules');
mkdirSync(outImg, { recursive: true });
const data = {};
/** 题头用的小人与猫（图版版头同一套图标） */
const icons = Object.fromEntries(['walk', 'stand', 'sit', 'cat'].map((k) => [k, icon(k, 20)]));
for (const s of plate.sections)
  for (const r of s.rows) {
    const cfg = ROWS[r.no];
    if (!cfg) continue;
    const panels = [];
    for (let i = 0; i < r.panels.length; i++) {
      const p = r.panels[i];
      const id = `${r.no}-${i + 1}`;
      const d = JSON.parse(readFileSync(join(dir, `${id}.json`), 'utf8'));
      const png = join(dir, `${id}.png`);
      const { width: w, height: h } = await sharp(png).metadata();
      await sharp(png).webp({ quality: 90 }).toFile(join(outImg, `${id}.webp`));
      panels.push({ file: id, w, h, overlay: overlay(d, p.notes, cfg.cssW), plan: keyplan(d, p.notes, 'class="rf-plan"', cfg.plan, s.icon) });
    }
    data[r.no] = { pose: s.icon, cols: r.cols ?? 3, planW: cfg.plan, panels };
    console.log(r.no, panels.length, '格');
  }
writeFileSync(join(root, 'src/lib/site/rule-figures.data.json'), JSON.stringify({ icons, rows: data }, null, 1) + '\n');
