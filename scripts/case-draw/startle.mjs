// 项目一「敲击以后臂的动作」：同一次敲击，三种性格各跑一遍（components/site/case/figs/StartleStrobe.tsx 用）。
//   node scripts/case-draw/startle.mjs
// 写出 src/lib/site/figs/startle.json（脊线、横向位移、每 0.1 秒一次的轮廓）与 public/work/reincarnation-machine/draw/startle-body.svg（机身前段的俯视线稿）。
// 整条链与 Lab 1-6 相同：行为引擎 → 三根肌腱 → 臂的求解器，60 Hz。
// 条件：人在机器右侧 90°、中档距离，站 30 秒等动作停下来，再敲一次（强度取台架上「敲」的那一档）。
// 机身的转向、自发动作关掉，只看臂。振动传感器不给方向，引擎按测到的人的方位决定臂往哪边收。
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drawLines, pathOf } from './lines.mjs';
import { close, load, machineParts, mods, root } from './machine-parts.mjs';

const { ARM, T3 } = mods;
const { BehaviorEngine } = await load('/src/lib/linkage/behavior/engine.ts');
const { PERSONA_KEYS } = await load('/src/lib/linkage/behavior/persona.ts');
const { tendonContractions, BENCH_INPUT } = await load('/src/lib/linkage/machine-behavior.ts');
const { CriticallyDamped } = await load('/src/lib/linkage/motion.ts');
const { armShape, pathD } = await load('/src/lib/site/figs/startle-arm.ts');

const HZ = 60, SEED = 35, PRE = 30, SOLVE = 8, END = 8;

/** 一种性格：返回每一步的脊线（臂根固定点 + 七节中心，世界毫米）与事件 */
function run(type) {
  const e = new BehaviorEngine({ seed: SEED, order: [type, ...PERSONA_KEYS.filter((k) => k !== type)], loop: false, lifeRate: 1 });
  const arm = T3.createTentacle3();
  const muscles = [0, 1, 2].map(() => new CriticallyDamped(5));
  const st = e.state;
  const hold = () => { st.nextSpont = st.nextOrient = 1e9; st.yaw.x = st.yaw.v = st.yawGoal = st.yawTarget = 0; };
  const step = (solve) => {
    e.tick();
    const ev = e.drain();
    hold();
    if (!solve) return ev;
    const c = tendonContractions(e.targets().arm, { deep: true });
    muscles.forEach((m, k) => { m.target = c[k]; if (m.update(1 / HZ)) T3.applyContraction3(arm.solver, arm.tendons[k], m.value); });
    arm.solver.step(1 / HZ, T3.TENTACLE3D.sweeps);
    return ev;
  };
  e.skip();
  e.tick();
  e.drain();
  hold();
  e.push({ kind: 'PRESENCE', band: 'mid', bearing: -Math.PI / 2 });
  for (let i = 0; i < PRE * HZ; i++) step(i >= (PRE - SOLVE) * HZ);
  const n = arm.solver.nodes;
  const spine = () => [n[T3.ROOTB3()], ...Array.from({ length: T3.TIP3 + 1 }, (_, i) => n[T3.SPINE3(i)])].map((p) => { const q = ARM.armPoint(p); return [q.x, q.y, q.z]; });
  const frames = [spine()], events = [];
  e.push({ kind: 'KNOCK', intensity: BENCH_INPUT.knock });
  for (let i = 0; i < END * HZ; i++) {
    for (const r of step(true)) events.push(`${(i / HZ).toFixed(2)} ${r.ev}`);
    frames.push(spine());
  }
  return { frames, events };
}

const C = run('C'), A = run('A'), B = run('B');
/** 梢端离敲击那一侧的横向位移：正 = 远离敲击 */
const away = (r) => r.frames.map((f) => r.frames[0][7][1] - f[7][1]);
const up = (r) => r.frames.map((f) => f[7][2] - r.frames[0][7][2]);
for (const [k, r] of Object.entries({ C, A, B })) {
  const a = away(r), z = up(r), pk = a.indexOf(Math.max(...a)), hi = z.indexOf(Math.max(...z));
  console.log(k, r.events.join(' | '), `\n  横向最远 ${a[pk].toFixed(0)} mm @ ${(pk / HZ).toFixed(2)} s，最小 ${Math.min(...a).toFixed(0)}；抬高最多 ${z[hi].toFixed(0)} mm @ ${(hi / HZ).toFixed(2)} s，最低 ${Math.min(...z).toFixed(0)}`);
}

// 每 0.1 秒一次，收到最远为止；前 0.2 秒臂还没动，只画一次
const shots = [0, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2].map((t) => {
  const f = C.frames[Math.round(t * HZ)], s = armShape(f);
  return { t, rod: pathD(s.rod), cells: s.cells.map((c) => pathD(c, true)).join('') };
});
const r1 = (v) => Math.round(v * 10);
const pick = [...Array.from({ length: 46 }, (_, i) => i * 2), ...Array.from({ length: (END - 1.5) * 10 }, (_, i) => 96 + i * 6)];
const json = {
  seed: SEED,
  end: END,
  /** 敲击时梢端的图面坐标（毫米） */
  tip: [-C.frames[0][7][0], C.frames[0][7][1]].map((v) => r1(v) / 10),
  root: C.frames[0][0].map((v) => r1(v) / 10),
  shots,
  /** 横向位移，每 0.05 秒一个，0.1 毫米 */
  away: Object.fromEntries(Object.entries({ C, A, B }).map(([k, r]) => [k, away(r).filter((_, i) => i % 3 === 0).map(r1)])),
  /** 播放用的脊线：哪几步、七个点的 x y z（0.1 毫米） */
  at: pick,
  spine: pick.map((i) => C.frames[i].slice(1).flat().map(r1)),
};
writeFileSync(join(root, 'src/lib/site/figs/startle.json'), JSON.stringify(json).replace(/,"(\w+)":/g, ',\n"$1":').replace(/\],\[/g, '],\n[') + '\n');

// 机身前段：俯视，机器朝右，不画曲柄（实物 8 月改成了齿条）和臂；往后渐隐
const V = { x0: 40, x1: 260, y0: -200, y1: 200 };
const parts = machineParts(0).filter((p) => p.kind !== 'drive' && p.kind !== 'arm');
await close();
const view = drawLines(parts, { right: [-1, 0, 0], up: [0, -1, 0] }, { minLen: 2.4, minInner: 9, tol: 0.22 });
const clip = (l) => {
  const out = [];
  let cur = [];
  l.pts.forEach((p, i) => {
    const q = l.pts[i - 1];
    if (q && q[0] < V.x0 !== p[0] < V.x0) {
      const t = (V.x0 - q[0]) / (p[0] - q[0]), m = [V.x0, q[1] + (p[1] - q[1]) * t];
      cur.push(m);
      if (p[0] < V.x0) { out.push(cur); cur = []; }
    }
    if (p[0] >= V.x0) cur.push(p);
  });
  if (cur.length > 1) out.push(cur);
  return out.filter((c) => c.length > 1).map((pts) => ({ ...l, pts }));
};
const lines = view.lines.flatMap(clip);
const CSS = 'path{fill:none;stroke:#f0f1e1;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}.o{stroke-width:1;stroke-opacity:.5}.s{stroke-width:.7;stroke-opacity:.34}.f{stroke-width:.5;stroke-opacity:.2}';
const g = [['in', 'f'], ['out', 's'], ['sil', 'o']].map(([c, k]) => `<path class="${k}" d="${pathOf(lines.filter((l) => l.cls === c), 0, 0, 1)}"/>`).join('');
const w = V.x1 - V.x0, h = V.y1 - V.y0;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${V.x0} ${V.y0} ${w} ${h}" width="${w}" height="${h}"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${V.x0}" y1="0" x2="${V.x0 + 80}" y2="0"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="m" maskUnits="userSpaceOnUse" x="${V.x0}" y="${V.y0}" width="${w}" height="${h}"><rect x="${V.x0}" y="${V.y0}" width="${w}" height="${h}" fill="url(#g)"/></mask></defs><style>${CSS}</style><g mask="url(#m)">${g}</g></svg>\n`;
const dir = join(root, 'public/work/reincarnation-machine/draw');
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'startle-body.svg'), svg);
console.log('body', (svg.length / 1024).toFixed(1), 'KB', view.box.map((v) => v.toFixed(0)).join(' '), 'json', (JSON.stringify(json).length / 1024).toFixed(1), 'KB');
