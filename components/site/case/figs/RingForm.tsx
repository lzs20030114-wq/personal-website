'use client';

import { memo, useEffect, useRef, useState } from 'react';
import { BANDS, CUT, HALF, UF, bandAt, pathOf, planOf, reachAt, type Pt } from '../../../../src/lib/site/figs/unit-forming';
import { useInView, useReducedMotion } from '../hooks';
import { Dim, Fig, type Lang } from './kit';
import { LowerEnd, UpperEnd, corePath } from './BandFold.parts';
import './BandFold.css';
import './RingForm.css';

/**
 * 项目二 · 二十条布带同时收缩（2026-12-07）：上排平面，下排剖面，同一比例，上下对位。
 * 横轴是芯的长度：六个时刻的淡线从左到右排开，静止时就讲完整个过程；亮的那一台随滑块走，边走边成形，
 * 图框下的滑块与横轴对齐，拇指正好在它的轴线下面。紫 = 折成台面的那段布。
 * 剖面切在两条边的正中，两侧的布带离剖切面 9°。手机上只画一台，几个时刻的淡线叠在原处。
 */
const N = 5;
const r1 = (v: number) => +v.toFixed(1);
const coreOf = (s: number) => UF.core0 + (UF.core1 - UF.core0) * s;

interface Place {
  /** 轴线、平面的圆心高度、剖面的下端高度、每米多少像素 */
  x: number;
  yp: number;
  yb: number;
  k: number;
}

/** 某一刻的几何，换成像素路径 */
function unitAt(s: number, { x, yp, yb, k }: Place) {
  const core = coreOf(s);
  const b = bandAt(core, 0);
  const reach = [0, 1, 2].map((t) => (t ? reachAt(core, t) : b.R));
  const plan = planOf(BANDS.map(({ tier }) => reach[tier]));
  const P = ([px, py]: Pt): Pt => [x + px * k, yp - py * k];
  const S = (side: number) => ([px, py]: Pt): Pt => [x + side * (UF.ring + px) * CUT * k, yb - py * k];
  const both = (pts: readonly Pt[], close = false) => pathOf(pts, S(1), close) + pathOf(pts, S(-1), close);
  return {
    top: r1(yb - core * k),
    rim: pathOf(plan.rim, P, true),
    strips: plan.strips.map((q) => pathOf(q, P, true)).join(''),
    spokes: plan.rim.map((q, i) => pathOf([[UF.ring * Math.cos(BANDS[i].a), UF.ring * Math.sin(BANDS[i].a)], q], P)).join(''),
    line: both(b.line),
    lobe: both([...b.top, ...b.end, ...b.bottom], true),
    surface: both(b.top),
    rungs: b.locked ? b.pairs.map((q) => both(q)).join('') : '',
    locked: b.locked,
  };
}

/** 六个时刻的淡线；手机上几个时刻叠在一处，不画布带的中线 */
const Ghost = memo(function Ghost({ s, place, past, spokes = true }: { s: number; place: Place; past: boolean; spokes?: boolean }) {
  const u = unitAt(s, place);
  const { x, yp, yb, k } = place;
  const w = (UF.ring + 0.012) * k;
  return (
    <g className={`rf-ghost${past ? '' : ' rf-ghost--next'}`}>
      {spokes ? <path className="rf-ghost__spoke" d={u.spokes} /> : null}
      <path d={u.rim} />
      <circle cx={x} cy={yp} r={r1(UF.ring * k)} />
      <path d={u.line} />
      <path className="rf-ghost__core" d={`M${x} ${u.top}V${yb}`} />
      <path d={`M${r1(x - w)} ${u.top}H${r1(x + w)}M${r1(x - w)} ${yb}H${r1(x + w)}`} />
    </g>
  );
});

/** 此刻的这一台 */
function Live({ s, place, opaque = true }: { s: number; place: Place; opaque?: boolean }) {
  const u = unitAt(s, place);
  const { x, yp, yb, k } = place;
  const w = (UF.ring + 0.014) * k;
  return (
    <g>
      {opaque ? <path className="fill-bg" d={`${u.rim}${u.lobe}M${r1(x - UF.ring * k)} ${u.top}H${r1(x + UF.ring * k)}V${yb}H${r1(x - UF.ring * k)}Z`} /> : null}
      <path className="rf-face" d={u.rim} />
      <path className="rf-band" d={u.strips} />
      <path className="l l--o" d={u.rim} />
      <circle className="l l--s rf-ring" cx={x} cy={yp} r={r1(UF.ring * k)} />
      <circle className="uf-core" cx={x} cy={yp} r={r1((UF.coreD / 2) * k)} />
      <path className="uf-core" d={corePath(x, u.top, yb, k)} />
      {u.locked ? <path className="rf-rungs" d={u.rungs} /> : null}
      <path className="l l--o" d={u.line} />
      <path className="rf-surface" d={u.surface} />
      <UpperEnd x1={x - w} x2={x + w} y={u.top} h={5} />
      <LowerEnd x1={x - w} x2={x + w} y={yb} h={5} />
    </g>
  );
}

const T = {
  zh: {
    title: '二十条布带同时收缩',
    meta: '示意 · 平面与剖面同一比例',
    plan: '平面',
    section: '剖面',
    core: '芯的长度',
    one: '芯',
    play: '播放',
    pause: '暂停',
    alt: '上面是平面，下面是剖面。芯从 1.31 米缩短到 0.61 米，二十条布带一起向外鼓，再折平。平面由小圆变成大圆，最后成为边长 0.69 米、厚 6.5 厘米的方台。',
  },
  en: {
    title: 'Twenty bands contracting together',
    meta: 'schematic · plan and section at one scale',
    plan: 'plan',
    section: 'section',
    core: 'core length',
    one: 'core',
    play: 'Play',
    pause: 'Pause',
    alt: 'Plans above, sections below. The core shortens from 1.31 m to 0.61 m while the twenty bands bulge outwards together and then fold flat. The plan goes from a small circle to a large one and ends as a square platform 0.69 m wide and 6.5 cm thick.',
  },
} as const;

// 宽图：六个时刻从左到右
const W = 1072;
const H = 432;
const ROW: Omit<Place, 'x'> = { yp: 88, yb: 384, k: 166 };
const X0 = 148;
const X1 = 918;
const xAt = (s: number) => X0 + (X1 - X0) * s;
const MOMENTS = Array.from({ length: N + 1 }, (_, i) => ({ s: i / N, place: { ...ROW, x: xAt(i / N) } }));
// 手机：一台
const PW = 350;
const PH = 518;
const ONE: Place = { x: 175, yp: 98, yb: 468, k: 196 };

/** 自动播放：匀速缩短，两头放慢；成形后停一会儿再回到原长。要求减少动效的人先看到成形的一台，按了播放才动 */
function usePlay(seen: boolean, near: boolean, reduced: boolean) {
  const [s, setS] = useState(1);
  const [auto, setAuto] = useState<boolean | null>(null);
  const playing = auto ?? !reduced;
  const st = useRef({ s: 1, dir: 1, hold: 0, started: false });
  useEffect(() => {
    if (!near || reduced || st.current.started) return;
    st.current = { s: 0, dir: 1, hold: 0.5, started: true };
    setS(0);
  }, [near, reduced]);
  const run = playing && seen;
  useEffect(() => {
    if (!run) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); // 第一帧的时间戳可能比 last 早
      last = now;
      const c = st.current;
      if (c.hold > 0) {
        c.hold -= dt;
        return;
      }
      const ease = Math.max(0.14, Math.min(1, Math.min(c.s, 1 - c.s) / 0.1));
      c.s += (c.dir * ease * dt) / (c.dir > 0 ? 6.5 : 3);
      if (c.dir > 0 ? c.s >= 1 : c.s <= 0) {
        c.s = c.dir > 0 ? 1 : 0;
        c.hold = c.dir > 0 ? 3 : 0.8;
        c.dir = -c.dir;
      }
      setS(c.s);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [run]);
  return {
    s,
    playing,
    toggle: () => {
      const c = st.current;
      c.hold = 0;
      c.started = true;
      if (!playing && c.s >= 1) {
        c.s = 0;
        c.dir = 1;
      }
      setAuto(!playing);
    },
    drag: (v: number) => {
      st.current = { ...st.current, s: v, dir: v >= 1 ? -1 : 1, hold: 0, started: true };
      setAuto(false);
      setS(v);
    },
  };
}

export function RingForm({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = T[lang];
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const near = useInView(root, '240px');
  const seen = useInView(root, '-80px');
  const { s, playing, toggle, drag } = usePlay(seen, near, reduced);
  const { yp, yb, k } = ROW;
  const x = xAt(s);
  /** 成形后的尺寸：边长标在平面下，台厚标在剖面右边 */
  const size = (p: Place) => {
    const w = r1(p.x + HALF * p.k);
    const [a, b] = [UF.top, UF.top - UF.thick].map((v) => r1(p.yb - v * p.k));
    return (
      <g className="rf-size">
        <Dim x1={r1(p.x - HALF * p.k)} x2={w} y={r1(p.yp + HALF * p.k + 25)} label="0.69 m" ext={-16} />
        <path className="dim" d={`M${w + 8} ${a}h10M${w + 8} ${b}h10`} />
        <text className="n" x={w + 25} y={(a + b) / 2 + 4}>
          6.5 cm
        </text>
      </g>
    );
  };
  return (
    <Fig id={id} title={t.title} meta={t.meta} tone="v" className="uf-ring">
      <div className="cf__live" ref={root}>
        <svg className="rf-wide" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t.alt}>
          <path className="uf-link" d={`M${X0} ${r1(yb - UF.core0 * k)}L${X1} ${r1(yb - UF.core1 * k)}`} />
          <path className="l l--f" d={`M${X0} ${yb}H${X1}`} />
          {MOMENTS.map((m) => (
            <Ghost key={m.s} s={m.s} place={m.place} past={m.s <= s + 0.02} />
          ))}
          <path className="rf-axis" d={`M${r1(x)} ${yp - 70}V${H}`} />
          <Live s={s} place={{ ...ROW, x }} />
          <text className="n d" x={34} y={yp + 4}>
            {t.plan}
          </text>
          <text className="n d" x={34} y={yb - 100}>
            {t.section}
          </text>
          {size(MOMENTS[N].place)}
          <text className="n d" x={34} y={H - 14}>
            {t.core}
          </text>
          {MOMENTS.map((m, i) => (
            <text key={m.s} className={`n rf-halo${i === Math.round(s * N) ? '' : ' d'}`} x={m.place.x} y={H - 14} textAnchor="middle">
              {coreOf(m.s).toFixed(2)}
              {i === N ? ' m' : ''}
            </text>
          ))}
        </svg>
        <svg className="rf-one" viewBox={`0 0 ${PW} ${PH}`} role="img" aria-label={t.alt}>
          {MOMENTS.map((m) => (
            <Ghost key={m.s} s={m.s} place={ONE} past={m.s <= s + 0.02} spokes={false} />
          ))}
          <Live s={s} place={ONE} opaque={false} />
          <text className="n d" x={28} y={ONE.yp + 4}>
            {t.plan}
          </text>
          <text className="n d" x={28} y={ONE.yb - 190}>
            {t.section}
          </text>
          {size(ONE)}
        </svg>
      </div>
      <div className="cf__ctl rf-ctl">
        <button type="button" className="cf__btn" onClick={toggle}>
          {playing ? t.pause : t.play}
        </button>
        <input type="range" min={0} max={1} step={0.002} value={s} aria-label={t.core} aria-valuetext={`${coreOf(s).toFixed(2)} m`} onChange={(e) => drag(+e.target.value)} />
        <span className="cf__read">
          <span className="rf-name">{t.one} </span>
          {coreOf(s).toFixed(2)} m
        </span>
      </div>
    </Fig>
  );
}
