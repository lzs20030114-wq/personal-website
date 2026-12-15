// **伞骨可伸缩的核对**（2026-12-15，作者「先试着做 B」）：两节 / 三节伞骨能伸多远、受多大的力、
// 单元形态研究里十三种轮廓各做不做得出、朝相邻单元伸到中线要多长、要多少个卷轴。
//
//   npx vite-node scripts/unit-umbrella/reach.mjs [输出目录]
//
// 写出 <输出目录>/umbrella-reach.json（默认 项目二_单元成形的实现办法/），并在控制台打表。
// 几何取 src/lib/space/unit-umbrella.ts；轮廓取 unit-forms-atlas 的 OUTLINE（单元形态研究那十三种）。
// 受力是静力平衡的估算，没有做过样件。
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  UMBRELLA, STRUT, TELE, TELE_STEP, REACH_MIN, REACH_MAX, OUTLINES,
  bandAngle, flapShift, holdDown, lapForces, loadShare, midlineReach, outlineFit, reachRange, tierOf,
} from '../../src/lib/space/unit-umbrella.ts';
import { OUTLINE } from '../../src/lib/space/unit-forms-atlas.ts';
import { UF, bandAngle as ufAngle, plateKRange, plateReach } from '../../src/lib/space/unit-forms.ts';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] ?? join(here, '../../项目二_单元成形的实现办法');
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const N = UMBRELLA.COUNT;

// ① 范围与受力
const ranges = [2, 3].map((sections) => {
  const [lo, hi] = reachRange(sections);
  return {
    sections,
    reach: [lo, hi],
    tipRadius: [r1(UMBRELLA.STATION + lo), r1(UMBRELLA.STATION + hi)],
    ratio: r2((UMBRELLA.STATION + hi) / (UMBRELLA.STATION + lo)),
    overhang: hi - UMBRELLA.M,
    holdDown: r2(holdDown(hi)),
    strut: r2(loadShare(hi).strut),
    lap: sections === 2 ? { front: r2(lapForces(hi).front), back: r2(lapForces(hi).back) } : null,
  };
});

// ② 引擎里这段深度对应哪些 k（6.5 cm 台的深度表，1 px = UF.MPP 米）
const [kLo, kHi] = plateKRange(16);
const mm = (k) => plateReach(k, 16) * UF.MPP * 1000;
const kAll = Array.from({ length: kHi - kLo + 1 }, (_, i) => kLo + i);
const inRange = (lo, hi) => kAll.filter((k) => mm(k) >= lo - 4 && mm(k) <= hi + 4);
const span = (a) => [a[0], a.at(-1)];
const engine = {
  mmPerPx: r2(UF.MPP * 1000),
  k: [kLo, kHi],
  reach: [r1(mm(kLo)), r1(mm(kHi))],
  ratio: r2((UMBRELLA.STATION + mm(kHi)) / (UMBRELLA.STATION + mm(kLo))),
  two: span(inRange(REACH_MIN, REACH_MAX)),
  three: span(inRange(...reachRange(3))),
};

// ③ 十三种轮廓（外缘半径随方位角，米 → 毫米）
const sameAngles = Array.from({ length: N }, (_, i) => Math.abs(ufAngle(i) - bandAngle(i))).every((d) => d < 1e-12);
const outlines = Object.entries(OUTLINE).map(([key, o]) => {
  const rho = (th) => o.r(th) * 1000;
  const f2 = outlineFit(rho, 2);
  const f3 = outlineFit(rho, 3);
  return { key, zh: o.zh, ratio: r2(f2.ratio), two: f2.ok, three: f3.ok, scale2: f2.ok ? r2(f2.scale) : null };
});

// ④ 朝相邻单元伸到中线
const mid = [0, 1, 2].map((i) => ({ band: i, deg: r1((bandAngle(i) * 180) / Math.PI), tier: tierOf(i), need: r1(midlineReach(i, 0)), ok2: midlineReach(i, 0) <= REACH_MAX, ok3: midlineReach(i, 0) <= reachRange(3)[1] }));
const joinReach = OUTLINES.join(0);
const meet = joinReach.map((len, i) => ({ i, x: (UMBRELLA.STATION + len) * Math.cos(bandAngle(i)) })).filter((p) => Math.abs(p.x - TELE.PITCH / 2) < 0.5);
const meetHalf = Math.max(...meet.map((p) => Math.abs((UMBRELLA.STATION + joinReach[p.i]) * Math.sin(bandAngle(p.i)))));

// ⑤ 带间的布
const flap = [40, 96, 136, TELE_STEP].map((d) => ({ delta: d, shift: r1(flapShift(d)) }));

// ⑥ 件数：一间房 64 台
const UNITS = 64;
const parts = {
  keys: { perBand: 10, perUnit: 10 * N, room: 10 * N * UNITS },
  fixed: { perBand: 1, perUnit: N, room: N * UNITS, perUnitDual: 2 * N },
  tele: { perBand: 2, perUnit: 2 * N, room: 2 * N * UNITS, perUnitDual: 4 * N },
};

// ⑦ 弹簧和线（估算）：一只 5 kg 的猫整个压在一根伞骨的最外端
const CAT = 49; // N
const spring = { catN: CAT, k: r2(CAT / UMBRELLA.M), atMax: r1(CAT * holdDown(REACH_MAX)), strutAtMax: r1(CAT * loadShare(REACH_MAX).strut) };

const out = { note: '伞骨可伸缩（方案，没有做过样件）。长度 mm，力是压力的倍数（静力平衡，估算）。', tele: { inner: UMBRELLA.M, outer: TELE.OUTER, lap: TELE.LAP, step: TELE_STEP, strut: r1(STRUT) }, ranges, engine, outlines, midline: { pitch: TELE.PITCH, bands: mid, meetBands: meet.length, meetWidth: r1(2 * meetHalf) }, flap, parts, spring };
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'umbrella-reach.json'), JSON.stringify(out, null, 2) + '\n');

console.log(`带的方位角与单元形态研究相同：${sameAngles}`);
console.log('\n① 范围与受力（P 压在最外端）');
console.table(ranges.map((r) => ({ 节数: r.sections, 伸出: r.reach.join('–'), 外缘半径: r.tipRadius.join('–'), 最远比最近: r.ratio, 悬出撑杆接点: r.overhang, 根往上撬: r.holdDown, 撑杆: r.strut, 搭接处: r.lap ? `${r.lap.front} / ${r.lap.back}` : '—' })));
console.log('② 引擎的深度表', engine);
console.log('\n③ 十三种轮廓');
console.table(outlines.map((o) => ({ 轮廓: o.zh, 最远比最近: o.ratio, 两节: o.two ? '做得出' : '—', 三节: o.three ? '做得出' : '—', 两节时缩放: o.scale2 ?? '' })));
console.log(`两节做得出 ${outlines.filter((o) => o.two).length} / ${outlines.length}，三节 ${outlines.filter((o) => o.three).length} / ${outlines.length}`);
console.log('\n④ 朝相邻单元伸到中线（格距 ' + TELE.PITCH + '）');
console.table(mid);
console.log(`两节：${meet.length} 条带顶到中线，接上的那一段宽 ${r1(2 * meetHalf)}`);
console.log('\n⑤ 带间的布错开', flap);
console.log('⑥ 件数', JSON.stringify(parts));
console.log('⑦ 弹簧与线', spring);
