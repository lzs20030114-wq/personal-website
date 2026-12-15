/**
 * 伞式做法的原理演示（2026-12-15）：一个滑条带动芯缩短，看二十条带怎么一起张开成台；
 * 平面上点一条带 = 让路；可以切到两层。几何取 src/lib/space/unit-umbrella.ts，画法在 draw.ts。
 *
 * 同日加「伞骨可伸缩」一档（作者看过定长那版后「先试着做 B」）：伞骨换成两节或三节，
 * 成台以后每条带各自伸出多远可以改，在平面上拖一条带的外端，或者选一种轮廓。
 * 外节只在根落到止挡上以后才抽得出去（那根线先把根按住，再往下收才拉外节），所以收起、让路时先缩回。
 */
import {
  OUTLINES,
  STROKE,
  TELE,
  UMBRELLA,
  bandAngle,
  clampReach,
  holdDown,
  lapForces,
  loadShare,
  reachRange,
  ribPose,
  rootHeight,
  stowedLength,
  tierOf,
  type OutlineKey,
} from '../../src/lib/space/unit-umbrella';
import { unitSvg, type UnitView } from './draw';
import check from '../../项目二_单元成形的实现办法/umbrella-check.json';
import reachData from '../../项目二_单元成形的实现办法/umbrella-reach.json';

const N = UMBRELLA.COUNT;
const M = UMBRELLA.M;
const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;
const r0 = (v: number) => String(Math.round(v));
const r1 = (v: number) => (Math.round(v * 10) / 10).toFixed(1);

type Mode = 'one' | 'two' | 'half';
const state = {
  open: 0,
  cut: 2,
  mode: 'one' as Mode,
  soffit: false,
  engine: true,
  /** 让路：每条带想要的与此刻的（此刻的慢慢追过去） */
  want: new Array<number>(N).fill(0),
  lifts: new Array<number>(N).fill(0),
  upper: new Array<number>(N).fill(0),
  upperWant: new Array<number>(N).fill(0),
  /** 伞骨可伸缩：几节、选了哪种轮廓、每条带想伸出多长、此刻外节抽出了多少（下层 / 上层） */
  tele: true,
  sections: 2 as 2 | 3,
  outline: 'square' as OutlineKey | 'free',
  reachWant: OUTLINES.square() as number[],
  ext: new Array<number>(N).fill(0),
  extUp: new Array<number>(N).fill(0),
};
let playing: 0 | 1 | -1 = 0;

/** 剖切线右边那半圈（半圈有顶：这半圈的上层不张开） */
const halfOf = (cut: number) => Array.from({ length: N }, (_, i) => (Math.cos(bandAngle(i) - bandAngle(cut)) > 0 ? 1 : 0));
/** 这条带的根此刻是不是落在止挡上（外节只有这时才抽得出去） */
const seated = (i: number, upper = false) => playing >= 0 && state.open > 0.999 && state.lifts[i] < 0.001 && (!upper || state.upper[i] < 0.001);

const fig = $<SVGSVGElement>('fig');
let planAt = { x: 0, y: 0 };
function render() {
  const v: UnitView = {
    open: state.open,
    lifts: state.lifts,
    upper: state.upper,
    layers: state.mode === 'one' ? 1 : 2,
    cut: state.cut,
    soffit: state.soffit,
    engine: state.engine,
    hit: true,
    ...(state.tele ? { reach: state.ext.map((e) => M + e), reachUpper: state.extUp.map((e) => M + e), sections: state.sections } : {}),
  };
  const u = unitSvg(v);
  planAt = u.plan;
  fig.setAttribute('viewBox', `0 0 ${u.w} ${Math.round(u.h)}`);
  fig.innerHTML = u.body;

  const d = rootHeight(state.open);
  const lenOf = (i: number) => (state.tele ? M + state.ext[i] : UMBRELLA.RIBS[tierOf(i)]);
  $('mm').textContent = r0(state.open * STROKE);
  ($<HTMLInputElement>('open')).value = String(Math.round(state.open * 1000));
  $('r-root').textContent = r0(d - UMBRELLA.H);
  $('r-droop').textContent = r0(ribPose(d, UMBRELLA.RIBS[0]).droop);
  $('r-tips').textContent = [0, 1, 2].map((i) => r0(ribPose(d, lenOf(i)).tip.x)).join(' · ');
  const away = state.want.filter((w) => w > 0.5).length;
  $('r-away').textContent = away ? `${away} 条，卷轴各收 ${r0(state.open * STROKE)} mm` : '0 条';
  $('play').textContent = playing ? '❚❚ 暂停' : state.open > 0.999 ? '◀ 收起' : '▶ 成形';
  for (const b of document.querySelectorAll<HTMLButtonElement>('#cut button')) {
    const i = Number(b.dataset.cut);
    b.setAttribute('aria-pressed', String(i === tierOf(state.cut)));
    b.textContent = `${['面', '边', '角'][i]} ${r0(state.tele ? state.reachWant[i] : UMBRELLA.RIBS[i])}`;
  }
  for (const b of document.querySelectorAll<HTMLButtonElement>('#layers button')) b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode));

  // 伞骨可伸缩那一组
  for (const b of document.querySelectorAll<HTMLButtonElement>('#rib button')) b.setAttribute('aria-pressed', String((b.dataset.rib === 'tele') === state.tele));
  for (const el of document.querySelectorAll<HTMLElement>('[data-tele]')) el.hidden = !state.tele;
  for (const el of document.querySelectorAll<HTMLElement>('[data-fixed]')) el.hidden = state.tele;
  if (state.tele) {
    const [lo, hi] = reachRange(state.sections);
    for (const b of document.querySelectorAll<HTMLButtonElement>('#sections button')) b.setAttribute('aria-pressed', String(Number(b.dataset.n) === state.sections));
    for (const b of document.querySelectorAll<HTMLButtonElement>('#outline button')) b.setAttribute('aria-pressed', String(b.dataset.o === state.outline));
    const len = state.reachWant[state.cut];
    const slider = $<HTMLInputElement>('reach');
    slider.min = String(lo);
    slider.max = String(hi);
    slider.value = String(Math.round(len));
    $('reach-mm').textContent = r0(len);
    $('r-range').textContent = `${r0(Math.min(...state.reachWant))} · ${r0(Math.max(...state.reachWant))}`;
    const ls = loadShare(len);
    $('r-hold').textContent = holdDown(len) > 0.005 ? `往上 ${holdDown(len).toFixed(2)} 倍` : `压住 ${ls.root.toFixed(2)} 倍`;
    $('r-strut').textContent = `${r1(ls.strut)} 倍`;
    const lap = lapForces(len);
    $('r-lap').textContent = state.sections === 2 && len > M + 0.5 ? `${r1(lap.front)} · ${r1(lap.back)} 倍` : '—';
    $('wait').hidden = state.open > 0.999;
  }
  compare();
}

/** 成形以后和引擎的对照（引擎的数出自 check.mjs，可伸缩的数出自 reach.mjs） */
function compare() {
  const s = check.single;
  const tele = state.tele;
  const rng = reachData.ranges[state.sections - 2];
  const count = (k: 'two' | 'three') => reachData.outlines.filter((o) => o[k]).length;
  const rows: [string, string, string][] = [
    ['外端 面 · 边 · 角', s.map((r) => r0(r.engine.reach)).join(' · '), tele ? `${rng.reach[0]}–${rng.reach[1]} 任取` : s.map((r) => String(r.umbrella.rib)).join(' · ')],
    ['外缘最远比最近', `到 ${reachData.engine.ratio.toFixed(2)}`, tele ? `到 ${rng.ratio.toFixed(2)}` : '1.39，定死'],
    ['十三种轮廓做得出', '13', tele ? String(count(state.sections === 2 ? 'two' : 'three')) : '1'],
    ['根部的厚度', r0(s[0].engine.thick), String(UMBRELLA.H)],
    ['芯缩短', r0(s[0].engine.coreShorten), r0(STROKE)],
    ['每条带为成形要控制的件', `${s[0].engine.keys} 颗键`, tele ? '1 个小卷轴' : '0'],
    ['收起时的长度', '约 200', `${r0(stowedLength(1))}（卷轴收回后 ${r0(stowedLength(1, true))}）`],
    ['两层时上下相隔', r0(check.dual.rows[0].gap), String(UMBRELLA.GAP)],
  ];
  $('cmp-head').textContent = tele ? `伞式 · ${state.sections} 节` : '伞式 · 定长';
  $('cmp').innerHTML = rows.map(([a, b, c]) => `<tr><td>${a}</td><td class="n">${b}</td><td class="n">${c}</td></tr>`).join('');
}

function setOutline(key: OutlineKey) {
  state.outline = key;
  state.reachWant = (OUTLINES[key] as (toward?: number, sections?: number) => number[])(0, state.sections).slice();
  // 有朝向的三种朝右边那台，剖面换到切过伸出去的那条带；方台切过角
  state.cut = key === 'square' || key === 'round' ? 2 : 0;
  if (state.mode === 'half') state.upperWant = halfOf(state.cut);
}

// 让路、上层的开合、外节的伸缩都慢慢追到想要的值；播放时带着滑条走
let last = performance.now();
function tick(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  let dirty = false;
  const chase = (cur: number[], want: (i: number) => number, step: number) => {
    for (let i = 0; i < N; i++) {
      const w = want(i);
      if (cur[i] === w) continue;
      cur[i] = Math.abs(w - cur[i]) <= step ? w : cur[i] + Math.sign(w - cur[i]) * step;
      dirty = true;
    }
  };
  chase(state.lifts, (i) => state.want[i], dt / 0.9);
  chase(state.upper, (i) => state.upperWant[i], dt / 0.9);
  if (state.tele) {
    chase(state.ext, (i) => (seated(i) ? state.reachWant[i] - M : 0), dt * 320);
    chase(state.extUp, (i) => (seated(i, true) ? state.reachWant[i] - M : 0), dt * 320);
  }
  if (playing) {
    // 收起：外节先缩回，根才往上走
    const hold = playing < 0 && state.tele && (state.ext.some((e) => e > 0.5) || state.extUp.some((e) => e > 0.5));
    if (!hold) state.open = Math.min(1, Math.max(0, state.open + (playing * dt) / 4.5));
    if ((playing < 0 && state.open === 0) || (playing > 0 && state.open === 1)) playing = 0;
    dirty = true;
  }
  if (dirty) render();
  requestAnimationFrame(tick);
}

$<HTMLInputElement>('open').addEventListener('input', (e) => {
  playing = 0;
  state.open = Number((e.target as HTMLInputElement).value) / 1000;
  render();
});
$('play').addEventListener('click', () => {
  playing = playing ? 0 : state.open > 0.999 ? -1 : 1;
  render();
});
$('cut').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (!b) return;
  state.cut = Number(b.dataset.cut); // 第 0 / 1 / 2 条带正好是 面 / 边 / 角
  if (state.mode === 'half') state.upperWant = halfOf(state.cut);
  render();
});
$('layers').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (!b) return;
  state.mode = b.dataset.mode as Mode;
  state.upperWant = state.mode === 'half' ? halfOf(state.cut) : new Array<number>(N).fill(0);
  if (state.mode !== 'half') state.upper = state.upperWant.slice();
  render();
});
$('lane').addEventListener('click', () => {
  for (let i = 0; i < N; i++) {
    const k = Math.min((i - state.cut + N) % N, (state.cut - i + N) % N);
    state.want[i] = k <= 2 ? 1 : 0;
  }
  render();
});
$('clear').addEventListener('click', () => {
  state.want.fill(0);
  render();
});
$('rib').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (!b) return;
  state.tele = b.dataset.rib === 'tele';
  render();
});
$('sections').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (!b) return;
  state.sections = Number(b.dataset.n) as 2 | 3;
  if (state.outline === 'free') state.reachWant = state.reachWant.map((v) => clampReach(v, state.sections));
  else setOutline(state.outline);
  render();
});
$('outline').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (!b) return;
  setOutline(b.dataset.o as OutlineKey);
  render();
});
$<HTMLInputElement>('reach').addEventListener('input', (e) => {
  state.outline = 'free';
  state.reachWant[state.cut] = clampReach(Number((e.target as HTMLInputElement).value), state.sections);
  render();
});

// 平面上：点一条带 = 让路；可伸缩时按住它的外端往外往里拖 = 改它伸出多远
let press: { i: number; x: number; y: number; drag: boolean } | null = null;
const planPoint = (e: PointerEvent) => {
  const m = fig.getScreenCTM();
  if (!m) return null;
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  return { x: p.x - planAt.x, y: p.y - planAt.y };
};
fig.addEventListener('pointerdown', (e) => {
  const el = (e.target as Element).closest('[data-band]');
  if (!el) return;
  press = { i: Number(el.getAttribute('data-band')), x: e.clientX, y: e.clientY, drag: false };
  fig.setPointerCapture(e.pointerId);
});
fig.addEventListener('pointermove', (e) => {
  if (!press) return;
  if (!press.drag && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 5) return;
  if (!state.tele || !seated(press.i)) return;
  press.drag = true;
  const p = planPoint(e);
  if (!p) return;
  const a = bandAngle(press.i) - bandAngle(state.cut);
  const len = clampReach(p.x * Math.cos(a) - p.y * Math.sin(a) - UMBRELLA.STATION, state.sections);
  state.outline = 'free';
  state.reachWant[press.i] = len;
  state.ext[press.i] = len - M;
  if (seated(press.i, true)) state.extUp[press.i] = len - M;
  render();
});
const release = (e: PointerEvent) => {
  if (!press) return;
  if (!press.drag && e.type === 'pointerup') state.want[press.i] = state.want[press.i] > 0.5 ? 0 : 1;
  press = null;
  render();
};
fig.addEventListener('pointerup', release);
fig.addEventListener('pointercancel', release);

$<HTMLInputElement>('engine').addEventListener('change', (e) => {
  state.engine = (e.target as HTMLInputElement).checked;
  render();
});
$<HTMLInputElement>('soffit').addEventListener('change', (e) => {
  state.soffit = (e.target as HTMLInputElement).checked;
  render();
});

$('pitch').textContent = String(TELE.PITCH);
render();
requestAnimationFrame(tick);
