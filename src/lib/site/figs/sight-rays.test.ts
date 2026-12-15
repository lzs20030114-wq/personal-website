import { describe, expect, it } from 'vitest';
import raw from './sight-rays.json';

/**
 * 定位的原理（SightRays）那张图的数据。图上说的两件事要是真的：
 * 访客的头四台都看见、四条视线都过同一点；猫的头恰好被挡住一台，挡在摄像头与猫之间，另外三条过同一点。
 */
interface Ray {
  end: number[];
  seen: boolean;
  hit?: number[];
  at: number[];
  maybe: number[][];
}
interface Target {
  p: number[];
  name: { side: number; dy: number };
  rays: Ray[];
  skel: number[][];
}
const D = raw as unknown as { room: number; ceil: number; fw: number; fh: number; cams: number[][]; blocked: number; person: Target; cat: Target; frames: string[] };
const CJK = /[㐀-鿿　-〿＀-￯]/;

/** 点 p 到线段 a–b 的距离，和垂足在线段上的位置（0 = a，1 = b） */
function toSegment(p: number[], a: number[], b: number[]): { d: number; t: number } {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const t = (ab[0] * ap[0] + ab[1] * ap[1] + ab[2] * ap[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2);
  return { d: Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t), t };
}

describe('案例页 · 定位的原理', () => {
  it('四台摄像头在房间的四个上角，四幅画面的片段颜色走变量、不带字', () => {
    expect(D.cams.length).toBe(4);
    for (const c of D.cams) {
      expect(Math.abs(Math.abs(c[0]) - Math.abs(c[1]))).toBeLessThan(1e-6);
      expect(Math.abs(c[0])).toBeLessThan(D.room / 2);
      expect(c[2]).toBeLessThan(D.ceil);
    }
    expect(D.frames.length).toBe(4);
    D.frames.forEach((f, ci) => {
      expect(/"#[0-9a-f]{3,8}"/i.test(f), `画面 ${ci + 1}`).toBe(false);
      expect(f.includes('<text'), `画面 ${ci + 1}`).toBe(false);
      expect(CJK.test(f), `画面 ${ci + 1}`).toBe(false);
      for (const m of f.matchAll(/\bid="([^"]+)"/g)) expect(m[1].startsWith('sr-')).toBe(true);
    });
  });

  it('访客的头：四台都看见，四条视线都过这一点', () => {
    const tg = D.person;
    expect(tg.rays.every((r) => r.seen)).toBe(true);
    tg.rays.forEach((r, ci) => {
      const k = toSegment(tg.p, D.cams[ci], r.end);
      expect(k.d, `${ci + 1} 号`).toBeLessThan(0.003);
      expect(k.t > 0 && k.t < 1, `${ci + 1} 号`).toBe(true);
      // 三个「可能的位置」里中间那个是真的，都在这条线上
      expect(r.maybe.length).toBe(3);
      expect(Math.hypot(r.maybe[1][0] - tg.p[0], r.maybe[1][1] - tg.p[1], r.maybe[1][2] - tg.p[2])).toBeLessThan(0.003);
      for (const q of r.maybe) expect(toSegment(q, D.cams[ci], r.end).d).toBeLessThan(0.003);
      expect(r.at[0] > 0 && r.at[0] < D.fw && r.at[1] > 0 && r.at[1] < D.fh, `${ci + 1} 号的画面`).toBe(true);
    });
  });

  it('猫的头：恰好被挡住一台，挡在摄像头与猫之间；另外三条都过这一点', () => {
    const tg = D.cat;
    const lost = tg.rays.map((r, ci) => (r.seen ? -1 : ci)).filter((ci) => ci >= 0);
    expect(lost).toEqual([D.blocked]);
    tg.rays.forEach((r, ci) => {
      if (r.seen) {
        expect(toSegment(tg.p, D.cams[ci], r.end).d, `${ci + 1} 号`).toBeLessThan(0.003);
        expect(r.hit).toBeUndefined();
        return;
      }
      const k = toSegment(r.hit!, D.cams[ci], tg.p);
      expect(k.d).toBeLessThan(0.003);
      expect(k.t > 0.05 && k.t < 0.98).toBe(true);
    });
    // 挡住它的是访客：挡住的地方离访客的头不到半米
    const h = tg.rays[D.blocked].hit!;
    expect(Math.hypot(h[0] - D.person.p[0], h[1] - D.person.p[1], h[2] - D.person.p[2])).toBeLessThan(0.5);
  });
});
