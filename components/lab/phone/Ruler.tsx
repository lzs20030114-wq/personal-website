import { useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { SPRING, settleTime, springAt } from '../../../src/lib/sleep/app-motion';
import type { AppTheme } from '../../../src/lib/sleep/app-ui';
import { RULER, WINDOW, dragWindow, keepInView, marks, sameWindow, share, snapWindow, startOf, viewOf, type Grip, type WakeWindow } from '../../../src/lib/sleep/wake-window';
import { holdBusy, prefersReduced } from './motion';

/**
 * 唤醒时间段的尺子（界面稿 04、09，与出稿脚本的 ruler 逐行对应）。
 * 拖中间整段移动，拖两头改长短，点空的地方整段挪过去；拖到尺子边上，尺子自己往前走。
 * 手底下连续地动，数字按 5 分钟一格变，松手时弹到格上。
 * 位置每一帧直接写到元素上，不经过 React；只有跨到下一格才告诉外面。
 */
const MARKS = marks();
/** 把手往外、往里各多宽算抓住了它（分钟） */
const REACH = 7;
/** 拖着的时候，时间段离尺子的边至少留这么多（分钟） */
const EDGE = 2;
const FADE = 'linear-gradient(to right, transparent, #000 24px, #000 calc(100% - 24px), transparent)';
const VIEW = { min: viewOf({ getUp: WINDOW.first, lead: WINDOW.max }), max: viewOf({ getUp: WINDOW.last, lead: WINDOW.min }) };

export function Ruler({ t, value, limit, state = 'on', h = 52, clock, names, say, onLive, onDone }: {
  t: AppTheme;
  value: WakeWindow;
  /** 推迟时间（分钟）：接在时间段后面的一小段斜线 */
  limit: number;
  /** off = 已取消，fixed = 唤醒正在进行，都不能拖 */
  state?: 'on' | 'off' | 'fixed';
  h?: number;
  /** 一天里的分钟数 → 钟点 */
  clock: (min: number) => string;
  /** 读屏用的名字：整段、开始、结束 */
  names: Record<Grip, string>;
  say: (w: WakeWindow) => string;
  /** 拖着的时候，每跨一格 */
  onLive: (w: WakeWindow) => void;
  /** 松手 */
  onDone: (w: WakeWindow) => void;
}) {
  const track = useRef<HTMLDivElement | null>(null);
  const band = useRef<HTMLDivElement | null>(null);
  const tail = useRef<HTMLSpanElement | null>(null);
  const ticks = useRef<HTMLDivElement | null>(null);
  const hours = useRef<HTMLDivElement | null>(null);
  const api = useRef({ value, state, onLive, onDone });
  api.current = { value, state, onLive, onDone };
  const st = useRef({ w: value, view: viewOf(value), goal: value, raf: 0, drag: false, said: value });

  const draw = (): void => {
    const { w, view } = st.current;
    const at = (m: number): string => `${share(m - view).toFixed(3)}%`;
    const shift = `translateX(${(-share(view - RULER.origin)).toFixed(3)}%)`;
    Object.assign(band.current!.style, { left: at(startOf(w)), width: `${share(w.lead).toFixed(3)}%` });
    if (tail.current) tail.current.style.left = at(w.getUp);
    ticks.current!.style.transform = shift;
    hours.current!.style.transform = shift;
  };
  const halt = (): void => {
    cancelAnimationFrame(st.current.raf);
    st.current.raf = 0;
  };
  /** 弹到 goal：时间段和尺子一起走 */
  const glide = (goal: WakeWindow): void => {
    halt();
    const s = st.current;
    const a = { ...s.w, view: s.view };
    const view = keepInView(s.view, goal);
    s.goal = goal;
    const land = (): void => {
      s.w = goal;
      s.view = view;
      s.raf = 0;
      draw();
    };
    if (prefersReduced()) {
      land();
      return;
    }
    const T = settleTime(SPRING.wheel, 0, 1, 0, 0.004);
    let t0 = -1;
    const tick = (now: number): void => {
      if (t0 < 0) t0 = now - 8;
      const sec = (now - t0) / 1000;
      if (sec >= T) {
        land();
        return;
      }
      holdBusy(80);
      const u = springAt(SPRING.wheel, 0, 1, 0, sec).x;
      s.w = { getUp: a.getUp + (goal.getUp - a.getUp) * u, lead: a.lead + (goal.lead - a.lead) * u };
      s.view = a.view + (view - a.view) * u;
      draw();
      s.raf = requestAnimationFrame(tick);
    };
    s.raf = requestAnimationFrame(tick);
  };
  const finish = (goal: WakeWindow): void => {
    glide(goal);
    st.current.said = goal;
    api.current.onDone(goal);
  };

  // 外面改了（换一天、浮层里改、取消浮层）：直接摆过去。自己刚改的那一下值相同，不动
  useLayoutEffect(() => {
    const s = st.current;
    if (!s.drag && !sameWindow(value, s.goal)) {
      halt();
      st.current = { ...s, w: value, goal: value, said: value, view: viewOf(value), raf: 0 };
    }
    draw();
  });
  useLayoutEffect(() => halt, []); // eslint-disable-line react-hooks/exhaustive-deps

  const gripAt = (m: number): Grip | null => {
    const { w } = st.current;
    const from = startOf(w);
    const inner = Math.min(REACH, w.lead / 3);
    if (m >= from - REACH && m <= from + inner) return 'start';
    if (m >= w.getUp - inner && m <= w.getUp + REACH) return 'end';
    return m > from && m < w.getUp ? 'all' : null;
  };
  const minuteAt = (clientX: number): number => {
    const r = track.current!.getBoundingClientRect();
    return st.current.view + ((clientX - r.left) / r.width) * RULER.span;
  };
  const down = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0 || !e.isPrimary || api.current.state !== 'on') return;
    const el = e.currentTarget;
    const s = st.current;
    halt();
    s.drag = true;
    const m0 = minuteAt(e.clientX);
    const hit = gripAt(m0);
    const grip: Grip = hit ?? 'all';
    const w0 = s.w;
    const x0 = e.clientX;
    let x = x0;
    let moved = false;
    let last = performance.now();
    if (hit) el.dataset.grip = grip;
    el.setPointerCapture(e.pointerId);
    /** 手已经拖出尺子多少分钟：时间段停在边上，尺子往那一边走 */
    let over = 0;
    const follow = (): void => {
      const d = minuteAt(x) - m0;
      const want = dragWindow(w0, grip, d);
      const right = want.getUp - (s.view + RULER.span - EDGE);
      const left = startOf(want) - (s.view + EDGE);
      over = grip !== 'start' && right > 0 ? right : grip !== 'end' && left < 0 ? left : 0;
      s.w = over ? dragWindow(want, grip, -over) : want;
      const now = snapWindow(s.w);
      draw();
      if (sameWindow(now, s.said)) return;
      s.said = now;
      api.current.onLive(now);
    };
    const pan = (now: number): void => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (moved) {
        holdBusy(80);
        if (over) {
          s.view = Math.max(VIEW.min, Math.min(VIEW.max, s.view + Math.max(-1, Math.min(1, over / 15)) * 45 * dt));
          follow();
        }
      }
      s.raf = requestAnimationFrame(pan);
    };
    s.raf = requestAnimationFrame(pan);
    const move = (ev: PointerEvent): void => {
      if (ev.pointerId !== e.pointerId) return;
      x = ev.clientX;
      if (!moved && Math.abs(x - x0) < 3) return;
      moved = true;
      el.dataset.grip = grip;
      follow();
    };
    const up = (ev: PointerEvent): void => {
      if (ev.pointerId !== e.pointerId) return;
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      delete el.dataset.grip;
      s.drag = false;
      halt();
      // 手势被页面滚动拿走，或者拖着的时候唤醒开始了：回到原来的
      if (ev.type === 'pointercancel' || api.current.state !== 'on') {
        glide(snapWindow(w0));
        api.current.onDone(snapWindow(w0));
      } else if (moved) finish(snapWindow(s.w));
      else if (!hit) finish(snapWindow(dragWindow(w0, 'all', m0 - (w0.getUp - w0.lead / 2))));
      else glide(snapWindow(w0));
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  const hover = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.pointerType !== 'mouse' || st.current.drag) return;
    const g = api.current.state === 'on' ? gripAt(minuteAt(e.clientX)) : undefined;
    e.currentTarget.style.cursor = g === undefined ? 'default' : g === 'all' ? 'grab' : g ? 'ew-resize' : 'pointer';
  };
  const key = (grip: Grip) => (e: KeyboardEvent): void => {
    const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -6, PageUp: 6 }[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    finish(snapWindow(dragWindow(st.current.goal, grip, by * WINDOW.step)));
  };
  const on = state === 'on';
  const slider = (grip: Grip) => ({
    role: 'slider',
    tabIndex: on ? 0 : -1,
    'aria-label': names[grip],
    'aria-disabled': !on,
    'aria-valuemin': grip === 'start' ? value.getUp - WINDOW.max : WINDOW.first,
    'aria-valuemax': grip === 'start' ? value.getUp - WINDOW.min : WINDOW.last,
    'aria-valuenow': grip === 'start' ? startOf(value) : value.getUp,
    'aria-valuetext': grip === 'all' ? say(value) : clock(grip === 'start' ? startOf(value) : value.getUp),
    onKeyDown: key(grip),
  });
  const gripBar = (grip: 'start' | 'end') => (
    <span {...slider(grip)} className={`sa-ruler__grip is-${grip}`} style={{ position: 'absolute', [grip === 'start' ? 'left' : 'right']: 9, top: '50%', width: 4, height: 20, marginTop: -10, borderRadius: 999, background: t.onTint }} />
  );
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div ref={track} data-own={on ? '' : undefined} className="sa-ruler" onPointerDown={down} onPointerMove={hover} style={{ position: 'relative', height: h, borderRadius: 18, background: t.fill, overflow: 'hidden' }}>
        <div ref={ticks} aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
          {MARKS.map((m) => (
            <span key={m.at} style={{ position: 'absolute', left: `${share(m.at - RULER.origin).toFixed(3)}%`, bottom: 0, width: 1, height: m.label ? 14 : 8, background: t.line }} />
          ))}
        </div>
        {limit > 0 && state !== 'off' ? (
          <span ref={tail} aria-hidden="true" style={{ position: 'absolute', width: `${share(limit).toFixed(3)}%`, top: 0, bottom: 0, background: `repeating-linear-gradient(135deg, ${t.tint} 0 2px, transparent 2px 6px)`, opacity: 0.5 }} />
        ) : null}
        <div ref={band} {...slider('all')} className="sa-ruler__band" style={{ position: 'absolute', top: 0, bottom: 0, boxSizing: 'border-box', borderRadius: 18, background: state === 'off' ? t.track : `linear-gradient(to right, rgba(255,255,255,0.26), rgba(255,255,255,0)), ${t.tintFill}` }}>
          {on ? gripBar('start') : null}
          {on ? gripBar('end') : null}
        </div>
      </div>
      <div aria-hidden="true" style={{ position: 'relative', height: 16, overflow: 'hidden', fontSize: 12, lineHeight: '16px', color: t.ink2, fontVariantNumeric: 'tabular-nums', WebkitMaskImage: FADE, maskImage: FADE }}>
        <div ref={hours} style={{ position: 'absolute', inset: 0 }}>
          {MARKS.filter((m) => m.label).map((m) => (
            <span key={m.at} style={{ position: 'absolute', left: `${share(m.at - RULER.origin).toFixed(3)}%`, transform: 'translateX(-50%)' }}>{clock(m.at)}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
