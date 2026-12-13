import { describe, expect, it } from 'vitest';
import F from './frame-params.json';
import { PELVIS_EDGE, Z_PIVOT, bedPieces, slatGeom } from './backrest';
import { SEQ, createScene, poseAt, seqT, type Pose } from './frame-scene';
import { isLiveGeom, rigidOf } from './frame-rig';

// 床架的几何（2026-12-13 搬进站上，Lab 3-1 画它）。核对：参数表副本与站上几何对得上；
// Lab 3-1 的画法（平放时建一次、每帧换跟随体的变换）与逐帧现建逐点相同。
const SC = createScene(F);
const FLAT: Pose = { knee: 0, back: 0, tip: 0, lever: 0, pin: 0 };
const poses: { P: Pose; act: (typeof SEQ)[number]['act'] }[] = [];
for (let i = 1; i <= 24; i++) {
  const { pose, stage } = poseAt((seqT * i) / 25);
  poses.push({ P: pose, act: SEQ[stage].act });
}
poses.push({ P: { knee: 0, back: 0, tip: 15, lever: 1, pin: 1 }, act: 'tip' }); // 背放平就翻
const apply = (R: number[], o: number[], p: number[]) => [
  R[0] * p[0] + R[1] * p[1] + R[2] * p[2] + o[0],
  R[3] * p[0] + R[4] * p[1] + R[5] * p[2] + o[1],
  R[6] * p[0] + R[7] * p[1] + R[8] * p[2] + o[2],
];

describe('床架几何（frame-scene）', () => {
  it('参数表副本按选定的做法：转轴高出床板 195，6 根板条', () => {
    expect(F.h).toBe(Z_PIVOT);
    expect(F.slats.cams.length).toBe(6);
    expect(SC.b).toBe(PELVIS_EDGE);
    expect(SC.PLAN.length).toBe(bedPieces(PELVIS_EDGE, slatGeom(PELVIS_EDGE, 6, undefined, Z_PIVOT)).length);
  });

  for (const side of [1, -1] as const) {
    it(`往 ${side > 0 ? '+X' : '−X'} 翻：平放时建一次再跟着板走，与每个姿态现建的逐点相同`, () => {
      const flat = SC.build(FLAT, '', side);
      expect(flat.parts.length).toBeGreaterThan(60);
      for (const pt of flat.parts) {
        if (isLiveGeom(pt.id, pt.body, pt.pin)) continue;
        const I = rigidOf(flat.bodyMap(pt.body));
        expect(I.R.map((v, k) => Math.abs(v - (k % 4 === 0 ? 1 : 0))).every((d) => d < 1e-9)).toBe(true);
      }
      let worst = 0;
      for (const { P, act } of poses) {
        const S = SC.build(P, act, side);
        expect(S.parts.map((q) => `${q.id}:${q.body}`)).toEqual(flat.parts.map((q) => `${q.id}:${q.body}`));
        S.parts.forEach((pt, k) => {
          if (isLiveGeom(pt.id, pt.body, pt.pin)) return;
          const { R, o } = rigidOf(S.bodyMap(pt.body));
          pt.pieces.forEach((pc, j) => {
            const V0 = flat.parts[k].pieces[j].V;
            pc.V.forEach((v, i) => {
              const q = apply(R, o, V0[i]);
              worst = Math.max(worst, Math.abs(q[0] - v[0]), Math.abs(q[1] - v[1]), Math.abs(q[2] - v[2]));
            });
          });
        });
      }
      expect(worst).toBeLessThan(1e-6);
    });
  }

  it('只建每帧要现建的件：顺序不变，建出来的与全建时相同，其余留空', () => {
    for (const { P, act } of poses.slice(0, 8)) {
      const all = SC.build(P, act, 1);
      const live = SC.build(P, act, 1, { only: isLiveGeom });
      expect(live.parts.length).toBe(all.parts.length);
      live.parts.forEach((pt, k) => {
        expect(pt.moving).toBe(all.parts[k].moving);
        if (isLiveGeom(pt.id, pt.body, pt.pin)) expect(pt.pieces).toEqual(all.parts[k].pieces);
        else expect(pt.pieces.length).toBe(0);
      });
      expect(live.lines.length).toBe(all.lines.length);
    }
  });
});
