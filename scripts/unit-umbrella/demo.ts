/**
 * 伞式做法的原理演示（2026-12-15）：一个滑条带动芯缩短，看二十条带怎么一起张开成台；
 * 平面上点一条带 = 让路；可以切到两层。几何取 src/lib/space/unit-umbrella.ts，画法在 draw.ts。
 */
import { UMBRELLA, STROKE, bandAngle, ribPose, rootHeight, stowedLength, tierOf } from '../../src/lib/space/unit-umbrella';
import { unitSvg, type UnitView } from './draw';
import check from '../../项目二_单元成形的实现办法/umbrella-check.json';

const N = UMBRELLA.COUNT;
const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;
const r0 = (v: number) => String(Math.round(v));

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
};
let playing: 0 | 1 | -1 = 0;

/** 剖切线右边那半圈（半圈有顶：这半圈的上层不张开） */
const halfOf = (cut: number) => Array.from({ length: N }, (_, i) => (Math.cos(bandAngle(i) - bandAngle(cut)) > 0 ? 1 : 0));

const fig = $<SVGSVGElement>('fig');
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
  };
  const u = unitSvg(v);
  fig.setAttribute('viewBox', `0 0 ${u.w} ${Math.round(u.h)}`);
  fig.innerHTML = u.body;

  const d = rootHeight(state.open);
  $('mm').textContent = r0(state.open * STROKE);
  ($<HTMLInputElement>('open')).value = String(Math.round(state.open * 1000));
  $('r-root').textContent = r0(d - UMBRELLA.H);
  $('r-droop').textContent = r0(ribPose(d, UMBRELLA.RIBS[0]).droop);
  $('r-tips').textContent = UMBRELLA.RIBS.map((len) => r0(ribPose(d, len).tip.x)).join(' · ');
  const away = state.want.filter((w) => w > 0.5).length;
  $('r-away').textContent = away ? `${away} 条，卷轴各收 ${r0(state.open * STROKE)} mm` : '0 条';
  $('play').textContent = playing ? '❚❚ 暂停' : state.open > 0.999 ? '◀ 收起' : '▶ 成形';
  for (const b of document.querySelectorAll<HTMLButtonElement>('#cut button')) b.setAttribute('aria-pressed', String(Number(b.dataset.cut) === tierOf(state.cut)));
  for (const b of document.querySelectorAll<HTMLButtonElement>('#layers button')) b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode));
}

/** 成形以后和引擎的对照（数出自 check.mjs 写的那张表） */
function compare() {
  const s = check.single;
  const rows: [string, string, string][] = [
    ['外端 面 · 边 · 角', s.map((r) => r0(r.engine.reach)).join(' · '), s.map((r) => String(r.umbrella.rib)).join(' · ')],
    ['根部的厚度', r0(s[0].engine.thick), String(UMBRELLA.H)],
    ['外端的厚度', r0(s[0].engine.thick), '板条的厚度'],
    ['芯缩短', r0(s[0].engine.coreShorten), r0(STROKE)],
    ['每条带要控制的件', `${s[0].engine.keys} 颗键`, '0'],
    ['收起时的长度', '约 200', `${r0(stowedLength(1))}（卷轴收回后 ${r0(stowedLength(1, true))}）`],
    ['两层时上下相隔', r0(check.dual.rows[0].gap), String(UMBRELLA.GAP)],
  ];
  $('cmp').innerHTML = rows.map(([a, b, c]) => `<tr><td>${a}</td><td class="n">${b}</td><td class="n">${c}</td></tr>`).join('');
}

// 让路与上层的开合慢慢追到想要的值；播放时带着滑条走
let last = performance.now();
function tick(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  let dirty = false;
  const chase = (cur: number[], want: number[]) => {
    for (let i = 0; i < N; i++) {
      if (cur[i] === want[i]) continue;
      const step = dt / 0.9;
      cur[i] = Math.abs(want[i] - cur[i]) <= step ? want[i] : cur[i] + Math.sign(want[i] - cur[i]) * step;
      dirty = true;
    }
  };
  chase(state.lifts, state.want);
  chase(state.upper, state.upperWant);
  if (playing) {
    state.open = Math.min(1, Math.max(0, state.open + (playing * dt) / 4.5));
    if (state.open === 0 || state.open === 1) playing = 0;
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
fig.addEventListener('click', (e) => {
  const el = (e.target as Element).closest('[data-band]');
  if (!el) return;
  const i = Number(el.getAttribute('data-band'));
  state.want[i] = state.want[i] > 0.5 ? 0 : 1;
  render();
});
$<HTMLInputElement>('engine').addEventListener('change', (e) => {
  state.engine = (e.target as HTMLInputElement).checked;
  render();
});
$<HTMLInputElement>('soffit').addEventListener('change', (e) => {
  state.soffit = (e.target as HTMLInputElement).checked;
  render();
});

compare();
render();
requestAnimationFrame(tick);
