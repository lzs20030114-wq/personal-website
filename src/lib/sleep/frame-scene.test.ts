import { describe, expect, it } from 'vitest';
import { GETUP, HIP, PELVIS_EDGE, Z_PIVOT, slatGeom, slatState, sub, cross, tipAxis, xf, type V3 } from './backrest';
import { sceneHits } from './frame-check';
import { createScene, SEQ, poseAt, seqT } from './frame-scene';
import { WAKE_STEPS, WAKE_T, wakePoseAt } from './wake-sequence';
import frame from './frame.data.json';

/**
 * 床架机构进了 Lab 3-1 以后的守门（2026-12-10）：
 * 步序只有一份；存下来的参数表（frame.data.json，frame.mjs --site 写出）和几何（backrest.ts）对得上；
 * 机构件在设计的动作里互不相碰。整段动作逐 0.25 s 的全扫在 scripts/sleep-backrest/frame-3d/check.mjs。
 */
const len = (v: V3) => Math.hypot(v[0], v[1], v[2]);
const dist = (p: V3, q: V3) => len(sub(p, q));
const r2d = (r: number) => (r * 180) / Math.PI;

describe('一遍床体动作的步序', () => {
  it('总长 42.5 s，查看页的步名与步数对得上', () => {
    expect(WAKE_T).toBeCloseTo(42.5, 9);
    expect(SEQ.length).toBe(WAKE_STEPS.length);
    expect(seqT).toBe(WAKE_T);
    expect(SEQ.every((q) => typeof q.name === 'string' && q.name.length > 0)).toBe(true);
  });

  it('先腿、再背、杠杆顶上、拔销之后才翻；放平按倒过来的顺序', () => {
    for (let t = 0; t <= WAKE_T; t += 0.05) {
      const { pose: p } = wakePoseAt(t);
      if (p.back > 1e-9) expect(p.knee).toBeCloseTo(GETUP.knee, 9); // 背动的时候腿已经到位
      if (p.pin > 1e-9) expect(p.lever).toBeGreaterThan(0); // 杠杆先顶上，再拔销
      if (p.tip > 1e-9) { expect(p.pin).toBeCloseTo(1, 9); expect(p.lever).toBeCloseTo(1, 9); expect(p.back).toBeCloseTo(GETUP.back, 9); }
    }
    const top = wakePoseAt(1.5 + 5 + 7 + 1.5 + 1.5 + 7).pose;
    expect([top.knee, top.back, top.tip]).toEqual([GETUP.knee, GETUP.back, GETUP.tip]);
    expect(wakePoseAt(WAKE_T).pose).toEqual({ knee: 0, back: 0, tip: 0, lever: 0, pin: 0 });
  });

  it('循环播放时过了末尾从头再来；不循环时停在末尾', () => {
    expect(wakePoseAt(WAKE_T + 4, true).pose).toEqual(wakePoseAt(4).pose);
    expect(wakePoseAt(WAKE_T + 4).stage).toBe(WAKE_STEPS.length - 1);
    expect(poseAt(4).pose).toEqual(wakePoseAt(4).pose);
  });
});

describe('存下来的床架参数与几何对得上', () => {
  const H = frame.h;
  const b = PELVIS_EDGE;

  it('转轴高度就是选定的那一个', () => {
    expect(H).toBe(Z_PIVOT);
  });

  it('髋处的滚轮都在以髋的转轴为圆心的圆上', () => {
    for (const who of [frame.hip.carrier, frame.hip.seat]) {
      for (const r of who.rows) expect(Math.hypot(r.p0[1] - HIP, r.p0[2] - H)).toBeCloseTo(frame.hip.R, 3);
    }
  });

  it('斜线上三站的滚轮都在以那条斜线为轴的圆上', () => {
    const ax = tipAxis(1, b, H);
    expect(frame.tipStations.rows.map((r) => r.k)).toEqual(['upper', 'upper2', 'lower']);
    for (const st of frame.tipStations.rows) {
      for (const r of st.rollers) {
        const d = len(cross(sub(r.p0 as V3, ax.a), ax.u)) / len(ax.u);
        expect(d).toBeCloseTo(frame.tipStations.R, 3);
      }
    }
  });

  it('板条的设计角与推杆的两铰距按几何现算，和存下来的一致', () => {
    const G = slatGeom(b, 6, { back: GETUP.back, knee: GETUP.knee, tip: GETUP.tip, side: 1 }, H);
    const ang = slatState({ back: GETUP.back, knee: GETUP.knee, tip: GETUP.tip, side: 1 }, G).ang.map(r2d);
    ang.forEach((a, i) => expect(a).toBeCloseTo(frame.slats.design[i], 3));
    const up = { back: GETUP.back, knee: GETUP.knee, tip: 0, side: 1 as const };
    const flat = { back: 0, knee: 0, tip: 0, side: 1 as const };
    const B = frame.backAct, Lg = frame.legAct;
    expect(dist(B.tail as V3, xf(B.head as V3, 'B', flat, b, H))).toBeCloseTo(B.Lmin, 3);
    expect(dist(B.tail as V3, xf(B.head as V3, 'B', up, b, H))).toBeCloseTo(B.Lmax, 3);
    expect(dist(Lg.tail as V3, xf(Lg.head as V3, 'seat', flat, b, H))).toBeCloseTo(Lg.Lmax, 3);
    expect(dist(Lg.tail as V3, xf(Lg.head as V3, 'seat', up, b, H))).toBeCloseTo(Lg.Lmin, 3);
  });
});

describe('床架机构的立体几何', () => {
  const SC = createScene(frame);
  const at = (t: number) => { const { pose, stage } = poseAt(t); return { pose, act: SEQ[stage].act }; };

  it('每个件的顶点都是有限数；不画硬件时没有第 21–25 号件', () => {
    for (const side of [1, -1] as const) {
      for (const t of [0, 5, 12, 15.5, 20, 24, 30, 40]) {
        const { pose, act } = at(t);
        const S = SC.build(pose, act, side);
        for (const pt of S.parts) for (const pc of pt.pieces) for (const p of pc.V) expect(Number.isFinite(p[0] + p[1] + p[2])).toBe(true);
        const ids = new Set(S.parts.map((p) => p.id));
        for (const id of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 20, 21, 22, 23, 24, 25]) expect(ids.has(id)).toBe(true);
        const bare = SC.build(pose, act, side, { hardware: false });
        expect(bare.parts.every((p) => p.id <= 20)).toBe(true);
        expect(bare.lines.length).toBeLessThan(S.lines.length);
        expect(bare.boards.length).toBe(S.boards.length);
      }
    }
  });

  it('读数：推杆的两铰距走完设计的行程，翻的时候锥销是拔出的', () => {
    const flat = SC.build(at(0).pose, '', 1).nums;
    expect(flat.backL).toBeCloseTo(frame.backAct.Lmin, 2);
    expect(flat.legL).toBeCloseTo(frame.legAct.Lmax, 2);
    expect(flat.tipL).toBeCloseTo(frame.tipLever.Lrest, 2);
    expect(flat.pinsOut).toBe(false);
    const top = SC.build(at(1.5 + 5 + 7 + 1.5 + 1.5 + 7).pose, 'tip', 1).nums;
    expect(top.backL).toBeCloseTo(frame.backAct.Lmax, 2);
    expect(top.legL).toBeCloseTo(frame.legAct.Lmin, 2);
    expect(top.tipL).toBeCloseTo(frame.tipLever.Lend, 1);
    expect(top.pinsOut).toBe(true);
    // 凸轮轴：转满 90° 对的是第 1 根板条最深的那一刻（背放平就翻），设计姿态下第 1 根转得浅一些，轴按比例少转
    expect(top.camDeg).toBeCloseTo((frame.slats.cam.travel * frame.slats.design[0]) / frame.slats.thMax, 1);
    expect(top.camDeg).toBeLessThan(frame.slats.cam.travel);
  });

  it('往左翻是往右翻的镜像', () => {
    const { pose } = at(22);
    const R = SC.build(pose, 'tip', 1, { hardware: false });
    const Lf = SC.build(pose, 'tip', -1, { hardware: false });
    const box = (S: typeof R) => {
      let x0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const bd of S.boards) for (const p of bd.piece.V) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z1 = Math.max(z1, p[2]); }
      return { x0, x1, z1 };
    };
    const a = box(R), c = box(Lf);
    expect(c.x0).toBeCloseTo(-a.x1, 6);
    expect(c.x1).toBeCloseTo(-a.x0, 6);
    expect(c.z1).toBeCloseTo(a.z1, 6);
  });

  it('设计的动作里件与件不相碰（抽样；全扫见 check.mjs）', { timeout: 120_000 }, () => {
    const poses: { pose: ReturnType<typeof at>['pose']; act: ReturnType<typeof at>['act']; side: 1 | -1 }[] = [];
    for (let t = 0; t <= seqT + 1e-9; t += 2.5) poses.push({ ...at(t), side: 1 });
    for (const t of [14, 17, 20, 23.5, 27]) poses.push({ ...at(t), side: -1 });
    for (const tip of [10, 20]) for (const side of [1, -1] as const) poses.push({ pose: { knee: 0, back: 0, tip, lever: 1, pin: 1 }, act: 'tip', side }); // 背放平就翻
    for (const q of poses) {
      const hits = sceneHits(SC.build(q.pose, q.act, q.side));
      expect(hits.map((h) => `${h.a.id ?? h.a.board}〔${h.a.body}〕 ⟂ ${h.b.id ?? h.b.board}〔${h.b.body}〕 ${h.d.toFixed(1)}`)).toEqual([]);
    }
  });
});
