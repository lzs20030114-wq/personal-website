/**
 * 项目二 · 把小样接到感知层（2026-12-14，作者「之前做了几个特写，就是几个感知干预的小案例。先给它们做摄像头是如何输入的、
 * 如何感知理解的：这几个场景下，四个摄像头在四个角落里识别到了什么、怎么认出他们是在什么状态、触发了哪条规则、再进行干预。
 * 先把这九个都做出来」）。
 *
 * 特写的场景是 cohabit-vignette 里按脚本演的小样（2×2 / 3×3 格，「从 2-15 那间房里取一小块」）。这里做三件事，纯逻辑零 DOM：
 *   1. VignetteRoom：把那一小块放回 8×8 的房间（靠房间中心），坐标平移，给出感知层要读的那几样（ObservedSim）。
 *      摄像头不另设，仍是 cohabit-sense 的四个上角（离地 3.4 m）。房间里只有这一小块里的人、猫、家具和单元，别处是空的。
 *   2. 脚本知道而平面模型不知道的三样，经 SenseObserver 的钩子交过去：每台的台面高度、猫在台上的位置与姿态
 *      （与台架同一个 catPlacement）、两层台的上层（挡视线）。
 *   3. RuleJudge：只用观测器解出来的读数（位置、站走坐、注视、猫在哪个面上），加上事先按几何算好的座位、桌子台、
 *      座位前方那台，判 项目二_输入到输出的规则.md 第 4、5 节的每一条此刻成不成立、该动哪一台。门槛全取 COHABIT / PLAN /
 *      SENSE 的同一组数。它不驱动脚本：脚本的时刻是照规则按真实状态排的，这里另算一遍读数，看两边对不对得上。
 *
 * 读不到的照 项目二_感知层.md §2：台上的猫要去哪台读不到（⑤），地上的猫换成「停在某台正下方满 1 s」；
 * 人还没走的路线换成沿此刻的速度往前直线外推（①）。
 * 判定只看小样里的那几台（场景就是这一小块），座位前方那台取脚本里定的那一台；脚本没有定的不引导。
 * 出图：scripts/cohabit-sense/rule-camera-sheets.mjs；说明：reports/特写接上四台摄像头_九张.md。
 */
import { COHABIT, bandAngle, furnRect, segDist, squarePlanLayout, unitReaches, type FurnRect, type SpaceMode } from './cohabit';
import type { RuleRow } from './cohabit-reasons';
import { SENSE, SENSE_BODY, SENSE_GEOM, makeBox, unitOccluders, type Cyl, type OBox, type Scene } from './cohabit-sense';
import { DUAL_RISE, TABLE_TOP, catPlacement } from './cohabit-solid';
import { GIVE, VignetteSim, pathAt, type VignetteKey } from './cohabit-vignette';
import { SenseObserver, type ObservedBody, type ObservedSim, type ObserveHooks, type Place, type PointFix } from './sense-observer';
import { SpeedWindow, type CatPostureRead, type Posture } from './sense-solve';
import type { CatPoseIn } from './sense-view';
import { RING } from './skin-ring';
import { PLAN, planLayout, type PlanLayout, type PlanUnit } from './unit-activation';

const BANDS = COHABIT.FACES.BANDS;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * 小样放在房间的哪：左上角那一台是 8×8 里的第几行第几列。取房间中部偏西：3×3 占第 3–5 行、第 1–3 列。
 * 不放在正中，是因为正中那四种摆法都跨在房间的一条对角线上，而摄像头就在对角线的两头：人、一台的芯、一台摄像头
 * 会排成一条线（站立注视那个场景里，人看着的那只猫脚下的吊杆正好挡住唯一朝着他脸的那台摄像头，注视整场读不出来）。
 * 那是摆放凑出来的特例，不是场景本身的性质，所以避开；项目二_感知层.md §4 第 6 条记过同一件事。
 */
export const VIG_ROOM = { row: 3, col: 1 } as const;
/** 猫在台面上移动得比这快算在走（m/s，与台架同一个数） */
const CAT_MOVING = 0.06;
/** 两层台上层的遮挡：切成几条 */
const ROOF_STRIPS = 6;

/** 2-15 那间房的布局（与 cohabit-vignette 取格距的是同一份） */
export function vignetteRoomLayout(): PlanLayout {
  return squarePlanLayout(planLayout(COHABIT.SEATS.GRID, RING.RADIUS_DEF, 'room'));
}

export interface RoomPerson {
  id: number;
  seated: boolean;
  seat: number | null;
  watching: number | null;
  ignores: boolean;
  walker: { present: boolean; x: number; y: number; heading: number; gaze: number; state: 'walk' | 'stand'; distance: number };
}
export interface RoomCat {
  id: number;
  /** 脚下的台（跨台时是出发的那台）；不在台上 = null */
  unit: PlanUnit | null;
  on: PlanUnit[];
  state: string;
  walker: { present: boolean; x: number; y: number; heading: number; state: string; distance: number };
  /** 立体里的位置、朝向、姿态与站的面（给观测器的钩子） */
  pose: CatPoseIn & { place: Place };
}
export interface RoomSeat {
  i: number;
  x: number;
  y: number;
  face: readonly [number, number];
  furn: number;
  /** 事先按几何算好的：桌子台、座位前方那台（房间里的单元下标，没有 = −1） */
  table: number;
  front: number;
}

/** 一条路线上「在场」的那一段：从第一次动身到最后一次到达（两头停在场外的不算） */
function presentSpan(path: readonly (readonly [number, number, number])[]): [number, number] {
  let first = -1;
  let last = -1;
  for (let i = 1; i < path.length; i++) {
    if (Math.hypot(path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]) < 1e-6) continue;
    if (first < 0) first = i - 1;
    last = i;
  }
  return first < 0 ? [-Infinity, Infinity] : [path[first][0], path[last][0]];
}

/** 小样放进 8×8 的房间：坐标平移，读数的形状照 ObservedSim */
export class VignetteRoom implements ObservedSim {
  readonly key: VignetteKey;
  readonly vig: VignetteSim;
  readonly layout: PlanLayout;
  readonly space: SpaceMode = 'live';
  readonly n: number;
  readonly dx: number;
  readonly dy: number;
  /** 小样的第 i 台 = 房间里的第几台；反过来没有 = −1 */
  readonly unitOf: number[];
  readonly patchOf: Int16Array;
  readonly act: { degree: Float64Array };
  readonly tableBy: Int16Array;
  /** 每条带收回了几成（房间里的单元 × 20 + 带），脚本给的 */
  readonly bandOpen: Float32Array;
  readonly furn: { rects: FurnRect[] } | null;
  readonly seats: RoomSeat[];
  readonly people: RoomPerson[];
  readonly cats: RoomCat[];
  t = 0;
  private readonly span: [number, number][];

  constructor(key: VignetteKey) {
    this.key = key;
    this.vig = new VignetteSim(key);
    const s = this.vig.script;
    this.n = s.n;
    this.layout = vignetteRoomLayout();
    const N = this.layout.n;
    const U = this.layout.units.length;
    this.unitOf = this.vig.layout.units.map((u) => (VIG_ROOM.row + u.row) * N + VIG_ROOM.col + u.col);
    this.patchOf = new Int16Array(U).fill(-1);
    this.unitOf.forEach((r, i) => (this.patchOf[r] = i));
    this.dx = this.layout.units[this.unitOf[0]].x - this.vig.layout.units[0].x;
    this.dy = this.layout.units[this.unitOf[0]].y - this.vig.layout.units[0].y;
    this.act = { degree: new Float64Array(U) };
    this.tableBy = new Int16Array(U).fill(-1);
    this.bandOpen = new Float32Array(U * BANDS);
    this.furn = s.furniture.length ? { rects: s.furniture.map((f) => furnRect({ ...f, x: f.x + this.dx, y: f.y + this.dy })) } : null;
    const role = (r: string) => {
      const i = s.units.findIndex((u) => u?.design.role === r);
      return i < 0 ? -1 : this.unitOf[i];
    };
    this.seats = this.vig.seats.map((q, i) => ({ i, x: q.x + this.dx, y: q.y + this.dy, face: q.face, furn: q.furn, table: role('table'), front: role('meet') }));
    this.span = s.people.map((p) => presentSpan(p.path));
    this.people = s.people.map((_, id) => ({ id, seated: false, seat: null, watching: null, ignores: false, walker: { present: false, x: 0, y: 0, heading: 0, gaze: 0, state: 'stand', distance: 0 } }));
    this.cats = s.cats.map((_, id) => ({
      id,
      unit: null,
      on: [],
      state: 'sit',
      walker: { present: true, x: 0, y: 0, heading: 0, state: 'stand', distance: 0 },
      pose: { x: 0, y: 0, heading: 0, base: 0, pose: 'sit', place: 'floor' },
    }));
    this.sync(0);
  }

  /** 这一台是不是小样里的 */
  inPatch(u: number): boolean {
    return this.patchOf[u] >= 0;
  }

  /** 推进：不循环，到片尾为止 */
  step(dt: number): void {
    const left = this.vig.script.duration - 1e-6 - this.vig.t;
    if (left <= 0) return;
    const d = Math.min(dt, left);
    this.vig.step(d);
    this.sync(d);
  }

  /** 一台此刻的台面离地多高（两层的是下层） */
  topOf(u: number): number {
    const i = this.patchOf[u];
    return i >= 0 ? this.vig.topOf(i) : TABLE_TOP.stand;
  }

  /** 两层台：上层盖住背向 toward 的半圈（整圈两层 toward = null）；不是两层 = null */
  roofOf(u: number): { toward: number | null; upper: number } | null {
    const i = this.patchOf[u];
    const f = i >= 0 ? this.vig.script.units[i]?.design.form : null;
    if (!f || !f.bands) return null;
    return { toward: f.toward !== null && !Number.isNaN(f.toward) ? f.toward : null, upper: this.topOf(u) + DUAL_RISE };
  }

  /** 脚本里此刻正在落的台（程度在涨）与落满的台 */
  scriptUnits(): { rising: number[]; down: number[]; retracting: number[] } {
    const s = this.vig.script;
    const rising: number[] = [];
    const down: number[] = [];
    const retracting: number[] = [];
    s.units.forEach((u, i) => {
      if (!u) return;
      const d = this.act.degree[this.unitOf[i]];
      const k = u.deg;
      let slope = 0;
      for (let j = 1; j < k.length; j++)
        if (this.t >= k[j - 1][0] - 1e-9 && this.t < k[j][0]) {
          slope = k[j][1] - k[j - 1][1];
          break;
        }
      if (slope > 0) rising.push(this.unitOf[i]);
      else if (slope < 0) retracting.push(this.unitOf[i]);
      else if (d >= 1 - 1e-6) down.push(this.unitOf[i]);
    });
    return { rising, down, retracting };
  }

  hooks(): ObserveHooks {
    return { topOf: (u) => this.topOf(u), catPose: (id) => this.cats[id]?.pose ?? null, scene: (furn) => this.scene(furn) };
  }

  /** 此刻挡视线的东西：小样里的单元（两层台加上层与伸到上层以上的芯）+ 家具 + 在场的人 */
  scene(furn: OBox[]): Scene {
    const cyls: Cyl[] = [];
    const boxes: OBox[] = [...furn];
    const l = this.layout;
    const G = SENSE_GEOM;
    for (const r of this.unitOf) {
      const u = l.units[r];
      const deg = this.act.degree[r];
      const top = this.topOf(r);
      unitOccluders(l, u.x, u.y, deg, top, cyls, boxes);
      const roof = this.roofOf(r);
      const form = Math.max(0, Math.min(1, (deg - COHABIT.WALL_AT) / (1 - COHABIT.WALL_AT)));
      if (!roof || form <= 0) continue;
      // 芯往上延到上层以上（上夹环在上层上方，与单层时台面到上夹环同一截）
      cyls.push({ x: u.x, y: u.y, r: l.mastR, z0: top + (G.formedTop - G.platTop), z1: roof.upper + (G.formedTop - G.platTop), owner: -1, body: false });
      const half = l.mastR + (l.platR - l.mastR) * form;
      if (roof.toward === null) {
        boxes.push(makeBox(u.x, u.y, half, half, roof.upper - G.slabT, roof.upper));
        continue;
      }
      // 上层 = 方台背向 toward 的那一半：沿 −toward 切成几条，每条取方台在那一深度上的弦
      const ca = Math.cos(roof.toward);
      const sa = Math.sin(roof.toward);
      const depth = half * (Math.abs(ca) + Math.abs(sa));
      const range = (k: number, off: number): [number, number] => {
        // |off + k·w| ≤ half 的 w 区间
        if (Math.abs(k) < 1e-9) return Math.abs(off) <= half ? [-Infinity, Infinity] : [1, -1];
        const a = (-half - off) / k;
        const b = (half - off) / k;
        return a < b ? [a, b] : [b, a];
      };
      for (let k = 0; k < ROOF_STRIPS; k++) {
        const sm = ((k + 0.5) * depth) / ROOF_STRIPS;
        // 点 = 台心 − e·sm + p·w，e = (ca, sa)，p = (−sa, ca)
        const [x0, x1] = range(-sa, -ca * sm);
        const [y0, y1] = range(ca, -sa * sm);
        const w0 = Math.max(x0, y0);
        const w1 = Math.min(x1, y1);
        if (!(w1 > w0)) continue;
        const wm = (w0 + w1) / 2;
        boxes.push(makeBox(u.x - ca * sm - sa * wm, u.y - sa * sm + ca * wm, depth / ROOF_STRIPS / 2, (w1 - w0) / 2, roof.upper - G.slabT, roof.upper, ca, -sa));
      }
    }
    for (const p of this.people) {
      if (!p.walker.present) continue;
      cyls.push({ x: p.walker.x, y: p.walker.y, r: SENSE_BODY.r, z0: 0, z1: p.seated ? SENSE_BODY.seatH : SENSE_BODY.standH, owner: p.id, body: true });
    }
    return { cyls, boxes };
  }

  private sync(dt: number): void {
    const v = this.vig;
    const s = v.script;
    this.t = v.t;
    this.unitOf.forEach((r, i) => {
      this.act.degree[r] = v.act.degree[i];
      for (let j = 0; j < BANDS; j++) this.bandOpen[r * BANDS + j] = v.bandOpen[i * BANDS + j];
    });
    s.people.forEach((ps, k) => {
      const p = this.people[k];
      const src = v.people[k];
      const w = p.walker;
      const was = w.present;
      const px = w.x;
      const py = w.y;
      w.present = v.t > this.span[k][0] && v.t < this.span[k][1];
      p.seated = src.seated;
      p.seat = src.seat;
      if (src.seated && src.seat !== null) {
        // 坐着的人在座位点上（台架也是这样画；脚本的路线停在座位前一步）
        const q = this.seats[src.seat];
        w.x = q.x;
        w.y = q.y;
        w.heading = Math.atan2(q.face[1], q.face[0]);
        w.state = 'stand';
      } else {
        w.x = src.walker.x + this.dx;
        w.y = src.walker.y + this.dy;
        w.heading = src.walker.heading;
        w.state = pathAt(ps.path, v.t).moving ? 'walk' : 'stand';
      }
      if (was && w.present && w.state === 'walk') w.distance += Math.hypot(w.x - px, w.y - py);
      p.watching = src.watching;
    });
    const R = (this.layout.mastR + this.layout.platR) / 2;
    s.cats.forEach((_, k) => {
      const c = this.cats[k];
      const src = v.cats[k];
      const on = v.supportOf(src).map((u) => this.layout.units[this.unitOf[u.i]]);
      const x = src.walker.x + this.dx;
      const y = src.walker.y + this.dy;
      const moved = Math.hypot(x - this.catAt[k * 2], y - this.catAt[k * 2 + 1]);
      const moving = dt > 0 && moved / dt > CAT_MOVING;
      this.catAt[k * 2] = x;
      this.catAt[k * 2 + 1] = y;
      const formed = on.length > 0 && on.every((u) => this.act.degree[u.i] >= 1 - 1e-3);
      const roof = formed && on.length === 1 ? this.roofOf(on[0].i)?.toward ?? undefined : undefined;
      const pl = catPlacement({ x, y, heading: src.walker.heading, state: src.state }, on, formed, moving, this.layout, { R }, roof ?? undefined);
      let base: number;
      if (pl.onPlatform) {
        const tops = on.map((u) => this.topOf(u.i));
        base = (src.h ?? (on.length === 2 && pl.t !== undefined ? tops[0] + (tops[1] - tops[0]) * pl.t : Math.max(...tops))) + pl.lift;
      } else base = src.h ?? 0;
      if (moving) c.walker.distance += moved;
      c.unit = pl.onPlatform ? on[0] : null;
      c.on = pl.onPlatform ? on : [];
      c.state = src.state;
      c.walker.x = pl.x;
      c.walker.y = pl.y;
      c.walker.heading = pl.heading;
      c.walker.state = pl.pose === 'walk' ? 'walk' : 'stand';
      c.pose = { x: pl.x, y: pl.y, heading: pl.heading, base, pose: pl.pose, phase: pl.pose === 'walk' ? (c.walker.distance / 0.2) % 1 : 0, place: pl.onPlatform ? 'unit' : base > 0.05 ? 'furniture' : 'floor' };
    });
    // 视线：看着一只猫 = 从人此刻的位置指向猫此刻在立体里的位置
    for (const p of this.people) {
      const c = p.watching !== null ? this.cats[p.watching] : null;
      p.walker.gaze = c ? Math.atan2(c.pose.y - p.walker.y, c.pose.x - p.walker.x) : p.walker.heading;
    }
  }

  private readonly catAt = new Float64Array(16);
}

// ───────────────────────────────────────────────────────────────── 从读数判规则

const PK = { head: 0, neck: 2, hipL: 9, hipR: 12 } as const;
const CK = { head: 0, neck: 1, back: 2, rump: 3 } as const;
const fixed = (f: PointFix): boolean => f === 'tri' || f === 'depth';

export interface PersonReading {
  id: number;
  n: number;
  /** 解出的平面位置：两胯中点；胯没定住时退到颈、头；都没有 = null */
  pos: { x: number; y: number } | null;
  hipZ: number | null;
  headZ: number | null;
  posture: Posture;
  /** 最近一秒的速度（m/s）与方向 */
  speed: number;
  dir: number;
  /** 读成坐时离胯最近的座位与差多远（m） */
  seat: number | null;
  seatD: number | null;
  /** 读到的在注视哪只猫、视线偏多少（弧度）、相距多远、连续多久（s） */
  watching: number | null;
  gazeOff: number | null;
  gazeD: number | null;
  gazeFrom: 'face' | 'body' | null;
  watchFor: number;
  /** 看见他的摄像头（头、颈、两胯里任何一个） */
  cams: number[];
  /** 读到的与真实对不对得上（读不出 = null） */
  ok: boolean | null;
}
export interface CatReading {
  id: number;
  n: number;
  /** 解出的平面位置（背）；这一刻一台都没看见 = null（seen = false 时 unit 沿用上一次看见时的） */
  pos: { x: number; y: number } | null;
  backZ: number | null;
  posture: CatPostureRead;
  place: Place;
  /** 读到它在哪一台上（房间里的单元下标，不在台上 = −1） */
  unit: number;
  seen: boolean;
  /** 多久没看见了（s） */
  lostFor: number;
  /** 地上的猫：停在哪台正下方（芯 SENSE.proxy.climbR 以内）、停了多久 */
  under: number;
  underFor: number;
  cams: number[];
  ok: boolean | null;
}
/** 此刻成立的一条。act：落下 / 保持 / 不落 / 收带 */
export interface SenseHit {
  row: RuleRow;
  act: 'drop' | 'hold' | 'deny' | 'bands';
  people: number[];
  cats: number[];
  /** 牵涉的单元（房间里的下标）。drop = 要落的那一台在最前；seatFar 另带终点 */
  units: number[];
  /** ① 要收的带：「单元 × 20 + 带」；held = 猫身下不收的 */
  bands?: number[];
  held?: number[];
  /** ① 往前外推的那一段（只有读成走的人有）；walking = 这个人读成在走 */
  corridor?: [number, number, number, number];
  walking?: boolean;
  /** ③ 整条路（猫脚下的台或地上的猫的第一步 … 座位前方那台） */
  path?: number[];
  /** ② 候选的相邻台与它们离人多远；tie = 前两名差不到读数误差 */
  cands?: { u: number; d: number }[];
  tie?: boolean;
  /** 台角 / 头顶：这台离人的身体多近（m） */
  gap?: number;
  /** 按看得见的替代量判的（⑤ 地上的猫停在台下） */
  proxy?: boolean;
  /** 猫这一刻没被看见，按上一次看见时判的 */
  stale?: boolean;
}

/** 坐着的人离哪个座位算坐在它上面（m） */
const SEAT_TOL = 0.4;
/** ② 两台候选离人的距离差不到这么多算一样远（m，定位误差的两倍上下） */
const TIE = 0.08;

export class RuleJudge {
  people: PersonReading[] = [];
  cats: CatReading[] = [];
  hits: SenseHit[] = [];
  /** 小样里落着、此刻没有任何一条理由的台（该收回） */
  idle: number[] = [];
  /** 每一条第一次成立的时刻（s） */
  readonly firstAt = new Map<RuleRow, number>();
  private time = 0;
  private readonly speeds = new Map<number, SpeedWindow>();
  private readonly lastUnit = new Map<number, number>();
  private readonly under = new Map<number, { u: number; t: number }>();
  private readonly offers = new Map<number, { cat: number; from: number; unit: number; cands: { u: number; d: number }[]; tie: boolean }>();

  update(room: VignetteRoom, obs: SenseObserver, dt: number): void {
    this.time += dt;
    const l = room.layout;
    const units = room.unitOf.map((r) => l.units[r]);
    const deg = room.act.degree;
    const reach = (l.reachMax ?? l.platR) * 1.1;
    const cams = (b: ObservedBody, kps: readonly number[]) => [...new Set(kps.flatMap((k) => b.seen.by[k] ?? []))].sort((a, c) => a - c);

    // ── 读数 ──
    this.cats = obs.bodies
      .filter((b) => b.kind === 'cat')
      .map((b) => {
        const at = [CK.back, CK.neck, CK.rump, CK.head].find((k) => b.fix[k] !== 'none');
        const seen = at !== undefined;
        const pos = seen ? { x: b.est[at].x, y: b.est[at].y } : null;
        let unit = -1;
        if (seen && b.read.place === 'unit') {
          let bd = reach;
          for (const u of units) {
            if (deg[u.i] < COHABIT.WALL_AT) continue;
            const d = Math.hypot(pos!.x - u.x, pos!.y - u.y);
            if (d <= bd) {
              bd = d;
              unit = u.i;
            }
          }
        }
        if (seen) this.lastUnit.set(b.id, unit);
        else unit = this.lastUnit.get(b.id) ?? -1;
        // 地上的猫停在哪台正下方
        let under = -1;
        if (seen && unit < 0 && b.read.posture !== 'walk') for (const u of units) if (Math.hypot(pos!.x - u.x, pos!.y - u.y) <= SENSE.proxy.climbR) under = u.i;
        const prev = this.under.get(b.id);
        if (under < 0) this.under.delete(b.id);
        else if (!prev || prev.u !== under) this.under.set(b.id, { u: under, t: this.time });
        return {
          id: b.id,
          n: b.n,
          pos,
          backZ: b.fix[CK.back] !== 'none' ? b.est[CK.back].z : null,
          posture: b.read.posture as CatPostureRead,
          place: b.read.place,
          unit,
          seen,
          lostFor: seen ? 0 : Math.min(...[CK.back, CK.neck, CK.rump, CK.head].map((k) => b.lostFor[k])),
          under,
          underFor: under >= 0 ? this.time - this.under.get(b.id)!.t : 0,
          cams: cams(b, [CK.head, CK.neck, CK.back, CK.rump]),
          ok: b.readOk,
        };
      });
    const catById = new Map(this.cats.map((c) => [c.id, c]));
    this.people = obs.bodies
      .filter((b) => b.kind === 'person')
      .map((b) => {
        const hip = fixed(b.fix[PK.hipL]) && fixed(b.fix[PK.hipR]);
        const k = hip ? -1 : [PK.neck, PK.head].find((i) => fixed(b.fix[i]));
        const pos = hip ? { x: (b.est[PK.hipL].x + b.est[PK.hipR].x) / 2, y: (b.est[PK.hipL].y + b.est[PK.hipR].y) / 2 } : k !== undefined ? { x: b.est[k].x, y: b.est[k].y } : null;
        let sw = this.speeds.get(b.id);
        if (!sw) this.speeds.set(b.id, (sw = new SpeedWindow()));
        const speed = pos ? sw.push(this.time, pos.x, pos.y) : 0;
        const posture = b.read.posture as Posture;
        let seat: number | null = null;
        let seatD: number | null = null;
        if (posture === 'sit' && pos)
          for (const q of room.seats) {
            const d = Math.hypot(q.x - pos.x, q.y - pos.y);
            if (d < SEAT_TOL && (seatD === null || d < seatD)) {
              seat = q.i;
              seatD = d;
            }
          }
        const c = b.read.watching !== null ? catById.get(b.read.watching) : undefined;
        const head = fixed(b.fix[PK.head]) ? b.est[PK.head] : fixed(b.fix[PK.neck]) ? b.est[PK.neck] : null;
        const toCat = c?.pos && head ? Math.atan2(c.pos.y - head.y, c.pos.x - head.x) : null;
        return {
          id: b.id,
          n: b.n,
          pos,
          hipZ: hip ? (b.est[PK.hipL].z + b.est[PK.hipR].z) / 2 : null,
          headZ: fixed(b.fix[PK.head]) ? b.est[PK.head].z : null,
          posture,
          speed,
          dir: sw.dir,
          seat,
          seatD,
          watching: b.read.watching,
          gazeOff: toCat !== null && b.gazeRead !== null ? Math.abs(wrap(toCat - b.gazeRead)) : null,
          gazeD: c?.pos && head ? Math.hypot(c.pos.x - head.x, c.pos.y - head.y) : null,
          gazeFrom: b.gazeFrom,
          watchFor: b.watchFor,
          cams: cams(b, [PK.head, PK.neck, PK.hipL, PK.hipR]),
          ok: b.readOk,
        };
      });

    // ── 规则 ──
    const hits: SenseHit[] = [];
    const seatOf = (p: PersonReading) => (p.seat !== null ? room.seats[p.seat] : null);
    const seated = this.people.filter((p) => p.seat !== null);
    const standing = this.people.filter((p) => p.posture === 'stand' && p.pos);
    // 两道与身体冲突的检查先算：它们决定后面哪些台「可以落下」
    const deny = new Uint8Array(l.units.length);
    const bodyGap = (u: PlanUnit, x: number, y: number): number => {
      let g = Infinity;
      for (let j = 0; j < BANDS; j++) {
        const a = bandAngle(j);
        const r = l.bandReach ? l.bandReach[j] : l.platR;
        g = Math.min(g, segDist(x, y, u.x + Math.cos(a) * l.mastR, u.y + Math.sin(a) * l.mastR, u.x + Math.cos(a) * r, u.y + Math.sin(a) * r));
      }
      return g;
    };
    for (const p of seated) {
      const q = seatOf(p)!;
      for (const u of units) {
        if (!unitReaches(l, u, q.x, q.y, PLAN.BODY_R)) continue;
        deny[u.i] = 1;
        hits.push({ row: 'overHead', act: 'deny', people: [p.id], cats: [], units: [u.i], gap: bodyGap(u, q.x, q.y) });
      }
    }
    for (const p of standing) {
      for (const u of units) {
        if (deg[u.i] >= COHABIT.WALL_AT || !unitReaches(l, u, p.pos!.x, p.pos!.y, PLAN.BODY_R)) continue;
        deny[u.i] = 1;
        hits.push({ row: 'press', act: 'deny', people: [p.id], cats: [], units: [u.i], gap: bodyGap(u, p.pos!.x, p.pos!.y) });
      }
    }
    // 第 5 节：桌子 · 猫在一台上
    for (const p of seated) {
      const q = seatOf(p)!;
      if (q.table >= 0) hits.push({ row: 'table', act: 'drop', people: [p.id], cats: [], units: [q.table] });
    }
    for (const c of this.cats) if (c.unit >= 0) hits.push({ row: 'foot', act: 'hold', people: [], cats: [c.id], units: [c.unit], stale: !c.seen });
    // ⑤ 地上的猫停在台下满 climbStill ⇒ 当它要上那台（台上的猫要去哪台读不到，不判）
    for (const c of this.cats) if (c.under >= 0 && c.underFor >= SENSE.proxy.climbStill && !deny[c.under]) hits.push({ row: 'catMove', act: 'drop', people: [], cats: [c.id], units: [c.under], proxy: true });
    // ③ ④ 坐着的人：把一只猫引到座位前方那台
    const taken = new Set<number>();
    const N = room.n;
    const nbs = (u: PlanUnit): PlanUnit[] => {
      const i = room.patchOf[u.i];
      const r = Math.floor(i / N);
      const c = i % N;
      const out: PlanUnit[] = [];
      if (c > 0) out.push(units[i - 1]);
      if (c < N - 1) out.push(units[i + 1]);
      if (r > 0) out.push(units[i - N]);
      if (r < N - 1) out.push(units[i + N]);
      return out;
    };
    const pathTo = (from: number, to: number): number[] | null => {
      if (from === to) return [from];
      const prev = new Map<number, number>([[from, from]]);
      const q = [from];
      for (let h = 0; h < q.length; h++)
        for (const nb of nbs(l.units[q[h]])) {
          if (prev.has(nb.i) || (deny[nb.i] && nb.i !== to)) continue;
          prev.set(nb.i, q[h]);
          if (nb.i === to) {
            const path = [to];
            while (path[path.length - 1] !== from) path.push(prev.get(path[path.length - 1])!);
            return path.reverse();
          }
          q.push(nb.i);
        }
      return null;
    };
    for (const p of seated) {
      const q = seatOf(p)!;
      if (q.front < 0 || deny[q.front]) continue;
      let best: { c: CatReading; path: number[] } | null = null;
      for (const c of this.cats) {
        if (taken.has(c.id) || (!c.pos && c.unit < 0)) continue;
        let from = c.unit;
        if (from < 0) {
          let bd = Infinity;
          for (const u of units) {
            if (deny[u.i]) continue;
            const d = Math.hypot(u.x - c.pos!.x, u.y - c.pos!.y);
            if (d < bd) {
              bd = d;
              from = u.i;
            }
          }
        }
        const path = from >= 0 ? pathTo(from, q.front) : null;
        if (path && (!best || path.length < best.path.length)) best = { c, path };
      }
      if (!best) continue;
      taken.add(best.c.id);
      if (best.c.unit === q.front) hits.push({ row: 'met', act: 'hold', people: [p.id], cats: [best.c.id], units: [q.front], path: best.path, stale: !best.c.seen });
      else hits.push({ row: 'seatFar', act: 'drop', people: [p.id], cats: [best.c.id], units: [best.path[best.c.unit >= 0 ? 1 : 0], q.front], path: best.path, stale: !best.c.seen });
    }
    // ② 站着注视一只在台上、没在走的猫满 STAND_S：朝他给一步（每次站定只给一次）
    for (const p of this.people) {
      const c = p.watching !== null ? catById.get(p.watching) : undefined;
      const keep = this.offers.get(p.id);
      if (p.posture !== 'stand' || !p.pos || !c || p.watchFor <= 0) {
        this.offers.delete(p.id);
        continue;
      }
      if (keep) {
        if (c.id === keep.cat && c.unit === keep.from && !taken.has(c.id)) hits.push({ row: 'stand', act: 'drop', people: [p.id], cats: [c.id], units: [keep.unit, keep.from], cands: keep.cands, tie: keep.tie });
        continue;
      }
      if (p.watchFor < COHABIT.SEATS.STAND_S || c.unit < 0 || c.posture === 'walk' || taken.has(c.id)) continue;
      const from = l.units[c.unit];
      const mine = Math.hypot(from.x - p.pos.x, from.y - p.pos.y);
      const cands = nbs(from)
        .filter((u) => !deny[u.i])
        .map((u) => ({ u: u.i, d: Math.hypot(u.x - p.pos!.x, u.y - p.pos!.y) }))
        .filter((k) => k.d < mine - 1e-6)
        .sort((a, b) => a.d - b.d);
      if (!cands.length) continue;
      const tie = cands.length > 1 && cands[1].d - cands[0].d < TIE;
      this.offers.set(p.id, { cat: c.id, from: c.unit, unit: cands[0].u, cands, tie });
      hits.push({ row: 'stand', act: 'drop', people: [p.id], cats: [c.id], units: [cands[0].u, c.unit], cands, tie });
    }
    // ① 身边 margin 以内的带收开（走着、站着、坐着的人都算）；走着的人另加沿此刻的速度往前外推那一段上的带。
    //    猫身下的不收（护住的范围取小样脚本的同一个角度 GIVE.catHalf）
    const margin = PLAN.BODY_R + PLAN.ATTENTION.clearance;
    for (const p of this.people) {
      if (!p.pos) continue;
      const walking = p.posture === 'walk';
      const len = walking ? p.speed / COHABIT.FACES.open + COHABIT.FACES.ahead : 0;
      const ex = p.pos.x + Math.cos(p.dir) * len;
      const ey = p.pos.y + Math.sin(p.dir) * len;
      const bands: number[] = [];
      const held: number[] = [];
      for (const u of units) {
        if (deg[u.i] < COHABIT.WALL_AT) continue;
        for (let j = 0; j < BANDS; j++) {
          const a = bandAngle(j);
          const r = l.bandReach ? l.bandReach[j] : l.platR;
          const ax = u.x + Math.cos(a) * l.mastR;
          const ay = u.y + Math.sin(a) * l.mastR;
          const bx = u.x + Math.cos(a) * r;
          const by = u.y + Math.sin(a) * r;
          if (!(segDist(p.pos.x, p.pos.y, ax, ay, bx, by) < margin || (walking && segDist(bx, by, p.pos.x, p.pos.y, ex, ey) < margin))) continue;
          const under = this.cats.some((c) => c.unit === u.i && c.pos && Math.abs(wrap(Math.atan2(c.pos.y - u.y, c.pos.x - u.x) - a)) < GIVE.catHalf);
          (under ? held : bands).push(u.i * BANDS + j);
        }
      }
      if (bands.length || held.length)
        hits.push({ row: 'pass', act: 'bands', people: [p.id], cats: [], units: [...new Set(bands.map((b) => (b / BANDS) | 0))], bands, held, corridor: walking ? [p.pos.x, p.pos.y, ex, ey] : undefined, walking });
    }
    this.hits = hits;
    const used = new Set<number>();
    for (const h of hits) {
      if (h.act === 'deny' || h.act === 'bands') continue;
      // ③ 的第二个单元是终点（还没轮到它落），不算有理由
      for (const u of h.row === 'seatFar' ? h.units.slice(0, 1) : h.units) used.add(u);
    }
    this.idle = units.filter((u) => deg[u.i] > 0 && !used.has(u.i)).map((u) => u.i);
    for (const h of hits) if (!this.firstAt.has(h.row)) this.firstAt.set(h.row, room.t);
  }
}

// ───────────────────────────────────────────────────────────────── 九张图各取哪个场景、哪一刻

export interface CameraCase {
  /** 图版里的行号（09 = 图版 08 行的第四格，11-24 那一版单列过） */
  no: string;
  key: VignetteKey;
  /** 取哪一刻：给了 row = 从 from 起这一条按读数第一次成立的那一刻（再过 settle 秒）；否则就取第 at 秒 */
  at?: number;
  row?: RuleRow;
  from?: number;
  settle?: number;
  /** 这张图讲的那几条 */
  rows: RuleRow[];
}
export const CAMERA_CASES: readonly CameraCase[] = [
  { no: '01', key: 'stillunit', at: 1.5, rows: [] },
  { no: '02', key: 'stillwatch', at: 29.5, rows: ['foot', 'catMove'] },
  { no: '03', key: 'giveway', at: 5.4, rows: ['pass'] },
  { no: '04', key: 'stillcorner', at: 9.5, rows: ['press'] },
  { no: '05', key: 'stillwatch', row: 'stand', from: 4, rows: ['stand'] },
  // 坐下那一步人从座位前一步挪到座位点上，看得见与否 0.1 s 才重判一次：多等 0.2 s，画面里的遮挡才是坐下以后的
  { no: '06', key: 'stillsit', row: 'table', from: 4, settle: 0.2, rows: ['table'] },
  { no: '07', key: 'stillhead', at: 26.5, rows: ['overHead'] },
  { no: '08', key: 'stillsit', at: 17.5, rows: ['seatFar'] },
  { no: '09', key: 'stillsit', at: 40.5, rows: ['met'] },
];

export const CASE_DT = 1 / 30;
export const CASE_SEED = 20261214;

export interface CaseRun {
  room: VignetteRoom;
  obs: SenseObserver;
  judge: RuleJudge;
  /** 取的那一刻（s）与那一条按读数第一次成立的时刻（没有 = null） */
  t: number;
  firedAt: number | null;
}

/** 把一个场景从头跑到要取的那一刻（定步 1/30 s；同一个种子每次相同） */
export function runCase(c: CameraCase, seed: number = CASE_SEED): CaseRun {
  const room = new VignetteRoom(c.key);
  const obs = new SenseObserver(room.layout.roomM, 'corners4', seed);
  obs.hooks = room.hooks();
  const judge = new RuleJudge();
  const end = room.vig.script.duration - 2 * CASE_DT;
  let firedAt: number | null = null;
  let stop = c.at ?? Infinity;
  obs.update(room, 0);
  judge.update(room, obs, 0);
  while (room.t < Math.min(stop, end) - 1e-9) {
    room.step(CASE_DT);
    obs.update(room, CASE_DT);
    judge.update(room, obs, CASE_DT);
    if (c.row && firedAt === null && room.t >= (c.from ?? 0) && judge.hits.some((h) => h.row === c.row)) {
      firedAt = room.t;
      stop = room.t + (c.settle ?? 0);
    }
  }
  return { room, obs, judge, t: room.t, firedAt };
}
