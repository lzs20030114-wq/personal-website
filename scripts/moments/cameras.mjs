// 2-B2 样张：一条规则从摄像头的画面到单元（2026-12-12，课后记录第 8 条「四个摄像头各拍到什么，判定出哪条规则被触发，
// 单元做什么」；作者「四个摄像头得到了什么输入，然后进行了什么改变」）。
//
// 用的是案例页 FIG.06（坐着引猫到相遇）同一场：Lab 2-16 的 stillsit 脚本，同样四个时刻（6.8 · 10 · 20.5 · 47 s）。
// 这个 3×3 的场地放回 8×8 的房间（与 cohabit-vignette.test.ts「stillsit 与仿真一致」同一种放法：场地是大房间第 2–4 行、
// 第 5–7 列），四台摄像头装在大房间的四个上角（cohabit-sense 的 corners4：离地 3.4 m，100° × 70°，对准房间中心）。
//
// 每个时刻四行：
//   1. 四台摄像头的画面：针孔投影（sense-view.camProject），只画点和线。这台看得见的关键点实心，在框里但被挡的空心；
//      挡视线的是家具、落下的单元、人的身体（cohabit-sense 的同一套遮挡）。
//   2. 读到的：每个关键点用看见它的几条视线求交（sense-solve.triangulate），再读人坐没坐、看着哪只猫，猫在地面还是台上
//      （readPerson / readCat，Lab 2-17 同一份）。另有座位压力与吊杆称重两路，按规则文档写的直接读。
//   3. 判定：规则文档 §4 ③ ④（落座、猫未到座位前方那台 · 相遇）。
//   4. 单元：案例页 FIG.06 那一格的线稿与记号（public/work/letting-agent/rules/08-k.webp + rule-figures.data.json），不重画。
// 视线按真实投影，没有另加检测误差；与 Lab 2-17 一样，「看得见就检得出」是假设（找关键点那一步站上没有做）。
//
//   node scripts/moments/cameras.mjs [输出目录=项目二_摄像头与规则] [zh|en]
// 写出 sit-cameras(-en).svg、.png（用预装的 Chromium 栅格化）与 sit-cameras.json（每个时刻的读数）。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { PLATE } from './draw.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [OUT = join(root, '项目二_摄像头与规则'), LANG = 'zh'] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const EN = LANG === 'en';
const T = (zh, en) => (EN ? en : zh);

const { INK, MID, PALE, DIM } = PLATE;
const PAPER = '#fbfaf7';
const ACC = '#5b3fa6'; // 项目二的紫：只给这条规则里的人和猫
const FONT = `font-family="'Noto Sans CJK SC','PingFang SC','Source Han Sans SC','Archivo',sans-serif"`;
const MONO = `font-family="'JetBrains Mono','DejaVu Sans Mono',monospace"`;
const f1 = (v) => Math.round(v * 10) / 10;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

const TIMES = [6.8, 10, 20.5, 47];
const SIT_AT = 6; // stillsit 里访客坐下的那一刻

const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
let svg = '';
const record = [];
try {
  const VG = await server.ssrLoadModule('/src/lib/space/cohabit-vignette.ts');
  const solid = await server.ssrLoadModule('/src/lib/space/cohabit-solid.ts');
  const S = await server.ssrLoadModule('/src/lib/space/cohabit-sense.ts');
  const V = await server.ssrLoadModule('/src/lib/space/sense-view.ts');
  const SV = await server.ssrLoadModule('/src/lib/space/sense-solve.ts');
  const { COHABIT } = await server.ssrLoadModule('/src/lib/space/cohabit.ts');
  const { roofToward } = solid;

  // ── 场地放回大房间 ──
  const big = solid.standardSceneSim('live');
  const BL = big.layout;
  const bigUnit = (i) => BL.units[(2 + Math.floor(i / 3)) * 8 + 5 + (i % 3)];
  const vl = VG.vignetteLayout(3);
  const dx = bigUnit(4).x - vl.units[4].x;
  const dy = bigUnit(4).y - vl.units[4].y;
  const half = BL.roomM / 2;
  // 场地坐标：摄像头与房间都挪到场地的坐标里，场地里的东西不动
  const cams = S.cameraLayout('corners4', BL.roomM).map((c) => ({ ...c, x: c.x - dx, y: c.y - dy }));
  const room = { x0: -half - dx, x1: half - dx, y0: -half - dy, y1: half - dy };

  // 同样的椅子、坐着的人、地上的猫放进 8×8 的仿真，第一刻的判定由仿真给（与守门同一种放法）
  const vs = new VG.VignetteSim('stillsit');
  const script = VG.vignetteScript('stillsit');
  let simCheck = null;
  {
    while (big.people.length) big.removeLastPerson();
    while (big.cats.length) big.removeLastCat();
    while (big.furniture.length) big.removeFurniture(0);
    const chair = script.furniture[0];
    const k = big.addFurniture('chair');
    big.rotateFurniture(k, big.furniture[k].face[1] > 0 ? -Math.PI / 2 : Math.PI / 2);
    big.moveFurniture(k, chair.x + dx, chair.y + dy);
    big.addPerson(big.seats[0].x, big.seats[0].y);
    const cat = big.addCat(bigUnit(2));
    big.act.degree[bigUnit(2).i] = 0;
    cat.unit = null;
    cat.walker.place(script.cats[0][0].x + dx, script.cats[0][0].y + dy);
    big.step(0.05);
    const toSmall = (u) => [0, 1, 2, 3, 4, 5, 6, 7, 8].find((i) => bigUnit(i).i === u);
    simCheck = { guide: big.guides.map((g) => g.path.map(toSmall)), table: toSmall(big.layout.units.findIndex((u) => big.tableBy[u.i] === k)) };
    void roofToward;
  }

  const furn = S.furnitureScene(vs);
  const seat = vs.seats[0];
  const NAME = ['A', 'B', 'C', 'D'];
  // 场地里每台的字母：与案例页 FIG.06 的平面图一致用 (行,列)
  const cellName = (i) => `${Math.floor(i / 3) + 1},${(i % 3) + 1}`;

  const frames = TIMES.map((t) => {
    vs.restart();
    vs.step(t);
    const L = vs.layout;
    // 挡视线的东西
    const cyls = [];
    const boxes = [...furn];
    const unitGeo = [];
    for (const u of L.units) {
      const deg = vs.act.degree[u.i];
      if (deg <= 1e-3) continue;
      const top = vs.topOf(u.i);
      const c0 = cyls.length;
      const b0 = boxes.length;
      S.unitOccluders(L, u.x, u.y, deg, top, cyls, boxes);
      const form = vs.formOf(u.i);
      unitGeo.push({ i: u.i, deg, top, cyls: cyls.slice(c0), boxes: boxes.slice(b0), two: !!form.bands, toward: form.toward });
    }
    const p = vs.people[0];
    const seated = p.seated;
    cyls.push({ x: p.walker.x, y: p.walker.y, r: S.SENSE_BODY.r, z0: 0, z1: seated ? S.SENSE_BODY.seatH : S.SENSE_BODY.standH, owner: 0, body: true });
    const scene = { cyls, boxes };
    // 真实的关键点
    const pk = V.personKeypoints({ x: p.walker.x, y: p.walker.y, heading: p.walker.heading, gaze: p.walker.gaze, pose: seated ? 'sit' : 'stand', lean: seated && p.watching !== null });
    const c = vs.cats[0];
    const sup = vs.supportOf(c);
    const cBase = c.h ?? (sup.length ? vs.topOf(sup[0].i) : S.floorSurface(furn, c.walker.x, c.walker.y));
    const cPose = c.state === 'walk' ? 'walk' : c.state === 'lie' ? 'lie' : 'sit';
    // 台上的猫在立体里绕着芯坐（与 SenseObserver 同一种挪法）：脚本给台心时按朝向挪到芯外
    let cx = c.walker.x;
    let cy = c.walker.y;
    if (sup.length === 1) {
      const u = sup[0];
      const r = L.mastR + S.SENSE_BODY.catR;
      if (Math.hypot(cx - u.x, cy - u.y) < r) {
        const a = VG.catRingAngle(c.walker.heading);
        cx = u.x + Math.cos(a) * r;
        cy = u.y + Math.sin(a) * r;
      }
    }
    const ck = V.catKeypoints({ x: cx, y: cy, heading: c.walker.heading, base: cBase, pose: cPose });
    const pSeen = V.seenBy(scene, cams, pk, 0, { nose: 1, head: 0, gaze: p.walker.gaze, half: S.CAM.FACE });
    const cSeen = V.seenBy(scene, cams, ck, -1);
    // 解算：看见这个点的每台摄像头给一条视线，两条以上求交
    const solve = (pts, seen) => {
      const est = [];
      const ok = [];
      pts.forEach((q, k) => {
        const rays = seen.by[k].map((ci) => SV.rayTo(cams[ci], q));
        const tri = rays.length >= 2 ? SV.triangulate(rays) : null;
        est.push(tri ?? q);
        ok.push(!!tri);
      });
      return { est, ok };
    };
    const pS = solve(pk, pSeen);
    const cS = solve(ck, cSeen);
    const catAt = cS.ok[2] ? cS.est[2] : null;
    // 猫站的面：地面 / 家具顶面 / 落着的台面里离读到的高度最近的那个
    let catPlace = null;
    if (catAt) {
      const zg = catAt.z - 0.17;
      const cands = [{ z: S.floorSurface(furn, catAt.x, catAt.y), place: 'floor', u: -1 }];
      for (const g of unitGeo) {
        const u = L.units[g.i];
        if (g.deg < 0.5 || Math.hypot(catAt.x - u.x, catAt.y - u.y) > L.platR * 1.15) continue;
        cands.push({ z: g.top, place: 'unit', u: g.i });
      }
      catPlace = cands.reduce((a, b) => (Math.abs(b.z - zg) < Math.abs(a.z - zg) ? b : a));
    }
    const faceSeen = pSeen.by[1].length > 0;
    const pr = SV.readPerson(pS.est, pS.ok, 0, { face: faceSeen ? p.walker.gaze : null, prev: p.walker.heading, moveDir: null }, catAt ? [{ id: 0, x: catAt.x, y: catAt.y }] : [], false, { d: COHABIT.GAZE_D, half: COHABIT.GAZE_HALF.person });
    const cr = SV.readCat(cS.est, cS.ok, 0, false, catPlace?.z);
    const hips = [9, 12].filter((k) => pS.ok[k]).map((k) => pS.est[k]);
    const pAt = hips.length ? { x: hips.reduce((a, q) => a + q.x, 0) / hips.length, y: hips.reduce((a, q) => a + q.y, 0) / hips.length } : null;
    const distSeat = catAt ? Math.hypot(catAt.x - seat.x, catAt.y - seat.y) : null;
    const camsSee = (seen) => cams.map((_, ci) => seen.by.some((list) => list.includes(ci)));
    return {
      t,
      unitGeo,
      pk,
      ck,
      pSeen,
      cSeen,
      pS,
      cS,
      person: { posture: pr.posture, watching: pr.watching, gazeFrom: pr.gazeFrom, seatPressure: seated, cams: camsSee(pSeen), at: pAt },
      cat: { posture: cr.posture, place: catPlace?.place ?? 'unknown', unit: catPlace?.u ?? -1, weight: sup.length === 1 ? sup[0].i : -1, cams: camsSee(cSeen), at: catAt, dist: distSeat },
      degree: L.units.map((u) => vs.act.degree[u.i]),
    };
  });

  // ── 版面 ──
  const M = 34;
  const LBL = 118; // 左边一列：行名
  const CW = 330;
  const GAP = 26;
  const AR = Math.tan(S.CAM.HFOV / 2) / Math.tan(S.CAM.VFOV / 2);
  const FW = (CW - 8) / 2;
  const FH = FW / AR;
  const Y_HEAD = 92;
  const Y_CAM = Y_HEAD + 40;
  const H_CAM = FH * 2 + 8;
  const Y_READ = Y_CAM + H_CAM + 34;
  const H_READ = 150;
  const Y_RULE = Y_READ + H_READ + 30;
  const H_RULE = 46;
  const Y_OUT = Y_RULE + H_RULE + 30;
  const H_OUT = (CW * 1126) / 1400;
  const W = M * 2 + LBL + CW * 4 + GAP * 3;
  const H = Math.ceil(Y_OUT + H_OUT + 58);
  const colX = (k) => M + LBL + k * (CW + GAP);
  let clipN = 0;

  svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${PAPER}"/>`;
  svg += `<text x="${M}" y="${M + 18}" font-size="19" font-weight="600" fill="${INK}" ${FONT}>${esc(T('访客坐着 · 从四台摄像头的画面到单元', 'Seated visitor · from four camera images to the units'))}</text>`;
  svg += `<text x="${M}" y="${M + 42}" font-size="12.5" fill="${MID}" ${FONT}>${esc(T('规则文档 §4 ③ ④ · 案例页 FIG.06 同一场 · 摄像头在 6.64 m 见方房间的四个上角，离地 3.4 m', 'Rules §4 ③ ④ · same scene as FIG.06 · cameras in the four upper corners of the 6.64 m room, 3.4 m up'))}</text>`;

  // 左列：行名 + 整间房的小平面（四台摄像头、这一格场地）
  const rowName = (y, h, zh, en, sub) => {
    let s = `<line x1="${M}" y1="${f1(y)}" x2="${M + LBL - 14}" y2="${f1(y)}" stroke="${INK}" stroke-width="0.9"/>`;
    s += `<text x="${M}" y="${f1(y + 18)}" font-size="14" font-weight="600" fill="${INK}" ${FONT}>${esc(T(zh, en))}</text>`;
    if (sub) s += `<text x="${M}" y="${f1(y + 36)}" font-size="10.5" fill="${MID}" ${FONT}>${esc(sub)}</text>`;
    return s;
  };
  svg += rowName(Y_CAM, H_CAM, '输入', 'Input', T('四个上角的摄像头', 'four corner cameras'));
  svg += rowName(Y_READ, H_READ, '读到的', 'Read', T('视线求交 + 压力 · 称重', 'rays intersected + seat · load cells'));
  svg += rowName(Y_RULE, H_RULE, '判定', 'Rule', '');
  svg += rowName(Y_OUT, H_OUT, '单元', 'Units', T('案例页 FIG.06', 'case page FIG.06'));
  // 小平面
  {
    const size = 92;
    const x0 = M;
    const y0 = Y_CAM + 52;
    const sc = size / BL.roomM;
    const X = (x) => x0 + (x - room.x0) * sc;
    const Y = (y) => y0 + (y - room.y0) * sc;
    let s = `<rect x="${x0}" y="${y0}" width="${size}" height="${size}" fill="#fff" stroke="${INK}" stroke-width="0.9"/>`;
    for (let i = 1; i < 8; i++) {
      const v = (i * BL.roomM) / 8;
      s += `<line x1="${f1(x0 + v * sc)}" y1="${y0}" x2="${f1(x0 + v * sc)}" y2="${y0 + size}" stroke="${PALE}" stroke-width="0.4"/><line x1="${x0}" y1="${f1(y0 + v * sc)}" x2="${x0 + size}" y2="${f1(y0 + v * sc)}" stroke="${PALE}" stroke-width="0.4"/>`;
    }
    const p = vl.pitchM;
    s += `<rect x="${f1(X(-1.5 * p))}" y="${f1(Y(-1.5 * p))}" width="${f1(3 * p * sc)}" height="${f1(3 * p * sc)}" fill="${PALE}" fill-opacity="0.55" stroke="${INK}" stroke-width="0.9"/>`;
    cams.forEach((c, ci) => {
      const cx = X(c.x);
      const cy = Y(c.y);
      s += `<rect x="${f1(cx - 4)}" y="${f1(cy - 4)}" width="8" height="8" fill="${INK}"/>`;
      // 朝向：一小段视线
      s += `<line x1="${f1(cx)}" y1="${f1(cy)}" x2="${f1(cx + Math.cos(c.yaw) * 16)}" y2="${f1(cy + Math.sin(c.yaw) * 16)}" stroke="${INK}" stroke-width="0.8"/>`;
      const ox = c.x < 0 ? -9 : 9;
      const oy = c.y < 0 ? -6 : 13;
      s += `<text x="${f1(cx + ox)}" y="${f1(cy + oy)}" font-size="9.5" text-anchor="middle" fill="${INK}" ${MONO}>${NAME[ci]}</text>`;
    });
    svg += s;
  }

  // ── 摄像头的画面 ──
  const P3 = (x, y, z) => ({ x, y, z });
  const CEIL = S.SENSE_GEOM.ceiling;
  /** 取景框：此刻的人、猫、落下的单元（台面与离地 2.3 m 以下的布束）在整幅画面里的外接框，外留 35%，按画面比例补齐；
   *  不小于整幅的 40%、不大于整幅 */
  const cropOf = (full, fr) => {
    const pts = [...fr.pk, ...fr.ck];
    for (const g of fr.unitGeo) {
      for (const c of g.cyls) pts.push(P3(c.x, c.y, Math.max(0, c.z0)), P3(c.x, c.y, Math.min(2.3, c.z1)));
      for (const bx of g.boxes) for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pts.push(P3(bx.cx + u * bx.hx, bx.cy + v * bx.hy, bx.z1));
    }
    const q = pts.map(full).filter((v) => v.ok);
    const bx0 = Math.min(...q.map((v) => v.x));
    const bx1 = Math.max(...q.map((v) => v.x));
    const by0 = Math.min(...q.map((v) => v.y));
    const by1 = Math.max(...q.map((v) => v.y));
    let w = Math.max((bx1 - bx0) * 1.35, FW * 0.4);
    let h = Math.max((by1 - by0) * 1.35, FH * 0.4);
    if (w / h > FW / FH) h = (w * FH) / FW;
    else w = (h * FW) / FH;
    if (w > FW) {
      w = FW;
      h = FH;
    }
    const cx = Math.max(w / 2, Math.min(FW - w / 2, (bx0 + bx1) / 2));
    const cy = Math.max(h / 2, Math.min(FH - h / 2, (by0 + by1) / 2));
    return { x: cx - w / 2, y: cy - h / 2, k: FW / w };
  };
  const image = (fr, ci, x0, y0) => {
    const cam = cams[ci];
    const id = `cc${clipN++}`;
    // 取景：整幅画面里人、猫和这一格场地所在的那一块（放大），角上的小框标出它在整幅画面里的位置
    const full = (q) => {
      const r = V.camProject(cam, q);
      return { x: ((r.u + 1) / 2) * FW, y: ((1 - r.v) / 2) * FH, ok: r.front && Math.abs(r.u) <= 1.8 && Math.abs(r.v) <= 1.8 };
    };
    const win = cropOf(full, fr);
    const px = (q) => {
      const r = full(q);
      return { x: x0 + (r.x - win.x) * win.k, y: y0 + (r.y - win.y) * win.k, ok: r.ok };
    };
    const seg = (a, b, stroke, sw, dash = '') => {
      let d = '';
      let pen = false;
      const N = 20;
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const q = px(P3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t));
        if (!q.ok) {
          pen = false;
          continue;
        }
        d += `${pen ? 'L' : 'M'}${f1(q.x)},${f1(q.y)} `;
        pen = true;
      }
      return d ? `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>` : '';
    };
    const poly = (pts, stroke, sw, fill = 'none') => {
      const q = pts.map(px);
      if (q.some((v) => !v.ok)) return pts.map((a, k) => seg(a, pts[(k + 1) % pts.length], stroke, sw)).join('');
      return `<polygon points="${q.map((v) => `${f1(v.x)},${f1(v.y)}`).join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
    };
    let s = `<clipPath id="${id}"><rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(FW)}" height="${f1(FH)}"/></clipPath><rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(FW)}" height="${f1(FH)}" fill="#fff"/><g clip-path="url(#${id})">`;
    // 地面格线（一格一台单元）、墙脚与墙角
    for (let i = 0; i <= 8; i++) {
      const v = (i * BL.roomM) / 8;
      const edge = i === 0 || i === 8;
      s += seg(P3(room.x0 + v, room.y0, 0), P3(room.x0 + v, room.y1, 0), edge ? MID : '#ebe7de', edge ? 0.8 : 0.45);
      s += seg(P3(room.x0, room.y0 + v, 0), P3(room.x1, room.y0 + v, 0), edge ? MID : '#ebe7de', edge ? 0.8 : 0.45);
    }
    for (const [x, y] of [[room.x0, room.y0], [room.x1, room.y0], [room.x1, room.y1], [room.x0, room.y1]]) s += seg(P3(x, y, 0), P3(x, y, CEIL), MID, 0.6);
    // 这一格场地
    const p = vl.pitchM;
    s += poly([P3(-1.5 * p, -1.5 * p, 0), P3(1.5 * p, -1.5 * p, 0), P3(1.5 * p, 1.5 * p, 0), P3(-1.5 * p, 1.5 * p, 0)], DIM, 0.7);
    // 家具（顶面）
    for (const b of furn) {
      const c4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => P3(b.cx + u * b.hx * b.c + v * b.hy * b.s, b.cy - u * b.hx * b.s + v * b.hy * b.c, b.z1));
      s += poly(c4, MID, 0.7, '#f3f1ec');
    }
    // 落下的单元：遮挡模型里那几样（布束 / 芯、吊杆、台面）
    for (const g of fr.unitGeo) {
      for (const c of g.cyls) s += seg(P3(c.x, c.y, c.z0), P3(c.x, c.y, Math.min(c.z1, CEIL)), INK, c.r > 0.05 ? 1.2 : 0.6);
      for (const b of g.boxes) {
        const c4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => P3(b.cx + u * b.hx, b.cy + v * b.hy, b.z1));
        s += poly(c4, INK, 0.9, '#e9e6df');
      }
      if (g.two && g.deg >= 1 - 1e-3) {
        // 两层台的上层：背向敞开方向的那半圈（示意）
        const u = vs.layout.units[g.i];
        const R = vs.layout.platR;
        const a = g.toward ?? 0;
        const zt = g.top + VG.UPPER_ABOVE;
        const back = [-1, 1].map((k) => P3(u.x - Math.cos(a) * R + k * -Math.sin(a) * R, u.y - Math.sin(a) * R + k * Math.cos(a) * R, zt));
        const mid = [1, -1].map((k) => P3(u.x + k * -Math.sin(a) * R, u.y + k * Math.cos(a) * R, zt));
        s += poly([back[0], back[1], mid[0], mid[1]], INK, 0.9, '#e9e6df');
      }
    }
    // 人和猫：骨架线 + 关键点（这台看见 = 实心，在框里却被挡 = 空心）
    const body = (pts, seen, links) => {
      const q = pts.map(px);
      const sees = (k) => seen.by[k].includes(ci);
      const inFrame = (k) => sees(k) || seen.blocked[k].includes(ci);
      let b = '';
      for (const [a, c] of links) {
        if (!inFrame(a) || !inFrame(c)) continue;
        const vis = sees(a) && sees(c);
        b += `<line x1="${f1(q[a].x)}" y1="${f1(q[a].y)}" x2="${f1(q[c].x)}" y2="${f1(q[c].y)}" stroke="${ACC}" stroke-width="${vis ? 1.1 : 0.6}"${vis ? '' : ' stroke-dasharray="2 2"'}/>`;
      }
      const vis = [];
      q.forEach((v, k) => {
        if (sees(k)) {
          vis.push(v);
          b += `<circle cx="${f1(v.x)}" cy="${f1(v.y)}" r="1.7" fill="${ACC}"/>`;
        } else if (inFrame(k)) b += `<circle cx="${f1(v.x)}" cy="${f1(v.y)}" r="1.7" fill="#fff" stroke="${ACC}" stroke-width="0.7"/>`;
      });
      if (vis.length >= 2) {
        const xs = vis.map((v) => v.x);
        const ys = vis.map((v) => v.y);
        b += `<rect x="${f1(Math.min(...xs) - 3)}" y="${f1(Math.min(...ys) - 3)}" width="${f1(Math.max(...xs) - Math.min(...xs) + 6)}" height="${f1(Math.max(...ys) - Math.min(...ys) + 6)}" fill="none" stroke="${INK}" stroke-width="0.5" stroke-dasharray="2 1.5"/>`;
      }
      return b;
    };
    s += body(fr.pk, fr.pSeen, V.PERSON_LINKS);
    s += body(fr.ck, fr.cSeen, V.CAT_LINKS);
    s += `</g><rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(FW)}" height="${f1(FH)}" fill="none" stroke="${INK}" stroke-width="0.9"/>`;
    const iw = 34;
    const ih = iw / AR;
    const ix = x0 + FW - iw - 3;
    const iy = y0 + FH - ih - 3;
    const ik = iw / FW;
    if (win.k > 1.05) s += `<rect x="${f1(ix)}" y="${f1(iy)}" width="${f1(iw)}" height="${f1(ih)}" fill="#fff" stroke="${MID}" stroke-width="0.6"/><rect x="${f1(ix + win.x * ik)}" y="${f1(iy + win.y * ik)}" width="${f1((FW / win.k) * ik)}" height="${f1((FH / win.k) * ik)}" fill="${PALE}" stroke="${INK}" stroke-width="0.5"/>`;
    s += `<rect x="${f1(x0 + 3)}" y="${f1(y0 + 3)}" width="13" height="13" fill="${INK}"/><text x="${f1(x0 + 9.5)}" y="${f1(y0 + 13.2)}" font-size="9.5" text-anchor="middle" fill="#fff" ${MONO}>${NAME[ci]}</text>`;
    return s;
  };

  // ── 读到的：场地的平面 + 解出来的人和猫 + 四台里哪几台看见 ──
  const camDots = (x, y, on) => on.map((v, ci) => `<rect x="${f1(x + ci * 10)}" y="${f1(y - 7)}" width="7" height="7" fill="${v ? INK : '#fff'}" stroke="${INK}" stroke-width="0.7"/>`).join('');
  const sitIcon = (x, y, s, fill) => `<g transform="translate(${f1(x)},${f1(y)}) scale(${s})"><circle cx="9.4" cy="4.4" r="3.3" fill="${fill}"/><path d="M7.4 8.8h4a2.2 2.2 0 0 1 2.2 2.2v4h4.6a2 2 0 0 1 2 2v10.4h-2.8v-8.6H8.6a2 2 0 0 1-2-2V11a2.2 2.2 0 0 1 .8-2.2z" fill="${fill}"/></g>`;
  const catIcon = (x, y, s, fill) => `<g transform="translate(${f1(x)},${f1(y)}) scale(${s})"><path d="M4.4 12.6 5.2 2.6 11 7.2a8 8 0 0 1 2 0L18.8 2.6l.8 10a7.9 7.9 0 1 1-15.2 0z" fill="${fill}"/></g>`;
  const readPanel = (fr, x0, y0) => {
    const size = 140;
    const L = vs.layout;
    const p = L.pitchM;
    const ext = 1.5 * p + 0.25;
    const sc = size / (2 * ext);
    const X = (x) => x0 + (x + ext) * sc;
    const Y = (y) => y0 + (y + ext) * sc;
    let s = `<rect x="${x0}" y="${y0}" width="${size}" height="${size}" fill="#fff" stroke="${INK}" stroke-width="0.8"/>`;
    for (let i = 0; i <= 3; i++) {
      const v = -1.5 * p + i * p;
      s += `<line x1="${f1(X(v))}" y1="${f1(Y(-1.5 * p))}" x2="${f1(X(v))}" y2="${f1(Y(1.5 * p))}" stroke="${PALE}" stroke-width="0.5"/><line x1="${f1(X(-1.5 * p))}" y1="${f1(Y(v))}" x2="${f1(X(1.5 * p))}" y2="${f1(Y(v))}" stroke="${PALE}" stroke-width="0.5"/>`;
    }
    for (const b of furn) {
      const c4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => `${f1(X(b.cx + u * b.hx * b.c + v * b.hy * b.s))},${f1(Y(b.cy - u * b.hx * b.s + v * b.hy * b.c))}`);
      s += `<polygon points="${c4.join(' ')}" fill="#f3f1ec" stroke="${MID}" stroke-width="0.6"/>`;
    }
    for (const g of fr.unitGeo) {
      if (g.deg < 0.5) continue;
      const u = L.units[g.i];
      s += `<rect x="${f1(X(u.x - L.platR))}" y="${f1(Y(u.y - L.platR))}" width="${f1(2 * L.platR * sc)}" height="${f1(2 * L.platR * sc)}" fill="#e9e6df" stroke="${INK}" stroke-width="0.7"/>`;
    }
    // 座位压力片
    s += `<circle cx="${f1(X(seat.x))}" cy="${f1(Y(seat.y))}" r="6" fill="none" stroke="${INK}" stroke-width="0.8" stroke-dasharray="1.6 1.4"/>`;
    // 视线（读到的）
    const pr = fr.person;
    if (pr.at && pr.watching !== null && fr.cat.at) s += `<line x1="${f1(X(pr.at.x))}" y1="${f1(Y(pr.at.y))}" x2="${f1(X(fr.cat.at.x))}" y2="${f1(Y(fr.cat.at.y))}" stroke="${ACC}" stroke-width="0.8" stroke-dasharray="3 2"/>`;
    if (pr.at) s += sitIcon(X(pr.at.x) - 8, Y(pr.at.y) - 9, 0.62, ACC);
    if (fr.cat.at) s += catIcon(X(fr.cat.at.x) - 6, Y(fr.cat.at.y) - 6, 0.52, ACC);
    // 读数
    const tx = x0 + size + 14;
    const yy = (k) => y0 + 14 + k * 21;
    const posture = { sit: T('坐', 'sitting'), stand: T('站', 'standing'), walk: T('走', 'walking'), unknown: '?' };
    const catPost = { sit: T('坐', 'sitting'), lie: T('趴', 'lying'), stand: T('站', 'standing'), walk: T('走', 'walking'), unknown: '?' };
    const place = fr.cat.place === 'unit' ? T(`台 ${cellName(fr.cat.unit)}`, `unit ${cellName(fr.cat.unit)}`) : fr.cat.place === 'floor' ? T('地面', 'floor') : T('家具', 'furniture');
    s += sitIcon(tx, yy(0) - 11, 0.5, ACC) + camDots(tx + 16, yy(0), pr.cams);
    s += `<text x="${tx + 62}" y="${yy(0)}" font-size="11" fill="${INK}" ${FONT}>${esc(posture[pr.posture])}${pr.watching !== null ? T(' · 看着猫', ' · watching the cat') : ''}</text>`;
    s += `<text x="${tx + 16}" y="${yy(1)}" font-size="10" fill="${MID}" ${FONT}>${esc(T('座位压力', 'seat pressure'))} ${pr.seatPressure ? '■' : '□'} · ${esc(pr.gazeFrom === 'face' ? T('视线按脸读', 'gaze from face') : T('脸看不见，视线按肩读', 'face hidden, gaze from shoulders'))}</text>`;
    s += catIcon(tx, yy(2) - 10, 0.5, ACC) + camDots(tx + 16, yy(2), fr.cat.cams);
    s += `<text x="${tx + 62}" y="${yy(2)}" font-size="11" fill="${INK}" ${FONT}>${esc(catPost[fr.cat.posture])} · ${esc(place)}</text>`;
    s += `<text x="${tx + 16}" y="${yy(3)}" font-size="10" fill="${MID}" ${FONT}>${esc(T('吊杆称重', 'load cell'))} ${fr.cat.weight >= 0 ? `■ ${cellName(fr.cat.weight)}` : '□'}</text>`;
    if (fr.cat.dist !== null) s += `<text x="${tx + 16}" y="${yy(4.3)}" font-size="11" fill="${INK}" ${MONO}>${T('猫 ↔ 座位', 'cat ↔ seat')} ${fr.cat.dist.toFixed(2)} m</text>`;
    s += `<text x="${tx + 16}" y="${yy(5.4)}" font-size="9.5" fill="${MID}" ${FONT}>${esc(T('■ 看见它的摄像头 A–D', '■ cameras that see it, A–D'))}</text>`;
    return s;
  };

  // ── 判定 ──
  const RULES = [
    { no: '③', zh: '落座，猫未到座位前方那台', en: 'Seated, cat not yet at the unit in front', act: T('落：桌子 + 猫身边一台', 'Lower: table + unit beside cat') },
    { no: '③', zh: '同上，只落一步', en: 'Same, one step at a time', act: T('成形；下一台还不落', 'Forming; next unit waits') },
    { no: '③', zh: '猫踏上了第一步', en: 'Cat on the first step', act: T('落下一台', 'Lower the next unit') },
    { no: '④', zh: '相遇：猫已在座位前方那台', en: 'Encounter: cat on the unit in front', act: T('不落新台；路上的收回', 'No new unit; path retracts') },
  ];
  const ruleBox = (k, x0, y0) => {
    const r = RULES[k];
    let s = `<rect x="${x0}" y="${y0}" width="${CW}" height="${H_RULE}" fill="#fff" stroke="${INK}" stroke-width="0.8"/>`;
    s += `<text x="${x0 + 10}" y="${y0 + 29}" font-size="20" fill="${ACC}" ${FONT}>${r.no}</text>`;
    s += `<text x="${x0 + 44}" y="${y0 + 19}" font-size="12" font-weight="600" fill="${INK}" ${FONT}>${esc(EN ? r.en : r.zh)}</text>`;
    s += `<text x="${x0 + 44}" y="${y0 + 36}" font-size="11" fill="${INK}" ${FONT}>→ ${esc(r.act)}</text>`;
    return s;
  };

  // ── 单元：案例页 FIG.06 的线稿与记号 ──
  const data = JSON.parse(readFileSync(join(root, 'src/lib/site/rule-figures.data.json'), 'utf8')).rows['08'];
  const VARS = { ink: INK, mid: MID, pale: PALE, tone: '#e5e5e5', dim: DIM, paper: '#fff', down: '#ececec' };
  const unvar = (s) => s.replace(/var\(--rf-([a-z]+)\)/g, (_, k) => VARS[k] ?? INK).replace(/class="[^"]*"/, '');
  const outPanel = (k, x0, y0) => {
    const p = data.panels[k];
    const img = readFileSync(join(root, 'public/work/letting-agent/rules', `${p.file}.webp`)).toString('base64');
    const h = (CW * p.h) / p.w;
    let s = `<image x="${x0}" y="${y0}" width="${CW}" height="${f1(h)}" xlink:href="data:image/webp;base64,${img}" preserveAspectRatio="xMidYMid meet"/>`;
    s += unvar(p.overlay).replace('<svg ', `<svg x="${x0}" y="${y0}" width="${CW}" height="${f1(h)}" `);
    s += `<rect x="${x0}" y="${y0}" width="${CW}" height="${f1(h)}" fill="none" stroke="${PALE}" stroke-width="0.6"/>`;
    return s;
  };

  const down = (x, y) => `<path d="M${x},${y} v14" stroke="${MID}" stroke-width="0.9"/><path d="M${x - 4},${y + 9} L${x},${y + 15} L${x + 4},${y + 9}" fill="none" stroke="${MID}" stroke-width="0.9"/>`;
  frames.forEach((fr, k) => {
    const x0 = colX(k);
    const dtSit = fr.t - SIT_AT;
    svg += `<text x="${x0}" y="${Y_HEAD + 12}" font-size="13" font-weight="600" fill="${INK}" ${FONT}><tspan ${MONO}>${k + 1}</tspan>  ${esc(T(['坐下', '桌子与第一步', '猫踏上一台', '相遇'][k], ['Sits down', 'Table and first step', 'Cat steps on', 'Encounter'][k]))}</text>`;
    svg += `<text x="${x0 + CW}" y="${Y_HEAD + 12}" font-size="11" text-anchor="end" fill="${MID}" ${MONO}>+${dtSit.toFixed(1)} s</text>`;
    svg += `<line x1="${x0}" y1="${Y_HEAD + 22}" x2="${x0 + CW}" y2="${Y_HEAD + 22}" stroke="${INK}" stroke-width="0.9"/>`;
    for (let ci = 0; ci < 4; ci++) svg += image(fr, ci, x0 + (ci % 2) * (FW + 8), Y_CAM + Math.floor(ci / 2) * (FH + 8));
    svg += down(x0 + CW / 2, Y_CAM + H_CAM + 8);
    svg += readPanel(fr, x0, Y_READ);
    svg += down(x0 + CW / 2, Y_READ + H_READ + 6);
    svg += ruleBox(k, x0, Y_RULE);
    svg += down(x0 + CW / 2, Y_RULE + H_RULE + 6);
    svg += outPanel(k, x0, Y_OUT);
    if (k < 3) svg += `<path d="M${x0 + CW + 6},${Y_RULE + H_RULE / 2} h${GAP - 12}" stroke="${MID}" stroke-width="0.9"/><path d="M${x0 + CW + GAP - 11},${Y_RULE + H_RULE / 2 - 4} l5,4 l-5,4" fill="none" stroke="${MID}" stroke-width="0.9"/>`;
    record.push({ t: fr.t, afterSit: +dtSit.toFixed(1), person: { posture: fr.person.posture, watching: fr.person.watching, gazeFrom: fr.person.gazeFrom, seatPressure: fr.person.seatPressure, cams: fr.person.cams.map((v, ci) => (v ? NAME[ci] : '')).join('') }, cat: { posture: fr.cat.posture, place: fr.cat.place, unit: fr.cat.unit >= 0 ? cellName(fr.cat.unit) : null, loadCell: fr.cat.weight >= 0 ? cellName(fr.cat.weight) : null, cams: fr.cat.cams.map((v, ci) => (v ? NAME[ci] : '')).join(''), distToSeat: fr.cat.dist === null ? null : +fr.cat.dist.toFixed(2) }, units: Object.fromEntries(fr.degree.map((d, i) => [cellName(i), +d.toFixed(2)]).filter(([, d]) => d > 0)), rule: RULES[k].no + ' ' + RULES[k].zh });
  });
  // 图例
  const ly = H - 26;
  let lx = M + LBL;
  const leg = (mark, label) => {
    const s = `<g transform="translate(${lx},${ly})">${mark}<text x="16" y="4" font-size="10.5" fill="${MID}" ${FONT}>${esc(label)}</text></g>`;
    lx += 26 + label.length * (EN ? 6 : 11);
    return s;
  };
  svg += leg(`<circle cx="5" cy="0" r="2.2" fill="${ACC}"/>`, T('这台看得见的关键点', 'keypoint this camera sees'));
  svg += leg(`<circle cx="5" cy="0" r="2.2" fill="#fff" stroke="${ACC}" stroke-width="0.8"/>`, T('在画面里但被挡住', 'in frame but hidden'));
  svg += leg(`<rect x="0" y="-5" width="10" height="10" fill="none" stroke="${INK}" stroke-width="0.6" stroke-dasharray="2 1.5"/>`, T('检测框', 'detection box'));
  svg += leg(`<rect x="0" y="-4" width="7" height="7" fill="${INK}"/>`, T('看见它的摄像头', 'camera that sees it'));
  svg += leg(`<circle cx="5" cy="0" r="5" fill="none" stroke="${INK}" stroke-width="0.8" stroke-dasharray="1.6 1.4"/>`, T('座位压力片', 'seat pressure pad'));
  svg += `</svg>`;
  console.log('仿真第一刻的判定：引路', JSON.stringify(simCheck.guide), '桌子', simCheck.table);
  console.log(JSON.stringify(record, null, 1));
  writeFileSync(join(OUT, `sit-cameras${EN ? '-en' : ''}.json`), JSON.stringify({ simCheck, frames: record }, null, 1) + '\n');
} finally {
  await server.close();
}
const name = `sit-cameras${EN ? '-en' : ''}`;
writeFileSync(join(OUT, `${name}.svg`), svg);
// 栅格化（预装的 Chromium）
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
try {
  const w = +/width="(\d+)"/.exec(svg)[1];
  const h = +/height="(\d+)"/.exec(svg)[1];
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(OUT, `${name}.png`), clip: { x: 0, y: 0, width: w, height: h } });
} finally {
  await browser.close();
}
console.log('写出', join(OUT, `${name}.svg`), '与 .png');
