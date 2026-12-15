import { describe, expect, it } from 'vitest';
import { SPRING, VelocityMeter, leaves, project, rubber, settleTime, springAt, springTrack, wheelRest } from './app-motion';

describe('app-motion · 弹簧', () => {
  it('从起点起步、带着给的速度走、停在终点；不回弹的那几组从不越过终点', () => {
    for (const s of Object.values(SPRING)) {
      expect(springAt(s, 1, 0, 0, 0)).toEqual({ x: 1, v: 0 });
      expect(springAt(s, 1, 0, 0, 3).x).toBeCloseTo(0, 6);
      for (let t = 0; t < 1.5; t += 0.01) expect(springAt(s, 1, 0, 0, t).x).toBeGreaterThanOrEqual(0);
    }
  });
  it('速度是位置的导数（有回弹、没回弹两种）', () => {
    for (const damping of [1, 0.8]) {
      const s = { response: 0.4, damping };
      for (const t of [0.05, 0.12, 0.3]) {
        const h = 1e-5;
        const num = (springAt(s, 0.7, 0, 2, t + h).x - springAt(s, 0.7, 0, 2, t - h).x) / (2 * h);
        expect(springAt(s, 0.7, 0, 2, t).v).toBeCloseTo(num, 4);
      }
    }
  });
  it('中途改向：从此刻的位置和速度接着走，没有跳变', () => {
    const mid = springAt(SPRING.nav, 1, 0, 0, 0.12);
    const back = springAt(SPRING.nav, mid.x, 1, mid.v, 1e-6);
    expect(back.x).toBeCloseTo(mid.x, 4);
    expect(back.v).toBeCloseTo(mid.v, 2);
  });
  it('采样的首尾精确；一次进屏半秒左右停稳，0.2 秒走完八成', () => {
    const tr = springTrack(SPRING.nav, 1, 0, 0, 0.5 / 390);
    expect(tr.xs[0]).toBe(1);
    expect(tr.xs[tr.xs.length - 1]).toBe(0);
    expect(tr.seconds).toBeGreaterThan(0.4);
    expect(tr.seconds).toBeLessThan(0.65);
    expect(springAt(SPRING.nav, 1, 0, 0, 0.2).x).toBeLessThan(0.2);
    expect(settleTime(SPRING.nav, 1, 0, 0, 1e-3)).toBeLessThan(1);
  });
});

describe('app-motion · 手势', () => {
  it('慢慢拖过一半松手才退；轻轻一甩也退；往回甩就不退', () => {
    expect(leaves(0.6, 0)).toBe(true);
    expect(leaves(0.4, 0)).toBe(false);
    expect(leaves(0.15, 5)).toBe(true);
    expect(leaves(0.7, -5)).toBe(false);
  });
  it('拉过头越拉越重，方向不变，到不了上限', () => {
    expect(rubber(0, 844)).toBe(0);
    expect(rubber(100, 844)).toBeLessThan(60);
    expect(rubber(200, 844) - rubber(100, 844)).toBeLessThan(rubber(100, 844));
    expect(rubber(-100, 844)).toBeCloseTo(-rubber(100, 844), 9);
    expect(rubber(1e6, 844)).toBeLessThan(844);
  });
  it('速度只看最近的一段；手停住再松开是 0', () => {
    const m = new VelocityMeter();
    for (let i = 0; i <= 10; i++) m.add(i * 10, i * 5);
    expect(m.read(100)).toBeCloseTo(500, 6);
    expect(m.read(300)).toBe(0);
  });
  it('滚轮停在整格，不出两头', () => {
    expect(wheelRest(3.4, 0, 10)).toBe(3);
    expect(wheelRest(3.4, 20, 100)).toBeGreaterThan(5);
    expect(wheelRest(1, -90, 10)).toBe(0);
    expect(wheelRest(8, 90, 10)).toBe(9);
    expect(project(5, 0)).toBe(5);
  });
});
