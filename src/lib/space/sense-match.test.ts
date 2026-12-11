import { describe, expect, it } from 'vitest';
import { cameraLayout } from './cohabit-sense';
import { matchViews, pairCost, pixelRay, pixelSd, projectBody, rayGap, solveGroup, MATCH, type Detection } from './sense-match';
import { catKeypoints, camProject, personKeypoints, type P3 } from './sense-view';

const ROOM = 6.64;
const cams = cameraLayout('corners4', ROOM);
const dist = (a: P3, b: P3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const person = (x: number, y: number, heading = 0, pose: 'stand' | 'sit' = 'stand') => personKeypoints({ x, y, heading, gaze: heading, pose });
/** 带种子的小随机数（守门要每次一样） */
const rng = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(Math.max(1e-12, r()))) * Math.cos(2 * Math.PI * r());
/** 每台摄像头都看见整个身体时的人形（没有遮挡），noise = 检测误差几个像素 */
function detsOf(bodies: { kind: 'person' | 'cat'; pts: P3[] }[], noise = 0, seed = 7, sees: (bi: number, ci: number, k: number) => boolean = () => true): { dets: Detection[]; owner: number[] } {
  const r = rng(seed);
  const dets: Detection[] = [];
  const owner: number[] = [];
  cams.forEach((cam, ci) => {
    const [su, sv] = pixelSd(cam, noise);
    bodies.forEach((b, bi) => {
      const d = projectBody(cam, ci, b.kind, b.pts, (k) => sees(bi, ci, k), () => [gauss(r) * su, gauss(r) * sv]);
      if (d) {
        dets.push(d);
        owner.push(bi);
      }
    });
  });
  return { dets, owner };
}
const byOwner = (groups: number[][], owner: number[]) => groups.map((g) => [...new Set(g.map((i) => owner[i]))]);

describe('画面上的点 → 视线', () => {
  it('投到画面再反投回来，原来那个点在这条视线上', () => {
    const p = { x: 0.8, y: -1.4, z: 1.2 };
    for (const cam of cams) {
      const q = camProject(cam, p);
      const ray = pixelRay(cam, q.u, q.v);
      const t = (p.x - ray.o.x) * ray.d.x + (p.y - ray.o.y) * ray.d.y + (p.z - ray.o.z) * ray.d.z;
      expect(dist({ x: ray.o.x + t * ray.d.x, y: ray.o.y + t * ray.d.y, z: ray.o.z + t * ray.d.z }, p)).toBeLessThan(1e-9);
    }
  });
  it('同一个点的两条视线相交，不同点的两条视线隔着一段', () => {
    const p = { x: 0.3, y: 0.5, z: 1.5 };
    const q = { x: 0.9, y: 0.5, z: 1.5 };
    const a = camProject(cams[0], p);
    const b = camProject(cams[2], p);
    const c = camProject(cams[2], q);
    expect(rayGap(pixelRay(cams[0], a.u, a.v), pixelRay(cams[2], b.u, b.v)).gap).toBeLessThan(1e-9);
    expect(rayGap(pixelRay(cams[0], a.u, a.v), pixelRay(cams[2], c.u, c.v)).gap).toBeGreaterThan(0.2);
  });
});

describe('配对：几台摄像头里的人形归成一个身体', () => {
  const two = [
    { kind: 'person' as const, pts: person(0.4, 0.3, 0.6) },
    { kind: 'person' as const, pts: person(1.0, 0.3, -2.1) },
  ];
  it('两个人相隔 0.6 m、四台都看见：归成两组，每组四个人形都是同一个人', () => {
    const { dets, owner } = detsOf(two);
    const groups = matchViews(cams, dets);
    expect(groups).toHaveLength(2);
    for (const o of byOwner(groups, owner)) expect(o).toHaveLength(1);
    for (const g of groups) expect(g).toHaveLength(4);
  });
  it('结果与人形的先后无关', () => {
    const { dets, owner } = detsOf(two);
    const order = [5, 2, 7, 0, 3, 6, 1, 4];
    const groups = matchViews(cams, order.map((i) => dets[i]));
    expect(groups).toHaveLength(2);
    for (const g of groups) expect(new Set(g.map((i) => owner[order[i]])).size).toBe(1);
  });
  it('没有检测误差时，归组以后解出的关节回到原位；5 个像素的误差下偏不到 8 cm', () => {
    const { dets, owner } = detsOf(two);
    for (const g of matchViews(cams, dets)) {
      const s = solveGroup(cams, dets, g);
      s.pts.forEach((p, k) => expect(dist(p!, two[owner[g[0]]].pts[k])).toBeLessThan(1e-6));
    }
    const noisy = detsOf(two, MATCH.px);
    const groups = matchViews(cams, noisy.dets);
    expect(groups).toHaveLength(2);
    for (const g of groups) {
      expect(new Set(g.map((i) => noisy.owner[i])).size).toBe(1);
      const s = solveGroup(cams, noisy.dets, g);
      s.pts.forEach((p, k) => expect(dist(p!, two[noisy.owner[g[0]]].pts[k])).toBeLessThan(0.08));
    }
  });
  it('并排坐在一张沙发上的两个人（相隔 0.55 m）也分得开', () => {
    const sofa = [
      { kind: 'person' as const, pts: person(-0.3, 1.2, -Math.PI / 2, 'sit') },
      { kind: 'person' as const, pts: person(0.25, 1.2, -Math.PI / 2, 'sit') },
    ];
    const { dets, owner } = detsOf(sofa, MATCH.px, 11);
    const groups = matchViews(cams, dets);
    expect(groups).toHaveLength(2);
    for (const o of byOwner(groups, owner)) expect(o).toHaveLength(1);
  });
  it('两个人离同一面墙一样远、姿势一样（同一面墙上两台摄像头的视线能交叉配上）：有另外两台作证，二十组检测误差下都不配错', () => {
    const row = [
      { kind: 'person' as const, pts: person(-0.9, 1.6, -Math.PI / 2, 'sit') },
      { kind: 'person' as const, pts: person(0.7, 1.6, -Math.PI / 2, 'sit') },
    ];
    for (let seed = 1; seed <= 20; seed++) {
      const { dets, owner } = detsOf(row, MATCH.px, seed);
      const groups = matchViews(cams, dets);
      expect(groups).toHaveLength(2);
      for (const g of groups) {
        expect(g).toHaveLength(4);
        expect(new Set(g.map((i) => owner[i])).size).toBe(1);
      }
    }
  });
  it('人和猫不会归到一组；同一台摄像头里的两个人形不会归到一组', () => {
    const mix = [...two, { kind: 'cat' as const, pts: catKeypoints({ x: 0.4, y: 0.3, heading: 0, base: 0, pose: 'sit' }) }];
    const { dets, owner } = detsOf(mix, MATCH.px, 3);
    const groups = matchViews(cams, dets);
    expect(groups).toHaveLength(3);
    for (const g of groups) {
      expect(new Set(g.map((i) => owner[i])).size).toBe(1);
      expect(new Set(g.map((i) => dets[i].cam)).size).toBe(g.length);
    }
    expect(pairCost(cams, dets[0], dets[1])).toBeNull();
  });
  it('只有一台看见的身体自成一组，解不出立体位置', () => {
    const { dets, owner } = detsOf(two, 0, 7, (bi, ci) => bi === 0 || ci === 1);
    const groups = matchViews(cams, dets);
    const solo = groups.find((g) => owner[g[0]] === 1)!;
    expect(solo).toHaveLength(1);
    expect(solveGroup(cams, dets, solo).pts.every((p) => p === null)).toBe(true);
    expect(groups.find((g) => owner[g[0]] === 0)).toHaveLength(4);
  });
  it('被挡掉一半关节的人形仍归得回去（两台之间共有的关节不少于 3 个）', () => {
    // 第 0 台只看见上半身（0–8），第 2 台只看见下半身和头颈（0、2、9–14）：两台共有头、颈两个关节，比不了；各自与另外两台比得了
    const { dets, owner } = detsOf([two[0]], 0, 7, (_, ci, k) => (ci === 0 ? k <= 8 : ci === 2 ? k === 0 || k === 2 || k >= 9 : true));
    expect(pairCost(cams, dets[0], dets[2])).toBeNull();
    const groups = matchViews(cams, dets);
    expect(groups).toHaveLength(1);
    expect(owner.every((o) => o === 0)).toBe(true);
  });
});
