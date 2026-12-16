import { describe, expect, it } from 'vitest';
import { RULER, WINDOW, dragWindow, keepInView, marks, snapWindow, startOf, viewOf, windowTo, type Grip } from './wake-window';

const W = { getUp: 450, lead: 30 };

describe('wake-window · 拖', () => {
  it('拖中间：整段移动，长度不变', () => {
    expect(dragWindow(W, 'all', 25)).toEqual({ getUp: 475, lead: 30 });
    expect(dragWindow(W, 'all', -999)).toEqual({ getUp: WINDOW.first, lead: 30 });
    expect(dragWindow(W, 'all', 999)).toEqual({ getUp: WINDOW.last, lead: 30 });
  });
  it('拖一头：另一头不动，长度在 15 到 60 分钟之间', () => {
    expect(dragWindow(W, 'start', -15)).toEqual({ getUp: 450, lead: 45 });
    expect(dragWindow(W, 'start', -90)).toEqual({ getUp: 450, lead: 60 });
    expect(dragWindow(W, 'start', 90)).toEqual({ getUp: 450, lead: 15 });
    expect(dragWindow(W, 'end', 20)).toEqual({ getUp: 470, lead: 50 });
    for (const d of [-200, -7, 13, 200]) expect(startOf(dragWindow(W, 'end', d))).toBe(420);
  });
  it('从任何地方拖任何距离，对格以后都在范围里，两头都在 5 分钟的格上', () => {
    for (let getUp = WINDOW.first; getUp <= WINDOW.last; getUp += 35)
      for (const lead of [15, 30, 60])
        for (const grip of ['all', 'start', 'end'] as Grip[])
          for (const d of [-500, -33.3, -2.4, 0, 2.6, 17.1, 500]) {
            const w = snapWindow(dragWindow({ getUp, lead }, grip, d));
            expect(w.getUp % 5 === 0 && startOf(w) % 5 === 0).toBe(true);
            expect(w.lead >= WINDOW.min && w.lead <= WINDOW.max && w.getUp >= WINDOW.first && w.getUp <= WINDOW.last).toBe(true);
          }
  });
  it('只定起床时间：时间段往前推，长度沿用', () => {
    expect(windowTo(W, 375)).toEqual({ getUp: 375, lead: 30 });
    expect(startOf(windowTo({ getUp: 450, lead: 45 }, 480))).toBe(435);
  });
});

describe('wake-window · 尺子', () => {
  it('时间段放在正中；离边近了才挪尺子', () => {
    expect(viewOf(W)).toBe(375);
    expect(keepInView(375, W)).toBe(375);
    expect(keepInView(375, { getUp: 500, lead: 30 })).toBe(viewOf({ getUp: 500, lead: 30 }));
  });
  it('能设到的每一段，尺子两边都有刻度', () => {
    const all = marks();
    for (const getUp of [WINDOW.first, WINDOW.last]) {
      const v = viewOf({ getUp, lead: 60 });
      expect(v >= RULER.origin && v + RULER.span <= RULER.end).toBe(true);
    }
    expect(all[0]).toEqual({ at: RULER.origin, label: true });
  });
});
