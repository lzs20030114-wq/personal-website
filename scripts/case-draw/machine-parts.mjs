// 整机的全部实体，按给定的张合位置摆好（案例页线稿用）。
// 形体与位姿全部取站上 Lab 1-5 的模块：machine-shape / machine / machine-arm / tentacle3d / machine-smallarm。
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
export const load = (p) => server.ssrLoadModule(p);
export const close = () => server.close();

const M = await load('/src/lib/linkage/machine.ts');
const ARM = await load('/src/lib/linkage/machine-arm.ts');
const SA = await load('/src/lib/linkage/machine-smallarm.ts');
const BASE = await load('/src/lib/linkage/machine-base.ts');
const T3 = await load('/src/lib/linkage/tentacle3d-data.ts');
const TR = await load('/src/lib/linkage/tentacle3d-render.ts');
const TS = await load('/src/lib/linkage/tentacle3d-shape.ts');
const SHAPE = await load('/src/lib/linkage/machine-shape.ts');
export const mods = { M, ARM, SA, BASE, T3, TR, TS, SHAPE };

const buf = (f) => { const b = readFileSync(join(root, 'public/mesh', f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const mesh = buf('machine-mesh.bin');
const arm = buf('tentacle3d-mesh.bin');
const read = (b, g) => ({ verts: new Float32Array(b, g.vOff, g.verts * 3), idx: g.idx32 ? new Uint32Array(b, g.iOff, g.tris * 3) : new Uint16Array(b, g.iOff, g.tris * 3) });
const apply = (f, v) => {
  const out = new Float64Array(v.length);
  for (let i = 0; i < v.length; i += 3) {
    const a = v[i], b = v[i + 1], c = v[i + 2];
    out[i] = f.o.x + f.ux * a + f.ex * b + f.fx * c;
    out[i + 1] = f.o.y + f.uy * a + f.ey * b + f.fy * c;
    out[i + 2] = f.o.z + f.uz * a + f.ez * b + f.fz * c;
  }
  return out;
};
/** 臂的基座：不动锚（同 MachineBench 的 ARM_MNT，sim 系） */
const MNT = (() => {
  const g = TS.CHAINS[0][0], o = TS.STATIONS[0];
  const l = Math.hypot(g[0] - o[0], g[2] - o[2]) || 1, ex = (g[0] - o[0]) / l, ez = (g[2] - o[2]) / l;
  return { o: { x: o[0], y: o[1], z: o[2] }, ux: 0, uy: 1, uz: 0, ex, ey: 0, ez, fx: -ez, fy: 0, fz: ex };
})();

/** 张合位置 u（0 全开 … 1 折叠）下的一台机器 */
export function poseMachine(u = 0) {
  const m = M.createMachine();
  const target = M.thetaAtStroke(u) - m.theta;
  const n = Math.max(1, Math.ceil(Math.abs(target) / 0.006));
  for (let i = 0; i < n; i++) M.stepMachine(m, target / n);
  for (let i = 0; i < 40; i++) M.stepMachine(m, 0);
  return m;
}

/** @returns {{id:string, kind:string, ring:number|null, pos:Float64Array, idx:ArrayLike<number>}[]} kind：ring / drive / shaft / frame / base / mount / arm / feeler */
export function machineParts(u = 0, opt = {}) {
  const m = poseMachine(u);
  const parts = [];
  for (const g of M.MACHINE_GROUPS) {
    if (g.name.startsWith('sa_')) continue;
    const { verts, idx } = read(mesh, g);
    const pos = apply(M.machineFrame(g, m), verts);
    const ring = M.groupRing(g.name);
    if (g.name === 'frame') {
      const s = BASE.splitMachineFrame(verts, idx);
      parts.push({ id: 'base', kind: 'base', ring: null, pos, idx: s.base }, { id: 'frame', kind: 'frame', ring: null, pos, idx: s.body });
    } else {
      const k = g.name[0];
      parts.push({ id: g.name, kind: g.name === 'shaft' ? 'shaft' : k === 'p' || k === 'x' ? 'ring' : 'drive', ring, pos, idx });
    }
  }
  // 触须：垂下的静止位
  SHAPE.SMALLARM_PLACEMENTS.forEach((_, pi) => {
    const sa = SA.createSmallArm();
    for (let i = 0; i < 400; i++) { SA.driveSmallArm(sa, 0); SA.stepSmallArm(sa, 1 / 120); }
    const pose = SA.smallArmPose(sa, pi);
    for (const [n, f] of [['sa_mount', pose.mount], ['sa_seg1', pose.seg1], ['sa_seg2', pose.seg2], ['sa_soft', pose.soft[0]]]) {
      const g = M.MACHINE_GROUPS.find((q) => q.name === n);
      const { verts, idx } = read(mesh, g);
      parts.push({ id: `${n}${pi}`, kind: 'feeler', ring: null, pos: apply(f, verts), idx });
    }
  });
  // 臂：伸直（或给定的节点）
  const { solver } = T3.createTentacle3();
  const nodes = opt.armNodes ?? solver.nodes;
  for (const g of TS.MESH_GROUPS) {
    const { verts, idx } = read(arm, g);
    const id = g.name;
    let f;
    if (id === 'mnt') f = MNT;
    else if (id === 'jr') f = { ...MNT, o: nodes[T3.ROOTB3()] };
    else f = TR.tentacleCellFrame(nodes, +id.slice(1));
    parts.push({ id: `arm_${id}`, kind: id === 'mnt' ? 'mount' : 'arm', ring: null, pos: apply(ARM.armFrame(f), verts), idx, group: g });
  }
  return parts;
}
