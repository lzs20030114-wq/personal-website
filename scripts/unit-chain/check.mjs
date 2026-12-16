// **链子做法的核对**（2026-12-16，作者「核实一遍吧 画图给我看看」）：
// 按 Lab 2-15 的尺寸算一条带的剖面放不放得下、伸多远、受多大力、垂多少，十三种轮廓与五种缺口做不做得出，
// 和伞式、引擎里的键对照。
//
//   npx vite-node scripts/unit-chain/check.mjs [输出目录]
//
// 写出 <输出目录>/chain-check.json（默认 项目二_单元成形的实现办法/），并在终端打一张表。
// 几何全取 src/lib/space/unit-chain.ts；伞式那几列读 reach.mjs 写的 umbrella-reach.json。
// 力是静力平衡的估算，链节间隙是估的，没有做过样件。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from '../../src/lib/space/unit-chain.ts';
import { OUTLINE } from '../../src/lib/space/unit-forms-atlas.ts';
import { UMBRELLA } from '../../src/lib/space/unit-umbrella.ts';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] ?? join(here, '../../项目二_单元成形的实现办法');
mkdirSync(OUT, { recursive: true });
const r1 = (v) => Math.round(v * 10) / 10;
const umb = JSON.parse(readFileSync(join(here, '../../项目二_单元成形的实现办法/umbrella-reach.json'), 'utf8'));

const { CHAIN } = C;
const outlines = Object.entries(OUTLINE).map(([key, o]) => {
  const fit = C.outlineFit((th) => o.r(th) * 1000);
  return { key, zh: o.zh, ratio: r1(fit.ratio), ok: fit.ok, scale: r1(fit.scale * 100) / 100 };
});
// 单元形态研究的五种缺口都是一部分带收回、其余照伸：只要求收回的那几条能单独收
const gaps = ['C 形', '半圈', '120° 扇', '隔一条（鳍）', '两个缺口'];

// 两层：下层收起的链子竖在下层台面上方，要躲开上层的底板（两块台之间 514 mm，引擎实测）
const TOP_CAP = 10;
const lowerStow = C.tailHeight(0) + TOP_CAP;
const twoLayer = { gap: UMBRELLA.GAP, lowerStow: r1(lowerStow), over: r1(lowerStow - UMBRELLA.GAP) };

// 和 Lab 2-15 的时长对一下：带收开约 2.0 s、落回约 0.67 s（人猫同台lab 的实跑中位）
const speed = { open: r1(300 / 2.03), close: r1(300 / 0.67) };

const tipMin = C.X_EXIT + CHAIN.P; // 至少伸出一节
const rows = [
  { name: '引擎里的键', tip: [r1(UMBRELLA.STATION + umb.engine.reach[0]), r1(UMBRELLA.STATION + umb.engine.reach[1])], ratio: umb.engine.ratio, outlines: 13, actuators: umb.parts.keys.perUnit },
  { name: '伞式 · 定长', tip: UMBRELLA.RIBS.map((l) => r1(UMBRELLA.STATION + l)), ratio: r1((UMBRELLA.STATION + UMBRELLA.RIBS[2]) / (UMBRELLA.STATION + UMBRELLA.RIBS[0])), outlines: 1, actuators: umb.parts.fixed.perUnit },
  { name: '伞骨两节', tip: umb.ranges[0].tipRadius, ratio: umb.ranges[0].ratio, outlines: umb.outlines.filter((o) => o.two).length, actuators: umb.parts.tele.perUnit },
  { name: '伞骨三节', tip: umb.ranges[1].tipRadius, ratio: umb.ranges[1].ratio, outlines: umb.outlines.filter((o) => o.three).length, actuators: umb.parts.tele.perUnit },
  { name: '链子', tip: [r1(tipMin), r1(C.TIP_FAR)], ratio: r1(C.TIP_FAR / tipMin), outlines: outlines.filter((o) => o.ok).length, actuators: C.MOTORS.unit },
];

const L = C.loads(C.E_MAX);
// 零件与材料（12-16 作者问材料与结构后加）：一节链节按真的零件估体积与重量，几处零件的余量，电机推多快
const chk = C.partChecks();
const dr = C.drive();
const parts = {
  linkVolume: Math.round(C.linkVolume()),
  mass: C.MATERIALS.map((m) => {
    const x = C.chainMass(m.rho);
    return { key: m.key, zh: m.zh, link: r1(x.link), chain: Math.round(x.chain * 100) / 100, unit: r1(x.unit), room: Math.round(x.room) };
  }),
  play: [0.05, 0.1, 0.2, 0.3].map((c) => ({ clearance: c, deg: Math.round(C.playDeg(c) * 1000) / 1000, droop: r1(C.droop(C.E_MAX, C.playDeg(c))) })),
  checks: { pinSafety: r1(chk.pinSafety), stopPressure: r1(chk.stopPressure), pinBearing: r1(chk.pinBearing), rollerSafety: r1(chk.rollerSafety) },
  drive: { force: r1(dr.force), speed: Math.round(dr.speed), free: Math.round(dr.free), stall: r1(dr.stall), retract: r1(C.E_MAX / dr.speed), extend: r1(C.E_MAX / dr.free) },
  perM2: r1(C.chainMass(1.36).room / (6.64 * 6.64)),
};
// 里面那一层：收得回去的托架（12-16 作者提议后加）
const bl = C.bracketLoads();
const bLimit = C.TIP_FAR / C.BRACKET_TIP_MIN;
const bracket = {
  holdIn: r1(C.BRACKET.HOLD_IN),
  holdOut: r1(C.BRACKET.HOLD_OUT),
  tip: r1(C.BRACKET.TIP),
  out: r1(C.BRACKET.TIP - C.R_OUT),
  depth: C.BRACKET.DEPTH,
  guideR: r1(C.GUIDE_IN_R),
  columnBottom: C.COLUMN_BOTTOM,
  loads: { down: Math.round(bl.down), up: Math.round(bl.up), oldTop: Math.round(L.top), oldBottom: Math.round(L.bottom) },
  tipMin: r1(C.BRACKET_TIP_MIN),
  ratio: r1(bLimit),
  outlines: outlines.filter((o) => o.ratio <= bLimit + 1e-9).length,
  stowed: Object.fromEntries(Object.entries(C.bracketStages(false)).map(([k, v]) => [k, v.map(r1)])),
  deployed: Object.fromEntries(Object.entries(C.bracketStages(true)).map(([k, v]) => [k, v.map(r1)])),
  shoulder: { before: r1(C.shoulderClearance(C.COLLAR)), after: r1(C.shoulderClearance(C.R_OUT)) },
  motors: C.BRACKET_MOTORS,
};
const out = {
  note: '链子做法的核对（方案，没有样件）。单位毫米、牛顿。力是一只 5 kg 的猫（49 N）站在最远的外端时的静力平衡估算；链节间隙是估的。',
  link: { H: CHAIN.H, P: CHAIN.P, wIn: r1(C.W_IN), wOut: r1(C.W_OUT), bendDeg: CHAIN.BEND, links: C.LINKS, chainLength: C.LINKS * CHAIN.P },
  trunk: { coreR: CHAIN.CORE_R, rIn: C.R_IN, rOut: C.R_OUT, bendR: r1(C.BEND_R), xBend: r1(C.X_BEND), xExit: r1(C.X_EXIT), collar: r1(C.COLLAR) },
  reach: { eMax: C.E_MAX, tipFar: r1(C.TIP_FAR), tipMin: r1(tipMin), ratio: r1(C.TIP_FAR / tipMin) },
  stow: { tailAtRetract: r1(C.tailHeight(0)), tailAtMax: r1(C.tailHeight(C.E_MAX)), bundle: r1(C.STOW_HEIGHT) },
  pass: { halfPitch: CHAIN.HALF_PITCH, body: CHAIN.BODY, collar: r1(C.COLLAR), clearance: r1(C.passClearance()) },
  loads: { moment: r1(L.moment), topRoller: Math.round(L.top), bottomRoller: Math.round(L.bottom), pin: Math.round(L.pin), droop: r1(C.droop(C.E_MAX)), droopHalf: r1(C.droop(220)), playDeg: CHAIN.PLAY_DEG },
  gaps: { at349: r1(C.bandGap(349)), at488: r1(C.bandGap(488)), atFar: r1(C.bandGap(C.TIP_FAR)) },
  midline: Array.from({ length: CHAIN.COUNT }, (_, i) => C.midlineTip(i, 0)).filter((t) => t <= C.TIP_FAR).map(r1),
  outlines,
  gapForms: gaps,
  twoLayer,
  speed,
  rows,
  motors: C.MOTORS,
  parts,
  bracket,
};
writeFileSync(join(OUT, 'chain-check.json'), JSON.stringify(out, null, 2) + '\n');

console.log('链节', out.link);
console.log('芯外那一圈', out.trunk);
console.log('伸出', out.reach, '收起', out.stow);
console.log('两台中间走人', out.pass);
console.log('受力（猫站最远外端）', out.loads);
console.log('带与带之间', out.gaps, '接到旁边那台够得着的带', out.midline.length);
console.log('轮廓', outlines.filter((o) => o.ok).length, '/ 13', outlines.filter((o) => !o.ok).map((o) => o.zh));
console.log('两层', twoLayer, '速度（mm/s，照 2-15 时长）', speed);
console.log('零件与材料', JSON.stringify(parts, null, 1));
console.log('托架', JSON.stringify(bracket, null, 1));
console.table(rows.map((r) => ({ 做法: r.name, 外缘离中心: r.tip.join('–'), 最远比最近: r.ratio, 十三种轮廓: r.outlines, 每台每层要控制的件: r.actuators })));
