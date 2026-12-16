// 背板抬起时，耳朵在哪、床头板上一只扬声器到耳朵的直线被不被挡（项目三_灯声振动与外壳_目的与痛点.md §3.4）
// 几何取 src/lib/sleep/backrest.ts（做法一，转轴高出床板面 195）。耳朵在枕头上、床垫顶面以上 EAR_Z 是假设。
// 用法：node scripts/sleep-backrest/ear-speaker.mjs [耳高=100] [扬声器离床头端=-60] [扬声器高=370]
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const { pt, xf, T_MAT, PELVIS_EDGE, Z_PIVOT } = await server.ssrLoadModule('/src/lib/sleep/backrest.ts');
await server.close();

const [EAR_Z = 100, SY = -60, SZ = 370] = process.argv.slice(2).map(Number);
const at = (p, back) => xf(p, 'T', { knee: 0, back, tip: 0 }, PELVIS_EDGE, Z_PIVOT);
const ear0 = [0, pt('top')[1] + 115, T_MAT + EAR_Z]; // 中间那个参照人体，头心在床头端往下 top + 115
const f = (v) => v.toFixed(0);
console.log('背板角  耳朵(离床头端,高)  到扬声器  床垫头端上棱(离床头端,高)  挡住');
for (const back of [0, 10, 20, 30]) {
  const e = at(ear0, back);
  const c = at([0, 0, T_MAT], back);
  const d = Math.hypot(e[1] - SY, e[2] - SZ);
  // 直线在上棱那一处的高度比上棱低 ⇒ 穿过抬起的背板与床垫
  const zLine = SZ + ((c[1] - SY) / (e[1] - SY)) * (e[2] - SZ);
  const blocked = back > 0 && zLine < c[2];
  console.log(`${String(back).padStart(4)}°   ${f(e[1])}, ${f(e[2])}            ${(d / 1000).toFixed(2)} m     ${f(c[1])}, ${f(c[2])}                  ${blocked ? '是' : '否'}`);
}
// 背板 30° 时，床头板上的声源要多高才能越过床垫头端上棱看到耳朵
const e = at(ear0, 30), c = at([0, 0, T_MAT], 30);
const zMin = c[2] + ((SY - c[1]) / (e[1] - c[1])) * (e[2] - c[2]);
console.log(`背板 30° 时床头板上（离床头端 ${SY}）的声源要高过 ${f(zMin)}（床垫顶面以上 ${f(zMin - T_MAT)}）；平躺时它离耳朵 ${(Math.hypot(ear0[1] - SY, ear0[2] - zMin) / 1000).toFixed(2)} m`);
