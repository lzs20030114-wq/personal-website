// 项目二 · 感知层：从四幅画面上的点到「谁在哪」这一段算得对不对（2026-12-11，作者「如何能通过 4 张图像来算出人的具体位置
// 的这个算法，确认一下我们是否做完」）。
// Lab 2-17 的求位置是按「这条视线属于谁」已知来算的。这里换成一个真实系统手里有的东西：每台摄像头各自一张人形的清单，
// 每个人形是一组带关节名的画面点（带 5 像素的检测误差、被挡住的关节没有），不带「是谁」。
// 然后只用这些画面点和摄像头的标定：画面点 → 视线 → 配对（src/lib/space/sense-match.ts）→ 逐个关节求最近点，和仿真的真实位置对照。
// 场景与 read-accuracy.mjs 相同：标准房间、6 人 4 猫、访客节奏取研究那一套；每 0.5 s 记一次，前 20 s 不记。
// 仍然当成已知的：标定（摄像头的位置朝向没有误差）、检测（看得见的关节都检得出，同一幅画面里的点已经分好属于哪个人形）。
//
// 用法：node scripts/cohabit-sense/match-accuracy.mjs [out.json] [seconds=600] [seeds=4]
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [OUT = resolve(root, '项目二_感知层/match-accuracy.json'), SECS = '600', SEEDS = '4'] = process.argv.slice(2);
const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
try {
  const m = await server.ssrLoadModule('/src/lib/space/cohabit.ts');
  const O = await server.ssrLoadModule('/src/lib/space/sense-observer.ts');
  const M = await server.ssrLoadModule('/src/lib/space/sense-match.ts');
  const LAYOUTS = ['diagonal2', 'corners4', 'all8'];
  const GATES = [0.06, 0.08, 0.12, 0.16, 0.24];
  const rngOf = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const q = (a, f) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * f))]; };
  const blank = () => ({ n: 0, det0: 0, det1: 0, det2: 0, ok: 0, split: 0, mixed: 0, solved: 0, errMatch: [], errTruth: [], pos: [] });
  const acc = Object.fromEntries(LAYOUTS.map((l) => [l, { person: blank(), cat: blank(), ghosts: 0, samples: 0 }]));
  const gateAcc = Object.fromEntries(GATES.map((g) => [g, { person: [0, 0, 0, 0], cat: [0, 0, 0, 0] }])); // [两台以上, 全对, 拆开, 混了]
  const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const anchorOf = (kind, pts, ok) => {
    // 位置取哪一处：人取两胯的中点，胯没解出来退到颈、头；猫取背，退到头
    if (kind === 'person') { if (ok(9) && ok(12)) return [9, 12]; if (ok(2)) return [2]; if (ok(0)) return [0]; return null; }
    return ok(2) ? [2] : ok(0) ? [0] : null;
  };
  const DT = 1 / 20;
  for (let seed = 101; seed < 101 + Number(SEEDS); seed++) {
    const sim = new m.CohabitSim({ trigger: 'posture', grid: m.COHABIT.SEATS.GRID, unit: 'square', cover: 'room', space: 'live', seed, opening: false, auto: true, faces: true, social: true, catFloor: true, cat: { ...m.COHABIT.CAT_MT, ...m.COHABIT.CAT_LEVELS.mid }, goal: true, guide: { target: 'meet' }, pace: m.PACE_STUDY });
    m.populateCohabit(sim, 6, 0);
    m.scatterCats(sim, 4, seed);
    const obs = LAYOUTS.map((l, i) => new O.SenseObserver(sim.layout.roomM, l, seed * 100 + i, 'rgb'));
    const rnd = rngOf(seed * 7919);
    const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, rnd()))) * Math.cos(2 * Math.PI * rnd());
    let next = 20;
    for (let t = 0; t < Number(SECS); t += DT) {
      sim.step(DT);
      for (const o of obs) o.update(sim, DT);
      if (t < next) continue;
      next += 0.5;
      LAYOUTS.forEach((layout, li) => {
        const o = obs[li];
        const A = acc[layout];
        A.samples++;
        // 每台摄像头各自的人形清单（仿真里代替检测网络的那一步）
        let dets = [];
        let owner = [];
        o.cams.forEach((cam, ci) => {
          const [su, sv] = M.pixelSd(cam);
          o.bodies.forEach((b, bi) => {
            const d = M.projectBody(cam, ci, b.kind, b.truth, (k) => (b.seen.by[k] ?? []).includes(ci), () => [gauss() * su, gauss() * sv]);
            if (d) { dets.push(d); owner.push(bi); }
          });
        });
        // 打乱先后：配对不许用到「第几个是谁」
        const order = dets.map((_, i) => i);
        for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
        dets = order.map((i) => dets[i]);
        owner = order.map((i) => owner[i]);
        const judge = (groups) => o.bodies.map((b, bi) => {
          const mine = owner.map((w, i) => (w === bi ? i : -1)).filter((i) => i >= 0);
          if (mine.length < 2) return { n: mine.length, status: null, best: null };
          const gs = groups.filter((g) => g.some((i) => owner[i] === bi));
          const mixed = gs.some((g) => g.some((i) => owner[i] !== bi));
          const pure = gs.filter((g) => g.every((i) => owner[i] === bi) && g.length >= 2).sort((x, y) => y.length - x.length);
          return { n: mine.length, mine, status: mixed ? 'mixed' : gs.length > 1 ? 'split' : 'ok', best: pure[0] ?? null };
        });
        const groups = M.matchViews(o.cams, dets);
        A.ghosts += groups.filter((g) => new Set(g.map((i) => owner[i])).size > 1).length;
        judge(groups).forEach((r, bi) => {
          const b = o.bodies[bi];
          const S = A[b.kind];
          S.n++;
          if (r.n === 0) { S.det0++; return; }
          if (r.n === 1) { S.det1++; return; }
          S.det2++;
          S[r.status]++;
          const truthSolve = M.solveGroup(o.cams, dets, r.mine);
          truthSolve.pts.forEach((p, k) => { if (p) S.errTruth.push(d3(p, b.truth[k])); });
          if (!r.best) return;
          S.solved++;
          const s = M.solveGroup(o.cams, dets, r.best);
          s.pts.forEach((p, k) => { if (p) S.errMatch.push(d3(p, b.truth[k])); });
          const ks = anchorOf(b.kind, s.pts, (k) => !!s.pts[k]);
          if (ks) {
            const e = ks.reduce((a, k) => ({ x: a.x + s.pts[k].x / ks.length, y: a.y + s.pts[k].y / ks.length }), { x: 0, y: 0 });
            const w = ks.reduce((a, k) => ({ x: a.x + b.truth[k].x / ks.length, y: a.y + b.truth[k].y / ks.length }), { x: 0, y: 0 });
            S.pos.push(Math.hypot(e.x - w.x, e.y - w.y));
          }
        });
        if (layout === 'corners4')
          for (const g of GATES) {
            const rs = judge(M.matchViews(o.cams, dets, g));
            rs.forEach((r, bi) => {
              if (r.n < 2) return;
              const G = gateAcc[g][o.bodies[bi].kind];
              G[0]++;
              G[r.status === 'ok' ? 1 : r.status === 'split' ? 2 : 3]++;
            });
          }
      });
    }
    console.error(`种子 ${seed} 跑完`);
  }
  const pc = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : '—');
  const cm = (v) => (v === null ? '—' : `${(v * 100).toFixed(1)}`);
  const NAME = { diagonal2: '对角两台', corners4: '四个上角', all8: '四角 + 墙中点' };
  const out = { secs: Number(SECS), seeds: Number(SEEDS), gate: M.MATCH.gate, px: M.MATCH.px, layouts: {}, gates: {} };
  console.log(`\n## 从画面上的点到位置（${SEEDS} 场 × ${SECS} s，6 人 4 猫，检测误差 ${M.MATCH.px} 像素，归组的门槛 ${M.MATCH.gate} m）\n`);
  console.log('| 布置 | 谁 | 两台以上检出 | 只有一台 | 没有检出 | 配对全对 | 拆成两组 | 混进别人 | 关节差 中位 / 九成 cm | 身份已知时的关节差 中位 cm | 位置差 中位 / 九成 cm |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|');
  for (const l of LAYOUTS) {
    out.layouts[l] = {};
    for (const kind of ['person', 'cat']) {
      const S = acc[l][kind];
      const row = { n: S.n, det2: S.det2 / S.n, det1: S.det1 / S.n, det0: S.det0 / S.n, ok: S.ok / S.det2, split: S.split / S.det2, mixed: S.mixed / S.det2, solved: S.solved / S.det2, errMatch: [q(S.errMatch, 0.5), q(S.errMatch, 0.9)], errTruth: q(S.errTruth, 0.5), pos: [q(S.pos, 0.5), q(S.pos, 0.9)] };
      out.layouts[l][kind] = row;
      console.log(`| ${NAME[l]} | ${kind === 'person' ? '人' : '猫'} | ${pc(S.det2, S.n)} | ${pc(S.det1, S.n)} | ${pc(S.det0, S.n)} | ${pc(S.ok, S.det2)} | ${pc(S.split, S.det2)} | ${pc(S.mixed, S.det2)} | ${cm(row.errMatch[0])} / ${cm(row.errMatch[1])} | ${cm(row.errTruth)} | ${cm(row.pos[0])} / ${cm(row.pos[1])} |`);
    }
    out.layouts[l].ghostsPerSample = acc[l].ghosts / acc[l].samples;
  }
  console.log('\n「配对全对 / 拆成两组 / 混进别人」的分母是两台以上检出的那些。关节差只算配对后解得出的关节。\n');
  console.log('### 归组的门槛取多少（四个上角）\n');
  console.log('| 门槛 m | 人：全对 / 拆开 / 混了 | 猫：全对 / 拆开 / 混了 |');
  console.log('|---|---|---|');
  for (const g of GATES) {
    const P = gateAcc[g].person, C = gateAcc[g].cat;
    out.gates[g] = { person: { ok: P[1] / P[0], split: P[2] / P[0], mixed: P[3] / P[0] }, cat: { ok: C[1] / C[0], split: C[2] / C[0], mixed: C[3] / C[0] } };
    console.log(`| ${g} | ${pc(P[1], P[0])} / ${pc(P[2], P[0])} / ${pc(P[3], P[0])} | ${pc(C[1], C[0])} / ${pc(C[2], C[0])} / ${pc(C[3], C[0])} |`);
  }
  writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
  console.log(`\n已写 ${OUT}`);
} finally {
  await server.close();
}
