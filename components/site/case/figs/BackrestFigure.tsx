'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { GETUP } from '../../../../src/lib/sleep/backrest';
import { useBenchLoop } from '../../../lab/useBenchLoop';
import { BED_VIEW, paintBed, type Cut, type Part } from './BackrestFigure.paint';
import type { Lang } from './kit';
import './BackrestFigure.css';

/**
 * 用于唤醒的床体动作（实验 3-1，2026-12-07）：腿抬起 10°，上身抬起 30°，向一侧翻转 20°，然后放平，一遍一遍放。
 * 放平按床架设计（2026-12-10，项目三_床架机构设计.md）的顺序一样一样来：先翻回，再放下上身，最后放下腿。
 * 可换切法（斜线从髋部正中或骨盆外缘起，按钮上的字用正文的「髋部」「骨盆外缘」）与方向，可拖动旋转。几何是实验室那一份，画法在 BackrestFigure.paint.ts。
 * 每一步放几秒是演示的节奏。
 */
type Angle = { knee: number; back: number; tip: number };
const STEPS: { key: Part; to: Partial<Angle>; move: number; hold: number }[] = [
  { key: 'legs', to: { knee: GETUP.knee }, move: 2, hold: 0.3 },
  { key: 'body', to: { back: GETUP.back }, move: 2.8, hold: 0.3 },
  { key: 'tilt', to: { tip: GETUP.tip }, move: 2.8, hold: 2.4 },
  { key: 'flat', to: { knee: 0, back: 0, tip: 0 }, move: 4.5, hold: 1.4 },
];
const span = (n: number) => STEPS.slice(0, n).reduce((s, q) => s + q.move + q.hold, 0);
const TOTAL = span(4);
/** 翻转从第几秒开始；减弱动态效果时停在翻转到位的那一刻 */
const TILT = span(2);
const STILL = span(3) - 0.1;
const ease = (u: number) => u * u * (3 - 2 * u);

/** 第 t 秒：三个角度，走到第几步，这一步走了多少 */
function poseAt(t: number): { at: Angle; step: number; u: number } {
  let p: Angle = { knee: 0, back: 0, tip: 0 };
  let rest = t % TOTAL;
  for (let i = 0; i < STEPS.length; i++) {
    const s = STEPS[i];
    const end = { ...p, ...s.to };
    if (rest <= s.move + s.hold) {
      const u = Math.min(1, rest / s.move);
      if (s.key === 'flat') {
        // 三段各占三分之一：翻回 → 放下上身 → 放下腿
        const part = (k: number) => ease(Math.min(1, Math.max(0, u * 3 - k)));
        return { at: { tip: p.tip * (1 - part(0)), back: p.back * (1 - part(1)), knee: p.knee * (1 - part(2)) }, step: i, u };
      }
      const e = ease(u);
      return { at: { knee: p.knee + (end.knee - p.knee) * e, back: p.back + (end.back - p.back) * e, tip: p.tip + (end.tip - p.tip) * e }, step: i, u };
    }
    rest -= s.move + s.hold;
    p = end;
  }
  return { at: p, step: STEPS.length - 1, u: 1 };
}

const COPY = {
  zh: {
    cut: '切法',
    cuts: { mid: '髋部', edge: '骨盆外缘' },
    side: '方向',
    sides: { 1: '右侧', [-1]: '左侧' } as Record<number, string>,
    play: '播放',
    pause: '暂停',
    steps: { legs: ['腿抬起', '10°'], body: ['上身抬起', '30°'], tilt: ['向一侧翻转', '20°'], flat: ['放平', ''] },
    aria: '床板、床垫与人的立体模型，腿抬起 10°，上身抬起 30°，向一侧翻转 20°，然后依次翻回、放下上身、放下腿，可以拖动旋转',
  },
  en: {
    cut: 'Cut pattern',
    cuts: { mid: 'hip', edge: 'pelvis edge' },
    side: 'Direction',
    sides: { 1: 'right', [-1]: 'left' } as Record<number, string>,
    play: 'Play',
    pause: 'Pause',
    steps: { legs: ['Legs raised', '10°'], body: ['Upper body raised', '30°'], tilt: ['Tilted to one side', '20°'], flat: ['Flat', ''] },
    aria: 'Model of the bed boards, mattress and person. The legs rise 10°, the upper body 30°, the bed tilts 20° to one side, then tilts back and lowers the upper body and the legs. Drag to rotate.',
  },
};

export function BackrestFigure({ lang = 'en' }: { lang?: Lang }) {
  const c = COPY[lang];
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const run = useRef({ t: 0, ...BED_VIEW, step: -1 });
  const grab = useRef<{ id: number; x: number; y: number } | null>(null);
  const dirty = useRef(true);
  const ink = useRef<{ ink: string; accent: string } | null>(null);
  const [cut, setCut] = useState<Cut>('mid');
  const [side, setSide] = useState<1 | -1>(1);
  const [paused, setPaused] = useState(false);
  dirty.current = true;

  /** 换了切法或方向：从翻转那一步放起，停着的时候直接给翻到位的样子 */
  const replay = () => {
    run.current.t = paused ? STILL : TILT;
  };

  useEffect(() => {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    run.current.t = STILL;
    setPaused(true);
  }, []);

  useEffect(() => {
    const el = canvas.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      dirty.current = true;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const draw = useCallback(() => {
    const cv = canvas.current;
    const w = cv?.clientWidth;
    const h = cv?.clientHeight;
    const ctx = cv?.getContext('2d');
    if (!cv || !w || !h || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    if (!ink.current) {
      const st = getComputedStyle(cv);
      ink.current = { ink: st.getPropertyValue('--cs-ink').trim() || '#f1f3e4', accent: st.getPropertyValue('--cs-fa').trim() || '#8fb4cf' };
    }
    const r = run.current;
    const { at, step, u } = poseAt(r.t);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintBed(ctx, w, h, { cut, pose: { ...at, side }, part: STEPS[step].key, az: r.az, el: r.el, ...ink.current });
    const li = list.current?.children;
    if (!li) return;
    if (step !== r.step) {
      [...li].forEach((q, i) => q.toggleAttribute('data-on', i === step));
      r.step = step;
    }
    [...li].forEach((q, i) => (q as HTMLElement).style.setProperty('--u', String(i < step ? 1 : i > step ? 0 : u)));
  }, [cut, side]);

  useBenchLoop(root, (dt) => {
    if (!paused) {
      run.current.t += dt;
      dirty.current = true;
    }
    if (!dirty.current) return;
    dirty.current = false;
    draw();
  }, [paused, draw]);

  const drag = (e: PointerEvent<HTMLCanvasElement>) => {
    const g = grab.current;
    if (e.type === 'pointerdown') {
      if (e.button) return;
      grab.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      e.currentTarget.setPointerCapture(e.pointerId);
    } else if (g && g.id === e.pointerId) {
      if (e.type !== 'pointermove') {
        grab.current = null;
        return;
      }
      const r = run.current;
      r.az -= (e.clientX - g.x) * 0.008;
      // 只从上往下看
      r.el = Math.max(0.12, Math.min(1.5, r.el + (e.clientY - g.y) * 0.006));
      g.x = e.clientX;
      g.y = e.clientY;
      dirty.current = true;
    }
  };

  return (
    <div className="bkr" ref={root}>
      <div className="bkr__ctl">
        <div role="group" aria-label={c.cut}>
          <span>{c.cut}</span>
          {(['mid', 'edge'] as const).map((k) => (
            <button key={k} type="button" aria-pressed={cut === k} onClick={() => { setCut(k); replay(); }}>{c.cuts[k]}</button>
          ))}
        </div>
        <div role="group" aria-label={c.side}>
          <span>{c.side}</span>
          {([-1, 1] as const).map((k) => (
            <button key={k} type="button" aria-pressed={side === k} onClick={() => { setSide(k); replay(); }}>{c.sides[k]}</button>
          ))}
        </div>
        <button type="button" className="bkr__play" onClick={() => setPaused(!paused)}>{paused ? c.play : c.pause}</button>
      </div>
      <canvas ref={canvas} role="img" aria-label={c.aria} onPointerDown={drag} onPointerMove={drag} onPointerUp={drag} onPointerCancel={drag} />
      <ol ref={list}>
        {STEPS.map((s) => (
          <li key={s.key}>
            {c.steps[s.key][0]} <b>{c.steps[s.key][1]}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}
