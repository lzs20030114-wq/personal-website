// 首页项目三卡片的封面：案例页主图（早上的唤醒过程）去掉框上的字、角标和图里的字，截成 1200 × 800。
//   先起生产服务：npx next build && npx next start -p 3100
//   node scripts/sleep-survey/cover.mjs
// 图是静态 SVG，不用假时钟。主图改了（case-sleep.ts 的 WAKE）以后要重截。
import { createRequire } from 'node:module';
import sharp from 'sharp';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE ?? 'http://localhost:3100';
const OUT = 'public/home/cover-project-iii.webp';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 2 });
await page.goto(`${BASE}/work/project-iii`, { waitUntil: 'networkidle' });
await page.addStyleTag({
  content: `
    .cs-stage { flex: none !important; width: 900px !important; height: 600px !important; }
    .cs-stage__top, .cs-stage__bot, .cs-corner, .cs-stage::before { display: none !important; }
    /* 卡片的图版比 3:2 窄，两侧会被裁掉一截：图收到中间，字在卡片大小下读不出，不带 */
    .cs-stage__figure { padding: 70px 150px !important; }
    .cs-sl-field text { display: none !important; }
    [data-rv] { opacity: 1 !important; transform: none !important; }`,
});
// 图里的字不带，左边留给行名的那一栏和上方留给时刻名的两行也就空了：把视框收到画了东西的那一块
await page.evaluate(() => {
  document.querySelectorAll('.cs-stage .cs-sl-wake').forEach((svg) => svg.setAttribute('viewBox', '112 40 872 322'));
});
await page.waitForTimeout(400);
const png = await page.locator('.cs-stage').screenshot();
await sharp(png).resize(1200, 800, { fit: 'cover' }).webp({ quality: 88 }).toFile(OUT);
console.log('wrote', OUT);
await browser.close();
