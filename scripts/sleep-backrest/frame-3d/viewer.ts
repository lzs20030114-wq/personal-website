/**
 * 项目三 · 床架机构的立体查看页（2026-12-10，作者看完 3-A3 的四张平面图：「做 3D 模型吧，还是得直观看一点」）。
 *
 * 不进站上构建：build.mjs 先跑 scripts/sleep-backrest/frame.mjs 取机构参数表，再把它连同站上的几何打成一个自包含的 HTML。
 * 几何一个数不改：床板各块怎么动 = src/lib/sleep/backrest.ts（与 Lab 3-1、motion.mjs、frame.mjs 同一份），转轴高出板面 195（做法一）。
 * 机构件的位置、尺寸都取自 frame.mjs 的参数表（槽的圆心与半径、滚轮、推杆两铰、杠杆、凸轮轮廓、锥销）；
 * 参数表里没定、只为让件连得上而补的（托架和座板框的梁、床架的腿、支架的截面）逐处标「示意」。
 * 画法照 motion-3d/viewer.ts（gl3d FlatRenderer + OrbitCamera 转盘，Z 朝上；渲染系里 x 取反）。
 */
import type { Vec3 } from '../../../src/lib/linkage/solver3d';
import { OrbitCamera } from '../../../src/lib/linkage/camera3d';
import { FlatRenderer } from '../../../src/lib/linkage/gl3d';
import type { V3 } from '../../../src/lib/sleep/backrest';
import { SEQ, createScene, ease, poseAt, segStart, seqT, type Piece, type Pose } from './scene';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const __FRAME__: any;
const SC = createScene(__FRAME__);

type RGB = [number, number, number];
type ViewKey = 'axon' | 'under' | 'side' | 'head' | 'top';

// ───────────── 零件表（编号对 项目三_床架机构设计.md §3 与平面图 bed-frame-plan）─────────────
const PARTS: { id: number; name: string; note: string }[] = [
  { id: 1, name: '托架', note: '随背转的框。两根纵梁在床宽以内，尾端伸过髋线到座板下面。上面托着背板 B，再通过翻身站托着 T 和两块侧板；翻身杠杆、下挡、凸轮鼓都装在它上面。梁的截面与横梁位置是示意。' },
  { id: 2, name: '髋处圆弧槽板与滚轮', note: '固定在床架上，两侧各两层，圆心都在髋的转轴上（床垫里、高出板面 195），R 300。内层走托架的滚轮（背抬时），外层走座板的滚轮（腿抬时）。滚轮在槽里走，板就只能绕那条看不见的轴转。' },
  { id: 3, name: '背推杆', note: '尾端铰在床架横梁上，头端铰在托架下面。往床头推，托架带着背板绕髋的转轴抬起；两铰距 420 → 564，行程 144，推力约 1.7 kN（估算）。' },
  { id: 4, name: '腿推杆', note: '尾端在床架上，头端在座板框下面。往床尾拉，座板绕同一条髋的转轴抬起；两铰距 222 → 173，行程 49。' },
  { id: 5, name: '上半段圆弧板（翻身）', note: '每条斜线一块，在床头那段（y 100）。圆心落在斜线上、高出板面 195，R 280，板面垂直于斜线。弧板装在 T 旁边那块侧板上，滚轮装在 T 上。' },
  { id: 6, name: '锥销 ×4', note: '每条斜线两根：上半段那站一根、下半段靠床头那块一根。弹簧往里插、推拉线往外拔。夜里四根全插；往 +X 翻时只拔 +X 斜线上那两根（这里拔出的标成琥珀色）。只管「不准翻」，不定平位。' },
  { id: 7, name: '凸轮鼓', note: '托架中线上，拉着四根锥销的线。三个位置：往 −X 翻 · 中间（四根全插）· 往 +X 翻。掉电时弹簧把它拉回中间。' },
  { id: 8, name: '下半段圆弧板（翻身）', note: '每条斜线两块，装在托架上，沿斜线相隔 56；滚轮装在侧板上。两块隔开一段，侧板对托架才像一根完整的铰。' },
  { id: 9, name: '翻身杠杆、推杆、万向球、下挡', note: '翻身推杆躺在托架中线下面，推杠杆的下臂；杠杆另一头的万向球顶着 T 底面的钢垫，把 T 和远侧板绕 +X 斜线顶起来。放回靠重力，T 落在中线上那个可调的下挡上，平位只由它定。' },
  { id: 10, name: '板条圆弧板与滚轮', note: '每根板条一对，固定在座板框上，圆心在板条的纵向转轴上（x −180、高出板面 195），R 270。滚轮装在板条伸进来的支架上，板条就只能绕那条纵轴转。' },
  { id: 11, name: '凸轮轴、凸轮、减速电机', note: '每侧一根，装在座板框上（x ∓400），轴上每根板条一片凸轮，直接顶着板条底。翻身时远侧那根转 90°，凸起从床中间那侧转上来，六根板条一起抬到各自的角。电机挂在轴的床头端下面，经同步带带轴。' },
  { id: 12, name: '膝铰', note: '座板中段与小腿板之间，只在 x ±45、±130 四处。两侧板条的膝端不铰，只留缝。' },
  { id: 13, name: '床尾滚轮与导轨', note: '小腿板床尾两角的滚轮，在床架的导轨上滑。腿抬起时小腿板床尾端往床尾走约 24。' },
  { id: 20, name: '座板框', note: '随腿转的框，托着座板中段、板条的弧板和凸轮轴；两侧外边上装座板走髋处外层槽的滚轮。设计稿里没单列编号，梁的截面与位置是示意。' },
  { id: 0, name: '床架（不动）', note: '不动的件：两侧纵梁、横梁、腿、髋处槽板的托块。床架侧边低于床板底，床宽 1200 以外不放东西。梁的截面与位置是示意。' },
];

// ───────────── 视角 ─────────────
const rotX = (t: number) => { const c = Math.cos(t); const s = Math.sin(t); return [1, 0, 0, 0, c, -s, 0, s, c]; };
const rotZ = (t: number) => { const c = Math.cos(t); const s = Math.sin(t); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
const mul3 = (a: number[], c: number[]) => { const r: number[] = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * c[j] + a[i * 3 + 1] * c[3 + j] + a[i * 3 + 2] * c[6 + j]; return r; };
const turntable = (yaw: number, pitch: number) => mul3(rotX(pitch), mul3(rotX(Math.PI / 2), rotZ(yaw)));
const LW = 760;
const LH = 540;
const PIV: Vec3 = { x: 0, y: 1000, z: 90 };
type Cam = { yaw: number; pitch: number; scale: number; pivot: Vec3 };
/** 按一套件看：只亮这几样，相机移过去 */
const TOPICS: { key: string; name: string; ids: number[]; cam: Cam | null }[] = [
  { key: 'all', name: '全部', ids: [], cam: null },
  { key: 'hip', name: '背与腿：髋处', ids: [1, 2, 3, 4, 12, 13, 20], cam: { yaw: -Math.PI / 2 + 0.35, pitch: 0.1, scale: 0.48, pivot: { x: 0, y: 1000, z: 0 } } },
  { key: 'tip', name: '翻身：斜线上的弧板、杠杆、锥销', ids: [5, 6, 7, 8, 9], cam: { yaw: Math.PI - 0.55, pitch: 0.28, scale: 0.45, pivot: { x: 0, y: 480, z: 40 } } },
  { key: 'slat', name: '板条：凸轮轴', ids: [10, 11, 20], cam: { yaw: 0.3, pitch: 0.14, scale: 0.72, pivot: { x: 330, y: 1130, z: 0 } } },
];
const VIEWS: Record<ViewKey, { yaw: number; pitch: number; scale: number; pivot: Vec3; name: string }> = {
  axon: { yaw: -0.78, pitch: -0.42, scale: 0.245, pivot: PIV, name: '轴测' },
  under: { yaw: -0.62, pitch: 0.5, scale: 0.27, pivot: { x: 0, y: 1000, z: -120 }, name: '仰视（从下往上）' },
  side: { yaw: -Math.PI / 2, pitch: 0, scale: 0.33, pivot: { x: 0, y: 1000, z: 60 }, name: '侧面' },
  head: { yaw: Math.PI, pitch: -0.2, scale: 0.5, pivot: { x: 0, y: 1000, z: 0 }, name: '从床头看' },
  top: { yaw: 0, pitch: -Math.PI / 2, scale: 0.24, pivot: { x: 0, y: 1000, z: 0 }, name: '顶' },
};

// ───────────── 配色（暗底；项目三石板蓝 = 这一步在出力 / 在动的件，琥珀 = 拔出的锥销）─────────────
const C = {
  fix: [[0.07, 0.075, 0.08], [0.33, 0.35, 0.36]] as [RGB, RGB],
  move: [[0.1, 0.1, 0.1], [0.66, 0.66, 0.63]] as [RGB, RGB],
  act: [[0.08, 0.13, 0.17], [0.6, 0.78, 0.92]] as [RGB, RGB],
  dim: [[0.06, 0.065, 0.07], [0.22, 0.23, 0.24]] as [RGB, RGB],
  sel: [[0.12, 0.2, 0.27], [0.74, 0.9, 1.0]] as [RGB, RGB],
  pin: [[0.28, 0.16, 0.04], [0.99, 0.74, 0.3]] as [RGB, RGB],
  board: [[0.2, 0.2, 0.2], [0.78, 0.78, 0.74]] as [RGB, RGB],
  boardAct: [[0.12, 0.17, 0.22], [0.62, 0.78, 0.92]] as [RGB, RGB],
};
const C_EDGE: RGB = [0.62, 0.62, 0.58];
const C_EDGE_DIM: RGB = [0.3, 0.31, 0.32];
const C_AXIS: RGB = [0.62, 0.8, 0.93];
const C_AXIS_DIM: RGB = [0.28, 0.34, 0.39];
const C_CABLE: RGB = [0.55, 0.55, 0.5];
const C_FLOOR: RGB = [0.3, 0.32, 0.34];
const C_HEADB: RGB = [0.42, 0.44, 0.46];

// ───────────── 状态 ─────────────
const st = {
  side: 1 as 1 | -1,
  t: 0,
  playing: true,
  speed: 1,
  boards: 0.22,
  fixed: true,
  axes: true,
  tags: true,
  sel: -1,
  topic: 'all' as string,
  view: 'axon' as ViewKey,
};

// ───────────── 页面 ─────────────
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('cv');
const tagsEl = $('tags');
const cam = new OrbitCamera({ cx: LW / 2, cy: LH / 2, pivot: VIEWS.axon.pivot, scale: VIEWS.axon.scale, zoomMin: 0.4, zoomMax: 6, mode: 'turntable', upAxis: 'z' });
let yawNow = VIEWS.axon.yaw, pitchNow = VIEWS.axon.pitch, scaleNow = VIEWS.axon.scale;
let pivotNow: Vec3 = { ...VIEWS.axon.pivot };
cam.retarget(pivotNow, scaleNow);
cam.setOrientation(turntable(yawNow, pitchNow));
let viewAnim: { y0: number; p0: number; s0: number; v0: Vec3; y1: number; p1: number; s1: number; v1: Vec3; u: number } | null = null;

let R: FlatRenderer;
try {
  R = new FlatRenderer(canvas, LW, LH, 1800);
} catch (e) {
  $('nogl').hidden = false;
  throw e;
}

const sx = -1; // 渲染系 x 取反（gl3d 的视空间会镜像）
const toR = (p: V3): V3 => [sx * p[0], p[1], p[2]];
const vec = (p: V3): Vec3 => ({ x: sx * p[0], y: p[1], z: p[2] });
const seg = (p: V3, q: V3) => ({ a: vec(p), b: vec(q) });

type Bucket = keyof typeof C;

/** 一块凸体 → 三角形（面扇形三角化），x 取反进渲染系 */
function emit(arr: number[], pc: Piece): void {
  const V = pc.V.map((p) => [sx * p[0], p[1], p[2]] as V3);
  for (const f of pc.F) {
    const p = V[f[0]];
    for (let i = 1; i + 1 < f.length; i++) {
      const q = V[f[i]], r = V[f[i + 1]];
      const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2];
      const vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz);
      if (nl < 1e-9) continue;
      nx /= nl; ny /= nl; nz /= nl;
      for (const w of [p, q, r]) arr.push(w[0], w[1], w[2], nx, ny, nz);
    }
  }
}

const dash = (p: V3, q: V3, on0 = 28, off = 14) => {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  const at = (t: number): V3 => [p[0] + ((q[0] - p[0]) * t) / L, p[1] + ((q[1] - p[1]) * t) / L, p[2] + ((q[2] - p[2]) * t) / L];
  const out: { a: Vec3; b: Vec3 }[] = [];
  for (let t = 0; t < L; t += on0 + off) out.push(seg(at(t), at(Math.min(L, t + on0))));
  return out;
};
const FLOOR = -400;

function draw(P: Pose, stage: number): { reads: Record<string, string> } {
  const act = SEQ[stage]?.act ?? '';
  const S = SC.build(P, act, st.side);
  const topicIds = TOPICS.find((q) => q.key === st.topic)?.ids ?? [];
  const lit: number[] | null = st.sel >= 0 ? [st.sel] : topicIds.length ? topicIds : null;
  const buckets = new Map<Bucket, number[]>();
  const tagAt = new Map<number, V3>();
  for (const pt of S.parts) {
    if (pt.id === 0 && !st.fixed) continue;
    let bk: Bucket;
    const own: Bucket = pt.pin ? 'pin' : pt.moving ? 'act' : pt.id === 0 ? 'fix' : 'move';
    if (lit) bk = lit.includes(pt.id) ? (st.sel >= 0 ? 'sel' : own) : 'dim';
    else bk = own;
    const arr = buckets.get(bk) ?? [];
    for (const pc of pt.pieces) emit(arr, pc);
    buckets.set(bk, arr);
    if (pt.tag && !tagAt.has(pt.id)) tagAt.set(pt.id, pt.tag);
  }

  R.beginFrame(cam);
  for (const [bk, arr] of buckets) if (bk !== 'dim') R.drawDynamicMesh(new Float32Array(arr), C[bk][0], C[bk][1]);
  R.drawLines(S.lines.map((l) => seg(l.a, l.b)), C_CABLE, 0.004);
  if (st.axes) for (const ax of S.axes) R.drawLines(dash(ax.a, ax.b), ax.live ? C_AXIS : C_AXIS_DIM, 0.01);
  R.drawLines(S.boards.flatMap((bd) => bd.edges.map(([p, q]) => seg(p, q))), lit ? C_EDGE_DIM : C_EDGE, 0.004);
  // 参照：地面、床头板（离床板床头端 45）
  const FL: V3[] = [[-600, -45, FLOOR], [600, -45, FLOOR], [600, 2040, FLOOR], [-600, 2040, FLOOR]];
  R.drawLines(FL.map((p, i) => seg(p, FL[(i + 1) % 4])), C_FLOOR);
  const hb: { a: Vec3; b: Vec3 }[] = [seg([-600, -45, FLOOR], [-600, -45, 900]), seg([600, -45, FLOOR], [600, -45, 900])];
  for (let z = FLOOR; z <= 900; z += 80) hb.push(seg([-600, -45, z], [600, -45, z]));
  R.drawLines(hb, C_HEADB, 0.004);

  // 不在这一套里的件：半透明，只留个影子，不挡视线
  const dimArr = buckets.get('dim');
  if (dimArr?.length) R.drawDynamicMesh(new Float32Array(dimArr), [0.25, 0.27, 0.29], [0.55, 0.57, 0.59], 0.1);
  if (st.boards > 0.02) {
    const bds = S.boards.map((bd) => {
      const arr: number[] = [];
      emit(arr, bd.piece);
      return { data: new Float32Array(arr), depth: cam.project(vec(bd.centre)).depth, col: st.sel >= 0 ? C.dim : bd.moving ? C.boardAct : C.board };
    });
    bds.sort((p, q) => p.depth - q.depth);
    for (const bd of bds) R.drawDynamicMesh(bd.data, bd.col[0], bd.col[1], st.boards);
  }

  // 编号
  tagsEl.innerHTML = '';
  if (st.tags) {
    for (const [id, p] of tagAt) {
      if (lit && !lit.includes(id)) continue;
      const q = cam.project(vec(p));
      const el = document.createElement('div');
      el.className = 'tag' + (id === st.sel ? ' on' : '');
      el.textContent = id === 0 ? '床架' : id === 20 ? '座板框' : String(id);
      el.title = PARTS.find((x) => x.id === id)?.name ?? '';
      el.style.left = `${(q.x / LW) * 100}%`;
      el.style.top = `${(q.y / LH) * 100}%`;
      el.onclick = () => select(id);
      tagsEl.appendChild(el);
    }
  }
  return { reads: S.reads };
}

// ───────────── 面板 ─────────────
const stepName = (n: string) => (st.side > 0 ? n : n.replace('+X', '−X'));
function renderSide(): void {
  const box = $('side');
  box.innerHTML = '<span class="lab">往哪边翻</span>';
  for (const [v, name] of [[1, '+X（人的右手边）'], [-1, '−X（左手边）']] as const) {
    const el = document.createElement('button');
    el.textContent = name;
    if (v === st.side) el.className = 'on';
    el.onclick = () => { st.side = v; renderSide(); renderSteps(); lastStage = -1; };
    box.appendChild(el);
  }
}
function renderSteps(): void {
  const ol = $('steps');
  ol.innerHTML = '';
  SEQ.forEach((q, i) => {
    const li = document.createElement('li');
    li.dataset.i = String(i);
    li.innerHTML = `<span>${stepName(q.name)}</span><em>${q.dur} s</em>`;
    li.onclick = () => { st.t = segStart(i) + q.dur; st.playing = false; syncPlay(); };
    ol.appendChild(li);
  });
  ($('scrub') as HTMLInputElement).max = String(seqT);
}
function renderTopics(): void {
  const box = $('topics');
  box.innerHTML = '';
  for (const q of TOPICS) {
    const el = document.createElement('button');
    el.textContent = q.name;
    if (q.key === st.topic) el.className = 'on';
    el.onclick = () => {
      st.topic = q.key;
      st.sel = -1;
      renderTopics();
      renderParts();
      if (q.cam) flyTo(q.cam); else goView('axon');
    };
    box.appendChild(el);
  }
}
function renderParts(): void {
  const box = $('parts');
  box.innerHTML = '';
  for (const p of PARTS) {
    const el = document.createElement('button');
    el.className = 'part' + (st.sel === p.id ? ' on' : '');
    el.innerHTML = `<b>${p.id === 0 || p.id === 20 ? '—' : p.id}</b><span>${p.name}</span>`;
    el.onclick = () => select(p.id);
    box.appendChild(el);
  }
  const note = $('pnote');
  const cur = PARTS.find((p) => p.id === st.sel);
  note.textContent = cur ? cur.note : '点一个件，只亮它；再点一下回到全部。';
}
function select(id: number): void {
  st.sel = st.sel === id ? -1 : id;
  renderParts();
}
function syncPlay(): void { $('play').textContent = st.playing ? '暂停' : '播放'; }

let lastStage = -1;
let lastRead = '';
function updatePanel(P: Pose, stage: number, reads: Record<string, string>): void {
  if (stage !== lastStage) {
    lastStage = stage;
    document.querySelectorAll('#steps li').forEach((li) => li.classList.toggle('cur', Number((li as HTMLElement).dataset.i) === stage));
    $('stage').textContent = stepName(SEQ[stage].name);
  }
  ($('scrub') as HTMLInputElement).value = String(st.t);
  const html = `<div class="pose">腿 ${P.knee.toFixed(1)}° · 背 ${P.back.toFixed(1)}° · 翻 ${P.tip.toFixed(1)}°</div>` + Object.entries(reads).map(([k, v]) => `<div class="row"><span>${k}</span><b>${v}</b></div>`).join('');
  if (html !== lastRead) { lastRead = html; $('reads').innerHTML = html; }
}

$('play').onclick = () => { if (st.t >= seqT - 1e-6) st.t = 0; st.playing = !st.playing; syncPlay(); };
$('again').onclick = () => { st.t = 0; st.playing = true; syncPlay(); };
($('scrub') as HTMLInputElement).oninput = (e) => { st.t = Number((e.target as HTMLInputElement).value); st.playing = false; syncPlay(); };
document.querySelectorAll<HTMLButtonElement>('#speed button').forEach((el) => {
  el.onclick = () => { st.speed = Number(el.dataset.v); document.querySelectorAll('#speed button').forEach((x) => x.classList.toggle('on', x === el)); };
});
($('fixed') as HTMLInputElement).onchange = (e) => { st.fixed = (e.target as HTMLInputElement).checked; };
($('axes') as HTMLInputElement).onchange = (e) => { st.axes = (e.target as HTMLInputElement).checked; };
($('tagsOn') as HTMLInputElement).onchange = (e) => { st.tags = (e.target as HTMLInputElement).checked; };
($('boards') as HTMLInputElement).oninput = (e) => { st.boards = Number((e.target as HTMLInputElement).value); $('boardsv').textContent = `${Math.round(st.boards * 100)}%`; };
const viewBox = $('views');
(Object.keys(VIEWS) as ViewKey[]).forEach((k) => {
  const el = document.createElement('button');
  el.textContent = VIEWS[k].name;
  el.dataset.k = k;
  if (k === st.view) el.className = 'on';
  el.onclick = () => goView(k);
  viewBox.appendChild(el);
});
function goView(k: ViewKey): void {
  st.view = k;
  viewBox.querySelectorAll('button').forEach((x) => x.classList.toggle('on', (x as HTMLElement).dataset.k === k));
  flyTo(VIEWS[k]);
}
function flyTo(v: Cam): void {
  let y1 = v.yaw;
  while (y1 - yawNow > Math.PI) y1 -= 2 * Math.PI;
  while (y1 - yawNow < -Math.PI) y1 += 2 * Math.PI;
  cam.reset();
  viewAnim = { y0: yawNow, p0: pitchNow, s0: scaleNow, v0: { ...pivotNow }, y1, p1: v.pitch, s1: v.scale, v1: v.pivot, u: 0 };
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  viewAnim = null;
  cam.pointerDown(e.pointerId, e.clientX, e.clientY, e.button === 2);
  try { canvas.setPointerCapture(e.pointerId); } catch { /* */ }
});
canvas.addEventListener('pointermove', (e) => cam.pointerMove(e.pointerId, e.clientX, e.clientY));
const up = (e: PointerEvent) => {
  cam.pointerUp(e.pointerId);
  const m = cam.matrix;
  pitchNow = Math.atan2(-m[5], m[8]) - Math.PI / 2;
  yawNow = Math.atan2(-m[1], m[0]);
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.wheel(e.deltaY); }, { passive: false });

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (viewAnim) {
    viewAnim.u = Math.min(1, viewAnim.u + dt / 0.6);
    const e = ease(viewAnim.u);
    yawNow = viewAnim.y0 + (viewAnim.y1 - viewAnim.y0) * e;
    pitchNow = viewAnim.p0 + (viewAnim.p1 - viewAnim.p0) * e;
    scaleNow = viewAnim.s0 + (viewAnim.s1 - viewAnim.s0) * e;
    pivotNow = { x: viewAnim.v0.x + (viewAnim.v1.x - viewAnim.v0.x) * e, y: viewAnim.v0.y + (viewAnim.v1.y - viewAnim.v0.y) * e, z: viewAnim.v0.z + (viewAnim.v1.z - viewAnim.v0.z) * e };
    cam.retarget(pivotNow, scaleNow);
    cam.setOrientation(turntable(yawNow, pitchNow));
    if (viewAnim.u >= 1) viewAnim = null;
  }
  if (st.playing) {
    st.t += dt * st.speed;
    if (st.t >= seqT) { st.t = 0; }
  }
  const { pose, stage } = poseAt(st.t);
  const { reads } = draw(pose, stage);
  updatePanel(pose, stage, reads);
  if (qs.has('yaw')) { const g = (k: string, d: number) => (qs.has(k) ? Number(qs.get(k)) : d); flyTo({ yaw: g('yaw', 0), pitch: g('pitch', 0), scale: g('scale', 0.3), pivot: { x: g('px', 0), y: g('py', 1000), z: g('pz', 0) } }); if (viewAnim) viewAnim.u = 1; }
requestAnimationFrame(frame);
}

// 只给截图与核对用：?t=秒&v=视角&sel=编号&boards=0..1
const qs = new URLSearchParams(location.search);
if (qs.get('side') === '-1') st.side = -1;
renderSide();
renderSteps();
renderTopics();
renderParts();
if (qs.has('topic')) { const q = TOPICS.find((x) => x.key === qs.get('topic')); if (q) { st.topic = q.key; renderTopics(); renderParts(); if (q.cam) { flyTo(q.cam); if (viewAnim) viewAnim.u = 1; } } }
if (qs.has('boards')) { st.boards = Number(qs.get('boards')); ($('boards') as HTMLInputElement).value = String(st.boards); $('boardsv').textContent = `${Math.round(st.boards * 100)}%`; }
if (qs.has('sel')) select(Number(qs.get('sel')));
if (qs.has('t')) { st.t = Number(qs.get('t')); st.playing = false; syncPlay(); }
if (qs.has('v')) {
  const k = qs.get('v') as ViewKey;
  if (VIEWS[k]) { goView(k); if (viewAnim) viewAnim.u = 1; }
}
if (qs.has('yaw')) { const g = (k: string, d: number) => (qs.has(k) ? Number(qs.get(k)) : d); flyTo({ yaw: g('yaw', 0), pitch: g('pitch', 0), scale: g('scale', 0.3), pivot: { x: g('px', 0), y: g('py', 1000), z: g('pz', 0) } }); if (viewAnim) viewAnim.u = 1; }
requestAnimationFrame(frame);
