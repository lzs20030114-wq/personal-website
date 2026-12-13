// 项目二 · 规则图加四台摄像头的画面：一条规则的样张（2026-12-13，课后清单 2-B2；老师 12-08：交互的输入端是房顶四个角的
// 四个摄像头，特写里要讲出这一段，做到一一对应）。
// 取规则文档 §4 的 ③（访客落座后的引导：人坐着，猫还没到座位前方那台，单元为猫落下通向座位的下一台），在标准场景里找一个
// 这条规则正在起作用的时刻，同一刻画四段：四台摄像头各自的画面 → 用画面解出的位置与状态 → 对上哪条规则 → 哪一台落下。
// 场景、摄像头、投影、遮挡、解算、规则的读法全部取站上同一份（standardSceneSim · cohabit-sense · sense-view ·
// sense-observer · sense-solve · cohabit-reasons），与 principle-draft.mjs 同一套；平面、画面、画面里的身体的画法在
// draw-kit.mjs，人和猫的图标取决定性瞬间的 draw.mjs（glyph）。
// 画法照出图原则：只画平面的图（摄像头画面本身、平面、展开的剖面），黑白为主，项目二的紫只给落下的那一台。
//
// 用法：node scripts/cohabit-sense/rule-camera-sample.mjs [输出目录=项目二_感知层] [种子=11] [秒=自动找]
//   出 rule-camera-sample.svg / .png（四段从左到右）与 rule-camera-sample-b.svg / .png（备选：四个画面一条在上，下面三格）。
//   不给秒时从第 20 s 到第 600 s 逐帧找：猫在一台上、路线至少三台、下一台刚开始落（落下程度 0.05–0.6）、人和猫都被两台以上
//   看见并读对，按看见它们的摄像头台数打分取最高的那一帧；给了秒就取那一刻（仍要满足这些，否则报错）。
//   访客节奏用 Lab 2-17 与 principle-draft.mjs 那一套（PACE_STUDY）。运行时打印一行这一刻的数（说明文档里的数取自这一行）。
// 说明：reports/规则图加摄像头画面_样张说明.md。
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACC, FAINT, FONT, INK, MONO, MUTE, PAPER, arrowHead, esc, f1, makeKit, openSpace, svgToPng } from './draw-kit.mjs';
import { makeDraw } from '../moments/draw.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [OUT = join(root, '项目二_感知层'), SEED = '11', AT = ''] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });

const { server, m, solid, S, V, O, SV, R } = await openSpace(root);
try {
  const seed = Number(SEED);
  const dt = 1 / 30;
  const fresh = () => {
    const sim = solid.standardSceneSim('live', seed, m.PACE_STUDY);
    return { sim, obs: new O.SenseObserver(sim.layout.roomM, 'corners4', seed) };
  };
  const camsOf = (b, kps) => [...new Set(kps.flatMap((k) => b.seen.by[k] ?? []))].sort();
  const HIP = [9, 12];
  const hipOf = (b, pts = b.est) => ({ x: (pts[9].x + pts[12].x) / 2, y: (pts[9].y + pts[12].y) / 2, z: (pts[9].z + pts[12].z) / 2 });

  /** 这一刻 ③ 在起作用、读得出来的那一组（人 · 猫 · 路线），读不出来返回 null */
  const probe = (sim, obs) => {
    const hits = R.ruleReadout(sim).filter((h) => h.row === 'seatFar');
    let best = null;
    for (const h of hits) {
      const pid = h.people[0];
      const cid = h.cats[0];
      const g = sim.guides.find((k) => k.kind === 'sit' && k.person === pid && k.cat === cid);
      const cat = sim.cats.find((c) => c.id === cid);
      const per = sim.people.find((p) => p.id === pid);
      if (!g || !cat || !per || !cat.unit || cat.transfer || per.seat === null) continue;
      if (g.path.length < 3 || g.path[0] !== cat.unit.i) continue;
      const step = g.path[1];
      const deg = sim.act.degree[step];
      if (!(deg > 0.05 && deg < 0.6)) continue;
      const pb = obs.bodies.find((b) => b.kind === 'person' && b.id === pid);
      const cb = obs.bodies.find((b) => b.kind === 'cat' && b.id === cid);
      if (!pb || !cb) continue;
      if (pb.read.posture !== 'sit' || cb.read.place !== 'unit') continue;
      if (!HIP.every((k) => pb.fix[k] === 'tri') || cb.fix[2] !== 'tri') continue;
      const pc = camsOf(pb, [0, 2, 9, 12]);
      const cc = camsOf(cb, [0, 1, 2, 3]);
      const all = new Set([...pc, ...cc]);
      const score = all.size * 2 + Math.min(pc.length, 3) + Math.min(cc.length, 3) + (deg > 0.12 && deg < 0.45 ? 2 : 0) + (g.path.length <= 5 ? 1 : 0);
      if (!best || score > best.score) best = { score, pid, cid, path: [...g.path], step, deg };
    }
    return best;
  };

  // ── 挑一刻：逐帧走，记下第几帧 ──
  let pick = null;
  let scan = null;
  {
    const { sim, obs } = (scan = fresh());
    const want = AT ? Number(AT) : null;
    const last = want ?? 600;
    for (let f = 1; f * dt <= last + dt / 2; f++) {
      sim.step(dt);
      obs.update(sim, dt);
      if (want !== null ? Math.abs(sim.t - want) > dt / 2 : sim.t < 20) continue;
      const p = probe(sim, obs);
      if (!p) continue;
      if (!pick || p.score > pick.score) pick = { ...p, frame: f, t: sim.t };
      if (want !== null) break;
    }
  }
  if (!pick) throw new Error(AT ? `第 ${AT} s 不是 ③ 在起作用、读得出来的一刻` : '没有找到合适的一刻');
  // 给了秒的那一趟就停在这一帧；自动找的要从头再走到那一帧（同一种子、同一步长，逐帧相同）
  const { sim, obs } = AT ? scan : fresh();
  if (!AT)
    for (let f = 1; f <= pick.frame; f++) {
      sim.step(dt);
      obs.update(sim, dt);
    }
  // ── 这一刻的东西 ──
  const L = sim.layout;
  const half = L.roomM / 2;
  const cams = obs.cams;
  const bodies = obs.bodies;
  const furn = S.furnitureScene(sim);
  const rects = sim.furn?.rects ?? [];
  const G = S.SENSE_GEOM;
  const topOf = (u) => {
    const f = sim.tableBy[u];
    return f >= 0 && rects[f] ? solid.tableTopFor(rects[f]) : solid.TABLE_TOP.stand;
  };
  const deployed = L.units.filter((u) => sim.act.degree[u.i] >= 0.5);
  const per = sim.people.find((p) => p.id === pick.pid);
  const cat = sim.cats.find((c) => c.id === pick.cid);
  const seat = sim.seats[per.seat];
  const seatRect = rects[seat.furn];
  const PB = bodies.find((b) => b.kind === 'person' && b.id === pick.pid);
  const CB = bodies.find((b) => b.kind === 'cat' && b.id === pick.cid);
  const path = pick.path;
  const CU = path[0];
  const SU = path[1];
  const MU = path[path.length - 1];
  const U = (i) => L.units[i];
  const no = (i) => i + 1; // 单元的编号（第 N 台），与站上读数同一个数法

  // 读出：只用画面解出的关键点
  const hip = hipOf(PB);
  const seatEst = sim.seats.reduce((a, s) => (Math.hypot(s.x - hip.x, s.y - hip.y) < Math.hypot(a.x - hip.x, a.y - hip.y) ? s : a));
  const back = CB.est[2];
  const reach = (L.reachMax ?? L.platR) * 1.1;
  const onUnit = deployed.filter((u) => Math.hypot(back.x - u.x, back.y - u.y) <= reach).sort((a, b) => Math.hypot(back.x - a.x, back.y - a.y) - Math.hypot(back.x - b.x, back.y - b.y))[0];
  const pCams = camsOf(PB, [0, 2, 9, 12]);
  const cCams = camsOf(CB, [0, 1, 2, 3]);
  // 落下的那一台成什么形（开始落下那一步就定了）
  const roof = sim.roofed[SU];
  const form =
    roof === 1
      ? { lower: solid.SHELTER.lowerTop, upper: solid.SHELTER.lowerTop + solid.DUAL_RISE, face: sim.roofFace[SU] }
      : roof === 2
        ? { lower: solid.TABLE_TOP.sofaFront, upper: solid.TABLE_TOP.sofaFront + solid.DUAL_RISE, face: sim.roofFace[SU] }
        : { lower: topOf(SU) };
  const seatToCat = Math.hypot(back.x - seat.x, back.y - seat.y);
  const meetToSeat = Math.hypot(U(MU).x - seat.x, U(MU).y - seat.y);
  const facts = {
    seed,
    t: +sim.t.toFixed(3),
    frame: pick.frame,
    person: PB.n,
    cat: CB.n,
    seat: seat.i + 1,
    seatKind: seatRect.kind,
    seatRead: seatEst.i + 1,
    hipZ: +hip.z.toFixed(3),
    sitHip: +SV.SOLVE.sitHip.toFixed(3),
    personRead: PB.read.posture,
    personOk: PB.readOk,
    catRead: CB.read.posture,
    catPlace: CB.read.place,
    catOk: CB.readOk,
    catUnit: no(cat.unit.i),
    catUnitRead: onUnit ? no(onUnit.i) : null,
    backZ: +back.z.toFixed(3),
    path: path.map(no),
    step: no(SU),
    stepDeg: +sim.act.degree[SU].toFixed(3),
    meet: no(MU),
    meetToSeat: +meetToSeat.toFixed(3),
    seatToCat: +seatToCat.toFixed(3),
    form: roof,
    top: form.lower,
    personCams: pCams.map((c) => c + 1),
    catCams: cCams.map((c) => c + 1),
    hipErrCm: +(Math.hypot(hip.x - hipOf(PB, PB.truth).x, hip.y - hipOf(PB, PB.truth).y, hip.z - hipOf(PB, PB.truth).z) * 100).toFixed(1),
    backErrCm: +(Math.hypot(back.x - CB.truth[2].x, back.y - CB.truth[2].y, back.z - CB.truth[2].z) * 100).toFixed(1),
    others: R.ruleReadout(sim).filter((h) => h.row === 'seatFar' || h.row === 'met').map((h) => `${h.row}:人${bodies.find((b) => b.kind === 'person' && b.id === h.people[0])?.n}/猫${bodies.find((b) => b.kind === 'cat' && b.id === h.cats[0])?.n}`),
  };
  console.log(JSON.stringify(facts));
  if (facts.seatRead !== facts.seat || facts.catUnitRead !== facts.catUnit || !facts.personOk || !facts.catOk) console.log('注意：读出与真实对不上，图上照读出的画');

  // ── 画法 ──
  const AR = Math.tan(S.CAM.HFOV / 2) / Math.tan(S.CAM.VFOV / 2);
  const kit = makeKit({ L, cams, furn, deployed, topOf, V, AR });
  const LIGHT = '#b9b2a6'; // 其余的人和猫
  const DOWN = '#efebe3'; // 落着的台的底
  const MD = makeDraw({ INK, MID: MUTE, PALE: FAINT, TONE: DOWN, DIM: LIGHT, PAPER: '#fff', DOWN });
  const PERSON_GLYPH = { sit: 'sit', walk: 'walk', stand: 'stand' };
  const glyphAt = (kind, cx, cy, hgt, fill) => {
    const box = kind === 'cat' ? 24 : 28;
    const k = hgt / box;
    return `<g transform="translate(${f1(cx - 12 * k)} ${f1(cy - (box / 2) * k)}) scale(${k.toFixed(4)})">${MD.glyph(kind, fill, true)}</g>`;
  };
  const text = (x, y, s, o = {}) =>
    `<text x="${f1(x)}" y="${f1(y)}" font-size="${o.size ?? 10.5}" ${o.anchor ? `text-anchor="${o.anchor}"` : ''} fill="${o.col ?? INK}" ${o.mono ? MONO : FONT}${o.halo ? ` stroke="#fff" stroke-width="3" paint-order="stroke" stroke-linejoin="round"` : ''}${o.weight ? ` font-weight="${o.weight}"` : ''}>${o.raw ? s : esc(s)}</text>`;
  /** 单元的编号签：落下的那一台 = 紫底白字，别的 = 白底黑框 */
  const unitTag = (x, y, n, acc) => {
    const w = String(n).length * 6.4 + 8;
    return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="14" fill="${acc ? ACC : '#fff'}" stroke="${acc ? ACC : INK}" stroke-width="0.9"/>` + text(x + w / 2, y + 10.4, String(n), { size: 9.5, anchor: 'middle', mono: true, col: acc ? '#fff' : INK });
  };
  const tagW = (n) => String(n).length * 6.4 + 8;
  const stepCircle = (x, y, n, r = 6.4) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="1"/>` + text(x, y + 3.4, String(n), { size: 9, anchor: 'middle', mono: true });
  const downArrow = (x, y, len, col) => `<line x1="${f1(x)}" y1="${f1(y)}" x2="${f1(x)}" y2="${f1(y + len - 5)}" stroke="${col}" stroke-width="1.3"/>` + arrowHead(x, y + len, Math.PI / 2, col, 7);

  // ── 一台摄像头的画面：这条规则牵涉的人和猫画黑、带检测框和编号，其余的人和猫画淡；落下的那一台画在它要落到的高度（紫虚线）──
  /** 检测框：这台看见的关键点外包一圈；看见的不到 3 个就不画 */
  const detBox = (im, ci, b) => {
    const pts = b.truth.map((p) => im.px(p));
    const vis = pts.filter((q, k) => q.inside && b.seen.by[k].includes(ci));
    if (vis.length < 3) return null;
    return { x1: Math.min(...vis.map((q) => q.x)) - 5, x2: Math.max(...vis.map((q) => q.x)) + 5, y1: Math.min(...vis.map((q) => q.y)) - 5, y2: Math.max(...vis.map((q) => q.y)) + 5 };
  };
  const hitRect = (r, o) => r.x1 < o.x2 && r.x2 > o.x1 && r.y1 < o.y2 && r.y2 > o.y1;
  const camImage = (ci, x, y, w) => {
    const im = kit.image(ci, x, y, w);
    let s = im.s;
    for (const b of bodies) if (b !== PB && b !== CB) s += kit.imageBody(im, ci, b, { col: LIGHT, sw: 0.7, dot: 1.2 });
    // 落下的那一台：台面一圈
    const u = U(SU);
    const corners = (z) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, bb]) => ({ x: u.x + a * L.platR, y: u.y + bb * L.platR, z }));
    const c = corners(form.lower);
    let ring = '';
    for (let k = 0; k < 4; k++) ring += im.seg(c[k], c[(k + 1) % 4], ACC, 1.5, '4 2.5');
    if (form.upper) {
      const cu = corners(form.upper);
      for (let k = 0; k < 4; k++) ring += im.seg(cu[k], cu[(k + 1) % 4], ACC, 1, '3 2.5');
    }
    s += `<g clip-path="url(#${im.id})">${ring}</g>`;
    // 先量出人、猫的检测框与那一圈台面占的地方，编号再挑不压线的位置
    const qs = c.map((p) => im.px(p)).filter((q) => q.inside);
    const ring0 = qs.length ? { x1: Math.min(...qs.map((q) => q.x)) - 2, x2: Math.max(...qs.map((q) => q.x)) + 2, y1: Math.min(...qs.map((q) => q.y)) - 2, y2: Math.max(...qs.map((q) => q.y)) + 2 } : null;
    const boxes = [CB, PB].map((b) => ({ b, r: detBox(im, ci, b) }));
    const busy = [...boxes.filter((o) => o.r).map((o) => o.r), ...(ring0 ? [ring0] : [])];
    const labels = [];
    for (const { b, r } of boxes) {
      s += kit.imageBody(im, ci, b, { col: INK, sw: 1.15, dot: 1.6 });
      if (!r) continue;
      s += `<rect x="${f1(r.x1)}" y="${f1(r.y1)}" width="${f1(r.x2 - r.x1)}" height="${f1(r.y2 - r.y1)}" fill="none" stroke="${INK}" stroke-width="0.7" stroke-dasharray="3 2"/>`;
      // 人的编号先试框上方，猫的先试框下方；压到别的框或那一圈就换一边
      const lab = b.kind === 'person' ? `人 ${b.n}` : `猫 ${b.n}`;
      const lw = 30;
      const spots = [
        [r.x1, r.y1 - 4],
        [r.x1, r.y2 + 12],
        [r.x2 + 4, (r.y1 + r.y2) / 2 + 4],
        [r.x1 - lw - 4, (r.y1 + r.y2) / 2 + 4],
      ];
      if (b.kind === 'cat') spots.unshift(spots.splice(1, 1)[0]);
      const fit = spots
        .map(([lx, ly]) => [Math.max(x + 3, Math.min(x + w - lw - 3, lx)), Math.max(y + 13, Math.min(y + im.h - 4, ly))])
        .find(([lx, ly]) => !busy.some((o) => o !== r && hitRect({ x1: lx, x2: lx + lw, y1: ly - 10, y2: ly + 2 }, o))) ?? [r.x1, r.y1 - 4];
      labels.push(text(fit[0], fit[1], lab, { size: 10.5, halo: true }));
      busy.push({ x1: fit[0], x2: fit[0] + lw, y1: fit[1] - 10, y2: fit[1] + 2 });
    }
    // 落下的那一台的编号签：贴在台面那一圈的外侧，避开人和猫的框
    if (qs.length) {
      const tw = tagW(no(SU));
      const xs = qs.map((q) => q.x);
      const ys = qs.map((q) => q.y);
      const mx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const my = (Math.min(...ys) + Math.max(...ys)) / 2;
      const cands = [
        [Math.min(...xs) - tw - 4, my - 7],
        [Math.max(...xs) + 4, my - 7],
        [mx - tw / 2, Math.min(...ys) - 18],
        [mx - tw / 2, Math.max(...ys) + 4],
      ].map(([tx, ty]) => [Math.max(x + 3, Math.min(x + w - tw - 3, tx)), Math.max(y + 3, Math.min(y + im.h - 17, ty))]);
      const ok = cands.find(([tx, ty]) => !busy.some((o) => o !== ring0 && hitRect({ x1: tx, x2: tx + tw, y1: ty, y2: ty + 14 }, o))) ?? cands[0];
      s += unitTag(ok[0], ok[1], no(SU), true);
    }
    s += labels.join('') + im.frame + kit.camTag(x + 5, y + 5, ci);
    return { s, h: im.h };
  };

  // ── 整间房的平面：位置都取画面解出来的 ──
  const posOf = (b) => (b.kind === 'person' ? (HIP.every((k) => b.fix[k] !== 'none') ? hipOf(b) : b.est[2]) : b.est[2]);
  const furnOutline = (pl, r, col, sw) => {
    let pts;
    if (r.tilted) {
      const [fx, fy] = r.face;
      const tx = -fy;
      const ty = fx;
      pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, bb]) => [r.cx + a * r.hu * tx + bb * r.hv * fx, r.cy + a * r.hu * ty + bb * r.hv * fy]);
    } else pts = [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]];
    return `<polygon points="${pts.map(([px, py]) => `${f1(pl.X(px))},${f1(pl.Y(py))}`).join(' ')}" fill="none" stroke="${col}" stroke-width="${sw}"/>`;
  };
  const unitBox = (pl, i, attrs) => {
    const u = U(i);
    return `<rect x="${f1(pl.X(u.x - L.platR))}" y="${f1(pl.Y(u.y - L.platR))}" width="${f1(2 * L.platR * pl.sc)}" height="${f1(2 * L.platR * pl.sc)}" ${attrs}/>`;
  };
  const plan = (x, y, size, mode, idp = 'pz') => {
    const pl = kit.plan(x, y, size, { camNo: true, camR: 4 });
    let s = pl.svg;
    const id = `${idp}${mode}`;
    s += `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${size}" height="${size}"/></clipPath><g clip-path="url(#${id})">`;
    // 单元：落着的填底，收着的一个点
    for (const u of L.units) {
      if (sim.act.degree[u.i] >= 0.5) s += unitBox(pl, u.i, `fill="${DOWN}" stroke="${MUTE}" stroke-width="0.8"`);
      else if (u.i !== SU) s += `<circle cx="${f1(pl.X(u.x))}" cy="${f1(pl.Y(u.y))}" r="1.3" fill="${FAINT}"/>`;
    }
    // 他坐的那件家具
    s += furnOutline(pl, seatRect, INK, 1.3);
    // 视线（读出）· 距离圈与座位前方那台（理解）· 引导的路线（干预）
    const pp = posOf(PB);
    const cp = posOf(CB);
    if (mode === 'read') {
      for (const ci of pCams) s += `<line x1="${f1(pl.X(cams[ci].x))}" y1="${f1(pl.Y(cams[ci].y))}" x2="${f1(pl.X(pp.x))}" y2="${f1(pl.Y(pp.y))}" stroke="${MUTE}" stroke-width="0.6"/>`;
      for (const ci of cCams) s += `<line x1="${f1(pl.X(cams[ci].x))}" y1="${f1(pl.Y(cams[ci].y))}" x2="${f1(pl.X(cp.x))}" y2="${f1(pl.Y(cp.y))}" stroke="${MUTE}" stroke-width="0.6" stroke-dasharray="3 2"/>`;
      s += unitBox(pl, CU, `fill="${DOWN}" stroke="${INK}" stroke-width="1.3"`);
    }
    if (mode === 'judge') {
      for (const r of [m.COHABIT.CAT_NEAR, m.COHABIT.BAND.far]) s += `<circle cx="${f1(pl.X(seat.x))}" cy="${f1(pl.Y(seat.y))}" r="${f1(r * pl.sc)}" fill="none" stroke="${INK}" stroke-width="0.8" stroke-dasharray="4 3"/>`;
      s += unitBox(pl, MU, `fill="none" stroke="${INK}" stroke-width="1.1" stroke-dasharray="1.5 3" stroke-linecap="round"`);
      s += `<line x1="${f1(pl.X(seat.x))}" y1="${f1(pl.Y(seat.y))}" x2="${f1(pl.X(cp.x))}" y2="${f1(pl.Y(cp.y))}" stroke="${INK}" stroke-width="0.9"/>`;
    }
    if (mode === 'act') {
      for (const i of path.slice(2)) s += unitBox(pl, i, `fill="none" stroke="${INK}" stroke-width="1.1" stroke-dasharray="1.5 3" stroke-linecap="round"`);
      const q = [cp, ...path.slice(1).map((i) => U(i))];
      let d = '';
      q.forEach((p, k) => (d += `${k ? 'L' : 'M'}${f1(pl.X(p.x))},${f1(pl.Y(p.y))} `));
      s += `<path d="${d}" fill="none" stroke="${INK}" stroke-width="1" stroke-dasharray="4.5 3.5"/>`;
      const a = q[q.length - 2];
      const b = q[q.length - 1];
      s += arrowHead(pl.X(b.x), pl.Y(b.y), Math.atan2(pl.Y(b.y) - pl.Y(a.y), pl.X(b.x) - pl.X(a.x)), INK, 6);
    }
    // 落下的那一台
    s += unitBox(pl, SU, mode === 'act' ? `fill="${ACC}" fill-opacity="0.16" stroke="${ACC}" stroke-width="1.6"` : `fill="none" stroke="${ACC}" stroke-width="1.4" stroke-dasharray="4 2.5"`);
    if (mode === 'act') {
      path.slice(1).forEach((i, k) => {
        const u = U(i);
        s += stepCircle(pl.X(u.x - L.platR) + 7.5, pl.Y(u.y - L.platR) + 7.5, k + 1, 6);
      });
      const u = U(SU);
      s += downArrow(pl.X(u.x + L.platR) - 7, pl.Y(u.y - L.platR) + 2.5, 10, ACC);
    }
    // 人和猫：图标；牵涉的画黑，其余画淡
    for (const b of bodies) {
      if (b === PB || b === CB) continue;
      const q = posOf(b);
      s += b.kind === 'person' ? glyphAt(PERSON_GLYPH[b.read.posture] ?? 'stand', pl.X(q.x), pl.Y(q.y), 0.42 * pl.sc, LIGHT) : glyphAt('cat', pl.X(q.x), pl.Y(q.y), 0.26 * pl.sc, LIGHT);
    }
    s += glyphAt('sit', pl.X(pp.x), pl.Y(pp.y), 0.5 * pl.sc, INK) + glyphAt('cat', pl.X(cp.x), pl.Y(cp.y), 0.32 * pl.sc, INK);
    s += `</g>`;
    // 编号：人、猫、猫在的那一台（白签）、落下的那一台（紫签）
    const su = U(SU);
    const cu = U(CU);
    s += unitTag(pl.X(su.x - L.platR) - tagW(no(SU)) - 3, pl.Y(su.y) - 7, no(SU), true);
    s += unitTag(pl.X(cu.x) - tagW(no(CU)) / 2, pl.Y(cu.y + L.platR) + 3, no(CU), false);
    s += text(pl.X(pp.x) - 0.3 * pl.sc, pl.Y(pp.y) + 4, `人 ${PB.n}`, { size: 10.5, anchor: 'end', halo: true });
    s += text(pl.X(cu.x), pl.Y(cu.y - L.platR) - 4, `猫 ${CB.n}`, { size: 10.5, anchor: 'middle', halo: true });
    return { pl, s, pp, cp };
  };

  // ── 沿引导的路线展开的剖面：横轴 = 从猫所在那台的台心起，经过路线上每一台的台心、到座位点的累计长度；竖轴 = 离地高度 ──
  const route = [...path.map((i) => ({ x: U(i).x, y: U(i).y })), { x: seat.x, y: seat.y }];
  const st = [0];
  for (let k = 1; k < route.length; k++) st.push(st[k - 1] + Math.hypot(route[k].x - route[k - 1].x, route[k].y - route[k - 1].y));
  const dirOf = (k) => {
    const dx = route[k + 1].x - route[k].x;
    const dy = route[k + 1].y - route[k].y;
    const l = Math.hypot(dx, dy) || 1;
    return { x: dx / l, y: dy / l };
  };
  const along = (p, k) => {
    const d = dirOf(k);
    return st[k] + (p.x - route[k].x) * d.x + (p.y - route[k].y) * d.y;
  };
  const lastSeg = route.length - 2;
  // 坐着的人与他坐的家具：按座位的朝向取侧面（往前 = 往路线那一头），放在座位点那一站上
  const sSeat = st[st.length - 1];
  const sideOf = (p) => sSeat - ((p.x - seat.x) * seat.face[0] + (p.y - seat.y) * seat.face[1]);
  const CEIL_S = G.ceiling;
  const STOW = (G.hangTop - G.foot) * G.stowed; // 收起时布束的长度
  const BELOW = G.platTop - G.foot; // 台面到钉住端
  const ABOVE = G.formedTop - G.platTop; // 台面到上夹环
  const CORE = 0.16; // 芯外那截布的直径（项目二_感知层.md §3.1）
  const seatBoxes = furn.filter((b) => b.cx >= seatRect.x0 - 0.05 && b.cx <= seatRect.x1 + 0.05 && b.cy >= seatRect.y0 - 0.05 && b.cy <= seatRect.y1 + 0.05);
  const sMin = Math.min(-L.platR - 0.35, ...CB.est.map((p) => along(p, 0) - 0.15));
  const sMax = Math.max(sSeat + 0.55, ...PB.est.map((p) => sideOf(p) + 0.2), ...seatBoxes.flatMap((b) => [-1, 1].map((v) => sideOf({ x: b.cx + v * (b.hx + b.hy), y: b.cy }))));
  const section = (x, y, w, h, mode) => {
    const es = Math.min(w / (sMax - sMin), (h - 22) / CEIL_S);
    const x0 = x + (w - (sMax - sMin) * es) / 2;
    const ey = y + 8 + CEIL_S * es;
    const EX = (sv) => x0 + (sv - sMin) * es;
    const EZ = (z) => ey - z * es;
    const R = (s0, s1, z0, z1, attrs) => `<rect x="${f1(EX(s0))}" y="${f1(EZ(z1))}" width="${f1((s1 - s0) * es)}" height="${f1((z1 - z0) * es)}" ${attrs}/>`;
    let s = `<line x1="${f1(EX(sMin))}" y1="${f1(ey)}" x2="${f1(EX(sMax))}" y2="${f1(ey)}" stroke="${INK}" stroke-width="1.1"/><line x1="${f1(EX(sMin))}" y1="${f1(EZ(CEIL_S))}" x2="${f1(EX(sMax))}" y2="${f1(EZ(CEIL_S))}" stroke="${INK}" stroke-width="1.1"/>`;
    // 他坐的家具（投到最后一段上）
    for (const b of seatBoxes) {
      const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => sideOf({ x: b.cx + u * b.hx * b.c + v * b.hy * b.s, y: b.cy - u * b.hx * b.s + v * b.hy * b.c }));
      s += R(Math.min(...cs), Math.max(...cs), b.z0, b.z1, `fill="none" stroke="${FAINT}" stroke-width="0.9"`);
    }
    // 路线上的每一台
    const stowed = (sc, attrs) => R(sc - 0.1, sc + 0.1, CEIL_S - G.stowGap - STOW, CEIL_S - G.stowGap, attrs);
    const formed = (sc, top, col, fill, sw, upper, op = 1) => {
      let o = `<line x1="${f1(EX(sc))}" y1="${f1(EZ(CEIL_S))}" x2="${f1(EX(sc))}" y2="${f1(EZ(top + ABOVE))}" stroke="${col}" stroke-width="${sw}"/>`;
      o += R(sc - CORE / 2, sc + CORE / 2, top - BELOW, top + ABOVE, `fill="#fff" stroke="${col}" stroke-width="${sw * 0.8}"`);
      o += R(sc - L.platR, sc + L.platR, top - G.slabT, top, `fill="${fill}" fill-opacity="${op}" stroke="${col}" stroke-width="${sw}"`);
      if (upper) o += upper;
      return o;
    };
    path.forEach((i, k) => {
      const sc = st[k];
      if (k === 0) s += formed(sc, topOf(i), INK, DOWN, 1) + unitTag(EX(sc) + 4, EZ(CEIL_S) + 3, no(i), false);
      else if (k === 1) {
        // 上面一层盖背向坐着的人的那半圈：看它在这条剖面上落在哪一边
        let upper = '';
        if (form.upper) {
          const d = dirOf(Math.min(k, lastSeg));
          const side = Math.cos(Math.atan2(d.y, d.x) - form.face) > 0 ? -1 : 1;
          upper = R(side < 0 ? sc - L.platR : sc, side < 0 ? sc : sc + L.platR, form.upper - G.slabT, form.upper, `fill="${ACC}" fill-opacity="0.16" stroke="${ACC}" stroke-width="1.3"`);
        }
        if (mode === 'act') {
          s += stowed(sc, `fill="none" stroke="${ACC}" stroke-width="1" stroke-dasharray="3 2"`);
          s += formed(sc, form.lower, ACC, ACC, 1.3, upper, 0.16);
          const ax = EX(sc + 0.55 * L.platR);
          const a0 = EZ(CEIL_S - G.stowGap - STOW) + 4;
          s += downArrow(ax, a0, EZ(form.upper ?? form.lower) - 3 - a0, ACC);
        } else s += stowed(sc, `fill="#fff" stroke="${ACC}" stroke-width="1.2"`);
        s += unitTag(EX(sc + 0.1) + 3, EZ(CEIL_S) + 3, no(i), true);
      } else s += stowed(sc, mode === 'act' || (mode === 'judge' && i === MU) ? `fill="#fff" stroke="${INK}" stroke-width="1" stroke-dasharray="1.5 2.5" stroke-linecap="round"` : `fill="#fff" stroke="${MUTE}" stroke-width="0.8"`);
    });
    // 人与猫：画面解出来的关键点
    const skel = (b, at, links, sw, r) => {
      let o = '';
      for (const [a, c] of links) o += `<line x1="${f1(EX(at(b.est[a])))}" y1="${f1(EZ(b.est[a].z))}" x2="${f1(EX(at(b.est[c])))}" y2="${f1(EZ(b.est[c].z))}" stroke="${INK}" stroke-width="${sw}"/>`;
      for (const p of b.est) o += `<circle cx="${f1(EX(at(p)))}" cy="${f1(EZ(p.z))}" r="${r}" fill="${INK}"/>`;
      return o;
    };
    s += skel(PB, sideOf, V.PERSON_LINKS, 1.2, 1.5) + skel(CB, (p) => along(p, 0), V.CAT_LINKS, 1.1, 1.3);
    const dimV = (sv, z0, z1, label, col, right = true) => {
      const xx = EX(sv);
      return `<line x1="${f1(xx)}" y1="${f1(EZ(z0))}" x2="${f1(xx)}" y2="${f1(EZ(z1))}" stroke="${col}" stroke-width="0.8"/><line x1="${f1(xx - 3)}" y1="${f1(EZ(z0))}" x2="${f1(xx + 3)}" y2="${f1(EZ(z0))}" stroke="${col}" stroke-width="0.8"/><line x1="${f1(xx - 3)}" y1="${f1(EZ(z1))}" x2="${f1(xx + 3)}" y2="${f1(EZ(z1))}" stroke="${col}" stroke-width="0.8"/>` + text(xx + (right ? 5 : -5), (EZ(z0) + EZ(z1)) / 2 + 3.5, label, { size: 9.5, mono: true, col, anchor: right ? 'start' : 'end', halo: true });
    };
    if (mode === 'read') {
      // 胯有多高：低于门槛读成坐（sense-solve 的 SOLVE.sitHip）
      const hs = sideOf(hip);
      const lx = EX(hs - 1.05);
      s += `<line x1="${f1(lx)}" y1="${f1(EZ(SV.SOLVE.sitHip))}" x2="${f1(EX(hs) + 8)}" y2="${f1(EZ(SV.SOLVE.sitHip))}" stroke="${MUTE}" stroke-width="0.8" stroke-dasharray="4 3"/>` + text(lx - 3, EZ(SV.SOLVE.sitHip) + 3.5, SV.SOLVE.sitHip.toFixed(2), { size: 9.5, mono: true, col: MUTE, anchor: 'end' });
      s += `<circle cx="${f1(EX(hs))}" cy="${f1(EZ(hip.z))}" r="4" fill="none" stroke="${INK}" stroke-width="1"/>` + text(EX(hs) + 7, EZ(hip.z) + 14, hip.z.toFixed(2), { size: 9.5, mono: true, halo: true });
      s += dimV(st[0] + L.platR + 0.1, 0, topOf(CU), topOf(CU).toFixed(2), INK);
    }
    if (mode === 'judge') {
      const near = m.COHABIT.CAT_NEAR;
      const far = m.COHABIT.BAND.far;
      const yb = ey + 9;
      s += `<path d="M${f1(EX(sSeat - far))},${f1(yb - 3)} V${f1(yb)} H${f1(EX(sSeat - near))} V${f1(yb - 3)}" fill="none" stroke="${INK}" stroke-width="0.9"/><line x1="${f1(EX(sSeat))}" y1="${f1(ey + 2)}" x2="${f1(EX(sSeat))}" y2="${f1(yb + 2)}" stroke="${INK}" stroke-width="0.9"/>`;
      s += text((EX(sSeat - far) + EX(sSeat - near)) / 2, yb + 12, `${near.toFixed(1)}–${far.toFixed(1)}`, { size: 9.5, mono: true, anchor: 'middle' });
    }
    if (mode === 'act') {
      path.slice(1).forEach((i, k) => s += stepCircle(EX(st[k + 1]), EZ(CEIL_S - G.stowGap - STOW) + 11, k + 1, 6));
      s += dimV(st[1] + L.platR + 0.1, 0, form.lower, form.lower.toFixed(2), ACC);
      if (form.upper) s += dimV(st[1] + L.platR + 0.35, 0, form.upper, form.upper.toFixed(2), ACC);
      // 猫将要去的那一台：弧线
      const a = { x: EX(along(CB.est[2], 0)), y: EZ(CB.est[2].z) };
      const b = { x: EX(st[1]), y: EZ(form.lower) - 4 };
      const c = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 26 };
      s += `<path d="M${f1(a.x)},${f1(a.y - 4)} Q${f1(c.x)},${f1(c.y)} ${f1(b.x + 3)},${f1(b.y - 3)}" fill="none" stroke="${INK}" stroke-width="1" stroke-dasharray="4 3"/>` + arrowHead(b.x, b.y, Math.atan2(b.y - c.y, b.x - c.x), INK, 6);
    }
    return { s, es, ey, EX, EZ };
  };

  // ── 共用的几样 ──
  const title = (W) =>
    text(M, 40, '访客落座后的引导：从四台摄像头的画面到落下的一台', { size: 20, weight: 600 }) +
    text(M, 64, `标准场景 · 种子 ${seed} · 第 ${sim.t.toFixed(1)} s 的同一刻 · 摄像头在四个上角，离地 ${S.CAM.H} m`, { size: 11.5, col: '#555' });
  const head = (x, y, w, nn, name) => `<text x="${x}" y="${y + 18}" font-size="15" font-weight="600" fill="${INK}" ${FONT}><tspan ${MONO} fill="${INK}">${nn}</tspan>  ${esc(name)}</text><line x1="${x}" y1="${y + 26}" x2="${x + w}" y2="${y + 26}" stroke="${INK}" stroke-width="0.8"/>`;
  const gapArrow = (x, y) => `<line x1="${f1(x)}" y1="${f1(y)}" x2="${f1(x + 18)}" y2="${f1(y)}" stroke="${INK}" stroke-width="1"/>` + arrowHead(x + 24, y, 0, INK, 7);
  const readRows = (x, y) => {
    const yy = [y + 13, y + 34];
    const C = [22, 60, 82, 196];
    let s = glyphAt('sit', x + 8, yy[0] - 4, 17, INK) + text(x + C[0], yy[0], `人 ${PB.n}`, { size: 11 });
    s += text(x + C[1], yy[0], POSTURE[PB.read.posture] ?? '看不清', { size: 11 });
    s += text(x + C[2], yy[0], `胯 <tspan ${MONO}>${hip.z.toFixed(2)} &lt; ${SV.SOLVE.sitHip.toFixed(2)} m</tspan>`, { size: 10.5, raw: true });
    s += text(x + C[3], yy[0], `座位 ${seatEst.i + 1}`, { size: 11 });
    s += glyphAt('cat', x + 8, yy[1] - 4, 13, INK) + text(x + C[0], yy[1], `猫 ${CB.n}`, { size: 11 });
    s += text(x + C[1], yy[1], POSTURE[CB.read.posture] ?? '看不清', { size: 11 });
    s += text(x + C[2], yy[1], `背 <tspan ${MONO}>${back.z.toFixed(2)} m</tspan>`, { size: 10.5, raw: true });
    s += text(x + C[3], yy[1], `第 ${onUnit ? no(onUnit.i) : '?'} 台`, { size: 11 });
    return s;
  };
  const POSTURE = { walk: '走', stand: '站', sit: '坐', lie: '趴' };
  /** 座位到猫的直线距离：写在连线中点左侧 */
  const distLabel = (p) => text((p.pl.X(seat.x) + p.pl.X(p.cp.x)) / 2 - 6, (p.pl.Y(seat.y) + p.pl.Y(p.cp.y)) / 2 + 4, `${seatToCat.toFixed(2)} m`, { size: 10, mono: true, halo: true, anchor: 'end' });
  const ruleRow = (x, y) => text(x, y, `③ 落座，猫未到座位前方那台`, { size: 12.5, weight: 600 });
  const actRow = (x, y) => unitTag(x, y - 11, no(SU), true) + text(x + tagW(no(SU)) + 6, y, `第 ${no(SU)} 台落下 · 台面 ${form.lower.toFixed(2)} m`, { size: 11.5, col: ACC });
  const legend = (W, ly) => {
    let lx = M;
    let g = `<line x1="${M}" y1="${ly - 20}" x2="${W - M}" y2="${ly - 20}" stroke="${INK}" stroke-width="0.6"/>`;
    const leg = (sym, label, w) => {
      g += sym(lx) + text(lx + 22, ly + 4, label, { size: 10.5, col: '#444' });
      lx += w;
    };
    leg((X0) => `<rect x="${X0 + 3}" y="${ly - 5}" width="10" height="10" fill="${INK}"/>`, '摄像头', 72);
    leg((X0) => `<circle cx="${X0 + 8}" cy="${ly}" r="2.2" fill="${INK}"/>`, '这台看见的关键点', 132);
    leg((X0) => `<circle cx="${X0 + 8}" cy="${ly}" r="2.2" fill="#fff" stroke="${INK}" stroke-width="0.8"/>`, '在画面里但被挡住', 134);
    leg((X0) => glyphAt('sit', X0 + 5, ly, 15, INK) + glyphAt('cat', X0 + 15, ly + 1, 10, INK), '这一步涉及的人或猫', 146);
    leg((X0) => `<rect x="${X0 + 1}" y="${ly - 6}" width="14" height="12" fill="${DOWN}" stroke="${MUTE}" stroke-width="0.8"/>`, '落下的单元', 98);
    leg((X0) => `<circle cx="${X0 + 8}" cy="${ly}" r="1.6" fill="${FAINT}"/>`, '收在天花板下的单元', 146);
    leg((X0) => `<rect x="${X0 + 1}" y="${ly - 6}" width="14" height="12" fill="none" stroke="${INK}" stroke-width="1.1" stroke-dasharray="1.5 3" stroke-linecap="round"/>`, '可以落下的单元', 142);
    leg((X0) => `<rect x="${X0 - 17}" y="${ly - 6}" width="14" height="12" fill="none" stroke="${ACC}" stroke-width="1.3" stroke-dasharray="3 2"/><rect x="${X0 + 1}" y="${ly - 6}" width="14" height="12" fill="${ACC}" fill-opacity="0.16" stroke="${ACC}" stroke-width="1.4"/>`, '这一步涉及的单元', 134);
    leg((X0) => `<line x1="${X0}" y1="${ly}" x2="${X0 + 11}" y2="${ly}" stroke="${INK}" stroke-width="1" stroke-dasharray="4 3"/>` + arrowHead(X0 + 16, ly, 0, INK, 6), '将要去', 72);
    leg((X0) => stepCircle(X0 + 8, ly, 1, 6), '引导的第几步', 108);
    leg((X0) => downArrow(X0 + 8, ly - 7, 14, ACC), '落下', 54);
    leg((X0) => `<circle cx="${X0 + 8}" cy="${ly}" r="6" fill="none" stroke="${INK}" stroke-width="0.8" stroke-dasharray="3 2"/>`, `距座位 ${m.COHABIT.CAT_NEAR.toFixed(1)} 与 ${m.COHABIT.BAND.far.toFixed(1)} m`, 140);
    return g;
  };

  // ════ 版式 A：四段从左到右；02–04 各是平面在上、沿引导路线展开的剖面在下 ════
  const M = 36;
  {
    const GAP = 44;
    const PS = 300;
    const SECH = 214;
    const TOP = 96;
    const by = TOP + 34;
    const colH = PS + 52 + SECH;
    const IG = 12;
    const IH = (colH - IG) / 2;
    const IW = Math.round(IH * AR);
    const W1 = IW * 2 + IG;
    const xs = [M, M + W1 + GAP, M + W1 + GAP + PS + GAP, M + W1 + GAP + (PS + GAP) * 2];
    const W = xs[3] + PS + M;
    const H = by + colH + 40 + 56;
    let g = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${f1(H)}" viewBox="0 0 ${W} ${f1(H)}"><rect width="${W}" height="${f1(H)}" fill="${PAPER}"/>`;
    g += title(W);
    g += head(xs[0], TOP, W1, '01', '感知 · 四台摄像头的画面');
    g += head(xs[1], TOP, PS, '02', '感知 · 解出的位置与状态');
    g += head(xs[2], TOP, PS, '03', '理解');
    g += head(xs[3], TOP, PS, '04', '干预');
    [0, 1, 2, 3].forEach((ci) => {
      const ix = xs[0] + (ci % 2) * (IW + IG);
      const iy = by + Math.floor(ci / 2) * (IH + IG);
      g += camImage(ci, ix, iy, IW).s;
    });
    const sy = by + PS + 52;
    const p2 = plan(xs[1], by, PS, 'read');
    g += p2.s + readRows(xs[1], by + PS + 4) + section(xs[1], sy, PS, SECH, 'read').s;
    const p3 = plan(xs[2], by, PS, 'judge');
    g += p3.s + distLabel(p3) + ruleRow(xs[2], by + PS + 24) + section(xs[2], sy, PS, SECH, 'judge').s;
    const p4 = plan(xs[3], by, PS, 'act');
    g += p4.s + actRow(xs[3], by + PS + 24) + section(xs[3], sy, PS, SECH, 'act').s;
    g += text(xs[1], sy + SECH + 12, '下：剖面，沿引导的路线展开', { size: 9.5, col: MUTE });
    for (let k = 0; k < 3; k++) g += gapArrow(xs[k + 1] - GAP + 9, by + PS / 2);
    g += legend(W, H - 26);
    g += `</svg>`;
    writeFileSync(join(OUT, 'rule-camera-sample.svg'), g);
    try {
      await svgToPng(g, W, Math.ceil(H), join(OUT, 'rule-camera-sample.png'));
    } catch (e) {
      console.log('（没有 playwright，只出 SVG）', e.message);
    }
  }

  // ════ 版式 B：四个画面一条在上，下面三格各是「剖面 + 平面」（与案例页规则图「画面 + 平面」的格子对位） ════
  {
    const IW = 382;
    const IG = 12;
    const IH = IW / AR;
    const TOP = 96;
    const by = TOP + 34;
    const W = M * 2 + IW * 4 + IG * 3;
    const CW = (W - M * 2 - 2 * 40) / 3;
    const cy = by + IH + 56;
    const SECH = 236;
    const PS = 300;
    const H = cy + 34 + SECH + 14 + PS + 70 + 62;
    let g = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${f1(H)}" viewBox="0 0 ${W} ${f1(H)}"><rect width="${W}" height="${f1(H)}" fill="${PAPER}"/>`;
    g += title(W);
    g += head(M, TOP, W - 2 * M, '01', '感知 · 四台摄像头的画面');
    [0, 1, 2, 3].forEach((ci) => (g += camImage(ci, M + ci * (IW + IG), by, IW).s));
    // 从画面那一条往下接三格
    g += `<line x1="${M}" y1="${f1(by + IH + 18)}" x2="${W - M}" y2="${f1(by + IH + 18)}" stroke="${MUTE}" stroke-width="0.7"/>`;
    const names = [['02', '感知 · 解出的位置与状态', 'read'], ['03', '理解', 'judge'], ['04', '干预', 'act']];
    names.forEach(([nn, name, mode], k) => {
      const x = M + k * (CW + 40);
      g += head(x, cy, CW, nn, name);
      const sec = section(x, cy + 34, CW, SECH, mode);
      g += sec.s;
      const px = x + (CW - PS) / 2;
      const py = cy + 34 + SECH + 14;
      const p = plan(px, py, PS, mode, 'pzb');
      g += p.s;
      if (mode === 'read') g += readRows(px, py + PS + 8);
      if (mode === 'judge') {
        g += distLabel(p);
        g += ruleRow(px, py + PS + 24);
      }
      if (mode === 'act') g += actRow(px, py + PS + 24);
      if (k) g += gapArrow(x - 33, cy + 34 + SECH / 2);
      if (!k) g += text(x, cy + 54, '剖面', { size: 9.5, col: MUTE }) + text(x, cy + 68, '沿引导的路线展开', { size: 9.5, col: MUTE });
    });
    g += legend(W, H - 26);
    g += `</svg>`;
    writeFileSync(join(OUT, 'rule-camera-sample-b.svg'), g);
    try {
      await svgToPng(g, W, Math.ceil(H), join(OUT, 'rule-camera-sample-b.png'));
    } catch (e) {
      console.log('（没有 playwright，只出 SVG）', e.message);
    }
  }
  console.log(`→ ${OUT}`);
} finally {
  await server.close();
}
