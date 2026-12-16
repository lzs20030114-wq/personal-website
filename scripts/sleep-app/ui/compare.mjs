// 界面稿的画板 vs 站上 Lab 3-2 的手机屏：同一种状态下各截一张 390 × 844，逐像素比，再并排拼一张给人看。
//
// 站上的手机屏（components/lab/SleepAppPhone.tsx）是出稿脚本 build.mjs 的逐行对应。改了其中一边以后跑这一份，看另一边跟上没有。
// 用法：先起站点（npm run dev，或 npm run build 之后 npm run start），再
//   node scripts/sleep-app/ui/compare.mjs <输出目录> [站点地址，默认 http://localhost:3000]
// 输出：<输出目录>/<画板名>.cmp.png，左 = 画板，中 = 站上，右 = 不一样的像素（红）。
// 二十二块画板里二十块的状态站上能原样摆出来，要求逐像素相同，不同的超过万分之五就以非零状态退出；
// 两块 01 设备检测画的是测到一半的样子（前三项测过），站上从第一项测起，只出对照图。
// 每一步都等过渡走完再截。
// 屏的四个圆角不比：画板截出来是方的，圆角是画布加的。
// 字体：画板从网上载入 Inter 和思源黑体，这里两边都换成本机同一份 Inter、中文都落到系统字体，比的是排版。
// 需要本机装有 Chrome 或 Edge（环境变量 CHROME 可以另指）。
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
if (!process.argv[2]) throw new Error('用法：node scripts/sleep-app/ui/compare.mjs <输出目录> [站点地址]');
const OUT = resolve(process.argv[2]);
const SITE = (process.argv[3] ?? 'http://localhost:3000').replace(/\/$/, '');
const W = 390;
const H = 844;
const EXACT = ['Home', 'Log', 'LogNight', 'Main', 'GetUp', 'GetUpWork', 'GetUpRest', 'Change', 'Wake', 'MainOff', 'HomeOff', 'Settings', 'Side', 'Auto', 'Data', 'DataDelete', 'Setup2', 'Setup3', 'MainDark', 'WakeDark'];
const LOOK = ['Check', 'Setup1'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ① 出画板，再把孔填上、去掉画布的运行时
mkdirSync(OUT, { recursive: true });
execFileSync(process.execPath, [join(here, 'build.mjs'), join(OUT, 'boards')], { cwd: root, stdio: 'ignore' });
execFileSync(process.execPath, [join(here, 'preview.mjs'), join(OUT, 'boards', 'project'), join(OUT, 'flat')], { cwd: root, stdio: 'ignore' });
const inter = pathToFileURL(join(root, 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')).href;
const flat = (name) => {
  let s = readFileSync(join(OUT, 'flat', `${name}.html`), 'utf8');
  s = s.replace(/<link href="https:\/\/fonts\.googleapis[^>]*>/, `<style>@font-face{font-family:'Inter';font-weight:100 900;src:url('${inter}') format('woff2-variations')}</style>`);
  // 画布的运行时会把 <sc-if> 换成它里面的东西（条件不成立时去掉）；留着的话它自己占一行的高度
  s = s.replace(/<sc-if value="(true|false)"[^>]*>([\s\S]*?)<\/sc-if>/g, (_, v, inner) => (v === 'true' ? inner : ''));
  const f = join(OUT, 'flat', `${name}.local.html`);
  writeFileSync(f, s);
  return pathToFileURL(f).href;
};

// ② 无头浏览器
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p));
if (!CHROME) throw new Error('没有找到 Chrome 或 Edge，用环境变量 CHROME 指一个');
const PORT = 9337;
const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${join(OUT, 'chrome-profile')}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-device-scale-factor=1', '--disable-lcd-text', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: 'ignore' });
let target;
for (let i = 0; i < 60 && !target; i++) {
  await sleep(250);
  try {
    target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page');
  } catch {
    /* 还没起来 */
  }
}
if (!target) throw new Error('浏览器没有起来');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.onopen = res;
  ws.onerror = rej;
});
let seq = 0;
const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (!m.id || !pending.has(m.id)) return;
  const { res, rej } = pending.get(m.id);
  pending.delete(m.id);
  if (m.error) rej(new Error(m.error.message));
  else res(m.result);
};
const send = (method, params = {}) =>
  new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params }));
  });
const size = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
const goto = async (url, wait) => {
  await send('Page.navigate', { url });
  await sleep(wait);
};
const run = async (code) => {
  const r = await send('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
};
const shot = async (file, clip) => {
  const r = await send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 } });
  writeFileSync(file, Buffer.from(r.data, 'base64'));
  return file;
};

let bad = 0;
try {
  await send('Page.enable');
  await send('Runtime.enable');

  // ③ 画板
  const board = {};
  await size(W, H);
  for (const name of [...EXACT, ...LOOK]) {
    await goto(flat(name), 700);
    await run('await document.fonts.ready; return 1;');
    board[name] = await shot(join(OUT, `${name}.board.png`), { x: 0, y: 0, width: W, height: H });
  }

  // ④ 站上：中文，台架拉高到手机屏正好 390 × 844（缩放倍数 1），暂停
  await size(1500, 1000);
  await goto(`${SITE}/`, 1500);
  await run(`localStorage.setItem('site-lang', 'zh'); return 1;`);
  await goto('about:blank', 200);
  await goto(`${SITE}/lab#lab3-2`, 9000);
  const P = `const p = document.querySelector('[data-lab-panel="3-2"]'); const app = p.querySelector('.sa-app');
    const frames = (n) => new Promise((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
    const live = () => [...app.querySelectorAll('button')].filter((x) => !x.closest('[inert]'));
    const byText = (t) => live().find((x) => x.textContent.trim() === t);
    const byLabel = (t) => live().find((x) => x.getAttribute('aria-label') === t);
    const has = (t) => live().find((x) => x.textContent.includes(t));
    // 点一下，等这一下引起的过渡都走完
    const rest = async () => { for (let i = 0; i < 12; i++) { await frames(3); const a = app.getAnimations({ subtree: true }).filter((x) => x.playState === 'running'); if (!a.length) break; await Promise.allSettled(a.map((x) => x.finished)); } await new Promise((r) => setTimeout(r, 360)); await frames(2); };
    const tap = async (el) => { el.click(); await rest(); };
    const back = () => tap(byLabel('返回'));
    const ctl = (t) => [...p.querySelectorAll('.lab-ctl button')].find((x) => x.textContent.trim().endsWith(t));`;
  const k = await run(`${P}
    let host = p.querySelector('.sa-fig'); for (let e = host; e; e = e.parentElement) if ((e.getAttribute('style') ?? '').includes('--lab-figure-height')) host = e;
    host.style.setProperty('--lab-figure-height', '880px'); p.querySelector('.sa-fig').style.height = '880px';
    for (let e = p.querySelector('.sa-fig').parentElement; e && e !== document.body; e = e.parentElement) { e.style.overflow = 'visible'; e.style.maxHeight = 'none'; }
    p.querySelector('.lab-ctl').style.marginTop = '900px'; await frames(8); ctl('暂停')?.click(); await frames(3); return app.style.transform;`);
  if (k !== 'scale(1)') throw new Error(`手机屏没有摆到原尺寸：${k}`);
  const steps = {
    Home: '',
    Log: `await tap(has('起床用时'));`,
    Main: `await back(); await tap(has('推迟后最晚'));`,
    GetUp: `await tap(live().find((x) => (x.getAttribute('aria-label') ?? '').startsWith('下次唤醒时间')));`,
    GetUpWork: `await tap(byLabel('关闭')); await tap(has('工作日唤醒时间'));`,
    GetUpRest: `await tap(byLabel('关闭')); await tap(has('休息日唤醒时间'));`,
    Change: `await tap(byLabel('关闭')); await tap(byText('20'));`,
    Wake: `await tap(byLabel('关闭')); await tap(has('唤醒方式'));`,
    Settings: `await back(); await back(); await tap(has('已连接'));`,
    Side: `await tap(has('下床侧'));`,
    Auto: `await tap(byLabel('关闭')); await tap(has('自动动作'));`,
    Check: `await back(); await tap(has('设备检测'));`,
    Data: `await back(); await tap(has('数据管理'));`,
    DataDelete: `await tap(has('删除全部记录'));`,
    MainDark: `await tap(byText('取消')); await back(); await back(); await tap(has('推迟后最晚')); [...p.querySelectorAll('.lab-ctl button, .lab-ctl summary')].find((x) => x.textContent.trim().startsWith('更多'))?.click(); await frames(3); [...p.querySelectorAll('.lab-ctl label')].find((x) => x.textContent.includes('深色外观')).querySelector('input').click(); await rest();`,
    WakeDark: `await tap(has('唤醒方式'));`,
    Setup1: `await back(); [...p.querySelectorAll('.lab-ctl label')].find((x) => x.textContent.includes('深色外观')).querySelector('input').click(); await rest(); ctl('首次设置').click(); await rest();`,
    Setup2: `await tap(byText('下一步'));`,
    Setup3: `await tap(byText('下一步'));`,
    // 取消以后设定日期变成今天（画板上仍是 12 月 12 日），这一行不比
    MainOff: `await tap(byText('完成')); await tap(has('推迟后最晚')); await tap(byText('取消下次唤醒'));`,
    HomeOff: `await back();`,
    // 调下次会改设定日期，放在最后
    LogNight: `await tap(has('起床用时')); await tap(byText('夜里')); await tap(byText('减半'));`,
  };
  const SKIP = { MainOff: [140, 180] };
  console.log(`画板 vs 站上（${SITE}）`);
  for (const [name, code] of Object.entries(steps)) {
    const r = await run(`${P} await rest(); ${code} await frames(4); await document.fonts.ready; p.querySelector('.sa-phone').scrollIntoView({ block: 'center' }); await frames(3);
      const q = p.querySelector('.sa-phone').getBoundingClientRect(); return { x: Math.round(q.left + scrollX), y: Math.round(q.top + scrollY) };`);
    const sim = await shot(join(OUT, `${name}.site.png`), { x: r.x, y: r.y, width: W, height: H });
    const A = readFileSync(board[name]).toString('base64');
    const B = readFileSync(sim).toString('base64');
    const d = await run(`
      const load = (s) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = 'data:image/png;base64,' + s; });
      const [a, c] = await Promise.all([load(${JSON.stringify(A)}), load(${JSON.stringify(B)})]);
      const W = ${W}, H = ${H}, R = 46; const cv = document.createElement('canvas'); cv.width = W * 3 + 40; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#888'; g.fillRect(0, 0, cv.width, H); g.drawImage(a, 0, 0); g.drawImage(c, W + 20, 0);
      const da = g.getImageData(0, 0, W, H), dc = g.getImageData(W + 20, 0, W, H), o = g.createImageData(W, H);
      // 四个圆角以外的不比
      const inside = (x, y) => { const cx = x < R ? R : x >= W - R ? W - R - 1 : x, cy = y < R ? R : y >= H - R ? H - R - 1 : y; return (x - cx) ** 2 + (y - cy) ** 2 <= (R - 3) ** 2; };
      let n = 0; const rows = new Set();
      for (let i = 0; i < W * H; i++) { const j = i * 4, x = i % W, y = (i / W) | 0;
        const diff = Math.max(Math.abs(da.data[j] - dc.data[j]), Math.abs(da.data[j + 1] - dc.data[j + 1]), Math.abs(da.data[j + 2] - dc.data[j + 2]));
        const hit = diff > 24 && inside(x, y) && !(y >= ${SKIP[name]?.[0] ?? -1} && y <= ${SKIP[name]?.[1] ?? -2}); if (hit) { n++; rows.add(y); }
        o.data[j] = hit ? 255 : da.data[j] * 0.25 + 190; o.data[j + 1] = hit ? 0 : da.data[j + 1] * 0.25 + 190; o.data[j + 2] = hit ? 40 : da.data[j + 2] * 0.25 + 190; o.data[j + 3] = 255; }
      g.putImageData(o, (W + 20) * 2, 0);
      const ys = [...rows].sort((p, q) => p - q), bands = []; for (const y of ys) { const l = bands[bands.length - 1]; if (l && y - l[1] <= 3) l[1] = y; else bands.push([y, y]); }
      return { n, share: n / (W * H), bands: bands.map((x) => x.join('–')).join(' '), url: cv.toDataURL('image/png') };`);
    writeFileSync(join(OUT, `${name}.cmp.png`), Buffer.from(d.url.split(',')[1], 'base64'));
    const exact = EXACT.includes(name);
    const fail = exact && d.share > 0.0005;
    if (fail) bad++;
    console.log(`  ${name.padEnd(9)} ${exact ? (fail ? '不一样' : '相同  ') : '只看图'}  不同的像素 ${String(d.n).padStart(6)}（${(d.share * 100).toFixed(2)}%）${d.bands ? `  行 ${d.bands.slice(0, 160)}` : ''}`);
  }
  console.log(bad ? `${bad} 张对不上，看 ${OUT} 里的 .cmp.png` : `要求逐像素相同的 ${EXACT.length} 张都对上了。对照图在 ${OUT}`);
} finally {
  try {
    await send('Browser.close');
  } catch {
    /* 已关 */
  }
  ws.close();
  proc.kill();
}
process.exit(bad ? 1 : 0);
