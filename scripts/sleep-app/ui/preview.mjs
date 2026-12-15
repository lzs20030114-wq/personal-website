// 本地核对用：把 build.mjs 写出的 .dc.html 里的孔按各屏脚本算出的值填上，去掉画布的运行时，排成三行各出一页。
// 用法：node scripts/sleep-app/ui/preview.mjs <build 的输出目录>/project <预览目录>
//   再用无头 Chrome 给 <预览目录>/row1.html … row3.html 与 states.html 截图（--headless=old，窗口 1840×884，第三行高 1050）。
//   画布自己的渲染要登录 claude.ai 才看得到，这里看的是同一份标记在普通浏览器里的排版。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
const [dir, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const canvas = JSON.parse(readFileSync(join(dir, 'canvas.json'), 'utf8'));
class DCLogic { constructor() { this.props = {}; } setState() {} }
const flat = (f, mutate) => {
  let s = readFileSync(join(dir, f), 'utf8');
  const m = s.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/);
  const C = new Function('DCLogic', m[1] + '; return Component;')(DCLogic);
  const c = new C();
  if (mutate) Object.assign(c.state, mutate);
  const vals = c.renderVals();
  const holes = new Set();
  s = s.replace(/\{\{\s*([\w.$]+)\s*\}\}/g, (_, k) => { if (k === 'true') return 'true'; holes.add(k); const v = vals[k]; return typeof v === 'function' ? '' : String(v ?? `?${k}?`); });
  const missing = [...holes].filter((k) => !(k in vals));
  if (missing.length) console.log(f, '缺值：', missing.join(' '));
  return s.replace('<script src="./support.js"></script>', '').replace(/<script type="text\/x-dc"[\s\S]*?<\/script>/, '');
};
const names = canvas.order;
for (const f of names) writeFileSync(join(out, f.replace('.dc.html', '.html')), flat(f));
// 另出两种开关状态，看「唤醒用哪几样」会不会排坏
writeFileSync(join(out, 'Wake-lightmove.html'), flat('Wake.dc.html', { vibe: false, sound: false }));
writeFileSync(join(out, 'Wake-sound.html'), flat('Wake.dc.html', { light: false, vibe: false, move: false }));
const rowsY = [...new Set(names.map((f) => canvas.boards[f].y))];
rowsY.forEach((y, i) => {
  const cells = names.filter((f) => canvas.boards[f].y === y).map((f) => { const b = canvas.boards[f]; return `<iframe src="${f.replace('.dc.html', '.html')}" style="position:absolute;left:${b.x + 20}px;top:20px;width:${b.w}px;height:${b.h}px;border:0;border-radius:${b.radius}px"></iframe>`; });
  writeFileSync(join(out, `row${i + 1}.html`), `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#d9dce1;width:1840px;height:884px;position:relative;overflow:hidden">${cells.join('')}</body>`);
});
writeFileSync(join(out, 'states.html'), `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#d9dce1;width:900px;height:884px;position:relative;overflow:hidden"><iframe src="Wake-lightmove.html" style="position:absolute;left:20px;top:20px;width:390px;height:844px;border:0;border-radius:44px"></iframe><iframe src="Wake-sound.html" style="position:absolute;left:490px;top:20px;width:390px;height:844px;border:0;border-radius:44px"></iframe></body>`);
console.log('ok', names.length);
