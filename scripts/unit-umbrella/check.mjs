// **伞式做法和引擎里的形核对**（2026-12-15，课后清单 2-A2）
//
//   npx vite-node scripts/unit-umbrella/check.mjs [输出目录]
//
// 现跑 Lab 2-15 那只方台三档带子（面 / 边 / 角）和两层那三条，量成形以后的台面，
// 和伞式做法（src/lib/space/unit-umbrella.ts）的数逐项对照。引擎与键谱一个数不改。
// 写出两个文件：
//   <输出目录>/umbrella-check.json   对照表（默认 项目二_单元成形的实现办法/）
//   scripts/unit-umbrella/engine-profile.json   引擎成形后的剖面，演示页与出图脚本叠在伞式上面
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSkinUnit } from '../../src/lib/space/skin-unit.ts';
import { UNIT_TIERS, UNIT_SHAPE, UNIT_DUAL_DEFS, UNIT_ORDER } from '../../src/lib/space/cohabit-solid.ts';
import { SQUARE } from '../../src/lib/space/skin-square.ts';
import * as U from '../../src/lib/space/unit-umbrella.ts';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] ?? join(here, '../../项目二_单元成形的实现办法');
const PX = 100; // 引擎单位 → px
const MM = 65 / UNIT_SHAPE.h; // 1 px = 这么多毫米
const mm = (v) => v * PX * MM;
const r1 = (v) => Math.round(v * 10) / 10;
const NAMES = ['面', '边', '角'];

/** 一条带跑完正向协议，按锁上的键分出每一块台（两层的带有两块），量每块的尺寸 */
function measure(def) {
  const u = createSkinUnit(def.spec, def.opts);
  const n = u.n;
  const top0 = u.py[0];
  while (!u.done) u.advance();
  const keys = u.locked.map((b) => [b[0], b[1], b[2]]).sort((a, b) => a[0] - b[0]);
  // 键按节点下标连成片：一块台的键互相嵌套，两块台的键不相交
  const blocks = [];
  for (const k of keys) {
    const b = blocks.find((q) => k[0] <= q.hi && k[1] >= q.lo);
    if (b) {
      b.lo = Math.min(b.lo, k[0]);
      b.hi = Math.max(b.hi, k[1]);
      b.keys++;
    } else blocks.push({ lo: k[0], hi: k[1], keys: 1 });
  }
  blocks.sort((a, b) => a.lo - b.lo); // 下标小的在上面
  const foot = u.py[n - 1];
  const plates = blocks.map((b) => {
    let reach = 0;
    for (let i = b.lo; i <= b.hi; i++) reach = Math.max(reach, u.px[i]);
    // 顶面 = 从上根点往外到外端的那一段；量它高低差
    let topLo = Infinity;
    let topHi = -Infinity;
    for (let i = b.lo; i <= b.hi; i++) {
      if (u.px[i] < 0.9 * reach && u.py[i] > (u.py[b.lo] + u.py[b.hi]) / 2) {
        topLo = Math.min(topLo, u.py[i]);
        topHi = Math.max(topHi, u.py[i]);
      }
    }
    return {
      keys: b.keys,
      reach: r1(mm(reach)),
      thick: r1(mm(u.py[b.lo] - u.py[b.hi])),
      topAboveFoot: r1(mm(u.py[b.lo] - foot)),
      bottomAboveFoot: r1(mm(u.py[b.hi] - foot)),
      topWave: r1(mm(topHi - topLo)),
      flat: r1((b.hi - b.lo) * (def.spec ? 0.02 : 0.02) * PX * MM),
      profile: Array.from({ length: b.hi - b.lo + 1 }, (_, k) => [r1(mm(u.px[b.lo + k])), r1(mm(u.py[b.lo + k] - u.py[b.hi]))]),
    };
  });
  return { nodes: n, coreShorten: r1(mm(top0 - u.py[0])), clipAboveFoot: r1(mm(u.py[0] - foot)), plates };
}

const single = UNIT_TIERS.map(measure);
const dual = UNIT_DUAL_DEFS.slice(0, 3).map(measure);

const rows = single.map((s, t) => {
  const p = s.plates[0];
  const rib = U.UMBRELLA.RIBS[t];
  const share = U.loadShare(rib);
  return {
    tier: NAMES[t],
    engine: { reach: p.reach, thick: p.thick, keys: p.keys, topWave: p.topWave, coreShorten: s.coreShorten, neck: r1(s.clipAboveFoot - p.topAboveFoot), tail: p.bottomAboveFoot },
    umbrella: {
      rib,
      rootThick: U.UMBRELLA.H,
      strut: r1(U.STRUT),
      stroke: r1(U.STROKE),
      overhang: rib - U.UMBRELLA.M,
      halfSide: r1(U.halfSide(t)),
      tipLoadRoot: Math.round(share.root * 100) / 100,
      tipLoadStrut: Math.round(share.strut * 100) / 100,
      foldedReach: r1(U.ribPose(U.ROOT_STOW, rib).tip.x),
    },
    diff: { reach: r1(rib - p.reach) },
  };
});

const dualRows = dual.map((s, t) => {
  const [up, low] = s.plates;
  return { tier: NAMES[t], upperReach: up.reach, lowerReach: low.reach, gap: r1(up.bottomAboveFoot - low.topAboveFoot), upperThick: up.thick, lowerThick: low.thick, coreShorten: s.coreShorten };
});

const stationEngine = r1(SQUARE.RADIUS * MM * 1000) / 1000;
const report = {
  note: '引擎的数现跑；伞式的数出自 src/lib/space/unit-umbrella.ts。单位 mm。伞式是方案，没有做过样件。',
  station: { engine: stationEngine, umbrella: U.UMBRELLA.STATION },
  order: { engine: UNIT_ORDER.join(''), umbrella: Array.from({ length: U.UMBRELLA.COUNT }, (_, i) => U.tierOf(i)).join('') },
  single: rows,
  dual: { gapUmbrella: U.UMBRELLA.GAP, rows: dualRows },
  stowed: { one: r1(U.stowedLength(1)), oneReeled: r1(U.stowedLength(1, true)), two: r1(U.stowedLength(2)), twoReeled: r1(U.stowedLength(2, true)) },
  giveWay: { lift185Reach: r1(U.ribPose(U.UMBRELLA.H + 185, 226).tip.x), fullLift: r1(U.STROKE) },
};

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'umbrella-check.json'), JSON.stringify(report, null, 1) + '\n');
writeFileSync(
  join(here, 'engine-profile.json'),
  JSON.stringify({ note: '引擎成形后台面那一段的剖面：[离带子站位, 离下根点的高度]，mm。由 check.mjs 写出。', single: single.map((s) => s.plates[0].profile), dual: dual.map((s) => s.plates.map((p) => p.profile)) }) + '\n',
);

console.log(`带子站位 引擎 ${stationEngine} · 伞式 ${U.UMBRELLA.STATION}    档位编制 ${report.order.engine === report.order.umbrella ? '相同' : '不同！'}`);
console.log('\n一层（引擎 → 伞式）');
console.log('档  外端     根部厚  键  顶面起伏  芯缩短 | 伞骨  撑杆   行程   悬出  半边长  外端受压时根/撑杆');
for (const r of rows) {
  const e = r.engine;
  const u = r.umbrella;
  console.log(`${r.tier}  ${String(e.reach).padStart(6)}  ${String(e.thick).padStart(5)}  ${e.keys}  ${String(e.topWave).padStart(6)}  ${String(e.coreShorten).padStart(7)} | ${u.rib}  ${u.strut}  ${u.stroke}  ${String(u.overhang).padStart(4)}  ${u.halfSide}  ${u.tipLoadRoot} / ${u.tipLoadStrut}`);
}
console.log('\n两层（引擎）');
for (const r of dualRows) console.log(`${r.tier}  上台外端 ${r.upperReach}  下台外端 ${r.lowerReach}  两块之间 ${r.gap}  厚 ${r.upperThick} / ${r.lowerThick}  芯缩短 ${r.coreShorten}`);
console.log(`\n收起时的长度 一层 ${report.stowed.one}（卷轴收回 ${report.stowed.oneReeled}）· 两层 ${report.stowed.two}（${report.stowed.twoReeled}）`);
console.log(`让路 提 185 时外端 ${report.giveWay.lift185Reach}（成台 226）· 提满 ${report.giveWay.fullLift}`);
