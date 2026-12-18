/**
 * 用法：node scripts/sleep-blender/export.mjs <out.json>
 * 先跑 frame.mjs（机构参数表）与 shell-trial.mjs（试做的尺寸），再用站上的几何算出三个姿态：
 * flat 放平 · wake 腿 10° 背 30° · tip 再往 +X 翻 20°（杠杆顶上、锥销拔出）。
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2];
if (!out) { console.error('用法：node scripts/sleep-blender/export.mjs <out.json>'); process.exit(1); }
const tmp = mkdtempSync(join(tmpdir(), 'bed-blender-'));
const fj = join(tmp, 'frame.json'), sj = join(tmp, 'shell.json');
execFileSync(process.execPath, [join(here, '../sleep-backrest/frame.mjs'), fj], { stdio: ['ignore', 'ignore', 'inherit'] });
execFileSync(process.execPath, [join(here, '../sleep-backrest/shell-trial.mjs'), sj], { stdio: ['ignore', 'ignore', 'inherit'] });
const F = JSON.parse(readFileSync(fj, 'utf8'));
const S = JSON.parse(readFileSync(sj, 'utf8'));
await build({
  configFile: false, logLevel: 'warn', root: join(here, '../..'),
  build: { outDir: tmp, emptyOutDir: false, minify: false, lib: { entry: join(here, 'export-entry.ts'), formats: ['es'], fileName: () => 'entry.mjs' } },
});
const { exportAll } = await import(pathToFileURL(join(tmp, 'entry.mjs')).href);
const Z = { knee: 0, back: 0, tip: 0, lever: 0, pin: 0 };
const data = exportAll(F, S, [
  { key: 'flat', pose: { ...Z }, act: '' },
  { key: 'wake', pose: { ...Z, knee: 10, back: 30 }, act: 'back' },
  { key: 'tip', pose: { knee: 10, back: 30, tip: 20, lever: 1, pin: 1 }, act: 'tip' },
], 9);
// 试做的外壳尺寸：Blender 端照这些摆床头板、灯、扬声器、按键、围板
data.shell = { A: S.A, floor: S.floor, head: { recessTop: S.head.recessTop, recessY: S.head.recessY }, skirt: { inner: S.skirt.inner, top: S.skirt.top, bottom: S.skirt.bottom }, lamp: { z0: S.lamp.z0, z1: S.lamp.z1, can: S.lamp.can }, spk: { at: S.spk.at, hbTop: S.spk.hbTop }, keys: { at: S.keys.at } };
// 第二轮（2026-12-18 作者）：整张床往下放 100 mm——床板以上一个数不改，只把床架的腿截短、地面抬到 z −300。
// 床架横梁底在 z −175，腿与调平脚在它下面；z < −175 的点一律上移 DROP（腿 −372 → −272，脚底 −400 → −300）。
const DROP = 100;
const BEAM_BOTTOM = -175;
for (const p of data.poses) for (const pt of p.parts) if (pt.id === 0 && pt.body === 'world')
  for (const pc of pt.pieces) for (const v of pc.V) if (v[2] < BEAM_BOTTOM - 0.5) v[2] = Math.round((v[2] + DROP) * 1000) / 1000;
data.shell.floor = S.floor + DROP;
data.layout = { drop: DROP, floor: S.floor + DROP };
rmSync(tmp, { recursive: true, force: true });
writeFileSync(out, JSON.stringify(data));
console.log(`写出 ${out}：${(JSON.stringify(data).length / 1e6).toFixed(1)} MB，姿态 ${data.poses.map((p) => p.key).join(' / ')}`);
