/**
 * 背板运动表的立体查看页打包（2026-12-10，项目三_背板运动表.md）：viewer.ts 连同站上的几何与画法打成一段脚本，
 * 塞进 page.html，写成一个自包含的 HTML（发成 claude.ai artifact 看）。不进站上构建。
 * 用法：node scripts/sleep-backrest/motion-3d/build.mjs <out.html>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2];
if (!out) {
  console.error('用法：node scripts/sleep-backrest/motion-3d/build.mjs <out.html>');
  process.exit(1);
}
const res = await build({
  configFile: false,
  logLevel: 'warn',
  root: join(here, '../../..'),
  build: {
    write: false,
    minify: true,
    lib: { entry: join(here, 'viewer.ts'), formats: ['iife'], name: 'Motion3d', fileName: () => 'viewer.js' },
  },
});
const outputs = (Array.isArray(res) ? res : [res]).flatMap((r) => r.output);
const js = outputs.find((o) => o.type === 'chunk').code;
const page = readFileSync(join(here, 'page.html'), 'utf8').replace('/*__JS__*/', () => js.replace(/<\/script/gi, '<\\/script'));
writeFileSync(out, page);
console.log(`写出 ${out}：脚本 ${(js.length / 1024).toFixed(0)} KB，整页 ${(page.length / 1024).toFixed(0)} KB`);
