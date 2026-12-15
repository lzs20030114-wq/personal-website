import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { SPRING, leaves } from '../../../src/lib/sleep/app-motion';
import { APP_SCREEN } from '../../../src/lib/sleep/app-ui';
import { Slide } from './motion';

/**
 * 一摞屏：点进去从右边推进来盖住前一屏，返回原路退回去。前一屏跟着往左让三成、压暗一点，退回来时滚到哪里还在哪里。
 * 推进来的半路点返回、退到一半再点别的、拿手拖着退，都从此刻的位置接着走。
 */
export interface Entry<R> {
  id: number;
  route: R;
}
const W = APP_SCREEN.w;
/** 盖在下面的那一屏往左让多少 */
const BACK_SHIFT = 0.3 * W;
const EPS = 0.5 / W;
const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export interface Stack<R> {
  entries: readonly Entry<R>[];
  depth: number;
  ref: (id: number) => (el: HTMLElement | null) => void;
  push: (route: R) => void;
  pop: (v?: number) => void;
  /** 不带动画地换成这一屏 */
  reset: (route: R) => void;
  drag: { grab: () => number; move: (q: number) => void; drop: (v: number) => void };
}

export function useStack<R>(root: R): Stack<R> {
  const [entries, setEntries] = useState<readonly Entry<R>[]>(() => [{ id: 0, route: root }]);
  const live = useRef(entries);
  live.current = entries;
  const ids = useRef(0);
  const els = useRef(new Map<number, HTMLElement>());
  const refs = useRef(new Map<number, (el: HTMLElement | null) => void>());
  const slide = useRef<Slide | null>(null);
  slide.current ??= new Slide();
  const leaving = useRef(false);
  const topId = useRef(0);
  const still = useRef(false);

  const ref = useCallback((id: number) => {
    let fn = refs.current.get(id);
    if (!fn) {
      fn = (el) => {
        if (el) els.current.set(id, el);
        else {
          els.current.delete(id);
          refs.current.delete(id);
        }
      };
      refs.current.set(id, fn);
    }
    return fn;
  }, []);

  /** 谁看得见、谁能点。走动时最上面两屏都看得见；退的时候下面那一屏已经能点 */
  const dress = useCallback((moving: boolean) => {
    const list = live.current;
    list.forEach((e, i) => {
      const el = els.current.get(e.id);
      if (!el) return;
      const top = i === list.length - 1;
      const under = i === list.length - 2;
      el.style.visibility = top || (under && moving) ? '' : 'hidden';
      el.inert = leaving.current ? !under : !top;
      el.style.pointerEvents = top && leaving.current ? 'none' : '';
    });
  }, []);

  useIso(() => {
    const list = entries;
    const top = list[list.length - 1];
    const under = list[list.length - 2];
    const s = slide.current!;
    const a = els.current.get(top.id);
    const b = under && els.current.get(under.id);
    const part = (el: HTMLElement | null | undefined, name: string) => el?.querySelector<HTMLElement>(`:scope > .${name}`);
    const edge = part(a, 'sa-scr__edge');
    const dim = part(b, 'sa-scr__dim');
    const grew = top.id > topId.current && !still.current && list.length > 1;
    topId.current = top.id;
    still.current = false;
    // 露出来的那一屏把让开的位置还回去
    s.bind(() => []);
    s.set(0);
    if (a) {
      a.style.transform = '';
      const d = part(a, 'sa-scr__dim');
      if (d) d.style.opacity = '0';
    }
    s.bind((q) => [
      { el: a, css: { transform: q === 0 ? 'none' : `translate3d(${(q * W).toFixed(2)}px,0,0)` } },
      { el: b, css: { transform: `translate3d(${(-(1 - Math.min(1, q)) * BACK_SHIFT).toFixed(2)}px,0,0)` } },
      { el: dim, css: { opacity: (1 - Math.min(1, q)).toFixed(4) } },
      { el: edge, css: { opacity: q === 0 ? '0' : (1 - 0.6 * Math.min(1, q)).toFixed(4) } },
    ]);
    if (grew) {
      dress(true);
      s.set(1);
      s.to(0, SPRING.nav, { eps: EPS, done: () => dress(false) });
    } else {
      s.set(0);
      dress(false);
    }
  }, [entries, dress]);

  return useMemo<Stack<R>>(() => {
    const s = slide.current!;
    const pop = (v = 0): void => {
      if (live.current.length < 2 || leaving.current) return;
      leaving.current = true;
      dress(true);
      s.to(1, SPRING.nav, {
        v, eps: EPS,
        done: () => {
          if (!leaving.current) return;
          leaving.current = false;
          setEntries((e) => e.slice(0, -1));
        },
      });
    };
    return {
      entries, depth: entries.length, ref, pop,
      push: (route) => {
        const gone = leaving.current;
        leaving.current = false;
        setEntries((e) => [...(gone ? e.slice(0, -1) : e), { id: ++ids.current, route }]);
      },
      reset: (route) => {
        leaving.current = false;
        still.current = true;
        setEntries([{ id: ++ids.current, route }]);
      },
      drag: {
        grab: () => {
          s.stop();
          leaving.current = false;
          dress(true);
          return s.read().x;
        },
        move: (q) => s.set(Math.max(0, Math.min(1, q))),
        drop: (v) => {
          if (leaves(s.read().x, v)) pop(Math.max(0, v));
          else s.to(0, SPRING.nav, { v: Math.min(0, v), eps: EPS, done: () => dress(false) });
        },
      },
    };
  }, [entries, ref, dress]);
}
