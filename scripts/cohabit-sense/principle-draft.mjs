// 项目二 · 四台摄像头怎么定出人和猫的位置：六步的平面图解（2026-12-08，课后记录第 8 条：
// 「依靠 4 个摄像头捕捉的画面去判断人和猫在空间中的实际位置……算法需要研究，然后做一一对应」）。
// 六格 = 标定 → 检测 → 配对 → 求位置 → 跟踪 → 读动作并对到规则。场景、摄像头、投影、遮挡、解算全部取站上同一份
// （standardSceneSim · cohabit-sense · sense-view · sense-observer · cohabit-reasons），同一刻画六遍。
// 画法照出图原则：只画平面的图（摄像头画面本身、平面、立面），黑白为主，一种颜色只给要盯住的那一样，图上只留步名、编号和数。
// 站上的模型把前三步当成已知（摄像头位置已知、看得见的关键点都检得出、哪个点属于谁已知）；这张图把这三步该做的事画出来，
// 用的仍是真实投影，没有另加检测误差。
//
// 用法：node scripts/cohabit-sense/principle-draft.mjs [输出目录=项目二_感知层] [种子=11]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [OUT = join(root, '项目二_感知层'), SEED = '11'] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const FONT = `font-family="'Noto Sans CJK SC','PingFang SC','Source Han Sans SC',sans-serif"`;
const MONO = `font-family="'JetBrains Mono','DejaVu Sans Mono',monospace"`;
const INK = '#1f1f1f';
const MUTE = '#8a847a';
const FAINT = '#cfc8ba';
const PAPER = '#fbfaf7';
const ACC = '#5b3fa6'; // 项目二的紫，只给这一格要盯住的那一样
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const f1 = (v) => v.toFixed(1);

const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
try {
  const m = await server.ssrLoadModule('/src/lib/space/cohabit.ts');
  const solid = await server.ssrLoadModule('/src/lib/space/cohabit-solid.ts');
  const S = await server.ssrLoadModule('/src/lib/space/cohabit-sense.ts');
  const V = await server.ssrLoadModule('/src/lib/space/sense-view.ts');
  const O = await server.ssrLoadModule('/src/lib/space/sense-observer.ts');
  const SV = await server.ssrLoadModule('/src/lib/space/sense-solve.ts');
  const R = await server.ssrLoadModule('/src/lib/space/cohabit-reasons.ts');

  const seed = Number(SEED);
  const dt = 1 / 30;
  const CEIL = 3.74;
  const GUIDE = new Set(['step', 'meet']);
  const RULE_MARK = { step: '③', meet: '③', offer: '②', table: '桌', foot: '⑤', go: '⑤', climb: '⑤' };
  const fresh = () => {
    const sim = solid.standardSceneSim('live', seed, m.PACE_STUDY);
    return { sim, obs: new O.SenseObserver(sim.layout.roomM, 'corners4', seed) };
  };
  const guideOf = (sim) => {
    const rs = R.unitReasons(sim);
    let best = null;
    rs.forEach((list, u) => {
      for (const r of list) {
        if (!GUIDE.has(r.kind) || r.person === undefined || r.cat === undefined) continue;
        const d = sim.act.degree[u];
        const sc = (d > 0.15 && d < 0.85 ? 4 : 0) + (r.kind === 'step' ? 1 : 0);
        if (!best || sc > best.sc) best = { u, ...r, sc };
      }
    });
    return best;
  };
  const headSeen = (b) => b.seen.by[0].length;

  // ── 挑一刻 ──
  let pick = null;
  {
    const { sim, obs } = fresh();
    for (let t = 0; t < 420; t += dt) {
      sim.step(dt);
      obs.update(sim, dt);
      const s = Math.round(sim.t);
      if (sim.t < 40 || Math.abs(sim.t - s) > dt / 2 || s % 2) continue;
      const ppl = obs.bodies.filter((b) => b.kind === 'person');
      const cats = obs.bodies.filter((b) => b.kind === 'cat');
      const g = guideOf(sim);
      const tri = ppl.filter((b) => !b.seated && headSeen(b) >= 3).length;
      const one = obs.bodies.filter((b) => headSeen(b) === 1).length;
      const walking = ppl.filter((b) => b.real.posture === 'walk').length;
      if (!g || !tri || cats.length < 3) continue;
      const score = 4 + g.sc + Math.min(tri, 2) * 2 + Math.min(one, 1) * 3 + Math.min(walking, 2) * 1.5 + Math.min(ppl.filter((b) => b.seated).length, 3) * 0.5;
      if (!pick || score > pick.score) pick = { score, t: s };
    }
  }
  if (!pick) throw new Error('没有找到合适的一刻');
  let { sim, obs } = fresh();
  const trail = new Map();
  let nextSample = 0;
  while (sim.t < pick.t - 1e-6) {
    sim.step(dt);
    obs.update(sim, dt);
    if (sim.t >= nextSample) {
      nextSample = sim.t + 0.5;
      for (const b of obs.bodies) {
        const key = b.kind + b.id;
        if (!trail.has(key)) trail.set(key, []);
        const q = b.truth[2];
        trail.get(key).push({ x: q.x, y: q.y, ok: b.fix[2] !== 'none' });
      }
    }
  }
  const L = sim.layout;
  const half = L.roomM / 2;
  const cams = obs.cams;
  let bodies = obs.bodies;
  const furn = S.furnitureScene(sim);
  const rects = sim.furn?.rects ?? [];
  const topOf = (u) => {
    const f = sim.tableBy[u];
    return f >= 0 && rects[f] ? solid.tableTopFor(rects[f]) : solid.TABLE_TOP.stand;
  };
  let deployed = L.units.filter((u) => sim.act.degree[u.i] >= 0.5);
  const G = guideOf(sim);
  const gPerson = bodies.find((b) => b.kind === 'person' && b.id === G.person);
  const gCat = bodies.find((b) => b.kind === 'cat' && b.id === G.cat);
  const P = bodies.filter((b) => b.kind === 'person' && !b.seated).sort((a, b) => headSeen(b) - headSeen(a))[0];
  const Q = bodies.find((b) => headSeen(b) === 1 && b !== P) ?? null;
  // 主画面：看见关键点最多的那一台
  const camScore = cams.map((_, ci) => bodies.reduce((a, b) => a + b.seen.by.filter((list) => list.includes(ci)).length, 0));
  const MAIN = camScore.indexOf(Math.max(...camScore));
  // 配对用的两台：都看见 P 的头，视线夹角最大
  let PAIR = [MAIN, (MAIN + 1) % cams.length];
  {
    const by = P.seen.by[0];
    let bestAng = -1;
    for (const a of by)
      for (const b of by) {
        if (a >= b) continue;
        const ra = SV.rayTo(cams[a], P.truth[0]).d;
        const rb = SV.rayTo(cams[b], P.truth[0]).d;
        const ang = Math.acos(Math.max(-1, Math.min(1, ra.x * rb.x + ra.y * rb.y + ra.z * rb.z)));
        if (ang > bestAng) {
          bestAng = ang;
          PAIR = [a, b];
        }
      }
  }

  // ── 版面 ──
  const M = 36;
  const GAP = 30;
  const PW = 472;
  const HEAD = 30;
  const BODY = 300;
  const TOP = 96;
  const W = M * 2 + PW * 3 + GAP * 2;
  const H = TOP + (HEAD + BODY) * 2 + 44 + 62;
  const AR = Math.tan(S.CAM.HFOV / 2) / Math.tan(S.CAM.VFOV / 2);
  let clipN = 0;
  let g = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${PAPER}"/>`;
  const panelXY = (k) => ({ x: M + (k % 3) * (PW + GAP), y: TOP + Math.floor(k / 3) * (HEAD + BODY + 44) });
  const header = (k, no, name) => {
    const { x, y } = panelXY(k);
    return `<text x="${x}" y="${y + 18}" font-size="15" font-weight="600" fill="${INK}" ${FONT}><tspan ${MONO} fill="${ACC}">${no}</tspan>  ${esc(name)}</text><line x1="${x}" y1="${y + HEAD - 4}" x2="${x + PW}" y2="${y + HEAD - 4}" stroke="${INK}" stroke-width="0.8"/>`;
  };
  const arrowHead = (x, y, a, col, s = 6) => `<path d="M${f1(x)},${f1(y)} L${f1(x - Math.cos(a - 0.42) * s)},${f1(y - Math.sin(a - 0.42) * s)} L${f1(x - Math.cos(a + 0.42) * s)},${f1(y - Math.sin(a + 0.42) * s)} Z" fill="${col}"/>`;

  // ── 平面 ──
  const plan = (x0, y0, size, opts = {}) => {
    const sc = size / L.roomM;
    const X = (x) => x0 + (x + half) * sc;
    const Y = (y) => y0 + (y + half) * sc;
    let s = `<rect x="${x0}" y="${y0}" width="${size}" height="${size}" fill="#fff" stroke="${INK}" stroke-width="${opts.thin ? 0.7 : 1}"/>`;
    if (!opts.bare) {
      for (const b of furn) {
        if (b.z1 < 0.3) continue;
        const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => `${f1(X(b.cx + u * b.hx * b.c + v * b.hy * b.s))},${f1(Y(b.cy - u * b.hx * b.s + v * b.hy * b.c))}`);
        s += `<polygon points="${pts.join(' ')}" fill="none" stroke="${FAINT}" stroke-width="0.7"/>`;
      }
      for (const u of deployed) s += `<rect x="${f1(X(u.x - L.platR))}" y="${f1(Y(u.y - L.platR))}" width="${f1(2 * L.platR * sc)}" height="${f1(2 * L.platR * sc)}" fill="none" stroke="${MUTE}" stroke-width="0.8"/>`;
    }
    cams.forEach((c, ci) => {
      const on = opts.cams ? opts.cams.includes(ci) : true;
      const cx = X(c.x);
      const cy = Y(c.y);
      const r = opts.camR ?? 5;
      s += `<rect x="${f1(cx - r)}" y="${f1(cy - r)}" width="${2 * r}" height="${2 * r}" fill="${on ? (opts.accCams?.includes(ci) ? ACC : INK) : '#fff'}" stroke="${INK}" stroke-width="0.8"/>`;
      if (opts.camNo) {
        const ox = c.x < 0 ? r + 3 : -r - 3;
        const oy = c.y < 0 ? r + 11 : -r - 4;
        s += `<text x="${f1(cx + ox)}" y="${f1(cy + oy)}" font-size="9.5" text-anchor="${c.x < 0 ? 'start' : 'end'}" fill="${INK}" ${MONO}>${ci + 1}</text>`;
      }
    });
    return { X, Y, sc, svg: s };
  };
  const planBody = (pl, b, opts = {}) => {
    const q = b.truth[2];
    const cx = pl.X(q.x);
    const cy = pl.Y(q.y);
    const col = opts.acc ? ACC : INK;
    if (b.kind === 'person') {
      const r = Math.max(2.2, 0.2 * pl.sc);
      return `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}" fill="${b.seated ? col : '#fff'}" stroke="${col}" stroke-width="1.1"/>`;
    }
    const r = Math.max(1.8, 0.13 * pl.sc);
    return `<path d="M${f1(cx - r)},${f1(cy + r * 0.8)} L${f1(cx)},${f1(cy - r)} L${f1(cx + r)},${f1(cy + r * 0.8)} Z" fill="${b.onTop ? col : '#fff'}" stroke="${col}" stroke-width="1.1"/>`;
  };

  // ── 摄像头的画面 ──
  const image = (ci, x0, y0, w) => {
    const h = w / AR;
    const cam = cams[ci];
    const id = `clip${clipN++}`;
    const px = (p) => {
      const q = V.camProject(cam, p);
      return { x: x0 + ((q.u + 1) / 2) * w, y: y0 + ((1 - q.v) / 2) * h, ok: q.front && Math.abs(q.u) <= 1.6 && Math.abs(q.v) <= 1.6, inside: q.front && Math.abs(q.u) <= 1 && Math.abs(q.v) <= 1 };
    };
    const seg = (a, b, stroke, sw, dash = '') => {
      let d = '';
      let pen = false;
      const N = 24;
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const q = px({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
        if (!q.ok) {
          pen = false;
          continue;
        }
        d += `${pen ? 'L' : 'M'}${f1(q.x)},${f1(q.y)} `;
        pen = true;
      }
      return d ? `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" ${dash ? `stroke-dasharray="${dash}"` : ''}/>` : '';
    };
    const P3 = (x, y, z) => ({ x, y, z });
    let s = `<clipPath id="${id}"><rect x="${x0}" y="${y0}" width="${w}" height="${f1(h)}"/></clipPath><rect x="${x0}" y="${y0}" width="${w}" height="${f1(h)}" fill="#fff"/><g clip-path="url(#${id})">`;
    // 地面的格线（一格一台单元）、墙脚、墙角
    const n = L.n ?? 8;
    for (let i = 0; i <= n; i++) {
      const v = -half + (i * L.roomM) / n;
      const edge = i === 0 || i === n;
      s += seg(P3(v, -half, 0), P3(v, half, 0), edge ? MUTE : '#e6e1d6', edge ? 0.9 : 0.5);
      s += seg(P3(-half, v, 0), P3(half, v, 0), edge ? MUTE : '#e6e1d6', edge ? 0.9 : 0.5);
    }
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s += seg(P3(sx * half, sy * half, 0), P3(sx * half, sy * half, CEIL), MUTE, 0.7);
    // 家具顶面
    for (const b of furn) {
      if (b.z1 < 0.3) continue;
      const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => P3(b.cx + u * b.hx * b.c + v * b.hy * b.s, b.cy - u * b.hx * b.s + v * b.hy * b.c, b.z1));
      for (let k = 0; k < 4; k++) s += seg(c[k], c[(k + 1) % 4], FAINT, 0.7);
    }
    // 落下的单元：台面一圈 + 芯
    for (const u of deployed) {
      const z = topOf(u.i);
      const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => P3(u.x + a * L.platR, u.y + b * L.platR, z));
      for (let k = 0; k < 4; k++) s += seg(c[k], c[(k + 1) % 4], MUTE, 0.9);
      s += seg(P3(u.x, u.y, z), P3(u.x, u.y, CEIL), MUTE, 0.6);
    }
    s += `</g>`;
    return { s, px, h, cam, id, frame: `<rect x="${x0}" y="${y0}" width="${w}" height="${f1(h)}" fill="none" stroke="${INK}" stroke-width="1"/>` };
  };
  /** 画面里的一个身体：骨架线 + 关键点（这台看见 = 实心，在框里却被挡 = 空心）；opts.box 画检测框与编号 */
  const imageBody = (im, ci, b, opts = {}) => {
    const links = b.kind === 'person' ? V.PERSON_LINKS : V.CAT_LINKS;
    const col = opts.acc ? ACC : opts.mute ? MUTE : INK;
    const pts = b.truth.map((p) => im.px(p));
    const sees = (k) => b.seen.by[k].includes(ci);
    let s = `<g clip-path="url(#${im.id})">`;
    for (const [a, c] of links) {
      if (!pts[a].ok || !pts[c].ok) continue;
      const vis = sees(a) && sees(c);
      s += `<line x1="${f1(pts[a].x)}" y1="${f1(pts[a].y)}" x2="${f1(pts[c].x)}" y2="${f1(pts[c].y)}" stroke="${col}" stroke-width="${vis ? 1.1 : 0.6}" ${vis ? '' : 'stroke-dasharray="2 2"'}/>`;
    }
    pts.forEach((q, k) => {
      if (!q.inside) return;
      if (sees(k)) s += `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${opts.dot ?? 1.8}" fill="${col}"/>`;
      else if (b.seen.blocked[k].includes(ci)) s += `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${opts.dot ?? 1.8}" fill="#fff" stroke="${col}" stroke-width="0.7"/>`;
    });
    s += `</g>`;
    if (opts.box) {
      const vis = pts.filter((q, k) => q.inside && sees(k));
      if (vis.length >= 3) {
        const x1 = Math.min(...vis.map((q) => q.x)) - 5;
        const x2 = Math.max(...vis.map((q) => q.x)) + 5;
        const y1 = Math.min(...vis.map((q) => q.y)) - 5;
        const y2 = Math.max(...vis.map((q) => q.y)) + 5;
        s += `<rect x="${f1(x1)}" y="${f1(y1)}" width="${f1(x2 - x1)}" height="${f1(y2 - y1)}" fill="none" stroke="${col}" stroke-width="0.6" stroke-dasharray="3 2"/>`;
        // 人的编号写在框上方，猫的写在框下方，挤在一起时不叠
        s += `<text x="${f1(x1)}" y="${f1(b.kind === 'person' ? y1 - 3 : y2 + 10)}" font-size="8.5" fill="${col}" ${FONT}>${b.kind === 'person' ? '人' : '猫'} ${b.n}</text>`;
      }
    }
    return s;
  };
  const camTag = (x, y, ci, acc = false) => `<rect x="${x}" y="${y}" width="15" height="15" fill="${acc ? ACC : INK}"/><text x="${x + 7.5}" y="${y + 11.3}" font-size="10" text-anchor="middle" fill="#fff" ${MONO}>${ci + 1}</text>`;

  // ── 题头 ──
  g += `<text x="${M}" y="40" font-size="20" font-weight="600" fill="${INK}" ${FONT}>四台摄像头怎么定出人和猫的位置</text>`;
  g += `<text x="${M}" y="64" font-size="11.5" fill="#555" ${FONT}>Lab 2-15 标准场景 · 种子 ${seed} · 第 ${pick.t} s 的同一刻。画面与平面都由同一套几何现算；检测画成没有误差。</text>`;

  // ① 标定：地面上已知位置的记号，在画面里各落在哪
  {
    const { x, y } = panelXY(0);
    const by = y + HEAD + 8;
    g += header(0, '01', '标定');
    const im = image(MAIN, x, by, PW);
    g += im.s + im.frame;
    const q = L.roomM / 4;
    const marks = [[0, 0], [-q, -q], [q, -q], [q, q], [-q, q]];
    const pl = plan(x + PW - 118, by + im.h - 118, 110, { bare: true, thin: true, cams: [MAIN], accCams: [MAIN], camR: 3.5 });
    let ps = pl.svg;
    marks.forEach(([mx, my], i) => {
      const p = im.px({ x: mx, y: my, z: 0 });
      if (p.inside) {
        g += `<path d="M${f1(p.x - 6)},${f1(p.y)} H${f1(p.x + 6)} M${f1(p.x)},${f1(p.y - 6)} V${f1(p.y + 6)}" stroke="${ACC}" stroke-width="1.6"/><text x="${f1(p.x + 8)}" y="${f1(p.y - 5)}" font-size="10" fill="${ACC}" ${MONO}>${i + 1}</text>`;
      }
      ps += `<path d="M${f1(pl.X(mx) - 4)},${f1(pl.Y(my))} H${f1(pl.X(mx) + 4)} M${f1(pl.X(mx))},${f1(pl.Y(my) - 4)} V${f1(pl.Y(my) + 4)}" stroke="${ACC}" stroke-width="1.2"/><text x="${f1(pl.X(mx) + 5)}" y="${f1(pl.Y(my) - 3)}" font-size="8" fill="${ACC}" ${MONO}>${i + 1}</text>`;
    });
    g += ps + camTag(x + 6, by + 6, MAIN, true);
    g += `<text x="${x}" y="${f1(by + im.h + 16)}" font-size="10.5" fill="#555" ${FONT}>地面 ${L.roomM.toFixed(2)} m 见方 · 记号间距 ${(2 * q).toFixed(2)} m · 摄像头高 ${S.CAM.H} m · 视场 100° × 70°</text>`;
  }

  // ② 检测：一幅画面里找出每个人、每只猫的关键点
  {
    const { x, y } = panelXY(1);
    const by = y + HEAD + 8;
    g += header(1, '02', '检测');
    const im = image(MAIN, x, by, PW);
    g += im.s;
    for (const b of bodies) g += imageBody(im, MAIN, b, { box: true });
    g += im.frame + camTag(x + 6, by + 6, MAIN);
    const nP = bodies.filter((b) => b.kind === 'person' && b.seen.by.some((l) => l.includes(MAIN))).length;
    const nC = bodies.filter((b) => b.kind === 'cat' && b.seen.by.some((l) => l.includes(MAIN))).length;
    g += `<text x="${x}" y="${f1(by + im.h + 16)}" font-size="10.5" fill="#555" ${FONT}>人 15 点 · 猫 7 点 · 这台此刻看见 ${nP} 人 ${nC} 猫</text>`;
  }

  // ③ 配对：一台画面里的一个点，在另一台画面里只能落在一条线上
  {
    const { x, y } = panelXY(2);
    const by = y + HEAD + 8;
    g += header(2, '03', '配对');
    const w = (PW - 14) / 2;
    const [ca, cb] = PAIR;
    const ia = image(ca, x, by, w);
    const ib = image(cb, x + w + 14, by, w);
    g += ia.s + ib.s;
    for (const b of bodies) {
      if (b.kind !== 'person') continue;
      g += imageBody(ia, ca, b, { mute: b !== P, acc: b === P, dot: 1.4 });
      g += imageBody(ib, cb, b, { mute: b !== P, acc: b === P, dot: 1.4 });
    }
    // 第一台里 P 的头
    const ha = ia.px(P.truth[0]);
    g += `<circle cx="${f1(ha.x)}" cy="${f1(ha.y)}" r="6" fill="none" stroke="${ACC}" stroke-width="1.6"/>`;
    // 这条视线在第二台画面里的样子
    const ray = SV.rayTo(cams[ca], P.truth[0]);
    let d = '';
    let pen = false;
    for (let t = 0.4; t <= 13; t += 0.2) {
      const q = ib.px({ x: ray.o.x + ray.d.x * t, y: ray.o.y + ray.d.y * t, z: ray.o.z + ray.d.z * t });
      if (!q.ok) {
        pen = false;
        continue;
      }
      d += `${pen ? 'L' : 'M'}${f1(q.x)},${f1(q.y)} `;
      pen = true;
    }
    g += `<g clip-path="url(#${ib.id})"><path d="${d}" fill="none" stroke="${ACC}" stroke-width="1.2"/></g>`;
    const hb = ib.px(P.truth[0]);
    g += `<circle cx="${f1(hb.x)}" cy="${f1(hb.y)}" r="6" fill="none" stroke="${ACC}" stroke-width="1.6"/>`;
    for (const b of bodies) {
      if (b.kind !== 'person' || b === P) continue;
      const q = ib.px(b.truth[0]);
      if (q.inside && b.seen.by[0].includes(cb)) g += `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="5" fill="none" stroke="${MUTE}" stroke-width="0.9"/>`;
    }
    g += ia.frame + ib.frame + camTag(x + 5, by + 5, ca, true) + camTag(x + w + 19, by + 5, cb);
    // 下面：平面上同一条视线
    const ps = 128;
    const py = by + ia.h + 14;
    const pl = plan(x, py, ps, { thin: true, cams: [ca, cb], accCams: [ca], camNo: true, camR: 3.5 });
    g += pl.svg;
    const far = { x: ray.o.x + ray.d.x * 13, y: ray.o.y + ray.d.y * 13 };
    g += `<clipPath id="pc3"><rect x="${x}" y="${py}" width="${ps}" height="${ps}"/></clipPath><g clip-path="url(#pc3)"><line x1="${f1(pl.X(ray.o.x))}" y1="${f1(pl.Y(ray.o.y))}" x2="${f1(pl.X(far.x))}" y2="${f1(pl.Y(far.y))}" stroke="${ACC}" stroke-width="1.2"/></g>`;
    for (const b of bodies) if (b.kind === 'person') g += planBody(pl, b, { acc: b === P });
    const tx = x + ps + 18;
    g += `<circle cx="${tx + 6}" cy="${py + 16}" r="6" fill="none" stroke="${ACC}" stroke-width="1.6"/><text x="${tx + 20}" y="${py + 20}" font-size="10.5" fill="#444" ${FONT}>${ca + 1} 号画面里的一个头</text>`;
    g += `<line x1="${tx}" y1="${py + 40}" x2="${tx + 14}" y2="${py + 40}" stroke="${ACC}" stroke-width="1.2"/><text x="${tx + 20}" y="${py + 44}" font-size="10.5" fill="#444" ${FONT}>它在 ${cb + 1} 号画面里只可能落在这条线上</text>`;
    g += `<circle cx="${tx + 6}" cy="${py + 64}" r="5" fill="none" stroke="${MUTE}" stroke-width="0.9"/><text x="${tx + 20}" y="${py + 68}" font-size="10.5" fill="#444" ${FONT}>不在线上的头，是别的人</text>`;
  }

  // ④ 求位置：几条视线交在哪
  {
    const { x, y } = panelXY(3);
    const by = y + HEAD + 8;
    g += header(3, '04', '求位置');
    const ps = 224;
    const pl = plan(x, by, ps, { camNo: true, camR: 4 });
    g += pl.svg;
    for (const b of bodies) g += planBody(pl, b, { acc: b === P });
    const est = P.fix[0] !== 'none' ? P.est[0] : P.truth[0];
    for (const ci of P.seen.by[0]) g += `<line x1="${f1(pl.X(cams[ci].x))}" y1="${f1(pl.Y(cams[ci].y))}" x2="${f1(pl.X(est.x))}" y2="${f1(pl.Y(est.y))}" stroke="${ACC}" stroke-width="1"/>`;
    g += `<circle cx="${f1(pl.X(est.x))}" cy="${f1(pl.Y(est.y))}" r="7" fill="none" stroke="${ACC}" stroke-width="1.6"/>`;
    if (Q) {
      const ci = Q.seen.by[0][0];
      const q = Q.truth[0];
      g += `<line x1="${f1(pl.X(cams[ci].x))}" y1="${f1(pl.Y(cams[ci].y))}" x2="${f1(pl.X(q.x))}" y2="${f1(pl.Y(q.y))}" stroke="${INK}" stroke-width="0.8" stroke-dasharray="4 3"/>`;
      g += `<circle cx="${f1(pl.X(q.x))}" cy="${f1(pl.Y(q.y))}" r="7" fill="none" stroke="${INK}" stroke-width="1" stroke-dasharray="3 2"/>`;
    }
    // 立面：沿第一台看见它的摄像头到 P 的竖直面
    const ci = P.seen.by[0][0];
    const cam = cams[ci];
    const ex = x + ps + 22;
    const ew = PW - ps - 22;
    const dist = Math.hypot(est.x - cam.x, est.y - cam.y);
    const es = Math.min((ew - 46) / dist, 130 / CEIL);
    const ey = by + 18 + CEIL * es;
    const EX = (s) => ex + s * es;
    const EZ = (z) => ey - z * es;
    const ux = (est.x - cam.x) / dist;
    const uy = (est.y - cam.y) / dist;
    const along = (p) => (p.x - cam.x) * ux + (p.y - cam.y) * uy;
    g += `<line x1="${ex}" y1="${f1(ey)}" x2="${f1(ex + ew)}" y2="${f1(ey)}" stroke="${INK}" stroke-width="1"/><line x1="${ex}" y1="${f1(EZ(CEIL))}" x2="${f1(ex + ew)}" y2="${f1(EZ(CEIL))}" stroke="${INK}" stroke-width="1"/><line x1="${ex}" y1="${f1(EZ(CEIL))}" x2="${ex}" y2="${f1(ey)}" stroke="${INK}" stroke-width="1"/>`;
    g += `<rect x="${f1(EX(0) - 4)}" y="${f1(EZ(cam.z) - 4)}" width="8" height="8" fill="${ACC}"/>`;
    for (const [a, c] of V.PERSON_LINKS) g += `<line x1="${f1(EX(along(P.truth[a])))}" y1="${f1(EZ(P.truth[a].z))}" x2="${f1(EX(along(P.truth[c])))}" y2="${f1(EZ(P.truth[c].z))}" stroke="${INK}" stroke-width="1.1"/>`;
    g += `<line x1="${f1(EX(0))}" y1="${f1(EZ(cam.z))}" x2="${f1(EX(dist))}" y2="${f1(EZ(est.z))}" stroke="${ACC}" stroke-width="1"/><circle cx="${f1(EX(dist))}" cy="${f1(EZ(est.z))}" r="5" fill="none" stroke="${ACC}" stroke-width="1.4"/>`;
    // 尺寸：摄像头高、头高、水平距离
    g += `<text x="${f1(EX(0) + 8)}" y="${f1(EZ(cam.z) + 4)}" font-size="9.5" fill="${INK}" ${MONO}>${cam.z.toFixed(1)} m</text>`;
    g += `<text x="${f1(EX(dist) + 9)}" y="${f1(EZ(est.z) + 3)}" font-size="9.5" fill="${ACC}" ${MONO}>${est.z.toFixed(2)} m</text>`;
    g += `<line x1="${f1(EX(0))}" y1="${f1(ey + 10)}" x2="${f1(EX(dist))}" y2="${f1(ey + 10)}" stroke="${MUTE}" stroke-width="0.7"/><line x1="${f1(EX(0))}" y1="${f1(ey + 6)}" x2="${f1(EX(0))}" y2="${f1(ey + 14)}" stroke="${MUTE}" stroke-width="0.7"/><line x1="${f1(EX(dist))}" y1="${f1(ey + 6)}" x2="${f1(EX(dist))}" y2="${f1(ey + 14)}" stroke="${MUTE}" stroke-width="0.7"/><text x="${f1(EX(dist / 2))}" y="${f1(ey + 23)}" font-size="9.5" text-anchor="middle" fill="${MUTE}" ${MONO}>${dist.toFixed(2)} m</text>`;
    g += `<text x="${ex}" y="${by + 10}" font-size="9.5" fill="${MUTE}" ${FONT}>立面 · 沿 ${ci + 1} 号摄像头到这个人</text>`;
    // 图例
    const ly = ey + 48;
    g += `<line x1="${ex}" y1="${ly}" x2="${ex + 16}" y2="${ly}" stroke="${ACC}" stroke-width="1"/><text x="${ex + 22}" y="${ly + 4}" font-size="10.5" fill="#444" ${FONT}>${P.seen.by[0].length} 台看见，视线交在一点</text>`;
    g += `<line x1="${ex}" y1="${ly + 20}" x2="${ex + 16}" y2="${ly + 20}" stroke="${INK}" stroke-width="0.8" stroke-dasharray="4 3"/><text x="${ex + 22}" y="${ly + 24}" font-size="10.5" fill="#444" ${FONT}>只有 1 台看见，落到它所在的面上</text>`;
    const err = Math.hypot(est.x - P.truth[0].x, est.y - P.truth[0].y, est.z - P.truth[0].z);
    g += `<text x="${ex}" y="${ly + 46}" font-size="10.5" fill="#444" ${FONT}>这一点解出来与真实相差 <tspan ${MONO}>${(err * 100).toFixed(1)} cm</tspan></text>`;
  }

  // ⑤ 跟踪：每一刻的点连成轨迹，被挡住时按原来的速度往前推
  {
    const { x, y } = panelXY(4);
    const by = y + HEAD + 8;
    g += header(4, '05', '跟踪');
    const ps = 272;
    const pl = plan(x + (PW - ps) / 2 - 70, by, ps, { camR: 3.5 });
    g += pl.svg;
    for (const b of bodies) {
      const tr = (trail.get(b.kind + b.id) ?? []).slice(-17);
      for (let i = 1; i < tr.length; i++) {
        const a = tr[i - 1];
        const c = tr[i];
        if (Math.hypot(c.x - a.x, c.y - a.y) < 1e-3) continue;
        const ok = a.ok && c.ok;
        g += `<line x1="${f1(pl.X(a.x))}" y1="${f1(pl.Y(a.y))}" x2="${f1(pl.X(c.x))}" y2="${f1(pl.Y(c.y))}" stroke="${ok ? ACC : MUTE}" stroke-width="${ok ? 1.3 : 0.9}" ${ok ? '' : 'stroke-dasharray="2 2"'}/>`;
      }
      g += planBody(pl, b);
      const q = b.truth[2];
      g += `<text x="${f1(pl.X(q.x) + 6)}" y="${f1(pl.Y(q.y) - 5)}" font-size="9" fill="${INK}" ${MONO}>${b.kind === 'person' ? 'P' : 'C'}${b.n}</text>`;
      if (tr.length >= 3) {
        const a = tr[tr.length - 3];
        const c = tr[tr.length - 1];
        const vx = c.x - a.x;
        const vy = c.y - a.y; // 1 s 的位移
        if (Math.hypot(vx, vy) > 0.25) {
          const nx = pl.X(c.x + vx);
          const ny = pl.Y(c.y + vy);
          g += `<line x1="${f1(pl.X(c.x))}" y1="${f1(pl.Y(c.y))}" x2="${f1(nx)}" y2="${f1(ny)}" stroke="${INK}" stroke-width="0.8"/>` + arrowHead(nx, ny, Math.atan2(ny - pl.Y(c.y), nx - pl.X(c.x)), INK, 5);
        }
      }
    }
    const lx = x + (PW - ps) / 2 - 70 + ps + 20;
    g += `<line x1="${lx}" y1="${by + 14}" x2="${lx + 18}" y2="${by + 14}" stroke="${ACC}" stroke-width="1.3"/><text x="${lx + 24}" y="${by + 18}" font-size="10.5" fill="#444" ${FONT}>过去 8 s 的位置</text>`;
    g += `<line x1="${lx}" y1="${by + 34}" x2="${lx + 18}" y2="${by + 34}" stroke="${MUTE}" stroke-width="0.9" stroke-dasharray="2 2"/><text x="${lx + 24}" y="${by + 38}" font-size="10.5" fill="#444" ${FONT}>这一段没看见</text>`;
    g += `<line x1="${lx}" y1="${by + 54}" x2="${lx + 18}" y2="${by + 54}" stroke="${INK}" stroke-width="0.8"/>${arrowHead(lx + 18, by + 54, 0, INK, 5)}<text x="${lx + 24}" y="${by + 58}" font-size="10.5" fill="#444" ${FONT}>按速度推 1 s 后</text>`;
    g += `<text x="${lx}" y="${by + 82}" font-size="10.5" fill="#444" ${FONT}><tspan ${MONO}>P</tspan> 人 · <tspan ${MONO}>C</tspan> 猫 · 编号不换</text>`;
    g += `<circle cx="${lx + 5}" cy="${by + 102}" r="4.5" fill="${INK}"/><text x="${lx + 24}" y="${by + 106}" font-size="10.5" fill="#444" ${FONT}>坐着</text><circle cx="${lx + 5}" cy="${by + 122}" r="4.5" fill="#fff" stroke="${INK}"/><text x="${lx + 24}" y="${by + 126}" font-size="10.5" fill="#444" ${FONT}>站着或走着</text>`;
    g += `<path d="M${lx},${by + 147} L${lx + 5},${by + 137} L${lx + 10},${by + 147} Z" fill="${INK}"/><text x="${lx + 24}" y="${by + 146}" font-size="10.5" fill="#444" ${FONT}>猫在台上</text><path d="M${lx},${by + 167} L${lx + 5},${by + 157} L${lx + 10},${by + 167} Z" fill="#fff" stroke="${INK}"/><text x="${lx + 24}" y="${by + 166}" font-size="10.5" fill="#444" ${FONT}>猫在地面</text>`;
  }

  // ⑥ 读动作，对到规则：胯有多高 = 坐没坐；视线里有没有猫；于是哪一台落下
  {
    const { x, y } = panelXY(5);
    const by = y + HEAD + 8;
    g += header(5, '06', '读动作，对到规则');
    const u = L.units[G.u];
    const b = gPerson;
    const hip = { x: (b.truth[9].x + b.truth[12].x) / 2, y: (b.truth[9].y + b.truth[12].y) / 2, z: (b.truth[9].z + b.truth[12].z) / 2 };
    // 立面：沿这个人到那台单元的方向
    const dir = Math.atan2(u.y - hip.y, u.x - hip.x);
    const along = (p) => (p.x - hip.x) * Math.cos(dir) + (p.y - hip.y) * Math.sin(dir);
    const catS = gCat ? along(gCat.truth[2]) : 0;
    const sMin = Math.min(-0.7, catS - 0.5);
    const sMax = Math.max(along(u) + L.platR + 0.3, catS + 0.5);
    const ew = 250;
    const es = Math.min(ew / (sMax - sMin), 150 / 2.3);
    const ex = x;
    const ey = by + 190;
    const EX = (s) => ex + (s - sMin) * es;
    const EZ = (z) => ey - z * es;
    g += `<line x1="${ex}" y1="${ey}" x2="${f1(ex + (sMax - sMin) * es)}" y2="${ey}" stroke="${INK}" stroke-width="1"/>`;
    for (const [a, c] of V.PERSON_LINKS) g += `<line x1="${f1(EX(along(b.truth[a])))}" y1="${f1(EZ(b.truth[a].z))}" x2="${f1(EX(along(b.truth[c])))}" y2="${f1(EZ(b.truth[c].z))}" stroke="${INK}" stroke-width="1.2"/>`;
    for (const p of b.truth) g += `<circle cx="${f1(EX(along(p)))}" cy="${f1(EZ(p.z))}" r="1.6" fill="${INK}"/>`;
    if (gCat) {
      for (const [a, c] of V.CAT_LINKS) g += `<line x1="${f1(EX(along(gCat.truth[a])))}" y1="${f1(EZ(gCat.truth[a].z))}" x2="${f1(EX(along(gCat.truth[c])))}" y2="${f1(EZ(gCat.truth[c].z))}" stroke="${INK}" stroke-width="1.1"/>`;
      for (const p of gCat.truth) g += `<circle cx="${f1(EX(along(p)))}" cy="${f1(EZ(p.z))}" r="1.4" fill="${INK}"/>`;
    }
    // 胯高与门槛
    const hx = EX(along(hip));
    g += `<line x1="${f1(hx - 26)}" y1="${f1(EZ(SV.SOLVE.sitHip))}" x2="${f1(hx + 30)}" y2="${f1(EZ(SV.SOLVE.sitHip))}" stroke="${MUTE}" stroke-width="0.8" stroke-dasharray="4 3"/><text x="${f1(hx - 30)}" y="${f1(EZ(SV.SOLVE.sitHip) + 3)}" font-size="9.5" text-anchor="end" fill="${MUTE}" ${MONO}>${SV.SOLVE.sitHip.toFixed(2)}</text>`;
    g += `<line x1="${f1(hx - 14)}" y1="${f1(EZ(hip.z))}" x2="${f1(hx - 14)}" y2="${ey}" stroke="${ACC}" stroke-width="1"/><line x1="${f1(hx - 18)}" y1="${f1(EZ(hip.z))}" x2="${f1(hx - 10)}" y2="${f1(EZ(hip.z))}" stroke="${ACC}" stroke-width="1"/><text x="${f1(hx - 19)}" y="${f1((EZ(hip.z) + ey) / 2 + 3)}" font-size="9.5" text-anchor="end" fill="${ACC}" ${MONO}>${hip.z.toFixed(2)}</text>`;
    // 那台单元：现在落到哪、落满在哪
    const top = topOf(G.u);
    const deg = sim.act.degree[G.u];
    const us = along(u);
    g += `<rect x="${f1(EX(us - L.platR))}" y="${f1(EZ(top))}" width="${f1(2 * L.platR * es)}" height="${f1(0.065 * es)}" fill="none" stroke="${ACC}" stroke-width="1.4"/>`;
    g += `<line x1="${f1(EX(us))}" y1="${f1(EZ(2.3))}" x2="${f1(EX(us))}" y2="${f1(EZ(top))}" stroke="${ACC}" stroke-width="0.8" stroke-dasharray="3 2"/>` + arrowHead(EX(us), EZ(top) - 2, Math.PI / 2, ACC, 6);
    g += `<text x="${f1(EX(us + L.platR) + 4)}" y="${f1(EZ(top) + 4)}" font-size="9.5" fill="${ACC}" ${MONO}>${top.toFixed(2)}</text>`;
    // 右边：平面
    const ps = 190;
    const px0 = x + PW - ps;
    const pl = plan(px0, by, ps, { camR: 3 });
    g += pl.svg;
    // 视线扇面（±25°，3 m）
    const gz = b.gazeRead ?? b.heading;
    const head = b.truth[0];
    const fan = [-1, 1].map((sg) => ({ x: head.x + Math.cos(gz + sg * m.COHABIT.GAZE_HALF.person) * m.COHABIT.GAZE_D, y: head.y + Math.sin(gz + sg * m.COHABIT.GAZE_HALF.person) * m.COHABIT.GAZE_D }));
    g += `<clipPath id="pc6"><rect x="${px0}" y="${by}" width="${ps}" height="${ps}"/></clipPath><g clip-path="url(#pc6)"><path d="M${f1(pl.X(head.x))},${f1(pl.Y(head.y))} L${f1(pl.X(fan[0].x))},${f1(pl.Y(fan[0].y))} A${f1(m.COHABIT.GAZE_D * pl.sc)},${f1(m.COHABIT.GAZE_D * pl.sc)} 0 0 1 ${f1(pl.X(fan[1].x))},${f1(pl.Y(fan[1].y))} Z" fill="${INK}" fill-opacity="0.07" stroke="${MUTE}" stroke-width="0.6"/></g>`;
    g += `<rect x="${f1(pl.X(u.x - L.platR))}" y="${f1(pl.Y(u.y - L.platR))}" width="${f1(2 * L.platR * pl.sc)}" height="${f1(2 * L.platR * pl.sc)}" fill="${ACC}" fill-opacity="0.18" stroke="${ACC}" stroke-width="1.6"/>`;
    for (const o of bodies) g += planBody(pl, o, { acc: o === b || o === gCat });
    g += `<text x="${f1(pl.X(u.x))}" y="${f1(pl.Y(u.y - L.platR) - 4)}" font-size="11" text-anchor="middle" fill="${ACC}" ${FONT}>${RULE_MARK[G.kind]}</text>`;
    // 读到了什么 → 哪条规则 → 单元做什么
    const ty = by + 222;
    const watch = b.read.watching;
    const wCat = bodies.find((o) => o.kind === 'cat' && o.id === watch);
    const cells = [
      ['读到', `人 ${b.n} ${b.read.posture === 'sit' ? '坐着' : b.read.posture === 'walk' ? '走着' : '站着'}${wCat ? ` · 看猫 ${wCat.n}` : ''}${gCat ? ` · 猫 ${gCat.n} ${gCat.onTop ? '在台上' : '在地面'}` : ''}`],
      ['规则', `${RULE_MARK[G.kind]} ${G.kind === 'meet' ? '落座，猫未到座位前方那台' : '落座，给猫铺下一步'}`],
      ['单元', `第 ${G.u + 1} 台落下 · 此刻 ${(Math.min(1, deg) * 100).toFixed(0)}%`],
    ];
    const cw = PW / 3;
    cells.forEach(([k, v], i) => {
      const cx = x + i * cw;
      g += `<text x="${f1(cx)}" y="${ty}" font-size="9.5" fill="${MUTE}" ${FONT}>${k}</text><text x="${f1(cx)}" y="${ty + 16}" font-size="10.5" fill="${i ? ACC : INK}" ${FONT}>${esc(v)}</text>`;
      if (i) g += `<line x1="${f1(cx - 22)}" y1="${ty + 6}" x2="${f1(cx - 10)}" y2="${ty + 6}" stroke="${INK}" stroke-width="0.8"/>` + arrowHead(cx - 8, ty + 6, 0, INK, 5);
    });
  }

  // ── 图例一行 ──
  const ly = H - 26;
  g += `<line x1="${M}" y1="${ly - 20}" x2="${W - M}" y2="${ly - 20}" stroke="${INK}" stroke-width="0.6"/>`;
  let lx = M;
  const leg = (svg, label, w) => {
    g += svg(lx) + `<text x="${lx + 22}" y="${ly + 4}" font-size="10.5" fill="#444" ${FONT}>${esc(label)}</text>`;
    lx += w;
  };
  leg((X0) => `<rect x="${X0 + 2}" y="${ly - 6}" width="12" height="12" fill="${INK}"/>`, '摄像头', 86);
  leg((X0) => `<circle cx="${X0 + 8}" cy="${ly}" r="2.2" fill="${INK}"/>`, '这台看见的关键点', 136);
  leg((X0) => `<circle cx="${X0 + 8}" cy="${ly}" r="2.2" fill="#fff" stroke="${INK}" stroke-width="0.8"/>`, '在画面里但被挡住', 136);
  leg((X0) => `<rect x="${X0 + 1}" y="${ly - 6}" width="14" height="12" fill="none" stroke="${MUTE}" stroke-width="0.9"/>`, '落下的单元', 106);
  leg((X0) => `<rect x="${X0 + 1}" y="${ly - 6}" width="14" height="12" fill="none" stroke="${FAINT}" stroke-width="0.9"/>`, '家具', 70);
  leg((X0) => `<rect x="${X0 + 1}" y="${ly - 6}" width="14" height="12" fill="${ACC}" fill-opacity="0.18" stroke="${ACC}" stroke-width="1.4"/>`, '这一格要看的', 110);
  g += `<text x="${W - M}" y="${ly + 4}" font-size="10" text-anchor="end" fill="${MUTE}" ${FONT}>站上的模型把 01–03 当成已知；04–06 是 Lab 2-17 在算的。</text>`;
  g += `</svg>`;

  writeFileSync(join(OUT, 'principle.svg'), g);
  console.log(`种子 ${seed} · 第 ${pick.t} s · 主画面 ${MAIN + 1} 号 · 配对 ${PAIR.map((c) => c + 1).join(' / ')} 号 · 人 ${P.n}（头被 ${headSeen(P)} 台看见）${Q ? ` · 只有一台看见的：${Q.kind === 'person' ? '人' : '猫'} ${Q.n}` : ''} · 规则 ${G.kind} → 第 ${G.u + 1} 台（人 ${gPerson.n}${gCat ? ` 猫 ${gCat.n}` : ''}）`);
  const shot = async (svg, name, w, h) => {
    try {
      const require = createRequire(import.meta.url);
      const { chromium } = require('playwright');
      const b = await chromium.launch();
      const p = await b.newPage({ deviceScaleFactor: 2 });
      await p.setViewportSize({ width: w, height: h });
      await p.setContent(`<html><body style="margin:0">${svg}</body></html>`);
      await p.screenshot({ path: join(OUT, `${name}.png`), clip: { x: 0, y: 0, width: w, height: h } });
      await b.close();
      console.log(`PNG → ${join(OUT, `${name}.png`)}`);
    } catch (e) {
      console.log('（没有 playwright，只出 SVG）', e.message);
    }
  };
  await shot(g, 'principle', W, H);

  // ══════════ 样张：一条规则、三个时刻，每个时刻四台摄像头各拍到什么（课后清单 2-B2，2026-12-10）══════════
  // 课后记录第 8 条：「四个摄像头各拍到什么，判定出哪条规则被触发，单元做什么」要一一对应。先做一条规则给作者看：
  // ③ 落座、给猫铺下一步。同一场仿真里找一次完整的经过（规则成立 → 那台单元落下 → 猫上了那一台），取三刻各画一列：
  // 四台摄像头的画面（要盯住的人、猫、单元用紫色）+ 只用读数解出来的平面 + 一行「读到 → 规则 → 单元」。
  // 画面、遮挡、解算与上面那张同一份。单元约 0.67 s 落满，所以「感知」「干预」两刻只隔半秒多，人和猫几乎没动；
  // 「作用」那一刻要等猫自己走过来（这一次隔了一分多钟）。
  {
    const scan = fresh();
    const open = new Map();
    const events = [];
    const headN = (b) => (b ? b.seen.by[0].length : 0);
    let prev = new Set();
    for (let t = 0; t < 600; t += dt) {
      scan.sim.step(dt);
      scan.obs.update(scan.sim, dt);
      const now = new Set();
      R.unitReasons(scan.sim).forEach((list, u) => {
        for (const r of list) {
          if (!GUIDE.has(r.kind) || r.person === undefined || r.cat === undefined) continue;
          const key = `${u}:${r.person}:${r.cat}`;
          now.add(key);
          // 这条理由第一次出现的那一步：单元从收着开始落（一步 1/30 s，落满约 0.67 s，所以这一步的程度已经是 0.05）
          if (prev.has(key) || open.has(u) || scan.sim.t < 30 || scan.sim.act.degree[u] > 0.2) continue;
          const pb = scan.obs.bodies.find((b) => b.kind === 'person' && b.id === r.person);
          const cb = scan.obs.bodies.find((b) => b.kind === 'cat' && b.id === r.cat);
          if (!pb || !cb || !pb.seated) continue;
          open.set(u, { u, kind: r.kind, person: r.person, cat: r.cat, ts: scan.sim.t, vis: headN(pb) + headN(cb) });
        }
      });
      prev = now;
      for (const [u, e] of open) {
        const d = scan.sim.act.degree[u];
        if (!e.tFull && d >= 0.98) e.tFull = scan.sim.t;
        const pb = scan.obs.bodies.find((b) => b.kind === 'person' && b.id === e.person);
        const cb = scan.obs.bodies.find((b) => b.kind === 'cat' && b.id === e.cat);
        const un = L.units[u];
        if (e.tFull && pb && cb && cb.onTop && Math.hypot(cb.truth[2].x - un.x, cb.truth[2].y - un.y) < L.platR) {
          e.tArr = scan.sim.t + 1;
          e.pc = Math.hypot(cb.truth[2].x - pb.truth[2].x, cb.truth[2].y - pb.truth[2].y);
          e.still = pb.seated;
          events.push(e);
          open.delete(u);
        } else if (scan.sim.t - e.ts > 120 || (e.tFull && d < 0.02)) open.delete(u);
      }
    }
    // 先取「座位前方那台」的一次（猫到了就是相遇），人到最后还坐着、两者相距在共温带里；再按两个头被几台看见排
    const rank = (e) => (e.kind === 'meet' && e.still && e.pc > 0.5 && e.pc < 1.6 ? 100 : e.still ? 50 : 0) + e.vis;
    events.sort((a, b) => rank(b) - rank(a) || a.ts - b.ts);
    if (!events.length) console.log('（样张：这一场里没有找到一次完整的「落座 → 落下 → 猫上台」，换个种子）');
    else {
      const E = events[0];
      const U = L.units[E.u];
      const goto = (t) => {
        ({ sim, obs } = fresh());
        while (sim.t < t - 1e-6) { sim.step(dt); obs.update(sim, dt); }
        bodies = obs.bodies;
        deployed = L.units.filter((u) => u.i !== E.u && sim.act.degree[u.i] >= 0.5);
      };
      const CW = PW, FW = (CW - 8) / 2, FH = FW / AR;
      const PS = 190;
      const SW = M * 2 + CW * 3 + GAP * 2;
      const SH = 96 + HEAD + 8 + FH * 2 + 8 + 16 + PS + 58;
      let q = `<svg xmlns="http://www.w3.org/2000/svg" width="${SW}" height="${f1(SH)}" viewBox="0 0 ${SW} ${f1(SH)}"><rect width="${SW}" height="${f1(SH)}" fill="${PAPER}"/>`;
      q += `<text x="${M}" y="40" font-size="20" font-weight="600" fill="${INK}" ${FONT}>一条规则的样张：四台摄像头拍到什么，判定出哪条规则，单元做什么</text>`;
      const cols = [
        { no: '感知', t: E.ts, name: '访客坐下的那一刻' },
        { no: '干预', t: E.tFull, name: '那台单元落下了' },
        { no: '作用', t: E.tArr, name: '猫上了那一台' },
      ];
      const line3 = [];
      cols.forEach((c, k) => {
        goto(c.t);
        const x = M + k * (CW + GAP), y = 96;
        const pb = bodies.find((b) => b.kind === 'person' && b.id === E.person);
        const cb = bodies.find((b) => b.kind === 'cat' && b.id === E.cat);
        const deg = Math.min(1, sim.act.degree[E.u]);
        const top = topOf(E.u);
        const zU = top;
        q += `<text x="${x}" y="${y + 18}" font-size="15" font-weight="600" fill="${INK}" ${FONT}><tspan fill="${ACC}">${c.no}</tspan>  ${esc(c.name)}</text><text x="${x + CW}" y="${y + 18}" font-size="10.5" text-anchor="end" fill="${MUTE}" ${MONO}>t = ${c.t.toFixed(1)} s</text><line x1="${x}" y1="${y + HEAD - 4}" x2="${x + CW}" y2="${y + HEAD - 4}" stroke="${INK}" stroke-width="0.8"/>`;
        // 四台摄像头的画面
        cams.forEach((_, ci) => {
          const fx = x + (ci % 2) * (FW + 8), fy = y + HEAD + 8 + Math.floor(ci / 2) * (FH + 8);
          const im = image(ci, fx, fy, FW);
          q += im.s;
          // 那台单元：落满以后用紫色画台面一圈和吊杆；刚开始落的那一刻画面里还没有它
          if (deg >= 0.98) {
            const seg3 = (a, b, sw) => { let d = ''; let pen = false; for (let i = 0; i <= 16; i++) { const tt = i / 16; const w = im.px({ x: a.x + (b.x - a.x) * tt, y: a.y + (b.y - a.y) * tt, z: a.z + (b.z - a.z) * tt }); if (!w.ok) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${f1(w.x)},${f1(w.y)} `; pen = true; } return d ? `<path d="${d}" fill="none" stroke="${ACC}" stroke-width="${sw}"/>` : ''; };
            const cn = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: U.x + a * L.platR, y: U.y + b * L.platR, z: zU }));
            q += `<g clip-path="url(#${im.id})">`;
            for (let i = 0; i < 4; i++) q += seg3(cn[i], cn[(i + 1) % 4], 1.6);
            q += seg3({ x: U.x, y: U.y, z: zU }, { x: U.x, y: U.y, z: CEIL }, 0.9) + `</g>`;
          }
          for (const b of bodies) if (b !== pb && b !== cb) q += imageBody(im, ci, b, { mute: true, dot: 1.3 });
          if (pb) q += imageBody(im, ci, pb, { acc: true, dot: 2 });
          if (cb) q += imageBody(im, ci, cb, { acc: true, dot: 2 });
          q += im.frame + camTag(fx + 5, fy + 5, ci);
          // 这一台看见这个人、这只猫各几个点
          const cnt = (b) => (b ? b.seen.by.filter((l) => l.includes(ci)).length : 0);
          q += `<rect x="${f1(fx + FW - 106)}" y="${f1(fy + FH - 17)}" width="105" height="16" fill="#fff"/><text x="${f1(fx + FW - 5)}" y="${f1(fy + FH - 6)}" font-size="9" text-anchor="end" fill="${ACC}" ${MONO}>人 ${cnt(pb)}/15 · 猫 ${cnt(cb)}/7</text>`;
        });
        // 只用读数解出来的平面：这个人、这只猫画在解出的位置上，连到看见它的头的那几台
        const py = y + HEAD + 8 + FH * 2 + 8 + 16;
        const pl = plan(x, py, PS, { camR: 3, camNo: true });
        q += pl.svg;
        q += `<rect x="${f1(pl.X(U.x - L.platR))}" y="${f1(pl.Y(U.y - L.platR))}" width="${f1(2 * L.platR * pl.sc)}" height="${f1(2 * L.platR * pl.sc)}" fill="${ACC}" fill-opacity="${deg >= 0.98 ? 0.22 : 0}" stroke="${ACC}" stroke-width="1.6" ${deg < 0.98 ? 'stroke-dasharray="3 2"' : ''}/>`;
        for (const b of bodies) if (b !== pb && b !== cb) q += planBody(pl, b).replace(new RegExp(INK, 'g'), MUTE);
        for (const b of [pb, cb]) {
          if (!b) continue;
          const e0 = b.est[0] ?? b.truth[0];
          for (const ci of b.seen.by[0]) q += `<line x1="${f1(pl.X(cams[ci].x))}" y1="${f1(pl.Y(cams[ci].y))}" x2="${f1(pl.X(e0.x))}" y2="${f1(pl.Y(e0.y))}" stroke="${ACC}" stroke-width="0.6"/>`;
          q += planBody(pl, { ...b, truth: b.truth.map((p, i) => b.est[i] ?? p) }, { acc: true });
        }
        // 右边：读到 → 规则 → 单元（各一行，只留名字和数）
        const tx = x + PS + 18;
        const dist = pb && cb ? Math.hypot((pb.est[2] ?? pb.truth[2]).x - (cb.est[2] ?? cb.truth[2]).x, (pb.est[2] ?? pb.truth[2]).y - (cb.est[2] ?? cb.truth[2]).y) : NaN;
        const post = pb ? (pb.read.posture === 'sit' ? '坐着' : pb.read.posture === 'walk' ? '走着' : pb.read.posture === 'stand' ? '站着' : '读不出') : '—';
        const rows = [
          ['读到', `人 ${pb?.n ?? '—'} ${post}（头被 ${headN(pb)} 台看见）`],
          ['', `猫 ${cb?.n ?? '—'} ${cb?.onTop ? '在台上' : '在地面'}（头被 ${headN(cb)} 台看见）`],
          ['', `人到猫 ${Number.isFinite(dist) ? dist.toFixed(2) : '—'} m`],
          ['规则', k < 2 ? `③ ${E.kind === 'meet' ? '落座，猫未到座位前方那台' : '落座，给猫铺下一步'}` : E.kind === 'meet' ? '④ 相遇' : '③ 这一步走完'],
          ['单元', `第 ${E.u + 1} 台 · ${k === 0 ? '开始落' : k === 1 ? `落满 · 台面 ${top.toFixed(2)} m` : E.kind === 'meet' ? '保持不动' : '猫在上面'}`],
        ];
        rows.forEach(([kk, v], i) => {
          const ry = py + 16 + i * 22 + (i >= 3 ? 14 : 0) + (i >= 4 ? 8 : 0);
          if (kk) q += `<text x="${tx}" y="${ry}" font-size="9.5" fill="${MUTE}" ${FONT}>${kk}</text>`;
          q += `<text x="${tx + 34}" y="${ry}" font-size="10.5" fill="${i >= 3 ? ACC : INK}" ${FONT}>${esc(v)}</text>`;
        });
        line3.push(`${c.no} t ${c.t.toFixed(1)} s · 落到 ${(deg * 100).toFixed(0)}% · 人 ${post} · 猫${cb?.onTop ? '在台上' : '在地面'} · 人到猫 ${Number.isFinite(dist) ? dist.toFixed(2) : '—'} m`);
      });
      q += `<text x="${M}" y="64" font-size="11.5" fill="#555" ${FONT}>Lab 2-15 标准场景 · 种子 ${seed} · 访客 ${bodies.find((b) => b.kind === 'person' && b.id === E.person)?.n} 与猫 ${bodies.find((b) => b.kind === 'cat' && b.id === E.cat)?.n}。画面、遮挡、解算与站上同一份；检测画成没有误差。</text>`;
      // 图例
      const ly2 = SH - 22;
      q += `<line x1="${M}" y1="${f1(ly2 - 18)}" x2="${SW - M}" y2="${f1(ly2 - 18)}" stroke="${INK}" stroke-width="0.6"/>`;
      let lx2 = M;
      const leg2 = (svg, label, w) => { q += svg(lx2) + `<text x="${lx2 + 22}" y="${f1(ly2 + 4)}" font-size="10.5" fill="#444" ${FONT}>${esc(label)}</text>`; lx2 += w; };
      leg2((X0) => `<rect x="${X0 + 2}" y="${f1(ly2 - 6)}" width="12" height="12" fill="${INK}"/>`, '摄像头', 86);
      leg2((X0) => `<circle cx="${X0 + 8}" cy="${f1(ly2)}" r="2.2" fill="${ACC}"/>`, '这条规则里的人、猫、单元', 180);
      leg2((X0) => `<circle cx="${X0 + 8}" cy="${f1(ly2)}" r="2.2" fill="#fff" stroke="${ACC}" stroke-width="0.8"/>`, '在画面里但被挡住', 136);
      leg2((X0) => `<circle cx="${X0 + 8}" cy="${f1(ly2)}" r="2" fill="${MUTE}"/>`, '别的人和猫', 100);
      leg2((X0) => `<line x1="${X0 + 1}" y1="${f1(ly2)}" x2="${X0 + 16}" y2="${f1(ly2)}" stroke="${ACC}" stroke-width="0.8"/>`, '看见头的那几台到解出的位置', 200);
      q += `</svg>`;
      writeFileSync(join(OUT, 'rule-sample.svg'), q);
      console.log(`样张：规则 ③ · 第 ${E.u + 1} 台 · ${line3.join(' ｜ ')}`);
      await shot(q, 'rule-sample', SW, Math.ceil(SH));
    }
  }
} finally {
  await server.close();
}
