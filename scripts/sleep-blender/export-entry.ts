/**
 * 项目三床的 Blender 建模：把站上同一份几何导成 JSON（2026-12-17）。
 * 床板各块怎么动 = backrest.ts，床架机构件 = frame-scene.ts，床垫的变形 = mattress.ts（Lab 3-1 同一套）。
 * 床垫在 Blender 里按放平的形状细建（圆角、包边、绗缝），再用这里导出的变形场逐点搬到每个姿态：
 * 变形场 = 若干层 z 上网格顶点的位置，Blender 里按 (x, y, z) 三线性插值。
 */
import { HALF, LEN, T_MAT, pieceMap, slatState, xf, type BedPose, type V2, type V3 } from '../../src/lib/sleep/backrest';
import { createScene, type Act, type Pose } from '../../src/lib/sleep/frame-scene';
import { rigidOf } from '../../src/lib/sleep/frame-rig';
import { blendAt, layerFrame, mattressGrid, mattressSkins, polyCentre, skinLayer } from '../../src/lib/sleep/mattress';

export type PoseSpec = { key: string; pose: Pose; act: Act };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function exportAll(F: any, shell: any, poses: PoseSpec[], levels: number) {
  const SC = createScene(F);
  const H: number = SC.H, B: number = SC.b;
  const PLAN = SC.PLAN;
  const SUP = PLAN.map((pc, i) => (pc.carries ? i : -1)).filter((i) => i >= 0);
  const SUP_POLYS = SUP.map((i) => PLAN[i].poly);
  const REF = SUP_POLYS.map(polyCentre);
  const Z = Array.from({ length: levels }, (_, k) => (T_MAT * k) / (levels - 1));
  const SKINS = mattressSkins(SUP_POLYS, Z.map((z) => blendAt(z, H)));
  const GRID = mattressGrid();
  // 试做 §2.2：床架里外面在 |x| 440 以外的件往里挪，外面到 x 578
  const SHIFT_D = HALF - (HALF - shell.A.skirtT - 4);
  const shiftV = (p: V3): V3 => (Math.abs(p[0]) >= 440 ? [p[0] - Math.sign(p[0]) * SHIFT_D, p[1], p[2]] : p);
  // 待定（2026-12-17，和上面挪 22 一样只在 Blender 导出里改，frame-scene.ts 没改）：
  // 床尾滚轮导轨（件 13 里不动的那几块槽钢）原来伸到 y LEN + 60 = 2060，穿进床尾围板里面（y 2050）10 mm、
  // 顶 z −46 又高出围板上沿 −50。截到 y ≤ 2044：滚轮最远到 2043（小腿板往床尾滑 28），落地的那块支架在 2020…2040，都还在槽里。
  const CHANNEL_END = 2044;
  const clipChannel = (p: V3): V3 => (p[1] > CHANNEL_END ? [p[0], CHANNEL_END, p[2]] : p);
  const PUCKS: { piece: string; c: V2; d: number; h: number }[] = [
    { piece: 'T', c: [0, 468], d: 89, h: 25 },
    { piece: 'Pm', c: [-180, 553], d: 160, h: 59 },
    { piece: 'Pp', c: [180, 553], d: 160, h: 59 },
  ];
  const r = (v: number) => Math.round(v * 1000) / 1000;
  const rv = (p: V3) => [r(p[0]), r(p[1]), r(p[2])];
  const out = poses.map(({ key, pose, act }) => {
    const S = SC.build(pose, act, 1);
    const bp: BedPose = { back: pose.back, knee: pose.knee, tip: pose.tip, side: 1 };
    const SS = slatState(bp, SC.G);
    const maps = PLAN.map((pc) => pieceMap(pc, bp, B, H, SS));
    const parts = S.parts.map((pt) => ({
      id: pt.id, body: pt.body, moving: pt.moving, pin: !!pt.pin,
      pieces: pt.pieces.map((pc) => ({
        V: pc.V.map((p) => {
          const q = pt.id === 0 || pt.id === 13 ? shiftV(p) : p;
          return rv(pt.id === 13 && pt.body === 'world' ? clipChannel(q) : q);
        }),
        F: pc.F, m: pc.m ?? null,
      })),
    }));
    const boards = S.boards.map((bd) => ({ key: bd.key, body: bd.body, moving: bd.moving, V: bd.piece.V.map(rv), F: bd.piece.F, poly: bd.poly }));
    const field = Z.map((z, k) => Array.from(skinLayer(SKINS[k], SUP.map((i, q) => layerFrame(maps[i], z, REF[q]))), r));
    const rig = (f: (p: V3) => V3) => { const { R, o } = rigidOf(f); return { R: R.map(r), o: rv(o) }; };
    const bodies: Record<string, unknown> = {};
    for (const k of ['T', 'Pp', 'Pm', 'B', 'seat', 'leg']) bodies[k] = rig((p) => xf(p, k, bp, B, H));
    const pucks = PUCKS.map((u) => ({ ...u, rig: rig(S.bodyMap(u.piece)) }));
    return { key, pose, parts, boards, field, bodies, pucks, lines: S.lines.map((l) => ({ kind: l.kind, a: rv(l.a), b: rv(l.b) })), axes: S.axes.map((a) => ({ a: rv(a.a), b: rv(a.b), live: a.live })) };
  });
  return { grid: { xs: GRID.xs, ys: GRID.ys }, levels: Z, H, B, HALF, LEN, T_MAT, shiftD: SHIFT_D, plan: PLAN.map((pc) => ({ key: pc.key, role: pc.role, carries: !!pc.carries, poly: pc.poly })), poses: out };
}
