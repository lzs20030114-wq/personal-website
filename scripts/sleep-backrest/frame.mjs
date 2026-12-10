// 项目三 · 床架机构（课后清单 3-A3，2026-12-10）：作者选定做法一（所有转轴高出床板面 195，床垫底面髋处开横槽）。
//
// 一条规则：四类转轴（髋横线、两条斜线、板条纵线）都在床垫里、高出床板面 h = 195，人身下装不了铰；
// 在床板下面装圆心落在这条转轴上的圆弧槽，板上的滚轮在槽里走，板就严格绕这条轴转。
// 下床那一侧的床边要空着：转轴、推杆、导轨都收在床板下面、床宽以内。
//
// 这里把机构写成一张参数表，用 src/lib/sleep/backrest.ts（与 Lab 3-1、motion.mjs 同一份）沿整段动作现算：
// 槽要开多大角、槽壁会不会顶到上面的板、各推杆的长度 / 行程 / 力臂 / 推力、翻身杠杆、板条怎么带、整段动作里的间隙。
// 几何一个数不改。推力用到的力矩是估算（人按 120 kg 假设），逐处标出。
// 第七版（同日）：作者看立体模型说「有些运动搭不上」，用立体模型同一份几何逐个姿态算干涉（frame-3d/check.mjs）后改——
// 翻身站的滚轮平放时在缝的另一边（邻板底下），滚轮架改成与弧板同心的弧形架、从翻起那块板自己那侧伸过缝；
// 锥销不放在槽里（翻身时滚轮要从 φ −9 走过），改从弧板内壁（R − 19）穿过去插进滚轮架；上半段弧板的吊柱只放在侧板那一侧。
// 第六版（同日）：按第五轮核对改——图的视向写对；凸轮轴加长到 985–1325、减速电机挂到轴下面经同步带；锥销不定位、只锁；
// 下挡横梁避开上半段弧板；板条弧板按 14.2° 出；文档里过时的数。
// 第五版（同日）：按第四轮核对改——靠髋那块弧板恢复两只滚轮、挡边只留在 −X 上半段；平位改由 T 底下一个可调下挡定；凸轮按平底从动件的
// 支撑距离出轮廓、逆时针、转角 90°、两端留基圆；第一刀缝按最深 14.2° 定；写明掉电与开关自查。
// 第四版（同日）：按第三轮核对改——板条改由凸轮轴（每侧一只小减速电机）托、拉线摇臂钢杆去掉；下半段靠髋那块只留一只滚轮；
// 杠杆零位球贴钢垫定平位；锥销加「拔干净」开关；板条弧板定在座板框上、滚轮在板条支架上。
// 第三版（同日）：按第二轮核对改——下半段每条斜线两块弧板（锁住侧板点头，托块去掉）、上半段一只滚轮带挡边、锥销弹簧插 + 到位开关、
// 板条每根一对弧板、钢杆截面定死并缩到 y 1000、摇臂加连杆带钢杆、膝铰只在座板中段。
// 第二版（同日）：按三路核对改——槽的行程改成以转轴正下方为中心、翻身弧板 R 280、侧板髋内角加托块、
// 板条每根一段弧板、钢杆改到床宽以内（滚轮装在杆上、板条底贴耐磨条）、推力按 0.25° 细算、膝处板底倒角。
//
// 用法：node scripts/sleep-backrest/frame.mjs [输出 JSON]
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const BR = await server.ssrLoadModule('/src/lib/sleep/backrest.ts');
await server.close();
const { HIP, KNEE, LEN, HALF, A_HEAD, PELVIS_EDGE: b, sub, xf, tipAxis, lineX, slatGeom, slatState, slatPt, dot, cross, norm } = BR;

const H = 195; // 转轴高出床板面
const PLATE = 25;
const f1 = (v) => (Math.abs(v) < 0.05 ? '0' : v.toFixed(1));
const d2r = (d) => (d * Math.PI) / 180;
const r2d = (r) => (r * 180) / Math.PI;
const len = (v) => Math.hypot(...v);
const dist = (p, q) => len(sub(p, q));
const out = { h: H };
const pose = (back, knee, tip, side = 1) => ({ back, knee, tip, side });
const armOf = (p, q, a, u) => { const v = norm(sub(q, p)); const n = cross(u, v); return Math.abs(dot(sub(p, a), n)) / len(n); };
const range = (a, z, step) => { const r = []; for (let v = a; v <= z + 1e-9; v += step) r.push(+v.toFixed(6)); return r; };

// 整段动作：腿 0→10 → 背 0→30 → 翻 0→20，逐 0.25° 取样；也允许背放平就翻（选边与翻身不限背角）
const SWEEP = [...range(0, 10, 0.25).map((k) => pose(0, k, 0)), ...range(0.25, 30, 0.25).map((a) => pose(a, 10, 0)), ...range(0.25, 20, 0.25).map((t) => pose(30, 10, t))];
const SWEEP_FLAT_TIP = range(0, 20, 0.25).map((t) => pose(0, 0, t));

/**
 * 一道两面有壁的圆弧槽：滚轮（半径 rr）中心在半径 R 上走 [φa, φb]；槽两端再收口（多出 (rr + gap + wall)/R 弧度）。
 * 靠转轴那面槽壁的上沿最高在哪（z），离放平的板底（−25）还剩多少；槽板最低到哪。转轴在上方 H 处。
 */
function slot(R, phis, rr, wall = 10, gap = 1) {
  const cap = r2d((rr + gap + wall) / R);
  const pm = Math.max(...phis.map(Math.abs)) + cap;
  const zTop = H - (R - rr - gap - wall) * Math.cos(d2r(pm));
  return { R, phiMin: Math.min(...phis), phiMax: Math.max(...phis), zTop, clear: -PLATE - zTop, zBottom: H - (R + rr + gap + wall) - 10 };
}

// ───────────── 1. 髋：床板下两层圆弧槽板，圆心 (y 935, z 195)，R 300 ─────────────
// 槽板固定在床架上：内层 x = ±455 走背板托架的滚轮，外层 x = ±485 走座板的滚轮（各走各的）。
// φ 从转轴正下方量起，往床头为正。背抬 30° 时托架滚轮 φ 增 30°；腿抬 10° 时座板滚轮 φ 减 10°。
// 行程以正下方为中心（核对：槽偏到 ±36° 时槽壁顶进上面的板）；两只滚轮拉开，推杆推时滚轮受力小。
// 只在一侧（+x）的槽板上用带挡边的滚轮管左右，另一侧只管径向，床宽方向的尺寸差不会卡住。
const R_HIP = 300;
const RR = 13;
const HIP_ROLL = { carrier: { x: 455, piece: 'B', phi: [-28, -2] }, seat: { x: 485, piece: 'seat', phi: [18, -18] } };
const hip = {};
for (const [who, c] of Object.entries(HIP_ROLL)) {
  const rows = c.phi.map((phi0) => {
    const p0 = [c.x, HIP - R_HIP * Math.sin(d2r(phi0)), H - R_HIP * Math.cos(d2r(phi0))];
    const phis = SWEEP.map((s) => { const q = xf(p0, c.piece, s, b, H); return r2d(Math.atan2(HIP - q[1], H - q[2])); });
    const rErr = Math.max(...SWEEP.map((s) => { const q = xf(p0, c.piece, s, b, H); return Math.abs(Math.hypot(HIP - q[1], H - q[2]) - R_HIP); }));
    return { phi0, p0, phiMin: Math.min(...phis), phiMax: Math.max(...phis), rErr };
  });
  hip[who] = { x: c.x, rows, slot: slot(R_HIP, rows.flatMap((r) => [r.phiMin, r.phiMax]), RR) };
}
// 托架滚轮伸到座板下面的那根臂（髋线往床尾）：臂和座板底都绕同一条轴转，用到轴的距离比
{
  const r0 = hip.carrier.rows[0].p0; // 平放时最靠床尾那只（φ −28）
  const rArm = Math.hypot(r0[1] - HIP, r0[2] - H) - RR - 12; // 臂的上沿：滚轮中心往轴收 25
  const psi = Math.atan2(r0[1] - HIP, H - r0[2]); // 往床尾为正
  hip.armUnderSeat = { rArm, psiDeg: r2d(psi), clear: rArm - (H + PLATE) / Math.cos(psi) }; // 座板底在这个方向离轴 220/cosψ
}
out.hip = { R: R_HIP, ...hip };
console.log('\n## 1. 髋：床板下两层圆弧槽（R 300，圆心在髋横线上，高出床板面 195）\n');
for (const who of ['carrier', 'seat']) {
  const h = hip[who];
  console.log(`- ${who === 'carrier' ? '托架（背）' : '座板（腿）'}：槽板 x = ±${h.x}；两只滚轮平放 φ ${h.rows.map((r) => r.phi0).join(' / ')}°，整段走到 ${h.rows.map((r) => `${f1(r.phiMin)}…${f1(r.phiMax)}`).join(' 与 ')}°；离圆最大 ${Math.max(...h.rows.map((r) => r.rErr)).toExponential(1)}；槽壁上沿最高 z ${f1(h.slot.zTop)}（离板底 ${f1(h.slot.clear)}），槽板最低 z ${f1(h.slot.zBottom)}`);
}
console.log(`- 托架伸到座板下面的那根臂：离轴 ${f1(hip.armUnderSeat.rArm)}，座板底在同一方向离轴 ${f1(220 / Math.cos(d2r(hip.armUnderSeat.psiDeg)))}，平放时间隙 ${f1(hip.armUnderSeat.clear)}（腿抬起时座板往上走，间隙变大）`);

// ───────────── 2. 背推杆与腿推杆（尾铰在床架上，头铰在板下的摆臂上；两根并排躺在座板中段下面）─────────────
const AXIS_HIP = { a: [0, HIP, H], u: [1, 0, 0] };
const BACK_ACT = { tail: [40, 1355, -90], head: [40, HIP, -90], piece: 'B' }; // 推：往床头推托架摆臂
const LEG_ACT = { tail: [-40, 1157, -90], head: [-40, HIP, -90], piece: 'seat' }; // 拉：往床尾拉座板摆臂
// 估算的重力力矩（N·m，人 120 kg 假设；背一侧 482→425，腿一侧 150；方案比较时的估算，未按人体模型逐段算）
const M_BACK = (deg) => 482 - (57 * deg) / 30;
const M_LEG = 150;
function actuator(A, poses, M) {
  const rows = poses.map((s) => { const h = xf(A.head, A.piece, s, b, H); const L = dist(A.tail, h); const arm = armOf(A.tail, h, AXIS_HIP.a, AXIS_HIP.u); return { L, arm, F: M(s) / (arm / 1000) }; });
  const Ls = rows.map((r) => r.L);
  return { rows, Lmin: Math.min(...Ls), Lmax: Math.max(...Ls), stroke: Math.max(...Ls) - Math.min(...Ls), Fmax: Math.max(...rows.map((r) => r.F)) };
}
const backA = actuator(BACK_ACT, range(0, 30, 0.25).map((a) => pose(a, 10, 0)), (s) => M_BACK(s.back));
const legA = actuator(LEG_ACT, range(0, 10, 0.25).map((k) => pose(0, k, 0)), () => M_LEG);
const at10 = (rows, n) => [0, 1, 2, 3].map((i) => rows[Math.min(rows.length - 1, i * n)]);
out.backAct = { ...BACK_ACT, Lmin: backA.Lmin, Lmax: backA.Lmax, stroke: backA.stroke, Fmax: backA.Fmax };
out.legAct = { ...LEG_ACT, Lmin: legA.Lmin, Lmax: legA.Lmax, stroke: legA.stroke, Fmax: legA.Fmax };
console.log('\n## 2. 背推杆、腿推杆\n');
console.log(`- 背推杆（推）：尾铰 (${BACK_ACT.tail}) 在床架上，头铰在托架摆臂 (${BACK_ACT.head})；背 0/10/20/30° 两铰距 ${at10(backA.rows, 40).map((r) => f1(r.L)).join(' / ')}，行程 ${f1(backA.stroke)}；力臂 ${at10(backA.rows, 40).map((r) => f1(r.arm)).join(' / ')}；推力最大约 ${f1(backA.Fmax)} N（估算）`);
console.log(`- 腿推杆（拉）：尾铰 (${LEG_ACT.tail})，头铰在座板摆臂 (${LEG_ACT.head})；腿 0/5/10° 两铰距 ${[0, 20, 40].map((i) => f1(legA.rows[i].L)).join(' / ')}，行程 ${f1(legA.stroke)}；拉力最大约 ${f1(legA.Fmax)} N（估算）`);
console.log(`- 速度：背 0→30° 7 s 合 ${f1(backA.stroke / 7)} mm/s；腿 5 s 合 ${f1(legA.stroke / 5)} mm/s。最短安装长度：背 ${f1(backA.Lmin)}（行程 ${f1(backA.stroke)}）、腿 ${f1(legA.Lmin)}（行程 ${f1(legA.stroke)}），订货前按数据表核`);

// ───────────── 3. 翻身：两条斜线上各两站圆弧板（R 280，板面垂直于斜线，圆心在斜线高 195 处）─────────────
// 往 +X 翻绕 +X 那条斜线（(−180, 935) → (+340, 0)）。
// 上半段那站（y 100）：弧板在 Pp、滚轮在 T，管径向。挡边只放在 −X 那条斜线的上半段（一只滚轮）：两条都放，T 身上就多一个约束（第四轮核对）。
// 下半段：两块弧板（托架上），沿斜线相隔 56，滚轮在 Pm。只有一块时，Pm 能绕那两只滚轮的连线点头（第二轮核对查出），
// 两块相隔一段就锁住了；两块各两只滚轮，靠床头那块一只带挡边。这样每块侧板对托架就是一根完整的铰，不再要托块。
// （第四版曾把靠髋那块减成一只，第四轮核对：那样翻身时不动的那块侧板会绕一根近乎竖直的轴偏摆；多出来的约束其实在 T 上，见上一行。）
// 滚轮在槽里的径向间隙要控制在 0.1–0.2（每站一只做成偏心轴可调）：两只滚轮只张开 14°，间隙在横向会放大约 8 倍。
// 每站两只滚轮张开 14°（φ −16 / −2），比 20° 少占地方，下半段两块弧板靠中线的那头不和镜像那组、推杆头相碰。
const R_TIP = 280;
const RR_TIP = 13;
const TIP_PHI = [-16, -2]; // 平放；翻 20° 后 4 / 18（往远侧为正）
const tipA = tipAxis(1, b, H);
const LOWER_Y = 820, LOWER_GAP = 56; // 下半段两块弧板的中点、沿斜线的间距
const dyAlong = Math.abs(tipA.u[1]) * (LOWER_GAP / 2);
const STATIONS = [{ k: 'upper', y: 100, piece: 'T' }, { k: 'lowerA', y: LOWER_Y - dyAlong, piece: 'Pm' }, { k: 'lowerB', y: LOWER_Y + dyAlong, piece: 'Pm' }];
const perp = norm(cross(tipA.u, [0, 0, 1]));
const stationPt = (y, phi) => { const c = [lineX(y, 1, b), y, H]; const s = R_TIP * Math.sin(d2r(phi)); return [c[0] + perp[0] * s, c[1] + perp[1] * s, H - R_TIP * Math.cos(d2r(phi))]; };
const tip = STATIONS.map((st) => {
  const rollers = TIP_PHI.map((phi0) => {
    const p0 = stationPt(st.y, phi0);
    // 在托架上量（背、腿放平）：滚轮转到的角
    const phis = range(0, 20, 0.25).map((t) => {
      const q = xf(p0, st.piece, pose(0, 0, t), b, H);
      const c = [lineX(st.y, 1, b), st.y, H];
      const d = sub(q, c);
      return r2d(Math.atan2(dot(d, perp), H - q[2]));
    });
    return { phi0, p0, phiEnd: phis[phis.length - 1], phis };
  });
  return { ...st, x: lineX(st.y, 1, b), rollers, slot: slot(R_TIP, rollers.flatMap((r) => [r.phi0, r.phiEnd]), RR_TIP) };
});
// 弧板在平面上占到哪：两端（含槽端收口与壁），靠中线那头离镜像那组、离推杆头多远
const plateEnds = (st) => { const cap = r2d((RR_TIP + 1 + 10) / R_TIP); const lo = TIP_PHI[0] - cap, hi = TIP_PHI[1] + 20 + cap; return [lo, hi].map((ph) => { const q = stationPt(st.y, ph); return [q[0], q[1]]; }); };
for (const t of tip) t.ends = plateEnds(t);
const innerEnd = (t) => t.ends.reduce((a, q) => (q[0] > a[0] ? q : a)); // +X 斜线那组靠 +x 的那头 = 靠中线
const lowA = tip.find((t) => t.k === 'lowerA'), lowB = tip.find((t) => t.k === 'lowerB');
const heads = [[F_ACT_X(), HIP], [-F_ACT_X(), HIP]];
function F_ACT_X() { return 40; }
const clrHead = Math.min(...[lowA, lowB].map((t) => Math.min(...heads.map((h) => Math.hypot(innerEnd(t)[0] - h[0], innerEnd(t)[1] - h[1])))));
const clrMirror = Math.min(...[lowA, lowB].map((t) => 2 * Math.abs(innerEnd(t)[0])));
out.tipPlan = { ends: tip.map((t) => ({ k: t.k, ends: t.ends })), clrHead, clrMirror };
out.tipStations = { R: R_TIP, perp, rows: tip.map((t) => ({ ...t, rollers: t.rollers.map(({ phis, ...r }) => r) })) };
console.log('\n## 3. 翻身：斜线上的圆弧板（R 280）\n');
console.log(`- 平面上：下半段弧板靠中线那头离推杆头中心 ${f1(out.tipPlan.clrHead)}（推杆头 ±20），离镜像那组 ${f1(out.tipPlan.clrMirror)}（弧板各厚 10）`);
for (const t of tip) console.log(`- ${t.k === 'upper' ? '上半段（弧板在 Pp，滚轮在 T）' : t.k === 'lowerA' ? '下半段靠床头那块（弧板在托架，滚轮在 Pm）' : '下半段靠髋那块'}：斜线上 (${f1(t.x)}, ${f1(t.y)})；滚轮 ${t.rollers.map((r) => `${r.phi0}° → ${f1(r.phiEnd)}°`).join('，')}；槽壁上沿最高 z ${f1(t.slot.zTop)}（离板底 ${f1(t.slot.clear)}），弧板最低 z ${f1(t.slot.zBottom)}`);

// 翻身推杆：托架中线上平躺一根推杆，推一根杠杆，杠杆头上一颗万向球顶在 T 底面的钢垫上（不连死，重力放回）。
// 平位只认一个东西：托架上一个可调的下挡（在 T 底下、中线 y 110），T 放平时落在它上面。锥销只管「不准翻」，切向留约 1 的间隙、不定位
// （下挡和锥销都定位的话，下挡差 1 mm 销孔就错 1.15 mm，人躺着弹簧推不动）。杠杆零位让球比钢垫低 2，夜里球不受力。
// 下挡装在托架的一根横梁上：横梁在 y ≥ 160、低于 z −125 走，避开上半段弧板（它们占 |x| 181–379、y 42–153）。
// 控制顺序：推杆顶到球贴上（看电流上升）→ 拔销 → 翻 → 落回、T 靠到下挡 → 推杆再退 2 → 弹簧插销 → 开关通。
// （第四版让杠杆零位定平位，第四轮核对：它和锥销同时定、零位差 1 mm 销孔就错 1.4 mm。）
// 推力按 0.25° 细算（核对：按 5° 分段会低估）。
const PAD = 6; // 钢垫厚；盖住 x ±80、y 180–280
// 球心在零位正好比钢垫低 gap0：球臂的 z 由钢垫厚、球半径定（钢垫底在 z −25 − PAD）
const LEVER = { pivot: [0, 330, -55], down: 70, ballR: 20, gap0: 2 }; // 零位：球比钢垫低 2
const FLAT_STOP = [0, 110, -25]; // T 底下的可调下挡（装在托架上）
LEVER.ballArm = [0, -125, -PLATE - PAD - LEVER.ballR - LEVER.gap0 - LEVER.pivot[2]];
LEVER.tail = [0, 560, LEVER.pivot[2] - LEVER.down]; // 收缩时两铰距 230：常见推杆收缩长度约为行程加 150–200
const ballAt = (psi) => { const c = Math.cos(psi), sn = Math.sin(psi); const [, y, z] = LEVER.ballArm; return [0, LEVER.pivot[1] + y * c - z * sn, LEVER.pivot[2] + y * sn + z * c]; };
function leverState(tipDeg, back = 0) {
  const s = pose(back, 0, tipDeg);
  const s0 = pose(back, 0, 0);
  // 都在托架坐标里算：T 的钢垫底面
  const toCar = (p) => { // 世界 → 托架（背 back）
    const o = xf([0, 0, 0], 'B', s0, b, H); const ex = sub(xf([1, 0, 0], 'B', s0, b, H), o); const ey = sub(xf([0, 1, 0], 'B', s0, b, H), o); const ez = sub(xf([0, 0, 1], 'B', s0, b, H), o);
    const d = sub(p, o); return [dot(d, ex), dot(d, ey), dot(d, ez)];
  };
  const zPad = -PLATE - PAD;
  const o = toCar(xf([0, 200, zPad], 'T', s, b, H));
  const ex = sub(toCar(xf([1, 200, zPad], 'T', s, b, H)), o);
  const ey = sub(toCar(xf([0, 201, zPad], 'T', s, b, H)), o);
  const n = norm(cross(ex, ey));
  const g = (psi) => dot(sub(o, ballAt(psi)), n) - LEVER.ballR - (tipDeg === 0 ? 0 : 0);
  // 零位：球比钢垫低 gap0；找使球刚好贴上的杠杆角（头往上转 = psi 为负）
  let lo = 0.05, hi = -1.2;
  if (g(lo) * g(hi) > 0) throw new Error(`杠杆：翻 ${tipDeg}° 时找不到接触`);
  for (let i = 0; i < 90; i++) { const m = (lo + hi) / 2; if (g(lo) * g(m) <= 0) hi = m; else lo = m; }
  return (lo + hi) / 2;
}
const psi0 = leverState(0); // 刚贴上（比零位略往上转）
const psiRest = 0; // 零位：球比钢垫低 gap0
const A0 = (psi) => [0, LEVER.pivot[1] + LEVER.down * Math.sin(psi), LEVER.pivot[2] - LEVER.down * Math.cos(psi)];
const actL = (psi) => dist(LEVER.tail, A0(psi));
const tips = range(0, 20, 0.25);
const levRows = (back) => tips.map((t) => { const psi = t === 0 ? psiRest : leverState(t, back); return { tip: t, psi, L: actL(psi) }; });
const M_TIP = { back30: (t) => 112 - (19 * t) / 20, back0: () => 132 }; // N·m，估算（方案比较时的估算）
function tipForce(rows, M) {
  let F = 0;
  for (let i = 2; i < rows.length; i++) { const dL = rows[i].L - rows[i - 1].L; if (dL > 1e-6) F = Math.max(F, (M(rows[i].tip) * d2r(0.25)) / (dL / 1000)); }
  return F;
}
const lev30 = levRows(30), lev0 = levRows(0);
const contactOnT = (t) => { const s = pose(0, 0, t); const psi = leverState(t); const B = ballAt(psi); const o = xf([0, 0, -PLATE - PAD], 'T', s, b, H); const ex = norm(sub(xf([1, 0, -PLATE - PAD], 'T', s, b, H), o)); const ey = norm(sub(xf([0, 1, -PLATE - PAD], 'T', s, b, H), o)); const d = sub(B, o); return [dot(d, ex), dot(d, ey)]; };
out.tipLever = { flatStop: FLAT_STOP, ...LEVER, pad: PAD, psiRest: r2d(psiRest), psiEnd: r2d(lev30[lev30.length - 1].psi), psiEnd0: r2d(lev0[lev0.length - 1].psi), Lrest: actL(psiRest), Lend: lev30[lev30.length - 1].L, stroke: lev30[lev30.length - 1].L - actL(psiRest), F30: tipForce(lev30, M_TIP.back30), F0: tipForce(lev0, M_TIP.back0), contact: [0, 10, 20].map(contactOnT) };
console.log(`- 翻身杠杆：铰 (${LEVER.pivot})，下臂 ${LEVER.down}，球臂 (${LEVER.ballArm.slice(1)})，推杆尾铰 (${LEVER.tail})；零位时球比钢垫低 ${LEVER.gap0}；平位由 T 底下的可调下挡 (${FLAT_STOP}) 定`);
console.log(`  推杆两铰距 ${f1(out.tipLever.Lrest)} → ${f1(out.tipLever.Lend)}（行程 ${f1(out.tipLever.stroke)}）；推力最大约 ${f1(out.tipLever.F30)} N（背 30° 时）、${f1(out.tipLever.F0)} N（背放平就翻，按 132 N·m）——都是估算`);
console.log(`  万向球在钢垫上的接触点（T 坐标，往 −X 翻时 x 取反）：${out.tipLever.contact.map((c) => `(${f1(c[0])}, ${f1(c[1])})`).join(' → ')}`);

// ───────────── 4. 板条：每根一对圆弧板（R 270，圆心在纵线 x −180、z 195），一根凸轮轴托着 ─────────────
// 弧板固定在座板框上（座板中段下面，x −71…−231），一对 6 厚、分在板条两条边下面、相隔约 40；滚轮装在板条伸进来的支架上，夹在两片中间。
// （弧板装在板条上的读法第三轮核对查过：要么槽开得不够、滚轮一动就顶到槽端，要么弧板甩出去扫过别的件。）
// 托板条的不是拉线和钢杆，是每侧一根凸轮轴（x −400，沿 y），轴上每根板条一片凸轮，凸轮直接顶板条底贴的淬硬钢条；
// 轴由一只蜗杆（自锁）减速电机带，绝对式编码器读角度，控制器按「背、腿、翻」现算该转到哪。
// 为什么能一根轴管六根：slatState 里第 k 根 sin θk = q·c_k，六根共用一个 q，所以知道第 1 根就知道全部，轴转一个角、六片凸轮各按自己的轮廓走。
// 这样拉线、线管口、摇臂、连杆、钢杆都去掉了（第三轮核对查出摇臂做不出来、背放平就翻时差 1.4°）。代价：每侧多一只电机，板条跟翻身是靠控制同步。
// 凸轮按平底从动件做（从动面就是转过去的板条底）：轮廓由轴心到板条底那张面的距离 h 定，不是竖直升程（第四轮核对）。
// 转向：凸起从床中间那一侧转上来（反过来会顶进髋处的托架槽板）。−X 侧那根，从床头往床尾看是逆时针；+X 侧镜像。
// 转角 90°（150° 时第 2 片外沿碰托架滚轮），平时停在 −5°（±5° 一段是纯基圆，坐床边的力正对轴心，不推电机）。
const G = slatGeom(b, 6, pose(30, 10, 20), H);
const SLAT = { R: 270, rr: 10, phi: [-18, -6], plateX: [-239, -71], pairGap: 40 }; // 外端按最深 14.2° 出
// 轴从 y 985 到 1325（第 1 片凸轮 998–1024、第 6 片到 1317，膝那头的轴承座在 1318–1332、顶面 ≤ −30）。
// 减速电机不放在轴上方（轴心离板底只有 30），挂在下面：轴的床头端一只 Ø40 同步带轮，电机与减速箱在它下方、x −400…−320、轴心约 z −125。
const CAM = { x: -400, y0: 985, y1: 1325, r0: 30, travel: 90, dwell: 5, width: 25, motor: [-360, 955, -125] };
const slatYAt = (k, x) => { const c0 = G.cut(k - 1), c1 = G.cut(k); const f = (-x - b) / (HALF - b); return HIP + ((c0.near + (c0.far - c0.near) * f) + (c1.near + (c1.far - c1.near) * f)) / 2; };
const slatMidY = (k) => slatYAt(k, CAM.x);
const camZ = -PLATE - CAM.r0; // 轴心：凸轮基圆顶正好贴着放平时的板条底
// 轴心到转过 θ 的板条底那张面的距离（座板坐标，板条绕 (−180, 195) 转）
const hOf = (th) => { const s0 = Math.sin(th), c0 = Math.cos(th); return (-180 - (H + PLATE) * s0 - CAM.x) * s0 + (H - (H + PLATE) * c0 - camZ) * c0; };
// 六根的比例：sin θk / sin θ1，各种姿态下的变化
const poses = [];
for (const bk of range(0, 30, 2.5)) for (const kn of range(0, 10, 1.25)) for (const t of range(2, 20, 2)) poses.push(pose(bk, kn, t));
const sinRatio = poses.map((q) => { const a = slatState(q, G).ang; return a.map((v) => Math.sin(v) / Math.sin(a[0])); });
const ratioSpread = Math.max(...[0, 1, 2, 3, 4, 5].map((k) => Math.max(...sinRatio.map((r) => r[k])) - Math.min(...sinRatio.map((r) => r[k]))));
const sk = sinRatio[0];
const thMax = Math.max(...poses.map((q) => slatState(q, G).ang[0]));
const want30 = slatState(pose(30, 10, 20), G).ang.map(r2d);
// 轮廓：轴转 ψ（逆时针），θ1 = thMax·ψ/travel；板条底的法向在凸轮上的方向 α = −(ψ + θk)；支撑函数 p(α) = h(θk)
const cams = [1, 2, 3, 4, 5, 6].map((k) => {
  const N = 600, rows = [];
  for (let i = 0; i <= N; i++) {
    const psi = d2r(CAM.travel * i / N), th1 = thMax * i / N, th = Math.asin(sk[k - 1] * Math.sin(th1));
    rows.push({ psi, th, a: -(psi + th), p: hOf(th) });
  }
  let rMax = 0, off = 0, rhoMin = Infinity;
  const pts = [];
  for (let i = 1; i < N; i++) {
    const dp = (rows[i + 1].p - rows[i - 1].p) / (rows[i + 1].a - rows[i - 1].a);
    const d2 = ((rows[i + 1].p - rows[i].p) / (rows[i + 1].a - rows[i].a) - (rows[i].p - rows[i - 1].p) / (rows[i].a - rows[i - 1].a)) / ((rows[i + 1].a - rows[i - 1].a) / 2);
    const { a, p } = rows[i];
    const e = [-Math.sin(a), Math.cos(a)], e1 = [-Math.cos(a), -Math.sin(a)];
    const pt = [p * e[0] + dp * e1[0], p * e[1] + dp * e1[1]];
    pts.push(pt);
    rMax = Math.max(rMax, Math.hypot(...pt)); off = Math.max(off, Math.abs(dp)); rhoMin = Math.min(rhoMin, p + d2);
  }
  return { k, y: slatMidY(k), thMax: r2d(Math.asin(sk[k - 1] * Math.sin(thMax))), hRise: rows[N].p - CAM.r0, rMax, offset: off, rhoMin, pts };
});
// 整段转动里凸轮伸到最外（−x）到哪：轮廓点跟着轴逆时针转 ψ
let camOuterX = Infinity, camBottom = Infinity;
for (const c of cams) for (let i = 0; i < c.pts.length; i += 4) for (const psD of range(-CAM.dwell, CAM.travel, 2)) {
  const q = d2r(psD), [x0, z0] = c.pts[i];
  const x = x0 * Math.cos(q) - z0 * Math.sin(q), z = x0 * Math.sin(q) + z0 * Math.cos(q);
  camOuterX = Math.min(camOuterX, CAM.x + x); camBottom = Math.min(camBottom, camZ + z);
}
const slatSlot = slot(SLAT.R, [...SLAT.phi, ...SLAT.phi.map((p) => p + r2d(thMax))], SLAT.rr, 6);
const slide = (() => { const th = thMax; const w = -(H + PLATE); return (-180 - CAM.x) - (-180 + w * Math.sin(th) - CAM.x) / Math.cos(th); })();
out.slats = { design: want30, thMax: r2d(thMax), ratioSpread, cam: { ...CAM, z: camZ, bottom: camBottom, outerX: camOuterX }, cams: cams.map(({ pts, ...c }) => c), camPts: cams.map((c) => c.pts.filter((_, i) => i % 6 === 0)), slide, slot: slatSlot, R: SLAT.R, phi: SLAT.phi, plateX: SLAT.plateX, pairGap: SLAT.pairGap, y1: slatMidY(1) };
console.log('\n## 4. 板条\n');
console.log(`- 每根一对弧板 R ${SLAT.R}，固定在座板框上（x ${SLAT.plateX.join('…')}，两片相隔 ${SLAT.pairGap}）；滚轮平放 φ ${SLAT.phi.join(' / ')}°，最深时转到 ${SLAT.phi.map((p) => f1(p + r2d(thMax))).join(' / ')}°；槽壁上沿最高 z ${f1(slatSlot.zTop)}（离板底 ${f1(slatSlot.clear)}），弧板最低 z ${f1(slatSlot.zBottom)}`);
console.log(`- 六根板条 sin θk 与 sin θ1 成固定比例（各种姿态下比值变化 ${ratioSpread.toExponential(1)}）→ 一根轴就能让六根都到设计角`);
console.log(`- 凸轮轴 x ${CAM.x}、轴心 z ${f1(camZ)}，轴从 y ${CAM.y0} 到 ${CAM.y1}；凸起从床中间那侧转上来（从床头往床尾看逆时针），转 ${CAM.travel}°，平时停在 −${CAM.dwell}°；最深那一刻第 1 根转 ${f1(r2d(thMax))}°（背 30° 腿 10° 时 ${f1(want30[0])}°）`);
console.log(`- 轮廓按平底从动件：h 涨 ${cams.map((c) => f1(c.hRise)).join(' / ')}；最大半径 ${cams.map((c) => f1(c.rMax)).join(' / ')}；曲率半径最小 ${f1(Math.min(...cams.map((c) => c.rhoMin)))}（> 0，凸的）；接触点偏离轴心最多 ${f1(Math.max(...cams.map((c) => c.offset)))}`);
console.log(`- 整段转动里凸轮最外到 x ${f1(camOuterX)}（托架的件都要在 x ${f1(camOuterX - 8)} 以外），最低到 z ${f1(camBottom)}`);
console.log(`- 凸轮宽 ${CAM.width}、淬硬钢；板条底贴淬硬钢条，长 ≥ ${Math.ceil((slide + Math.max(...cams.map((c) => c.offset))) / 10) * 10 + 30}（塑料条压不住：接触应力几十兆帕）`);

// ───────────── 5. 整段动作里的间隙 ─────────────
const clr = {};
const HEAD_PTS = [[-A_HEAD, 'T'], [0, 'T'], [A_HEAD, 'T'], [-HALF, 'Pm'], [HALF, 'Pp']];
clr.head = Math.max(...SWEEP.concat(SWEEP_FLAT_TIP).map((s) => Math.max(...HEAD_PTS.map(([x, pc]) => -xf([x, 0, -PLATE], pc, s, b, H)[1]))));
clr.headBackOnly = Math.max(...SWEEP.filter((q) => q.tip === 0).map((s) => -xf([0, 0, -PLATE], 'B', s, b, H)[1]));
const allPoses = SWEEP.concat(SWEEP_FLAT_TIP);
clr.sidePm = Math.max(...allPoses.map((s) => Math.max(...[0, 300, 600, 935].map((y) => -xf([-HALF, y, -PLATE], 'Pm', s, b, H)[0])))) - HALF;
clr.sideSlat = Math.max(...allPoses.map((s) => { const th = slatState(s, G).ang[0]; return -slatPt([-HALF, slatMidY(1), -PLATE], th, s, b, H)[0]; })) - HALF;
clr.foot = Math.max(...SWEEP.map((s) => xf([0, LEN, 0], 'leg', s, b, H)[1])) - LEN;
// 膝：两块板的板底在铰下面相挤多少（峰折）
clr.kneeOverlap = (() => { const s = pose(0, 10, 0); const a = xf([0, KNEE, -PLATE], 'seat', s, b, H); const c = xf([0, KNEE, -PLATE], 'leg', s, b, H); return a[1] - c[1]; })();
clr.firstCut = { top: (G.F * H * Math.sin(thMax)) / 420, bottom: (G.F * (H + PLATE) * Math.sin(thMax)) / 420 };
out.clear = clr;
console.log('\n## 5. 整段动作里的间隙（逐 0.25° 扫，两种顺序）\n');
console.log(`- 床头：板底棱最多越过原位 ${f1(clr.head)}（背放平就翻那一刻；只抬背 ${f1(clr.headBackOnly)}）→ 床头板离床板床头端留 ≥ ${Math.ceil(clr.head / 5) * 5 + 5}`);
console.log(`- 两侧：翻起的远侧板板底最多伸出床宽 ${f1(clr.sidePm)}，第 1 根板条远边板底 ${f1(clr.sideSlat)} → 床架侧边在背板、座板这一段顶面低于板底，不高出床板面`);
console.log(`- 床尾：小腿板床尾端往床尾滑 ${f1(clr.foot)} → 床尾留 ≥ ${Math.ceil(clr.foot / 5) * 5 + 5}`);
console.log(`- 膝：腿 10° 时两块板板底在铰下相挤 ${f1(clr.kneeOverlap)} → 两边板底各倒角 ${Math.ceil(clr.kneeOverlap / 2) + 1}`);
console.log(`- 第一刀：第一根板条转到最深（${f1(r2d(thMax))}°）时切进不动三角 顶面约 ${f1(clr.firstCut.top)} / 底面约 ${f1(clr.firstCut.bottom)} → 第一刀留上 ${Math.ceil(clr.firstCut.top) + 1}、下 ${Math.ceil(clr.firstCut.bottom) + 1} 的楔形缝`);

// ───────────── 6. 锁：四根锥销、一个凸轮鼓，每根销一个到位开关 ─────────────
// 每条斜线两根：上半段那站一根（锁 T 和侧板），下半段靠床头那块弧板一根（锁侧板和托架），都在两只滚轮中间（φ −9）。
// 锥面只在放平时插得进。插：弹簧推进去；拔：推拉线拉出来（硬拉程）。上半段的销随侧板转，线管一弯也不影响弹簧插到底。
// 每根销两个开关：插到底、拔干净。翻身推杆只在「要翻那条斜线上两根都拔干净、另两根都插到底」时才动；翻的过程中插着那两根的开关一断，就停、落回。
// 凸轮鼓三个位置：往 −X 翻（拔 −X 斜线上两根）· 中间（四根全插，夜里）· 往 +X 翻（拔 +X 斜线上两根）。
// 换边：先松开新的那两根让弹簧插进去，两只「插到底」都通了，控制器才让鼓转去拔旧的那两根；板没放平、新销插不进，开关不通，鼓就停。凸轮轮廓保证任何角度都不同时拔两对。
// 开关自查：同一根销「插到底」「拔干净」两个都通、或两个都长时间不通，算故障，停。放平完成 = T 靠到下挡 + 四根插到底 + 两侧凸轮都在 −5°。
// 掉电：三根推杆都用自锁丝杆（翻身推杆静态保持 ≥ 2.1 kN），停在哪就在哪，另配手摇或备用电池放平；凸轮鼓的电机不自锁、带回位弹簧，
// 掉电时鼓自己回到中间档（四根都让弹簧去插），床一放平销就自动插上。推杆位置与凸轮角都用绝对式传感器，重新上电不用找零。
// 锥销在两只滚轮中间（φ −9），但不在槽里：翻身时 φ −16 那只滚轮要从这里走过去。改从弧板内壁的厚度里（半径 R − 19，Ø10）穿过去，插进滚轮架（第七版）。
const PIN_R = R_TIP - 19;
const pins = [];
for (const side of [1, -1]) for (const st of STATIONS.filter((q) => q.k !== 'lowerB')) {
  const q = stationPt(st.y, -9), cxy = [lineX(st.y, 1, b), st.y];
  const p = [cxy[0] + (q[0] - cxy[0]) * (PIN_R / R_TIP), cxy[1] + (q[1] - cxy[1]) * (PIN_R / R_TIP), H - PIN_R * Math.cos(d2r(-9))]; // +X 那条斜线；−X 镜像
  pins.push({ side, station: st.k, p: [side * p[0], p[1], p[2]] });
}
const DRUM = [0, 700, -80];
out.lock = { pins, drum: DRUM, cable: pins.map((q) => dist(q.p, DRUM)) };
console.log('\n## 6. 锁\n');
console.log('- 每根销两个开关（插到底 / 拔干净）；凸轮鼓掉电回中间档；三根推杆自锁；推杆位置、凸轮角用绝对式传感器');
for (const q of pins) console.log(`- ${q.side > 0 ? '+X' : '−X'} 斜线 · ${q.station === 'upper' ? '上半段' : '下半段'}：锥销在 (${q.p.map(f1).join(', ')})，到凸轮鼓 (${DRUM}) 直线 ${f1(dist(q.p, DRUM))}`);

if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
