'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import DATA from '../../../../src/lib/site/figs/startle.json';
import { armShape, pathD, type P3 } from '../../../../src/lib/site/figs/startle-arm';
import { useInView, useReducedMotion } from '../hooks';
import { Fig, type Lang } from './kit';
import './StartleStrobe.css';

/**
 * 项目一 · 敲击以后臂的动作（2026-12-07，取代四格台架截图）：连续摄影式的俯视图 + 梢端横向位移的曲线。
 * 两张图同一个毫米比例、同一个高度，每次曝光的梢端沿点线水平投影到曲线上。
 * 数据由 scripts/case-draw/startle.mjs 用行为引擎和臂的求解器离线跑出；播放时用同一份脊线现画一条臂，逐帧只改 SVG 属性。
 * 静止的画面就是完整的图。滚到眼前自己放一遍（减少动态效果时不放），按钮可以再放。
 */
const T = {
  zh: {
    title: '敲击以后臂的动作',
    meta: '仿真 · 俯视，每 0.1 秒画一次 · 两图同一比例，mm',
    cap: '曲线是臂的梢端横向离开静止位置的距离。受到同样的敲击，热情型和沉静型只把臂慢慢抬高。',
    knock: '敲击',
    types: ['回避型', '热情型', '沉静型'],
    start: '反射启动',
    fast: '快速收缩',
    back: '伸出又缩回，两次',
    rest: '静止',
    again: '再敲一次',
    alt: '俯视线稿。敲击来自机器右侧，回避型的臂在 1.2 秒内收向左侧，臂的梢端横向移动 236 mm，之后伸出又缩回两次，约 7 秒后静止。热情型和沉静型的臂的梢端横向移动不到 50 mm。',
  },
  en: {
    title: 'The arm after a knock',
    meta: 'simulation · top view, every 0.1 s · one scale, mm',
    cap: 'The curve shows how far the tip of the arm is from its resting place, measured sideways. After the same knock, the warm and calm types only raise the arm slowly.',
    knock: 'knock',
    types: ['avoidant', 'warm', 'calm'],
    start: 'reflex starts',
    fast: 'fast contraction',
    back: 'out and back, twice',
    rest: 'at rest',
    again: 'Knock again',
    alt: 'Line drawing from above. The knock comes from the right side of the machine. Within 1.2 seconds the arm of the avoidant type contracts to the left and its tip moves 236 mm sideways. It then reaches out and pulls back twice and is at rest after about 7 seconds. The tips of the warm and calm arms move less than 50 mm sideways.',
  },
} as const;

const r1 = (v: number) => Math.round(v * 10) / 10;
const END = DATA.end;
const { C, A, B } = DATA.away;
/** 横向位移（毫米，正 = 远离敲击） */
const awayAt = (a: number[], t: number) => {
  const f = Math.min(a.length - 1, t * 20);
  const i = Math.min(a.length - 2, Math.floor(f));
  return (a[i] + (a[i + 1] - a[i]) * (f - i)) / 10;
};

/* 播放用的脊线：逐点三次插值 */
const { at: AT, spine: SPINE } = DATA;
const ROOT = DATA.root as unknown as P3;
const pose = (t: number): P3[] => {
  const f = Math.min(AT[AT.length - 1], Math.max(0, t * 60));
  let i = 0;
  while (i < AT.length - 2 && AT[i + 1] <= f) i++;
  const u = (f - AT[i]) / (AT[i + 1] - AT[i]);
  const p0 = SPINE[Math.max(0, i - 1)];
  const p2 = SPINE[i + 1];
  const p3 = SPINE[Math.min(SPINE.length - 1, i + 2)];
  const q = SPINE[i].map((v, j) => (v + 0.5 * u * (p2[j] - p0[j] + u * (2 * p0[j] - 5 * v + 4 * p2[j] - p3[j] + u * (3 * (v - p2[j]) + p3[j] - p0[j])))) / 10);
  return [ROOT, ...Array.from({ length: 7 }, (_, n): P3 => [q[n * 3], q[n * 3 + 1], q[n * 3 + 2]])];
};

/* ── 版面：宽的一套左右并排；窄的一套手机上下、平板左右 ── */
interface Lay {
  /** 两张图各自的宽与共同的高 */
  pw: number;
  cw: number;
  h: number;
  /** 像素 / 毫米；机器原点的位置 */
  k: number;
  x0: number;
  y0: number;
  /** 敲击那一刻的横坐标；像素 / 秒 */
  t0: number;
  s: number;
  named: number[];
}
const WIDE: Lay = { pw: 600, cw: 472, h: 470, k: 0.95, x0: -14, y0: 222, t0: 46, s: 43.5, named: [0, 0.4, 0.6, 0.8, 1, 1.2] };
const SLIM: Lay = { pw: 350, cw: 350, h: 300, k: 0.57, x0: -12, y0: 136, t0: 30, s: 33, named: [0, 0.4, 0.8, 1.2] };

const SHOTS = DATA.shots.map((s) => {
  const p = pose(s.t);
  const [a, b] = [p[6], p[7]];
  // 字放在梢端朝前的方向上
  const l = Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1])) || 1;
  return { ...s, x: -b[0], y: b[1], dx: (a[0] - b[0]) / l, dy: (b[1] - a[1]) / l };
});

function Plan({ L, knock }: { L: Lay; knock: string }) {
  const X = (x: number) => r1(L.x0 + x * L.k);
  const Y = (y: number) => r1(L.y0 + y * L.k);
  const n = SHOTS.length - 1;
  const [kx, ky] = [X(128), Y(204)];
  return (
    <div className="ss__cell-p" style={{ flexGrow: L.pw, aspectRatio: `${L.pw} / ${L.h}` }}>
      <img src="/work/reincarnation-machine/draw/startle-body.svg" alt="" width={220} height={400} loading="lazy" decoding="async" style={{ left: `${r1((X(40) / L.pw) * 1000) / 10}%`, top: `${r1((Y(-200) / L.h) * 1000) / 10}%`, width: `${r1(((220 * L.k) / L.pw) * 1000) / 10}%` }} />
      <svg viewBox={`0 0 ${L.pw} ${L.h}`} aria-hidden="true">
        <g className="ss__rays">
          {SHOTS.filter((s) => L.named.includes(s.t)).map((s) => (
            <path key={s.t} className="ss__ray" d={`M${X(s.x)} ${Y(s.y)}H${L.pw}`} />
          ))}
        </g>
        <g transform={`translate(${L.x0} ${L.y0}) scale(${L.k})`} className="ss__shots">
          {SHOTS.map((s, i) => (
            <g key={s.t} className="ss__shot" style={{ '--t': `${s.t}s`, strokeOpacity: r1(0.3 + (0.7 * i) / n), strokeWidth: r1(0.8 + (0.8 * i) / n) } as CSSProperties}>
              <path className="ss__rod" d={s.rod} />
              <path className="ss__seg" d={s.cells} />
            </g>
          ))}
        </g>
        {SHOTS.filter((s) => L.named.includes(s.t)).map((s) => (
          // 第一个写在点线下面，免得压线
          <text key={s.t} className="n" x={r1(X(s.x) + s.dx * (14 * L.k + (s.t ? 18 : 11)))} y={r1(Y(s.y) + (s.t ? s.dy * (14 * L.k + 13) + 4 : 19))} textAnchor="middle">
            {s.t === 0 ? '0 s' : s.t === 1.2 ? '1.2 s' : s.t.toFixed(1)}
          </text>
        ))}
        <g className="ss__knock">
          <path className="l l--o" d={`M${kx} ${ky + 34}V${ky + 8}`} />
          <path className="ss__head" d={`M${kx} ${ky}l-4.5 10h9z`} />
          <path className="ss__arc l l--s" d={`M${kx - 12} ${ky + 1}a14 14 0 0 1 5 -9M${kx + 12} ${ky + 1}a14 14 0 0 0 -5 -9`} />
        </g>
        <text className="t" x={kx + 13} y={ky + 30}>
          {knock}
        </text>
        <g className="ss__live">
          <path className="ss__ray ss__ray--on" data-k="ray" />
          <g transform={`translate(${L.x0} ${L.y0}) scale(${L.k})`}>
            <path className="ss__rod" data-k="rod" />
            <path className="ss__seg" data-k="seg" />
          </g>
        </g>
      </svg>
    </div>
  );
}

function Curve({ L, lang, uid }: { L: Lay; lang: Lang; uid: string }) {
  const t = T[lang];
  const wide = L === WIDE;
  const X = (s: number) => r1(L.t0 + s * L.s);
  const zero = L.y0 + DATA.tip[1] * L.k;
  const Y = (mm: number) => r1(zero - mm * L.k);
  const line = (a: number[]) => a.map((v, i) => `${i ? 'L' : 'M'}${X(i / 20)} ${Y(v / 10)}`).join('');
  const lines = (
    <>
      <path className="ss__b" d={line(B)} />
      <path className="ss__a" d={line(A)} />
      <path className="ss__c" d={line(C)} />
    </>
  );
  const yt = r1(zero + (wide ? 30 : 24));
  const ys = yt + (wide ? 26 : 20);
  return (
    <div className="ss__cell-c" style={{ flexGrow: L.cw, aspectRatio: `${L.cw} / ${L.h}` }}>
      <svg viewBox={`0 0 ${L.cw} ${L.h}`} aria-hidden="true">
        <path className="ss__grid" d={`M${X(0)} ${Y(100)}H${X(END)}M${X(0)} ${Y(200)}H${X(END)}`} />
        <text className="n d" x={X(END) + 8} y={Y(100) + 4}>
          100
        </text>
        <text className="n d" x={X(END) + 8} y={Y(200) + 4}>
          200
        </text>
        <path className="ss__zero" d={`M${X(0)} ${Y(0)}H${X(END)}`} />
        <g className="ss__rays">
          {L.named.map((s) => (
            <path key={s} className="ss__ray" d={`M0 ${Y(awayAt(C, s))}H${X(s)}`} />
          ))}
        </g>
        <g className="ss__base">{lines}</g>
        {SHOTS.slice(1).map((s) => (
          <circle key={s.t} className="ss__dot" cx={X(s.t)} cy={Y(awayAt(C, s.t))} r={wide ? 2.2 : 1.7} />
        ))}
        <path className="ss__head" d={`M${X(0)} ${Y(0) + 2}l-3.5 8h7z`} />
        {Array.from({ length: END + 1 }, (_, s) => (
          <text key={s} className="n" x={X(s)} y={yt} textAnchor="middle">
            {s === END ? `${s} s` : s}
          </text>
        ))}
        <text className="t a" x={X(1.2) + 13} y={Y(236) + 5}>
          {t.types[0]}
        </text>
        <text className="n" x={X(1.2) + 13 + (lang === 'zh' ? 46 : 60)} y={Y(236) + 5}>
          236 mm
        </text>
        <text className="t" x={X(END) + 8} y={Y(awayAt(A, END)) + 9}>
          {t.types[1]}
        </text>
        <text className="t d" x={X(END) + 8} y={Y(awayAt(B, END)) - 3}>
          {t.types[2]}
        </text>
        {/* 时间分段：反射启动 → 快速收缩 → 伸出又缩回两次 → 静止 */}
        <path className="dim" d={`M${X(0.1)} ${ys}H${X(7)}M${X(0.1)} ${ys - 5}v10M${X(1.2)} ${ys - 5}v10M${X(7)} ${ys - 5}v10`} />
        {wide ? (
          <text className="t" x={X(0.1) - 9} y={ys + 4} textAnchor="end">
            {t.start}
            <tspan className="ss__num" dx={6}>
              0.1 s
            </tspan>
          </text>
        ) : null}
        <text className="t" x={X(0.65)} y={ys + 24} textAnchor="middle">
          {t.fast}
        </text>
        <text className="t" x={X(4.1)} y={ys + 24} textAnchor="middle">
          {t.back}
        </text>
        <text className="t d" x={X(7) + 9} y={ys + 4}>
          {t.rest}
        </text>
        <g className="ss__live">
          <clipPath id={uid}>
            <rect x={0} y={0} height={L.h} width={0} data-k="clip" />
          </clipPath>
          <g clipPath={`url(#${uid})`}>{lines}</g>
          <path className="ss__ray ss__ray--on" data-k="ray2" />
          <circle r={3} className="ss__cur ss__cur--b" data-k="B" />
          <circle r={3} className="ss__cur ss__cur--a" data-k="A" />
          <circle r={4.5} className="ss__cur" data-k="C" />
        </g>
      </svg>
    </div>
  );
}

export function StartleStrobe({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = T[lang];
  const box = useRef<HTMLDivElement>(null);
  const read = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const seen = useInView(box, '0px');
  const mid = useInView(box, '-32%');
  const shown = useRef(false);
  /** 第几次播放；0 = 停着 */
  const [run, setRun] = useState(0);

  // 第一次滚到眼前自己放一遍
  useEffect(() => {
    if (!mid || reduced || shown.current) return;
    const h = window.setTimeout(() => {
      shown.current = true;
      setRun((v) => v || 1);
    }, 700);
    return () => window.clearTimeout(h);
  }, [mid, reduced]);

  useEffect(() => {
    const el = box.current;
    if (!run || !el) return;
    if (!seen) {
      setRun(0);
      return;
    }
    const sets = [WIDE, SLIM].map((L, i) => {
      const s = el.children[i];
      const q = (k: string) => s.querySelector(`[data-k="${k}"]`);
      return { L, ray: q('ray'), rod: q('rod'), seg: q('seg'), clip: q('clip'), ray2: q('ray2'), dots: [q('C'), q('A'), q('B')] };
    });
    let raf = 0;
    let t0 = 0;
    const tick = (now: number) => {
      t0 ||= now;
      const s = (now - t0) / 1000;
      if (s >= END) {
        setRun(0);
        return;
      }
      const p = pose(s);
      const shape = armShape(p);
      const rod = pathD(shape.rod);
      const seg = shape.cells.map((c) => pathD(c, true)).join('');
      const d = DATA.tip[1] - p[7][1];
      for (const { L, ...q } of sets) {
        const y = r1(L.y0 + p[7][1] * L.k);
        const x = r1(L.t0 + s * L.s);
        q.rod?.setAttribute('d', rod);
        q.seg?.setAttribute('d', seg);
        q.ray?.setAttribute('d', `M${r1(L.x0 - p[7][0] * L.k)} ${y}H${L.pw}`);
        q.ray2?.setAttribute('d', `M0 ${y}H${x}`);
        q.clip?.setAttribute('width', String(x));
        [d, awayAt(A, s), awayAt(B, s)].forEach((v, i) => {
          q.dots[i]?.setAttribute('cx', String(x));
          q.dots[i]?.setAttribute('cy', String(r1(L.y0 + (DATA.tip[1] - v) * L.k)));
        });
      }
      if (read.current) read.current.textContent = `${s.toFixed(1)} s · ${Math.max(0, Math.round(d))} mm`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (read.current) read.current.textContent = '';
    };
  }, [run, seen]);

  return (
    <Fig id={id} title={t.title} meta={t.meta} cap={t.cap} className="ss">
      {/* data-on 在 1、2 之间换，连着敲时 CSS 动画重新开始 */}
      <div ref={box} className="cf__live ss__box" role="img" aria-label={t.alt} data-on={run ? 1 + (run % 2) : undefined}>
        <div className="ss__row ss__row--wide">
          <Plan L={WIDE} knock={t.knock} />
          <Curve L={WIDE} lang={lang} uid={`ss-w-${lang}`} />
        </div>
        <div className="ss__row ss__row--slim">
          <Plan L={SLIM} knock={t.knock} />
          <Curve L={SLIM} lang={lang} uid={`ss-s-${lang}`} />
        </div>
      </div>
      <div className="cf__ctl">
        <button type="button" className="cf__btn" onClick={() => setRun((v) => v + 1)}>
          {t.again}
        </button>
        <span ref={read} className="cf__read" />
      </div>
    </Fig>
  );
}
