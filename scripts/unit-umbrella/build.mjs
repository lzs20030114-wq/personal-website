/**
 * 伞式做法的原理演示打包（2026-12-15，课后清单 2-A2）：把 demo.ts 连同几何与画法打成一段脚本，
 * 塞进 page.html，写成一个自包含的 HTML。不进站上构建。先跑 check.mjs（它写出演示页要读的两份数据）。
 * 用法：node scripts/unit-umbrella/build.mjs [out.html]   默认 项目二_单元成形的实现办法/umbrella-demo.html
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] ?? join(here, '../../项目二_单元成形的实现办法/umbrella-demo.html');
const res = await build({
  configFile: false,
  logLevel: 'warn',
  root: join(here, '../..'),
  build: {
    write: false,
    minify: true,
    lib: { entry: join(here, 'demo.ts'), formats: ['iife'], name: 'UnitUmbrella', fileName: () => 'demo.js' },
  },
});
const outputs = (Array.isArray(res) ? res : [res]).flatMap((r) => r.output);
const js = outputs.find((o) => o.type === 'chunk').code;
const page = readFileSync(join(here, 'page.html'), 'utf8').replace('/*__JS__*/', () => js.replace(/<\/script/gi, '<\\/script'));
writeFileSync(out, page);
console.log(`写出 ${out}：脚本 ${(js.length / 1024).toFixed(0)} KB，整页 ${(page.length / 1024).toFixed(0)} KB`);
