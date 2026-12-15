import { useEffect, useLayoutEffect, useRef } from 'react';
import { SPRING, VelocityMeter, rubber, springAt, settleTime, wheelRest } from '../../../src/lib/sleep/app-motion';
import type { AppTheme } from '../../../src/lib/sleep/app-ui';
import { prefersReduced } from './motion';

/**
 * 选时刻的滚轮（界面稿 09）：一列时刻从中间那一格后面滑过去。拖、滚、点上下两行、上下键都行；
 * 松手以后照手的速度再滑一段，停在最近的一格。半路按住就停在手下。
 * 每一行两层字叠着：中间那一格的大字和两边的小字，按离中间多远交替淡入，所以停稳时和画板逐像素相同。
 */
const ROW = 44;
const SLOTS = 7;

export function Wheel({ t, label, count, text, index, onIndex, scale }: {
  t: AppTheme;
  label: string;
  count: number;
  text: (i: number) => string;
  index: number;
  onIndex: (i: number) => void;
  /** 屏现在缩放了多少：手指走的距离要除以它 */
  scale: () => number;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const api = useRef({ count, text, onIndex, scale });
  api.current = { count, text, onIndex, scale };
  const st = useRef({ pos: index, said: index, raf: 0, drag: false, goal: index });

  const draw = (): void => {
    const el = box.current;
    if (!el) return;
    const { pos } = st.current;
    const { count: n, text: say } = api.current;
    const base = Math.round(pos);
    for (let k = 0; k < SLOTS; k++) {
      const i = base - 3 + ((((k - (base - 3)) % SLOTS) + SLOTS) % SLOTS); // 同一行字一直待在同一个槽里，滚动时不来回改字
      const row = el.children[k] as HTMLElement;
      const d = i - pos;
      const off = Math.abs(d);
      const here = i >= 0 && i < n;
      row.style.visibility = here && off < 1.75 ? '' : 'hidden';
      if (!here) continue;
      const big = row.children[0] as HTMLElement;
      const small = row.children[1] as HTMLElement;
      const s = say(i);
      if (big.textContent !== s) {
        big.textContent = s;
        small.textContent = s;
      }
      const near = Math.max(0, 1 - off);
      row.style.transform = `translate3d(0,${(d * ROW).toFixed(2)}px,0)`;
      row.style.opacity = off <= 1 ? '1' : Math.max(0, 1 - (off - 1) / 0.75).toFixed(3);
      big.style.opacity = near.toFixed(3);
      small.style.opacity = (1 - near).toFixed(3);
      big.style.transform = near === 1 ? 'none' : `scale(${(0.79 + 0.21 * near).toFixed(4)})`;
      small.style.transform = near === 0 ? 'none' : `scale(${(1 + 0.27 * near).toFixed(4)})`;
    }
    const now = Math.max(0, Math.min(n - 1, base));
    if (now !== st.current.said) {
      st.current.said = now;
      api.current.onIndex(now);
    }
  };
  const halt = (): void => {
    cancelAnimationFrame(st.current.raf);
    st.current.raf = 0;
  };
  const glide = (to: number, v: number): void => {
    halt();
    const from = st.current.pos;
    st.current.goal = to;
    if (prefersReduced()) {
      st.current.pos = to;
      draw();
      return;
    }
    const T = settleTime(SPRING.wheel, from, to, v, 0.004);
    let t0 = -1;
    const tick = (now: number): void => {
      if (t0 < 0) t0 = now - 8;
      const s = (now - t0) / 1000;
      st.current.pos = s >= T ? to : springAt(SPRING.wheel, from, to, v, s).x;
      draw();
      st.current.raf = s >= T ? 0 : requestAnimationFrame(tick);
    };
    st.current.raf = requestAnimationFrame(tick);
  };
  const step = (by: number): void => glide(Math.max(0, Math.min(api.current.count - 1, st.current.goal + by)), 0);

  useLayoutEffect(draw, [t]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let acc = 0;
    let idle: ReturnType<typeof setTimeout> | undefined;
    const onWheel = (e: WheelEvent): void => {
      e.preventDefault();
      e.stopPropagation();
      // 鼠标滚轮一格走一行；触控板跟着手走，停下来再对齐
      if (e.deltaMode !== 0 || Math.abs(e.deltaY) >= 80) {
        step(Math.sign(e.deltaY));
        return;
      }
      halt();
      acc = e.deltaY / (ROW * 1.4);
      st.current.pos = Math.max(0, Math.min(api.current.count - 1, st.current.pos + acc));
      draw();
      clearTimeout(idle);
      idle = setTimeout(() => glide(wheelRest(st.current.pos, 0, api.current.count), 0), 90);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      clearTimeout(idle);
      halt();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const down = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const el = e.currentTarget;
    const caught = st.current.raf !== 0;
    halt();
    const k = api.current.scale();
    const y0 = e.clientY;
    const p0 = st.current.pos;
    const meter = new VelocityMeter();
    meter.add(e.timeStamp, p0);
    let moved = false;
    el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent): void => {
      const dy = (ev.clientY - y0) / k;
      if (!moved && Math.abs(dy) < 4) return;
      moved = true;
      const raw = p0 - dy / ROW;
      const max = api.current.count - 1;
      const over = raw < 0 ? raw : raw > max ? raw - max : 0;
      st.current.pos = raw - over + rubber(over, 2);
      meter.add(ev.timeStamp, st.current.pos);
      draw();
    };
    const up = (ev: PointerEvent): void => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      if (moved || caught) {
        const v = moved ? meter.read(ev.timeStamp) : 0;
        glide(wheelRest(st.current.pos, v, api.current.count), v);
        return;
      }
      // 点上面或下面那一行
      const r = el.getBoundingClientRect();
      const at = Math.round((ev.clientY - (r.top + r.height / 2)) / k / ROW);
      st.current.goal = Math.round(p0);
      if (at) step(at);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  return (
    <div
      data-own
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={count - 1}
      aria-valuenow={index}
      aria-valuetext={text(index)}
      onPointerDown={down}
      onKeyDown={(e) => {
        const by = { ArrowUp: -1, ArrowDown: 1, PageUp: -6, PageDown: 6 }[e.key];
        if (!by) return;
        e.preventDefault();
        step(by);
      }}
      className="sa-wheel"
      style={{ position: 'relative', background: t.card, borderRadius: 20, height: 3 * ROW + 36, fontVariantNumeric: 'tabular-nums', overflow: 'hidden' }}
    >
      <div aria-hidden="true" style={{ position: 'absolute', left: 12, right: 12, top: 18 + ROW, height: ROW, borderRadius: 999, background: t.fill }} />
      <div ref={box} aria-hidden="true" style={{ position: 'absolute', left: 12, right: 12, top: 18 + ROW, height: ROW }}>
        {Array.from({ length: SLOTS }, (_, k) => (
          <div key={k} style={{ position: 'absolute', inset: 0 }}>
            <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, lineHeight: '34px', fontWeight: 600, letterSpacing: -0.5, color: t.ink }} />
            <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, lineHeight: '28px', fontWeight: 400, color: t.ink3 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
