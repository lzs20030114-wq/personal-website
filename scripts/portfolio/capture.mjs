// 作品集分镜的缩略图：从三个案例页（英文、减弱动态效果）逐张截正文里的图（2026-12-12，P-2 试做）。
// 先起生产服务：npm run build && npx next start -p 3100
//   node scripts/portfolio/capture.mjs <输出目录>
// 文件名 = <slug>-<键>.png，键 = 图号（FIG.03 → fig03）或构件名（parts / layers / pred）。
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const OUT = process.argv[2];
if (!OUT) throw new Error('要给输出目录');
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BASE ?? 'http://localhost:3100';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const SLUGS = ['reincarnation-machine', 'letting-agent', 'project-iii'];
const EXTRA = { parts: '.cs-parts', layers: '.cs-layers', pred: '.cs-pred', closure: '.cs-cells' };
try {
  for (const slug of SLUGS) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    await ctx.addInitScript(() => localStorage.setItem('site-lang', 'en'));
    const page = await ctx.newPage();
    await page.goto(`${BASE}/work/${slug}`, { waitUntil: 'networkidle' });
    // 顶栏是吸顶的，会压在图上
    await page.addStyleTag({ content: 'header{display:none !important}' });
    // 折叠块全打开（制作过程、技术参数里也有图）
    await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
    // 一路滚到底，让滚动显现与懒挂载都跑过
    const H = await page.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < H; y += 600) {
      await page.evaluate((v) => window.scrollTo(0, v), y);
      await page.waitForTimeout(120);
    }
    await page.waitForTimeout(800);
    // 带图号的图：找含 "FIG.xx" 的最小的 figure
    const ids = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll('figure').forEach((f, i) => {
        const m = /FIG\.\s?(\d\d)/i.exec(f.textContent ?? '');
        if (!m) return;
        if (f.parentElement?.closest('figure')) return;
        f.setAttribute('data-cap', `fig${m[1]}`);
        out.push(`fig${m[1]}`);
      });
      return out;
    });
    const seen = new Set();
    for (const id of ids) {
      if (seen.has(id)) continue;
      seen.add(id);
      const el = page.locator(`figure[data-cap="${id}"]`).first();
      try {
        await el.scrollIntoViewIfNeeded({ timeout: 5000 });
        await page.waitForTimeout(300);
        await el.screenshot({ path: join(OUT, `${slug}-${id}.png`), timeout: 10000 });
      } catch {
        console.log('截不到', slug, id);
      }
    }
    for (const [k, sel] of Object.entries(EXTRA)) {
      const el = page.locator(sel).first();
      if (!(await el.count())) continue;
      try {
        await el.scrollIntoViewIfNeeded({ timeout: 5000 });
        await page.waitForTimeout(300);
        await el.screenshot({ path: join(OUT, `${slug}-${k}.png`), timeout: 10000 });
      } catch {
        console.log('截不到', slug, k);
      }
      seen.add(k);
    }
    console.log(slug, [...seen].join(' '));
    await ctx.close();
  }
} finally {
  await browser.close();
}
