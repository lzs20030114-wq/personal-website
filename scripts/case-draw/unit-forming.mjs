// 项目二「布带单元的结构与成形」三张图（BandFold · RingForm · RoundSquare）的实测常数。
//   node scripts/case-draw/unit-forming.mjs
// 写出 src/lib/site/figs/unit-forming.json。只写起止的实测数（米）：布带多长、芯成形前后多长、台厚、三档布带伸出多远、扣子在台上的位置。
// 量法与 scripts/unit-forming/draft.mjs（作者看过的成形过程图）相同：现跑 Lab 2-15 那台方台的三档引擎，换成米的那条链与台架一致。
// 中间过程是按布长不变画的光滑曲线，公式在 src/lib/site/figs/unit-forming.ts，页面上现算，不带引擎。
// 另外核对「由圆到方」：按实验 2-7 的取法（内切半边长不变、角点按极径线性推），每一刻要的伸出长度引擎都折得出来，打印最大差。
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
const load = (p) => server.ssrLoadModule(p);
const solid = await load('/src/lib/space/cohabit-solid.ts');
const { SKIN, createSkinUnit, renderSmooth, buildUnit } = await load('/src/lib/space/skin-unit.ts');
const { planLayout } = await load('/src/lib/space/unit-activation.ts');
const { RING } = await load('/src/lib/space/skin-ring.ts');
const sq = await load('/src/lib/space/skin-square.ts');
const { MECH } = await load('/src/lib/space/unit-mechanism.ts');
await server.close();

const { UNIT_TIERS, UNIT_SHAPE, UNIT_BAND, UNITS_PER_M, TrajectoryBaker, FRAMES, rigFor } = solid;
const rig = rigFor(planLayout(8, RING.RADIUS_DEF, 'room'), new TrajectoryBaker(UNIT_TIERS[0], FRAMES).runAll());
const M = (u) => (u * rig.s) / UNITS_PER_M; // 装置单位 → 米
const PX = (e) => M(e * 100); // 引擎单位 → 米
const r4 = (v) => +v.toFixed(4);

/** 跑到停稳，量一条布带：芯顶、伸出、扣子离芯多远、台面与台底的高度（都从下端量起） */
function measure(def) {
  const u = createSkinUnit(def.spec, def.opts);
  const n = u.n, top0 = u.coreTop - u.py[n - 1];
  const bonds = buildUnit(def.spec).chains.flat();
  const [pa, pb] = buildUnit(def.spec).panels[0];
  for (let k = 0; k < 950; k++) u.advance();
  const s = renderSmooth(u.px, u.py, def.smooth[0], def.smooth[1]);
  const avg = (a, b) => { let t = 0; for (let i = a; i <= b; i++) t += s.y[i]; return t / (b - a + 1); };
  const i0 = Math.min(...bonds.map((b) => b[0])), j0 = Math.max(...bonds.map((b) => b[1]));
  const foot = s.y[n - 1], up = avg(i0 + 6, pa - 4), low = avg(pb + 4, j0 - 6);
  const reach = PX(Math.max(...s.x));
  return {
    n, locked: u.locked.length, pairs: bonds.length,
    core0: PX(top0), core1: PX(u.coreTop - foot), reach, top: PX(up - foot), thick: PX(up - low),
    seats: bonds.map(([i]) => Math.max(0.012, Math.min(reach, PX(s.x[i])))).sort((a, b) => a - b),
  };
}
const tiers = UNIT_TIERS.map(measure);
const c = tiers[2];
const out = {
  band: r4(PX((c.n - 1) * SKIN.SEG)),
  core0: r4(c.core0),
  core1: r4(c.core1),
  thick: r4(c.thick),
  top: r4(c.top),
  ring: r4(M(sq.SQUARE.RADIUS)),
  bandW: r4(M(sq.SQUARE.DEPTH)),
  coreD: r4(2 * M(MECH.CORE_R[0])),
  reach: tiers.map((t) => r4(t.reach)),
  seats: tiers.map((t) => t.seats.map(r4)),
};
writeFileSync(join(root, 'src/lib/site/figs/unit-forming.json'), `${JSON.stringify(out)}\n`);
console.log(out);
console.log('扣上', tiers.map((t) => `${t.locked}/${t.pairs}`).join(' · '), '· 方台边长', r4(Math.SQRT2 * (out.ring + out.reach[2])));

// 由圆到方：同一台单元（台厚、带长不变），只换最外一对扣子的位置
const table = [];
for (let k = 24; k <= UNIT_SHAPE.k[2]; k++) {
  const [d] = sq.buildSquareUnits([{ ...sq.SQUARE_TIERS[2], k }, { ...sq.SQUARE_TIERS[2], k: UNIT_SHAPE.k[2] }], UNIT_BAND + 40, { h: UNIT_SHAPE.h, tail: UNIT_SHAPE.tail, place: 'bottom' });
  const m = measure(d);
  table.push({ k, reach: m.reach, ok: m.locked === m.pairs });
}
const a = (out.ring + out.reach[2]) / Math.SQRT2;
let worst = 0;
for (let i = 0; i <= 40; i++) {
  const u = i / 40, e = u >= 1 ? Infinity : 1 / (0.5 - Math.log2(1 + u * (Math.SQRT2 - 1)));
  for (const deg of [9, 27, 45]) {
    const th = (deg * Math.PI) / 180, C = Math.cos(th), S = Math.sin(th);
    const want = (Number.isFinite(e) ? a / (C ** e + S ** e) ** (1 / e) : a / C) - out.ring;
    worst = Math.max(worst, Math.min(...table.filter((t) => t.ok).map((t) => Math.abs(t.reach - want))));
  }
}
console.log('k', table[0].k, '–', table.at(-1).k, '全部扣上', table.every((t) => t.ok), '· 伸出', r4(table[0].reach), '–', r4(table.at(-1).reach), '· 离要的长度最多差', (worst * 1000).toFixed(1), 'mm');
