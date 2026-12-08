// **键的受力方向与多余程度**（2026-12-08，课后记录 2-A1：老师「靠每颗键各自受控太理想化」）
//
//   npx vite-node scripts/skin-keys/key-load-probe.mjs [out.json]
//
// 问的是：Lab 2-15 那只方台成形以后，每颗键是在把两点往一起拉（受拉，可以换成一根定长的绳），
// 还是在把两点撑开（受压，要一截硬的撑）；以及一条带上的键少掉一些，形还在不在。
// 做法（引擎、键谱一个数不改，只在成形后的副本上做）：
//   ① 三档（面 / 边 / 角）各跑完正向协议 1500 步；
//   ② 逐颗：复制一份、只松这一颗、不开拉链再松弛 RELAX 步，量这一对点的距离比键长多了还是少了；
//   ③ 成组：只留一部分键，再松弛，量自由段节点离原来的终态挪了多远、台面外端掉了多少。
// 读的时候要知道：引擎是二维剖面，台上没有放重物；键锁上以后引擎还附带把这一段布拉直、找平
// （「键生成刚度」），少了键这些也跟着少，所以 ③ 的数是「在引擎自己的模型里」的结果，不是受力计算。
import { writeFileSync } from 'node:fs';
import { createSkinUnit } from '../../src/lib/space/skin-unit.ts';
import { UNIT_TIERS, UNIT_SHAPE } from '../../src/lib/space/cohabit-solid.ts';

const OUT = process.argv[2];
const PX = 100; // 引擎单位 → px
const MM = 65 / UNIT_SHAPE.h; // 台厚 UNIT_SHAPE.h px = 6.5 cm ⇒ 1 px = 这么多毫米（8×8 铺满的那一间）
const RELAX = Number(process.env.RELAX ?? 600);
const NAMES = ['面', '边', '角'];

const keyOf = (b) => b[0] * 1024 + b[1];
/** 在副本上松开满足 pred 的键（与引擎 releaseUpTo 同一套清理） */
function drop(f, pred) {
  for (let b = f.locked.length - 1; b >= 0; b--) {
    const bond = f.locked[b];
    if (!pred(bond)) continue;
    f.locked.splice(b, 1);
    f.lockR.splice(b, 1);
    f.lockedSet.delete(keyOf(bond));
    const ct = f.bondChain.get(keyOf(bond));
    if (ct) {
      const arr = f.chainLocked[ct[0]];
      const p = arr.indexOf(ct[1]);
      if (p >= 0) arr.splice(p, 1);
    }
  }
}
const settle = (f) => {
  for (let k = 0; k < RELAX; k++) f.relax(5000 + k, 0, true, false);
};
const dist = (s, i, j) => Math.hypot(s.px[j] - s.px[i], s.py[j] - s.py[i]);
const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

const report = [];
for (let t = 0; t < UNIT_TIERS.length; t++) {
  const def = UNIT_TIERS[t];
  const u = createSkinUnit(def.spec, def.opts);
  while (!u.done) u.advance();
  // 协议跑完后再静置同样的步数，作比较的基准（否则把「还没完全停稳」算到松键头上）
  const base = u.fork();
  settle(base);
  const keys = base.locked.map((b) => [...b]).sort((a, b) => b[1] - b[0] - (a[1] - a[0]));
  const lo = Math.min(...keys.map((b) => b[0]));
  const hi = Math.max(...keys.map((b) => b[1]));
  // 台面外端 = 结构里离芯最远的那个节点
  let tip = lo;
  for (let i = lo; i <= hi; i++) if (base.px[i] > base.px[tip]) tip = i;

  // ② 逐颗松开
  const single = keys.map((b) => {
    const f = base.fork();
    drop(f, (x) => keyOf(x) === keyOf(b));
    settle(f);
    const d = (dist(f, b[0], b[1]) - b[2]) * PX;
    return { span: b[1] - b[0], len: round(b[2] * PX, 1), dPx: round(d), dMm: round(d * MM, 1), reads: d > 0.3 ? '受拉' : d < -0.3 ? '受压' : '不受力' };
  });

  // ③ 成组
  const move = (f) => {
    let max = 0;
    for (let i = lo; i <= hi; i++) max = Math.max(max, Math.hypot(f.px[i] - base.px[i], f.py[i] - base.py[i]) * PX);
    // 引擎的 y 朝上为正（重力为负），台面外端掉下去 = y 变小
    const sag = (base.py[tip] - f.py[tip]) * PX;
    const reach = (f.px[tip] - base.px[tip]) * PX;
    return { movePx: round(max, 1), moveMm: round(max * MM), tipDropMm: round(sag * MM), tipReachMm: round(reach * MM) };
  };
  const n = keys.length;
  const groups = [
    ['全部留着（基准）', () => true],
    ['只留最外一颗', (i) => i === 0],
    ['只留最外与最里两颗', (i) => i === 0 || i === n - 1],
    ['留最外、中间、最里三颗', (i) => i === 0 || i === n - 1 || i === Math.floor(n / 2)],
    ['隔一颗留一颗', (i) => i % 2 === 0],
    ['松开最外一颗', (i) => i !== 0],
    ['全部松开', () => false],
  ].map(([name, keep]) => {
    const kept = new Set(keys.filter((_, i) => keep(i)).map(keyOf));
    const f = base.fork();
    drop(f, (x) => !kept.has(keyOf(x)));
    settle(f);
    return { name, kept: kept.size, ...move(f) };
  });

  report.push({ tier: NAMES[t] ?? def.key, keys: n, tipNode: tip, tipReachMm: round(base.px[tip] * PX * MM), single, groups });
}

for (const r of report) {
  console.log(`\n── ${r.tier}档 · ${r.keys} 颗键 · 台面外端离芯 ${r.tipReachMm} mm ──`);
  console.log('逐颗松开（跨度 节 / 键长 px / 松开后这对点的距离比键长 多+ 少−）');
  for (const s of r.single) console.log(`  跨 ${String(s.span).padStart(3)}  键长 ${String(s.len).padStart(5)}  ${s.dPx > 0 ? '+' : ''}${s.dPx} px（${s.dMm} mm）  ${s.reads}`);
  console.log('成组（留几颗 / 节点最多挪动 / 台面外端下掉 / 外端往外）');
  for (const g of r.groups) console.log(`  ${g.name.padEnd(12, '　')} 留 ${String(g.kept).padStart(2)}  挪 ${String(g.moveMm).padStart(5)} mm  掉 ${String(g.tipDropMm).padStart(5)} mm  伸 ${String(g.tipReachMm).padStart(5)} mm`);
}
if (OUT) {
  writeFileSync(OUT, JSON.stringify({ note: '引擎内的检查：二维剖面、台上不放重物。1 px = ' + round(MM, 3) + ' mm（8×8 铺满）。', relaxSteps: RELAX, report }, null, 1));
  console.log(`\n写出 ${OUT}`);
}
