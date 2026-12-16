/**
 * 灯、扬声器、触觉层、外壳试做的立体查看页打包（2026-12-16，项目三_灯声振动与外壳_试做.md）：
 * 先跑 frame.mjs 取机构参数表、跑 shell-trial.mjs 取试做的尺寸，再把 viewer.ts 连同站上的几何打成一段脚本，
 * 塞进 page.html，写成一个自包含的 HTML（发成 claude.ai artifact 看）。不进站上构建。
 * 用法：node scripts/sleep-backrest/shell-3d/build.mjs <out.html>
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
  console.error('用法：node scripts/sleep-backrest/shell-3d/build.mjs <out.html>');
  process.exit(1);
}
const tmp = mkdtempSync(join(tmpdir(), 'shell-3d-'));
const fj = join(tmp, 'frame.json'), sj = join(tmp, 'shell.json');
execFileSync(process.execPath, [join(here, '../frame.mjs'), fj], { stdio: ['ignore', 'ignore', 'inherit'] });
execFileSync(process.execPath, [join(here, '../shell-trial.mjs'), sj], { stdio: ['ignore', 'ignore', 'inherit'] });
const frame = readFileSync(fj, 'utf8');
const S = JSON.parse(readFileSync(sj, 'utf8'));
rmSync(tmp, { recursive: true, force: true });
// 查看页只要这些
const shell = {
  A: S.A,
  head: { recessTop: S.head.recessTop, recessY: S.head.recessY },
  skirt: { inner: S.skirt.inner, top: S.skirt.top, bottom: S.skirt.bottom },
  lamp: { z0: S.lamp.z0, z1: S.lamp.z1, can: S.lamp.can, pick: { Lc: S.lamp.pick.Lc, Lv: S.lamp.pick.Lv } },
  spk: { at: S.spk.at, hbTop: S.spk.hbTop, zMin: S.spk.zMin },
  keys: { at: S.keys.at },
};

const res = await build({
  configFile: false,
  logLevel: 'warn',
  root: join(here, '../../..'),
  define: { __FRAME__: frame, __SHELL__: JSON.stringify(shell) },
  build: {
    write: false,
    minify: true,
    lib: { entry: join(here, 'viewer.ts'), formats: ['iife'], name: 'Shell3d', fileName: () => 'viewer.js' },
  },
});
const outputs = (Array.isArray(res) ? res : [res]).flatMap((r) => r.output);
const js = outputs.find((o) => o.type === 'chunk').code;
const page = readFileSync(join(here, 'page.html'), 'utf8').replace('/*__JS__*/', () => js.replace(/<\/script/gi, '<\\/script'));
writeFileSync(out, page);
console.log(`写出 ${out}：脚本 ${(js.length / 1024).toFixed(0)} KB，整页 ${(page.length / 1024).toFixed(0)} KB`);
