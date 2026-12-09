import { describe, expect, it } from 'vitest';
import {
  A_HEAD, GETUP, HALF, HIP, KNEE, LEN, PELVIS_EDGE, T_MAT,
  bedPieces, hipStep, lineX, pieceMap, pieces, slatGeom, slatPoly, slatPt, slatState, xf, yCross, type V2, type V3,
} from './backrest';

/**
 * 背板几何的守门（项目三_背板分块设计.md · Lab 3-1 与出图脚本共用这一份）。
 * 数都是设计稿里已经写下的：髋线错台、板条远端高度、上面那层多出来的长度。
 */
const area = (p: V2[]) => Math.abs(p.reduce((a, q, i) => { const r = p[(i + 1) % p.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;

describe('背板分块', () => {
  it('四块（或第一版三块）正好拼满背板，斜线在下背交叉', () => {
    for (const b of [0, PELVIS_EDGE]) {
      const P = pieces(b);
      const sum = (['T', 'Pm', 'Pp', 'B'] as const).reduce((a, k) => a + (P[k] ? area(P[k]!) : 0), 0);
      expect(sum).toBeCloseTo(2 * HALF * HIP, 6);
    }
    expect(yCross(PELVIS_EDGE)).toBeCloseTo(611, 0);
    expect(lineX(HIP, 1, PELVIS_EDGE)).toBe(-PELVIS_EDGE);
    expect(lineX(0, 1, PELVIS_EDGE)).toBe(A_HEAD);
  });

  it('不动的时候哪儿都不动；往两边翻互为镜像', () => {
    const p: V3 = [-420, 300, T_MAT];
    expect(xf(p, 'Pm', { side: 1 }, PELVIS_EDGE)).toEqual(p);
    for (const [x, y] of [[-420, 300], [250, 700], [-50, 100]] as V2[]) {
      for (const k of ['T', 'Pm', 'Pp', 'B'] as const) {
        const mk = k === 'Pm' ? 'Pp' : k === 'Pp' ? 'Pm' : k;
        const a = xf([x, y, T_MAT], k, { back: 30, knee: 10, tip: 20, side: 1 }, PELVIS_EDGE);
        const b = xf([-x, y, T_MAT], mk, { back: 30, knee: 10, tip: 20, side: -1 }, PELVIS_EDGE);
        expect(b[0]).toBeCloseTo(-a[0], 9);
        expect(b[1]).toBeCloseTo(a[1], 9);
        expect(b[2]).toBeCloseTo(a[2], 9);
      }
    }
  });

  it('髋线上的错台：斜线从骨盆外缘出发时，骨盆外缘以内为 0，远侧床边约 126（设计稿 §13）', () => {
    const st = { tip: 20, side: 1 as const };
    expect(hipStep(-100, st, PELVIS_EDGE)).toBe(0);
    expect(Math.round(hipStep(-250, st, PELVIS_EDGE))).toBe(21);
    expect(Math.round(hipStep(-HALF, st, PELVIS_EDGE))).toBe(126);
    // 第一版（从髋中点出发）骨盆外缘处就错开了
    expect(hipStep(-180, st, 0)).toBeGreaterThan(20);
  });

  it('转轴放在床板面时，转轴那一层的动作和放在床垫顶面时一样（只是整体平移）', () => {
    const st = { back: 30, knee: 10, tip: 20, side: 1 as const };
    const top = xf([-HALF, 200, T_MAT], 'Pm', st, PELVIS_EDGE, T_MAT);
    const deck = xf([-HALF, 200, 0], 'Pm', st, PELVIS_EDGE, 0);
    expect(deck[0]).toBeCloseTo(top[0], 9);
    expect(deck[1]).toBeCloseTo(top[1], 9);
    expect(deck[2]).toBeCloseTo(top[2] - T_MAT, 9);
  });
});

describe('腿：膝往上拱，小腿板落回床架（设计稿 §7、§9，案例页 FIG.05）', () => {
  const d = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (const Z of [T_MAT, 0]) {
    it(`转轴在${Z ? '床垫顶面' : '床板面'}：腿 10° 时床尾不翘、膝最高、小腿板长度不变`, () => {
      const st = { back: 30, knee: 10, tip: 20, side: 1 as const };
      for (const x of [-HALF, 0, 300]) {
        const kneeSeat = xf([x, KNEE, 0], 'seat', st, PELVIS_EDGE, Z);
        const kneeLeg = xf([x, KNEE, 0], 'leg', st, PELVIS_EDGE, Z);
        const foot = xf([x, LEN, 0], 'leg', st, PELVIS_EDGE, Z);
        // 膝处的铰：座板与小腿板共用
        expect(d(kneeLeg, kneeSeat)).toBeLessThan(1e-9);
        // 床尾那头落在床架上
        expect(foot[2]).toBeCloseTo(0, 9);
        expect(d(foot, kneeLeg)).toBeCloseTo(LEN - KNEE, 9);
        // 膝抬起约 69（399·sin10°），床尾那头比膝低：膝往上拱，不是和背板成 V
        expect(kneeLeg[2]).toBeGreaterThan(60);
        expect(foot[2]).toBeLessThan(kneeLeg[2]);
        // 床垫顶面在膝处连着；床尾那头顶面仍在小腿板上方 T_MAT
        expect(d(xf([x, KNEE, T_MAT], 'leg', st, PELVIS_EDGE, Z), xf([x, KNEE, T_MAT], 'seat', st, PELVIS_EDGE, Z))).toBeLessThan(1e-9);
        expect(d(xf([x, LEN, T_MAT], 'leg', st, PELVIS_EDGE, Z), foot)).toBeCloseTo(T_MAT, 9);
      }
    });
  }
  it('腿不抬时小腿板一点不动', () => {
    for (const p of [[-300, 1500, 0], [200, LEN, T_MAT], [0, KNEE + 10, -25]] as V3[]) {
      const q = xf(p, 'leg', { back: 30, tip: 20, side: 1 }, PELVIS_EDGE);
      expect(d(q, p)).toBeLessThan(1e-9);
    }
  });
});

describe('座板远侧切成板条（设计稿 §13.2）', () => {
  const G = slatGeom(PELVIS_EDGE, 6);

  it('背板块远侧髋角往上、往脚各约 89；六根板条远端 89 → 15，每级 15', () => {
    expect(G.F).toBeCloseTo(88.9, 1);
    expect(G.Hh).toBeCloseTo(89.3, 1);
    expect([1, 2, 3, 4, 5, 6].map((k) => Math.round(G.height(k)))).toEqual([89, 74, 60, 45, 30, 15]);
    expect(Math.round(G.height(2) - G.height(3))).toBe(15);
  });

  it('床垫上面那层：留整个台阶不多（背板角往里收了 19，算出来是 −1），全抹平多 76', () => {
    expect(Math.round(G.surplus(G.Hh))).toBe(-1);
    expect(Math.round(G.surplus(0))).toBe(76);
  });

  it('第一刀顺着背板盖过来的边，最后一刀是膝线；板条拼满远侧那条', () => {
    expect(G.cut(0)).toMatchObject({ near: 0 });
    expect(G.cut(0).far).toBeCloseTo(G.F, 9);
    expect(G.cut(6).near).toBeCloseTo(KNEE - HIP, 9);
    expect(G.cut(6).far).toBeCloseTo(KNEE - HIP, 9);
    const strip = (HALF - PELVIS_EDGE) * (KNEE - HIP) - ((HALF - PELVIS_EDGE) * G.F) / 2;
    const sum = [1, 2, 3, 4, 5, 6].reduce((a, k) => a + area(slatPoly(G, k)), 0);
    expect(sum).toBeCloseTo(strip, 6);
  });

  it('直杆让各级在翻的全过程里都等差；翻到 20° 时第一根正好接上背板的边', () => {
    for (const tip of [7, 14, GETUP.tip]) {
      const S = slatState({ back: GETUP.back, knee: GETUP.knee, tip }, G);
      const h = S.ang.map((th) => (HALF - PELVIS_EDGE) * Math.sin(th));
      const d = h.slice(1).map((v, i) => h[i] - v);
      for (const x of d) expect(x).toBeCloseTo(d[0], 6);
    }
    const S = slatState(GETUP, G);
    expect((HALF - PELVIS_EDGE) * Math.sin(S.ang[0])).toBeCloseTo(G.Hh, 6);
    expect(S.ang.map((t) => Math.round((t * 1800) / Math.PI) / 10)).toEqual([12.3, 10.2, 8.1, 6.1, 4.1, 2]);
  });

  it('翻 0° 时板条全平；板条上的铰线不动', () => {
    const S = slatState({ back: GETUP.back, knee: GETUP.knee, tip: 0 }, G);
    expect(S.ang.every((t) => t === 0)).toBe(true);
    const st = { back: 30, knee: 10, tip: 20, side: 1 as const };
    const onHinge = slatPt([-PELVIS_EDGE, 1100, T_MAT], 0.2, st, PELVIS_EDGE);
    const seat = xf([-PELVIS_EDGE, 1100, T_MAT], 'seat', st, PELVIS_EDGE);
    for (let i = 0; i < 3; i++) expect(onHinge[i]).toBeCloseTo(seat[i], 9);
  });
});

describe('整张床的分块（Lab 3-1 与床垫共用）', () => {
  it('各块正好拼满床面；加板条时只有远侧那块不抬的三角不带床垫', () => {
    const G = slatGeom(PELVIS_EDGE, 6);
    for (const plan of [bedPieces(0, null), bedPieces(PELVIS_EDGE, null), bedPieces(PELVIS_EDGE, G)]) {
      expect(plan.reduce((a, p) => a + area(p.poly), 0)).toBeCloseTo(2 * HALF * LEN, 4);
    }
    expect(bedPieces(PELVIS_EDGE, null).every((p) => p.carries)).toBe(true);
    const slats = bedPieces(PELVIS_EDGE, G);
    expect(slats.filter((p) => !p.carries).map((p) => p.key)).toEqual(['lip-1']);
    expect(slats.filter((p) => p.role === 'slat').length).toBe(6);
  });

  it('各块按自己的角色动：板条跟 slatPt，那块三角跟座板', () => {
    const st = { back: GETUP.back, knee: GETUP.knee, tip: GETUP.tip, side: 1 as const };
    const G = slatGeom(PELVIS_EDGE, 6);
    const S = slatState(st, G);
    const plan = bedPieces(PELVIS_EDGE, G);
    const p: V3 = [-500, HIP + 150, 0];
    const s2 = plan.find((q) => q.key === 's-12')!;
    expect(pieceMap(s2, st, PELVIS_EDGE, T_MAT, S)(p)).toEqual(slatPt(p, S.ang[1], st, PELVIS_EDGE, T_MAT));
    const lip = plan.find((q) => q.key === 'lip-1')!;
    const q: V3 = [-590, HIP + 20, 0];
    expect(pieceMap(lip, st, PELVIS_EDGE, T_MAT, S)(q)).toEqual(xf(q, 'seat', st, PELVIS_EDGE, T_MAT));
    const pm = plan.find((r) => r.key === 'Pm')!;
    expect(pieceMap(pm, st, PELVIS_EDGE, T_MAT, S)([-400, 300, 0])).toEqual(xf([-400, 300, 0], 'Pm', st, PELVIS_EDGE, T_MAT));
  });
});
