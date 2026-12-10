/**
 * 床架机构的立体查看页打包（2026-12-10，项目三_床架机构设计.md）：先跑 frame.mjs 取机构参数表，
 * 再把 viewer.ts 连同站上的几何与画法打成一段脚本，塞进 page.html，写成一个自包含的 HTML（发成 claude.ai artifact 看）。不进站上构建。
 * 用法：node scripts/sleep-backrest/frame-3d/build.mjs <out.html>
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2];
if (!out) {
  console.error('用法：node scripts/sleep-backrest/frame-3d/build.mjs <out.html>');
  process.exit(1);
}
const tmp = mkdtempSync(join(tmpdir(), 'frame-3d-'));
const json = join(tmp, 'frame.json');
execFileSync(process.execPath, [join(here, '../frame.mjs'), json], { stdio: ['ignore', 'ignore', 'inherit'] });
const frame = readFileSync(json, 'utf8');
rmSync(tmp, { recursive: true, force: true });

const res = await build({
  configFile: false,
  logLevel: 'warn',
  root: join(here, '../../..'),
  define: { __FRAME__: frame },
  build: {
    write: false,
    minify: true,
    lib: { entry: join(here, 'viewer.ts'), formats: ['iife'], name: 'Frame3d', fileName: () => 'viewer.js' },
  },
});
const outputs = (Array.isArray(res) ? res : [res]).flatMap((r) => r.output);
const js = outputs.find((o) => o.type === 'chunk').code;
const page = readFileSync(join(here, 'page.html'), 'utf8').replace('/*__JS__*/', () => js.replace(/<\/script/gi, '<\\/script'));
writeFileSync(out, page);
console.log(`写出 ${out}：脚本 ${(js.length / 1024).toFixed(0)} KB，整页 ${(page.length / 1024).toFixed(0)} KB`);
