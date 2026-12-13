// 床架机构参数表的站上副本（2026-12-13）：Lab 3-1 画床架要用 frame.mjs 算出的参数表，站上构建跑不了 frame.mjs
// （它经 vite 现载几何再算一遍），所以把它的输出里几何模块用到的那几项存成 src/lib/sleep/frame-params.json。
// frame.mjs 或 backrest.ts 改过以后重跑一次：node scripts/sleep-backrest/frame-params.mjs
// 守门 src/lib/sleep/frame-scene.test.ts 只卡这份副本与几何对得上（转轴高度、件的顺序、刚体跟随），卡不到 frame.mjs 改了没重跑。
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, '../../src/lib/sleep/frame-params.json');
const KEYS = ['h', 'hip', 'backAct', 'legAct', 'tipStations', 'tipLever', 'slats', 'lock'];
const tmp = mkdtempSync(join(tmpdir(), 'frame-params-'));
execFileSync(process.execPath, [join(here, 'frame.mjs'), join(tmp, 'f.json')], { stdio: ['ignore', 'ignore', 'inherit'] });
const F = JSON.parse(readFileSync(join(tmp, 'f.json'), 'utf8'));
rmSync(tmp, { recursive: true, force: true });
const keep = Object.fromEntries(KEYS.map((k) => {
  if (!(k in F)) throw new Error(`frame.mjs 的输出里没有 ${k}`);
  return [k, F[k]];
}));
const text = JSON.stringify(keep) + '\n';
writeFileSync(out, text);
console.log(`写出 ${out}（${(text.length / 1024).toFixed(1)} KB）`);
