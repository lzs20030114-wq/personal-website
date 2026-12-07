import { BehaviorEngine, type EngineState } from '../../linkage/behavior/engine';
import { PERSONA_KEYS, type PersonaKey } from '../../linkage/behavior/persona';
import { armFrame, armPoint } from '../../linkage/machine-arm';
import {
  HAND_UI,
  YAW_AXIS,
  armTouchEvent,
  contactIdle,
  contactRadiusMm,
  contactStep,
  graspCaught,
  handReading,
  handSendDue,
  pointerTrack,
  polylineDist,
  tendonContractions,
  trackMove,
  trackSpeed,
  trackTrim,
  yawFrame,
  yawPoint,
  type ContactState,
  type HandSent,
  type P2,
  type ViewParams,
} from '../../linkage/machine-behavior';
import { CriticallyDamped } from '../../linkage/motion';
import { SPINE3, TENTACLE3D, TIP3, applyContraction3, createTentacle3 } from '../../linkage/tentacle3d-data';
import { tentacleCellFrame } from '../../linkage/tentacle3d-render';
import GEO from './hand-meeting.json';

/**
 * 项目一 · 同一只手，两种回应（2026-12-07）：一台机器的闭环与手的脚本，零 DOM，页面与离线核对共用。
 *
 * 闭环照 Lab 1-6（MachineBench 的 syncHand / stepEngine、scripts/behavior/hand-probe.mjs 的 trial），引擎与臂的求解器原样用：
 *   手的位置 → handReading → HAND → 行为引擎 → 朝向、呼吸、臂的指令 → 三根肌腱 → 臂的求解器 → 脊线 → 碰到没有 → ARM_TOUCH / RESISTANCE。
 * 俯视取恒等视图，世界毫米就是图上的坐标。图按机械制图的方向画：x 向右、y 向上，原点在转台的轴心，机器静止时朝左。
 * 生命时钟冻在互动那一段，自发动作与定时转向推到很远，画面上只剩对手的回应；呼吸照常。
 */

export const STEP = 1 / 60;
const WARM = 6;
export const AXIS = YAW_AXIS;
/** 每台机器的画面（图面毫米）：臂梢离轴心最远约 590 */
export const FIELD = { x0: -650, x1: 650, y0: -650, y1: 628 } as const;

/** 虚拟像素 / 毫米：碰到半径 32 mm = 16 px，落在鼠标的 8–28 px 钳位里，判定与画幅无关 */
const S = 0.5;
const VIEW: ViewParams = { m: [1, 0, 0, 0, 1, 0, 0, 0, 1], pivot: { x: 0, y: 0, z: 0 }, scale: S, pan: { x: 0, y: 0 }, persp: 0 };
const r3 = (x: number): number => Math.round(x * 1000) / 1000;

export type Status = 'rest' | 'blind' | 'turnTo' | 'reach' | 'wrap' | 'hold' | 'chase' | 'search' | 'turnAside' | 'bendAway' | 'dodge' | 'lookAway' | 'startle';

/** 一台机器 */
export class Meeting {
  readonly arm = createTentacle3();
  private readonly muscles = [new CriticallyDamped(5), new CriticallyDamped(5), new CriticallyDamped(5)];
  private e!: BehaviorEngine;
  private sent: HandSent | null = null;
  private lastAimDir = 0;
  private track = pointerTrack();
  private contact: ContactState = contactIdle();
  private electrode = false;
  private tension = false;
  private last: P2 | null = null;
  /** 换引擎那一刻的呼吸差，1.2 秒里抹平（只影响画面） */
  private gap = 0;
  private gapT = 0;

  constructor(
    public type: PersonaKey,
    seed: number,
  ) {
    this.renew(type, seed);
  }

  /** 换一个引擎，同一具身体、同一条臂接着动；yaw = 从哪个朝向接着转 */
  renew(type: PersonaKey, seed: number, yaw = 0): void {
    const was = this.e ? this.breath : null;
    this.type = type;
    this.e = new BehaviorEngine({ seed, order: [type, ...PERSONA_KEYS.filter((k) => k !== type)], loop: true, lifeRate: 0.001, deepOk: true });
    this.e.skip();
    const st = this.state;
    st.nextSpont = st.nextOrient = 1e9;
    // 先空跑：呼吸从折叠端缓入、臂进静息姿态
    for (let i = 0; i < WARM / STEP; i++) this.e.tick();
    this.e.drain();
    if (yaw) {
      st.yaw = { x: yaw, v: 0 };
      st.yawGoal = yaw;
      st.yawTarget = 0;
    }
    this.gapT = 0;
    this.gap = 0;
    this.gap = was === null ? 0 : was - this.breath;
    this.sent = null;
    this.track = pointerTrack();
    this.contact = contactIdle();
    this.electrode = this.tension = false;
    this.last = null;
  }

  get state(): EngineState {
    return this.e.state as EngineState;
  }
  get yaw(): number {
    return this.e.targets().yaw;
  }
  /** 呼吸的行程：0 全开 … 1 折叠 */
  get breath(): number {
    const u = Math.min(1, this.gapT / 1.2);
    return Math.min(1, Math.max(0, this.e.targets().breath.s + this.gap * (1 - u * u * (3 - 2 * u))));
  }

  /** 脊线（世界毫米，俯视） */
  spine(): P2[] {
    const yaw = this.yaw;
    const n = this.arm.solver.nodes;
    return Array.from({ length: TIP3 + 1 }, (_, i) => yawPoint(armPoint(n[SPINE3(i)]), yaw));
  }

  private syncContact(): void {
    const on = this.contact.touching || this.contact.held;
    if (on === this.electrode) return;
    this.electrode = on;
    this.e.push(armTouchEvent(this.contact));
    if (!on && this.tension) {
      this.tension = false;
      this.e.push({ kind: 'RESISTANCE', on: false });
    }
  }

  /** 走 1/60 秒；hand = 手在图上的位置（世界毫米），null = 没有手 */
  step(hand: P2 | null): void {
    const e = this.e;
    const t = e.time;
    this.gapT += STEP;
    // 自己的动作不放出来；看着手的时候，隔多久重新决定一次由引擎排
    this.state.nextSpont = 1e9;
    if (!e.state.hand?.seen) this.state.nextOrient = 1e9;
    if (hand) {
      const p = { x: hand.x * S, y: hand.y * S };
      if (!this.last || p.x !== this.last.x || p.y !== this.last.y) {
        trackMove(this.track, t, p.x, p.y);
        this.last = p;
      }
      const rd = handReading(VIEW, p, this.yaw, this.sent?.bearing);
      if (rd.side >= HAND_UI.sideMin || !this.sent) this.lastAimDir = rd.aimDir;
      if (handSendDue(rd, this.sent, this.lastAimDir, t, { lastMoveAt: this.track.lastMoveAt })) {
        const send = { bearing: r3(rd.bearing), dist: Math.round(rd.dist), face: r3(rd.face), aimDir: r3(this.lastAimDir), aimBend: r3(rd.aimBend), aimDist: Math.round(rd.aimDist) };
        this.sent = { ...send, at: t };
        e.push({
          kind: 'HAND',
          on: true,
          ...send,
          touch: Math.round(contactRadiusMm(S, false)),
          still: Math.min(9.9, Math.round((t - this.track.lastMoveAt) * 10) / 10),
          v: Math.round(trackSpeed(this.track, t, p.x, p.y) / S),
        });
      }
      trackTrim(this.track, t);
      this.contact = contactStep(
        this.contact,
        {
          now: t,
          x: p.x,
          y: p.y,
          d: polylineDist(p, this.spine().map((q) => ({ x: q.x * S, y: q.y * S }))),
          pxPerMm: S,
          finger: false,
          speed: trackSpeed(this.track, t, p.x, p.y),
          lastMoveAt: this.track.lastMoveAt,
          grasp: e.state.grasp.phase,
        },
        { traction: true },
      ).next;
      this.syncContact();
    } else if (this.last || this.sent) {
      this.contact = contactIdle();
      this.syncContact();
      this.last = null;
      if (this.sent) {
        this.sent = null;
        e.push({ kind: 'HAND', on: false });
      }
    }
    e.tick();
    e.drain();
    const g = e.state.grasp;
    if (this.electrode && !this.tension && graspCaught(g, e.time)) {
      this.tension = true;
      e.push({ kind: 'RESISTANCE', on: true });
    } else if (this.tension && (g.phase === 'RELEASE' || g.phase === 'IDLE')) {
      this.tension = false;
      e.push({ kind: 'RESISTANCE', on: false });
    }
    const c = tendonContractions(e.targets().arm, { deep: true });
    for (let k = 0; k < 3; k++) {
      this.muscles[k].target = c[k];
      if (this.muscles[k].update(STEP)) applyContraction3(this.arm.solver, this.arm.tendons[k], this.muscles[k].value);
    }
    this.arm.solver.step(STEP, TENTACLE3D.sweeps);
  }

  /** 此刻在做什么（只说动作） */
  status(): Status {
    const st = this.state;
    if (this.e.motion()?.name === 'startle') return 'startle';
    const h = st.hand;
    const hc = this.e.handStage();
    switch (hc?.stage) {
      case 'wrap':
      case 'hold':
        // 手没挪开就一直算碰着，臂也可能已经滑到旁边：离手指中段 58 mm 以外（画面上不挨着了）不说缠住
        return this.last && polylineDist({ x: this.last.x / S, y: this.last.y / S }, this.spine()) > 58 ? 'reach' : hc.stage;
      case 'chase':
        return 'chase';
      case 'release':
      case 'search':
        return 'search';
      case 'avoid':
        return hc.beat === 'dodge' ? 'dodge' : h?.turning ? 'turnAside' : 'bendAway';
      case 'track':
      case 'approach':
        return h?.turning ? 'turnTo' : 'reach';
      default:
        // 手在身后 120° 以外，传感器读不到
        return h?.seen && h.mode === 'look' ? 'lookAway' : h?.present && !h.seen && Math.cos(h.bearing - this.yaw) < -0.5 ? 'blind' : 'rest';
    }
  }

  /** 图上的样子 */
  pose(): Pose {
    const yaw = this.yaw;
    const n = this.arm.solver.nodes;
    const cells = GEO.cells.map(([a, b0, b1, c], i) => {
      const f = yawFrame(armFrame(tentacleCellFrame(n, i)), yaw);
      const pts: P2[] = [];
      for (const u of [-a, a]) for (const v of [b0, b1]) for (const w of [-c, c]) pts.push({ x: f.o.x + f.ux * u + f.ex * v + f.fx * w - AXIS.x, y: -(f.o.y + f.uy * u + f.ey * v + f.fy * w - AXIS.y) });
      return hull(pts);
    });
    return { yaw, breath: this.breath, cells, rod: this.spine().map((p) => ({ x: p.x - AXIS.x, y: -(p.y - AXIS.y) })) };
  }
}

export interface Pose {
  /** 机身朝向（rad，俯视逆时针为正） */
  yaw: number;
  /** 0 全开 … 1 折叠 */
  breath: number;
  /** 臂的六节方盒与梢端的俯视轮廓（图面毫米：原点 = 轴心，y 向下） */
  cells: P2[][];
  rod: P2[];
}

/** 凸包（单调链） */
function hull(P: P2[]): P2[] {
  P.sort((a, b) => a.x - b.x || a.y - b.y);
  const c = (o: P2, a: P2, b: P2): number => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (Q: P2[]): P2[] => {
    const H: P2[] = [];
    for (const p of Q) {
      while (H.length > 1 && c(H[H.length - 2], H[H.length - 1], p) <= 0) H.pop();
      H.push(p);
    }
    H.pop();
    return H;
  };
  return [...half(P), ...half([...P].reverse())];
}

/* ── 手：图面毫米（原点 = 轴心，x 向右，y 向下） ── */

/** 图面 → 世界 */
export const toWorld = (p: P2): P2 => ({ x: AXIS.x + p.x, y: AXIS.y - p.y });

/** [从第几秒起, 走多久, 到 x, 到 y]；第一条是出发的地方 */
export type Key = readonly [at: number, dur: number, x: number, y: number];
const ease = (u: number): number => u * u * u * (10 - 15 * u + 6 * u * u);

/** 脚本在第 t 秒的手；手指没进画面 = null */
export function handAt(keys: readonly Key[], t: number): P2 | null {
  let p = { x: keys[0][2], y: keys[0][3] };
  for (const [at, dur, x, y] of keys.slice(1)) {
    const u = Math.min(1, Math.max(0, (t - at) / dur));
    if (u === 0) break;
    const k = ease(u);
    p = { x: p.x + (x - p.x) * k, y: p.y + (y - p.y) * k };
  }
  return p.y > FIELD.y1 + 40 ? null : p;
}

/** 手从左下方伸进来，停一下，再靠近；停住；抽走；离开。第二段停在哪、何时起步扫过一遍，取换种子也都缠得住的一处 */
export const KEYS: readonly Key[] = [
  [0, 0, -800, 880],
  [0, 1.3, -400, 560],
  [2.25, 1.1, -256, 423],
  [8.4, 0.7, -70, 585],
  [11, 1, -70, 1000],
];
const END = 11.8;

/**
 * 脚本每一轮的种子，离线逐个跑过：热情迎，回避躲，沉静转开（三种都取多数情况），
 * 乱序随机四轮各不相同（先躲再迎 · 很快缠住 · 躲 · 慢慢迎）。读者的手进来以后由引擎自己抽。
 */
export const SEEDS: Record<PersonaKey, readonly number[]> = { A: [1, 3], B: [5, 9, 4], C: [1, 3], D: [11, 22, 13, 45] };

/** 两台机器、同一只手：左边热情型，右边可换 */
export class Duet {
  readonly left: Meeting;
  readonly right: Meeting;
  hand: P2 | null = null;
  /** 读者的指针（图面毫米）；null = 不在 */
  reader: P2 | null = null;
  /** 手进来那一刻两台的朝向 */
  from: [number, number] = [0, 0];
  private mode: 'script' | 'reader' | 'home' = 'script';
  private t = 0;
  private turned = false;
  /** 下一轮用第几个种子 */
  private round = 1;

  constructor(type: PersonaKey) {
    this.left = new Meeting('A', SEEDS.A[0]);
    this.right = new Meeting(type, SEEDS[type][0]);
  }

  /** 从头演一轮；carry = 机身从此刻的朝向接着转（滚回画面里重演时直接摆正） */
  start(carry = true): void {
    for (const m of [this.left, this.right]) m.renew(m.type, SEEDS[m.type][this.round % SEEDS[m.type].length], carry ? m.yaw : 0);
    this.round++;
    this.mode = 'script';
    this.t = 0;
    this.hand = null;
  }

  /** 右边换一种性格：两台先转回原处，再从头演 */
  setType(type: PersonaKey): void {
    this.right.renew(type, 1, this.right.yaw);
    this.round = 0;
    this.home(0);
  }

  private home(wait: number): void {
    this.mode = 'home';
    this.t = -wait;
    this.turned = false;
    this.hand = null;
  }

  get playing(): 'script' | 'reader' | 'home' {
    return this.mode;
  }

  step(): void {
    const had = this.hand;
    if (this.reader) {
      this.mode = 'reader';
      const r = this.reader;
      const h = this.hand ?? r;
      const d = Math.hypot(r.x - h.x, r.y - h.y);
      const k = d > 45 ? 45 / d : 1;
      this.hand = { x: h.x + (r.x - h.x) * k, y: h.y + (r.y - h.y) * k };
    } else if (this.mode === 'reader') this.home(0.9);
    else {
      this.t += STEP;
      if (this.mode === 'script') {
        this.hand = handAt(KEYS, this.t);
        if (this.t > END) this.home(0.7);
      } else if (this.t >= 0) {
        // 手走了以后：两台转回原来的朝向（引擎自己的转速），都到位了再演下一轮
        if (!this.turned) for (const m of [this.left, this.right]) m.renew(m.type, 1, m.yaw);
        this.turned = true;
        if (this.t > 0.8 && Math.abs(this.left.yaw) < 0.2 && Math.abs(this.right.yaw) < 0.2) this.start();
      }
    }
    if (this.hand && !had) this.from = this.mode === 'script' ? [0, 0] : [this.left.yaw, this.right.yaw];
    const w = this.hand && toWorld(this.hand);
    this.left.step(w);
    this.right.step(w);
  }
}

/* ── 画：路径字符串（图面毫米） ── */

const n1 = (v: number): string => String(Math.round(v * 10) / 10);
const loop = (P: P2[]): string => `M${P.map((p) => `${n1(p.x)} ${n1(p.y)}`).join('L')}Z`;

/** 五道环在行程 s 处的半宽 */
const halfWidth = (w: readonly number[], s: number): number => {
  const f = Math.min(1, Math.max(0, s)) * (w.length - 1);
  const i = Math.min(w.length - 2, Math.floor(f));
  return w[i] + (w[i + 1] - w[i]) * (f - i);
};
export const ringsPath = (s: number): string =>
  GEO.rings
    .map((r) => {
      const w = halfWidth(r.w, s);
      return `M${r.x} ${n1(-w)}h${r.t}v${n1(2 * w)}h${-r.t}z`;
    })
    .join('');
export const armPath = (p: Pose): string => p.cells.map(loop).join('');
export const rodPath = (p: Pose): string => `M${p.rod.map((q) => `${n1(q.x)} ${n1(q.y)}`).join('L')}`;
/** 朝向 → 图面上离轴心 r 处的点 */
export const headingAt = (yaw: number, r: number): P2 => ({ x: -Math.cos(yaw) * r, y: Math.sin(yaw) * r });
/** 前臂朝哪（度，0 = 图下方，逆时针为正）：背着机器，再偏 18°，臂缠上来时横过手指 */
export const forearm = (h: P2): number => (Math.atan2(h.x, h.y) * 180) / Math.PI - 18;
