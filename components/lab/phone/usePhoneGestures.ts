import { useRef, type MouseEvent, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { SPRING, VelocityMeter, leaves, rubber } from '../../../src/lib/sleep/app-motion';
import { APP_SCREEN } from '../../../src/lib/sleep/app-ui';
import { Slide, prefersReduced } from './motion';
import type { Stack } from './useStack';

/**
 * 手机屏上的手势：往右拖退一屏、往下拖收浮层、鼠标拖着上下滑（触屏的上下滑交给浏览器）。
 * 移动超过 8 个像素才认成拖动，认出来的那一刻按下的样子收回去，松手也不再算点。
 * 距离都除以屏的缩放倍数，手走多少屏上就走多少。
 */
const W = APP_SCREEN.w;
const H = APP_SCREEN.h;

export function usePhoneGestures({ root, sheetEl, dimEl, sheet, scale, stack, closeSheet }: {
  root: RefObject<HTMLDivElement | null>;
  sheetEl: RefObject<HTMLDivElement | null>;
  dimEl: RefObject<HTMLDivElement | null>;
  sheet: Slide;
  scale: () => number;
  /** 此刻在最上面的那一摞 */
  stack: () => Stack<unknown>;
  closeSheet: (v?: number) => void;
}) {
  const edge = useRef<Slide | null>(null);
  edge.current ??= new Slide();
  const fling = useRef(0);
  const suppress = useRef(false);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0 || !e.isPrimary || !root.current) return;
    cancelAnimationFrame(fling.current);
    const target = e.target as Element;
    if (target.closest('[data-own]')) return;
    const app = root.current;
    const E = edge.current!;
    const k = scale();
    const inSheet = !!sheetEl.current?.contains(target);
    const onDim = target === dimEl.current;
    const nav = stack();
    const col = target.closest<HTMLElement>('.sa-app__col');
    const inner = col?.firstElementChild as HTMLElement | null | undefined;
    const mouse = e.pointerType === 'mouse';
    const id = e.pointerId;
    const meter = new VelocityMeter();
    let mode: 'back' | 'sheet' | 'scroll' | 'none' | null = null;
    let ax = e.clientX;
    let ay = e.clientY;
    let base = 0;

    const begin = (ev: PointerEvent): void => {
      const dx = (ev.clientX - ax) / k;
      const dy = (ev.clientY - ay) / k;
      const flat = Math.abs(dx) > Math.abs(dy) * 1.2;
      if (inSheet || onDim) mode = inSheet && !flat ? 'sheet' : 'none';
      else if (flat && dx > 0 && nav.depth > 1) mode = 'back';
      else if (!flat && mouse && col && inner) mode = 'scroll';
      else mode = 'none';
      app.classList.add('is-dragging');
      if (mode === 'none') return;
      ax = ev.clientX; // 从认出拖动的这一刻起算，不跳一下
      ay = ev.clientY;
      try {
        app.setPointerCapture(id);
      } catch {
        /* 合成事件 */
      }
      if (mode === 'back') base = nav.drag.grab();
      else if (mode === 'sheet') {
        sheet.stop();
        base = sheet.read().x;
      } else {
        E.set(0);
        E.bind((y) => [{ el: inner, css: { transform: y === 0 ? 'none' : `translate3d(0,${y.toFixed(2)}px,0)` } }]);
        base = col!.scrollTop;
      }
    };
    const move = (ev: PointerEvent): void => {
      if (ev.pointerId !== id) return;
      if (mode === null) {
        if (Math.hypot(ev.clientX - ax, ev.clientY - ay) < 8 * Math.min(1, k * 1.2)) return;
        begin(ev);
      }
      const dx = (ev.clientX - ax) / k;
      const dy = (ev.clientY - ay) / k;
      if (mode === 'back') {
        const q = base + dx / W;
        nav.drag.move(q);
        meter.add(ev.timeStamp, q);
      } else if (mode === 'sheet') {
        const h = (sheetEl.current?.offsetHeight ?? 400) + 8;
        const raw = base * h + dy;
        const q = (raw < 0 ? rubber(raw, 160) : raw) / h;
        sheet.set(Math.min(1, q));
        meter.add(ev.timeStamp, q);
      } else if (mode === 'scroll') {
        const max = col!.scrollHeight - col!.clientHeight;
        const want = base - dy;
        const at = Math.max(0, Math.min(max, want));
        col!.scrollTop = at;
        E.set(rubber(at - want, H));
        meter.add(ev.timeStamp, want);
      }
    };
    const up = (ev: PointerEvent): void => {
      if (ev.pointerId !== id) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      app.classList.remove('is-dragging');
      if (mode === null) return;
      suppress.current = true;
      setTimeout(() => {
        suppress.current = false;
      }, 0);
      const v = ev.type === 'pointercancel' ? 0 : meter.read(ev.timeStamp);
      if (mode === 'back') nav.drag.drop(v);
      else if (mode === 'sheet') {
        if (leaves(sheet.read().x, v)) closeSheet(Math.max(0, v));
        else sheet.to(0, SPRING.sheet, { v, eps: 1 / 800 });
      } else if (mode === 'scroll') {
        const settle = (speed: number): void => E.to(0, SPRING.edge, { v: speed, eps: 0.3 });
        if (E.read().x !== 0 || prefersReduced()) {
          settle(0);
          return;
        }
        // 照手的速度再滑一段，碰到头过去一点再弹回来
        const max = col!.scrollHeight - col!.clientHeight;
        let speed = v;
        let at = col!.scrollTop;
        let last = performance.now();
        const coast = (now: number): void => {
          const dt = Math.min(0.04, Math.max(0, (now - last) / 1000));
          last = now;
          at += speed * dt;
          speed *= Math.exp(-2.6 * dt);
          col!.scrollTop = at;
          if (at < 0 || at > max) settle(-speed * 0.5);
          else if (Math.abs(speed) > 12) fling.current = requestAnimationFrame(coast);
        };
        if (Math.abs(speed) > 60) fling.current = requestAnimationFrame(coast);
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  const onClickCapture = (e: MouseEvent): void => {
    if (!suppress.current) return;
    e.stopPropagation();
    e.preventDefault();
  };
  return { onPointerDown, onClickCapture };
}
