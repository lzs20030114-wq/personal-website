/**
 * 「轮回机器」案例页里被做成构件的结构化内容 + 示意台的纯逻辑
 * （design-ref/case-01-dark「10 Case 01」稿，MAPPING §45）。
 *
 * 纯数据与纯函数——不碰 DOM / fs / React，服务端与 'use client' 两边都能 import，
 * 也因此能在 node 下单测（case-reincarnation.test.ts）。
 *
 * 为什么这些放 TS 而不放 MDX：这几块（人格参数表、预测表、技术参数、生命周期、
 * 系统逻辑……）在稿里是**同一份数据驱动多处**——例如人格表既是参数表、又给示意台
 * 取呼吸周期/幅度、还给衰老曲线取「怎么死」那一行。数据一份、两处读，比在 MDX 里写
 * 两遍再指望它们对得上稳。散文仍在 MDX（content/work/reincarnation-machine/*.mdx），
 * 构件只在 MDX 里占位。
 *
 * 文案来源与处置（见 MAPPING §45；2026-10-29 重构见 §79）：
 * - 人格参数表 2026-10-29 起整张由行为引擎的人格表现算（此前是 4 月那张定性底表的原文）；
 * - 技术参数 2026-10-29 按 815.3dm（交接图册实测）改了外形、环间距、零件数、臂、触须、执行器几行，其余仍是作者原文；
 * - 预测表 = 线上 MDX 原文逐字（2026-04-03 写下，保留原样以便与数据对照）；
 * - 其余被稿改成构件的块（组成/五层/闭合/数字对比/系统逻辑/干扰/现状）= 稿内数据，
 *   它们是对线上段落的压缩重排，细节没丢；
 * - 中英各自成文，每个 Bi 两侧必须齐全（测试卡）。
 * - 2026-12-07 按重写后的正文统一用词：一世 / 四世改「周期」，肌腱改「鱼线」，死亡方式改「停止方式」，
 *   组成、五层、现状几块与正文重复的话收短，参数里的待确认项拿掉；
 * - 2026-10-22 按作者要求去 AI 味：组成/五层/闭合/现状/示意台说明里的分号拆成句号或逗号，
 *   「已取消：」那个引出原因的冒号改逗号；人格参数表、预测表、技术参数是作者原文，一字不动。
 */

import { PERSONAS as ENGINE_PERSONAS } from '../linkage/behavior/persona';

export type Lang = 'zh' | 'en';
export type Bi = { zh: string; en: string };
const L = (zh: string, en: string): Bi => ({ zh, en });
export const tx = (b: Bi, lang: Lang): string => b[lang];

/* ── 色 ─────────────────────────────────────────────────────────────────── */
export const INK = 'oklch(0.95 0.032 120)';
export const PAPER = 'oklch(0.19 0.032 228)';
export const MUTE = 'oklch(0.8 0.035 162)';
export const DIM = 'oklch(0.7 0.03 168)';
export const G = 'oklch(0.74 0.1 150)';
export const GH = 'oklch(0.86 0.08 130)';
export const VI = 'oklch(0.72 0.095 291)';
export const AM = 'oklch(0.83 0.12 85)';
export const BL = 'oklch(0.74 0.06 235)';

/* ── 四套人格 ─────────────────────────────────────────────────────────────── */
export type PersonaKey = 'A' | 'B' | 'C' | 'D';
export interface Persona {
  k: PersonaKey;
  name: Bi;
  ink: string;
  /** 呼吸周期（秒） */
  period: number;
  /** 呼吸幅度 0–1 */
  depth: number;
  /** 响应延迟（秒）；null = 每次随机 */
  lat: number | null;
  /** 响应强度 0–1；null = 每次随机 */
  s: number | null;
}
/**
 * 人格表整张取自行为引擎（src/lib/linkage/behavior/persona.ts，按槽位字母 A–D），这一页不另存一份数。
 * 2026-10-29 项目一案例页重构：名字跟着引擎改成 2026-10-14 用户重分的四种（热情 / 沉静 / 回避 / 乱序随机），
 * 表也从 4 月那张定性底表（活力 / 沉静 / 好奇 / 不稳定，史料见 轮回机器_行为引擎spec.md §4.1）换成引擎现行的数。
 * 2026-10-20 起四种人格平时的呼吸收拢在 3.5–4.5 s、50–70%（呼吸是生理信号，会变的是互动引起的唤醒）。
 */
const BR = (k: PersonaKey) => ENGINE_PERSONAS[k];
/** D 型每口气重抽的区间（示意台用） */
export const D_PERIOD = BR('D').breathPeriod;
export const D_DEPTH = BR('D').breathAmp;
/** 回应幅度 ⑤ 换成示意台的 0–1：+50% 记满 */
const gainTo01 = (g: number) => Math.min(1, g / 0.5);
const NAME = (k: PersonaKey): Bi => L(BR(k).zh, BR(k).en);
export const PERSONAS: readonly Persona[] = [
  { k: 'A', name: NAME('A'), ink: 'oklch(0.84 0.12 135)', period: BR('A').breathPeriod[0], depth: BR('A').breathAmp[0], lat: BR('A').latency[0], s: gainTo01(BR('A').gain[0]) },
  { k: 'B', name: NAME('B'), ink: 'oklch(0.76 0.08 225)', period: BR('B').breathPeriod[0], depth: BR('B').breathAmp[0], lat: BR('B').latency[0], s: gainTo01(BR('B').gain[0]) },
  { k: 'C', name: NAME('C'), ink: 'oklch(0.78 0.1 335)', period: BR('C').breathPeriod[0], depth: BR('C').breathAmp[0], lat: BR('C').latency[0], s: gainTo01(BR('C').gain[0]) },
  { k: 'D', name: NAME('D'), ink: 'oklch(0.83 0.12 85)', period: (D_PERIOD[0] + D_PERIOD[1]) / 2, depth: (D_DEPTH[0] + D_DEPTH[1]) / 2, lat: null, s: null },
];
/** 乱序随机每次回应重抽的延迟 / 强度区间（示意台用，取自引擎 ④ ⑤） */
export const D_LATENCY = BR('D').latency;
export const D_STRENGTH: readonly [number, number] = [gainTo01(BR('D').gain[0]), gainTo01(BR('D').gain[1])];
const pct = (v: number): string => `${Math.round(v * 100)}`;

/** 参数表：十四行 × 四列（A/B/C/D），全部由引擎人格表现算。 */
export interface PersonaRow {
  k: Bi;
  cells: { zh: readonly [string, string, string, string]; en: readonly [string, string, string, string] };
}
type Four<T> = [T, T, T, T];
const KEYS: Four<PersonaKey> = ['A', 'B', 'C', 'D'];
const num = (v: number) => String(Math.round(v * 100) / 100);
/** 单值 / 区间按同一种写法：「3.5 秒」「3–5 秒」；unit 两种语言各一个 */
const span = (r: readonly [number, number], f: (v: number) => string = num) => (r[0] === r[1] ? f(r[0]) : `${f(r[0])}–${f(r[1])}`);
const rowOf = (zhK: string, enK: string, cell: (k: PersonaKey) => Bi): PersonaRow => {
  const c = KEYS.map(cell);
  return { k: L(zhK, enK), cells: { zh: c.map((x) => x.zh) as Four<string>, en: c.map((x) => x.en) as Four<string> } };
};
const unit = (zhU: string, enU: string, r: (k: PersonaKey) => readonly [number, number], f?: (v: number) => string) => (k: PersonaKey) =>
  L(`${span(r(k), f)}${zhU}`, `${span(r(k), f)}${enU}`);
/**
 * 停止方式的说法（2026-10-29 第二轮，作者「不要写特别人格化的东西」）：中文不直接用引擎的 death.zh
 * （「精力渐尽」之类），案例页另写一份只描述动作的；引擎与 Lab 1-6 不动。
 */
const DEATH_ZH: Record<string, string> = {
  turn: '动作逐渐减小，朝向人停下',
  quiet: '呼吸越来越慢，直到静止',
  withdraw: '转到背对人的方向，再慢慢停下',
  arrhythmia: '节律先紊乱，再逐渐减弱',
};
const DEATH_EN: Record<string, string> = {
  turn: 'movements get smaller, stops facing the person',
  quiet: 'breathing slows until still',
  withdraw: 'turns to face away, then slowly stops',
  arrhythmia: 'rhythm becomes erratic, then weakens',
};

export const PERSONA_ROWS: readonly PersonaRow[] = [
  rowOf('呼吸周期（平时）', 'Breath period (at rest)', unit(' 秒', ' s', (k) => BR(k).breathPeriod)),
  rowOf('呼吸幅度（平时）', 'Breath depth (at rest)', unit('%', '%', (k) => BR(k).breathAmp, pct)),
  rowOf('运动速度', 'Motion speed', unit(' cm/s', ' cm/s', (k) => BR(k).speed)),
  rowOf('回应延迟', 'Response delay', unit(' 秒', ' s', (k) => BR(k).latency)),
  rowOf('回应幅度', 'Response size', (k) => L(`+${span(BR(k).gain, pct)}%`, `+${span(BR(k).gain, pct)}%`)),
  rowOf('自主活动间隔', 'Interval between unprompted movements', unit(' 秒', ' s', (k) => BR(k).spont)),
  rowOf('声音高低', 'Pitch of its sound', unit(' Hz', ' Hz', (k) => BR(k).voiceFreq)),
  rowOf('发声时间占比', 'Share of time with sound', unit('%', '%', (k) => BR(k).voiceDuty, pct)),
  rowOf('朝向变化间隔', 'Reorientation interval', unit(' 秒', ' s', (k) => BR(k).orient)),
  rowOf('朝向人的概率', 'Chance of facing a person', (k) => L(`${pct(BR(k).toward)}%`, `${pct(BR(k).toward)}%`)),
  rowOf('不朝人时', 'Otherwise', (k) =>
    BR(k).otherwise === 'random' ? L('方向随机，手在旁边时转向别处', 'random direction, turns elsewhere from a hand') : L('背对人，避开手', 'faces away, keeps clear of a hand'),
  ),
  rowOf('受惊阈值', 'Startle threshold', (k) => L(span(BR(k).startle), span(BR(k).startle))),
  rowOf('停止方式', 'How it stops', (k) =>
    L(`${DEATH_ZH[BR(k).death.kind]}（${BR(k).death.dur} 秒）`, `${DEATH_EN[BR(k).death.kind]} (${BR(k).death.dur} s)`),
  ),
  rowOf('对人的趋避', 'Approach or avoidance', (k) => {
    const st = BR(k).stance;
    if (st[0] !== st[1]) return L(`±${span(st)}，每次随机趋近或躲开`, `±${span(st)}, approaches or avoids at random`);
    if (st[0] > 0) return L('+1，朝向人并张开', '+1, faces people and opens');
    if (st[0] < 0) return L('−1，背对人并收紧', '−1, faces away and contracts');
    return L('0，不受影响', '0, unaffected');
  }),
];
/** 参数表先露出的几行（正文点到的：快慢与幅度、自主活动的间隔、声音的高低、身体的朝向、停止方式），其余点开再看 */
export const PERSONA_ROWS_MAIN = ['Motion speed', 'Response delay', 'Response size', 'Interval between unprompted movements', 'Pitch of its sound', 'Chance of facing a person', 'How it stops'];
export const DEATH_ROW = PERSONA_ROWS.findIndex((r) => r.k.en === 'How it stops');

/** 衰老曲线上方那一行：取第 i 种性格的停止方式（不带时长）。 */
export const deathLabel = (i: number): Bi => L(DEATH_ZH[BR(KEYS[i]).death.kind], DEATH_EN[BR(KEYS[i]).death.kind]);

/* ── 生命周期状态图（N05）────────────────────────────────────────────────── */
export interface LifeSeg {
  n: Bi;
  dur: string;
  /** 条宽权重（flex-grow）；不等比于时长——死亡一格要留够写字的宽度 */
  g: number;
  bg: string;
  fg?: string;
}
export const LIFE: readonly LifeSeg[] = [
  { n: L('张开', 'Opening'), dur: '1′', g: 1, bg: 'oklch(0.86 0.08 130 / .32)' },
  { n: L('自由互动', 'Free interaction'), dur: '4′', g: 4, bg: 'oklch(0.74 0.1 150 / .22)' },
  { n: L('衰老', 'Ageing'), dur: '1.5′', g: 1.5, bg: 'oklch(0.95 0.032 120 / .17)' },
  // 停止段按性格持续 60–120 s（行为引擎 spec §5.1、§5.4）
  { n: L('停止', 'Stopping'), dur: "1–2′", g: 1.5, bg: 'oklch(0.95 0.032 120 / .85)', fg: PAPER },
  {
    n: L('静止', 'Stillness'),
    dur: '45″',
    g: 0.75,
    bg: 'repeating-linear-gradient(45deg,oklch(0.95 0.032 120 / .08) 0 1px,transparent 1px 7px)',
  },
];
export const LTOT = LIFE.reduce((a, s) => a + s.g, 0);
export const LIVES: readonly Bi[] = [L('周期 1', 'Cycle 1'), L('周期 2', 'Cycle 2'), L('周期 3', 'Cycle 3'), L('周期 4', 'Cycle 4')];
/** 示意节奏：一个周期 9 秒（8 到 9 分钟压缩，1 秒约等于 1 分钟），四个周期一轮 36 秒。 */
export const LIFE_SECONDS = 9;
export const LIFE_LOOP = LIFE_SECONDS * LIVES.length;

/** 播放头状态：elapsed 秒 → 第几个周期、走到哪（0–1）、在哪一段。 */
export function lifeState(elapsed: number): { life: number; w: number; stage: number } {
  const T = ((elapsed % LIFE_LOOP) + LIFE_LOOP) % LIFE_LOOP;
  const life = Math.floor(T / LIFE_SECONDS);
  const w = (T % LIFE_SECONDS) / LIFE_SECONDS;
  const m = w * LTOT;
  let acc = 0;
  let stage = 0;
  for (let i = 0; i < LIFE.length; i++) {
    acc += LIFE[i].g;
    if (m < acc) {
      stage = i;
      break;
    }
  }
  return { life, w, stage };
}

/* ── 衰老曲线（N17）──────────────────────────────────────────────────────── */
export const AGEING_MARKS: readonly { at: number; label: Bi }[] = [
  { at: 0.1, label: L('呼吸变浅', 'shallower breath') },
  { at: 0.34, label: L('回应变慢', 'slower responses') },
  { at: 0.56, label: L('节律变得不规则', 'irregular rhythm') },
  { at: 0.765, label: L('最后一次呼吸', 'last breath') },
  { at: 0.86, label: L('45 秒静止', '45 s of stillness') },
];
/** 乱序随机的次序不同：先是节律不规则，再变浅、变慢（正文与「停止方式」一行） */
export const ageingMarks = (k: number): readonly { at: number; label: Bi }[] =>
  k === 3 ? AGEING_MARKS.map((m, i) => ({ at: m.at, label: AGEING_MARKS[[2, 0, 1, 3, 4][i]].label })) : AGEING_MARKS;
/** 最后一次呼吸在曲线上的位置（0–1）；其后是静止。 */
export const AGEING_END = 0.765;

/** 带种子的小随机数（mulberry32）：衰老曲线要每次刷新都一样，不能用 Math.random。 */
export function rng(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 第 k 套人格的衰老趋势（900 点，0–1）。只画趋势：数值待作者提供（页面注里写明）。
 * 四种死法对应表里「死亡方式」一行（行为引擎 §5.4）：A 精力渐尽、最后朝向人停下 / B 安静慢慢停下 /
 * C 背过身慢慢停下（幅度形状同 A，转身在示意之外）/ D 节律紊乱后渐弱（周期与幅度逐周期抖动，越老越乱）。
 */
export function ageTrace(k: number): Float32Array {
  const N = 900;
  const out = new Float32Array(N);
  const r = rng(11 + k * 7);
  const END = AGEING_END;
  const cyc = [24, 9, 13, 17][k];
  let ph = 0;
  let jit = 1;
  let pj = 1;
  for (let i = 0; i < N; i++) {
    const x = i / (N - 1);
    if (x >= END) {
      out[i] = 0;
      continue;
    }
    const u = x / END;
    const w = 1 - u;
    let amp: number;
    let per: number;
    if (k === 0) {
      amp = 0.85 * Math.pow(w, 0.55);
      per = 1 + 0.7 * u;
    } else if (k === 1) {
      amp = 0.34 * Math.pow(w, 1.05);
      per = 1 + 1.3 * u;
    } else if (k === 2) {
      amp = 0.55 * Math.pow(w, 0.8);
      per = 1 + 0.9 * u;
    } else {
      // 先乱后弱：前四成幅度不减，只有节律在抖
      amp = 0.72 * Math.pow(u < 0.4 ? 1 : w / 0.6, 0.7) * jit;
      per = (1 + 0.8 * u) * pj;
    }
    const prev = ph;
    ph += ((1 / (N - 1)) * 2 * Math.PI * cyc) / END / per;
    if (Math.floor(prev / (2 * Math.PI)) !== Math.floor(ph / (2 * Math.PI))) {
      const irr = k === 3 ? 0.25 + u * 0.9 : u * u * 0.5;
      jit = 1 - irr * 0.6 + r() * irr * 0.9;
      pj = 1 - irr * 0.4 + r() * irr * 0.9;
    }
    out[i] = Math.max(0, amp * (0.5 - 0.5 * Math.cos(ph)) + (r() - 0.5) * u * u * (k === 3 ? 0.05 : 0.02));
  }
  return out;
}

/* ── 人格示意台（N06）的纯逻辑 ────────────────────────────────────────────── */
export interface Pulse {
  /** 被碰的时刻 */
  touch: number;
  /** 回应开始的时刻 = touch + 延迟 */
  at: number;
  /** 回应强度 */
  s: number;
  /** 已经算进呼吸的变快变浅 */
  felt?: boolean;
}
/** 触碰以后呼吸变快变浅：与行为引擎的 ENGINE.arousal 同一组数（守门核对），touch = 轻触一次的刺激强度。不引入引擎，页面不多带代码 */
export const AROUSAL = { tau: 15, breath: 1.5, shallow: 0.3, touch: 0.3 } as const;
/** 保留多少秒历史（画布左边界）。 */
export const PERSONA_WINDOW = 10;

/**
 * 示意台的呼吸模拟：呼吸 = 余弦起伏，周期/幅度向目标人格缓动；碰一下 = 延迟后一个
 * 衰减脉冲叠加，同时呼吸变快变浅，十几秒后回落（2026-12-07，与引擎同一条式子）。
 * D 型每个呼吸周期重抽一次周期与幅度（表里写的「随机」）。
 * 随机数可注入——线上用 Math.random，测试用带种子的，才能断言行为。
 */
export class PersonaSim {
  t = 0;
  ph = 0;
  per = 2;
  dep = 0.5;
  y = 0;
  arousal = 0;
  hist: [number, number][] = [];
  pulses: Pulse[] = [];
  private dPer = (D_PERIOD[0] + D_PERIOD[1]) / 2;
  private dDep = (D_DEPTH[0] + D_DEPTH[1]) / 2;
  constructor(private readonly rnd: () => number = Math.random) {}

  step(dt: number, p: Persona): void {
    this.t += dt;
    const tp = p.k === 'D' ? this.dPer : p.period;
    const td = p.k === 'D' ? this.dDep : p.depth;
    const ease = Math.min(1, dt * 1.5);
    this.per += (tp - this.per) * ease;
    this.dep += (td - this.dep) * ease;
    const prev = this.ph;
    this.arousal *= Math.exp(-dt / AROUSAL.tau);
    for (const pl of this.pulses)
      if (!pl.felt && this.t >= pl.at) {
        pl.felt = true;
        // s 以 +50% 为 1，乘回去就是人格表里的回应幅度
        this.arousal = Math.min(1, this.arousal + pl.s * 0.5 * AROUSAL.touch);
      }
    this.ph += (dt / this.per) * (1 + AROUSAL.breath * this.arousal) * Math.PI * 2;
    if (Math.floor(prev / (Math.PI * 2)) !== Math.floor(this.ph / (Math.PI * 2))) {
      this.dPer = D_PERIOD[0] + this.rnd() * (D_PERIOD[1] - D_PERIOD[0]);
      this.dDep = D_DEPTH[0] + this.rnd() * (D_DEPTH[1] - D_DEPTH[0]);
    }
    let y = this.dep * (1 - AROUSAL.shallow * this.arousal) * (0.5 - 0.5 * Math.cos(this.ph));
    for (const pl of this.pulses) {
      const k = this.t - pl.at;
      if (k > 0) y += pl.s * 0.55 * (k / 0.22) * Math.exp(1 - k / 0.22);
    }
    if (dt > 0) this.hist.push([this.t, y]);
    while (this.hist.length && this.hist[0][0] < this.t - (PERSONA_WINDOW + 0.5)) this.hist.shift();
    this.pulses = this.pulses.filter((pl) => pl.touch > this.t - (PERSONA_WINDOW + 0.5));
    this.y = y;
  }

  /** 碰一下：返回这一次实际的延迟与强度（D 型是随机的），供读数显示。 */
  touch(p: Persona): { lat: number; str: number } {
    const lat = p.lat ?? D_LATENCY[0] + this.rnd() * (D_LATENCY[1] - D_LATENCY[0]);
    const str = p.s ?? D_STRENGTH[0] + this.rnd() * (D_STRENGTH[1] - D_STRENGTH[0]);
    this.pulses.push({ touch: this.t, at: this.t + lat, s: str });
    return { lat, str };
  }
}

/* ── 生命周期读数、示意台读数的文案 ───────────────────────────────────────── */
export const strengthWord = (v: number, lang: Lang): string => {
  const words = lang === 'zh' ? ['小', '中', '大'] : ['small', 'medium', 'large'];
  return words[v < 0.45 ? 0 : v < 0.8 ? 1 : 2];
};

/* ── 03 · 它由什么组成 ───────────────────────────────────────────────────── */
export const PARTS: readonly { n: string; name: Bi; x: Bi }[] = [
  { n: '5', name: L('呼吸环', 'breathing rings'), x: L('张开时宽 276 到 345 mm，一台电机同时带动。', '276 to 345 mm wide when open, all driven by one motor.') },
  { n: '1', name: L('臂', 'arm'), x: L('六节方盒和一个梢端，三台电机牵引。', 'Six box segments and a tip, pulled by three motors.') },
  { n: '2', name: L('触须', 'feelers'), x: L('左右各一条，各由一只舵机带动。', 'One on each side, each driven by a servo.') },
  { n: '1', name: L('旋转底座', 'rotating base'), x: L('电动旋转台带动底座以上的整台机器转动。', 'A motorised rotary table turns everything above the base.') },
];

/* ── 04 · 行为的五层 ─────────────────────────────────────────────────────── */
/** absent = 设计里有、行为引擎里没有做（构件把这一层的线留空，不和做了的四层画成一样） */
export const LAYERS: readonly { name: Bi; x: Bi; absent?: boolean }[] = [
  { name: L('自主运动', 'Autonomous movement'), x: L('没有人触碰时，机器也在呼吸、转向和做小动作。', 'When no one touches it, the machine still breathes, turns and makes small movements.') },
  { name: L('非确定性响应', 'Non-deterministic response'), x: L('同样的触碰，延迟和幅度每次略有不同。', 'The same touch gets a slightly different delay and size each time.') },
  { name: L('内部状态', 'Internal state'), x: L('触碰使呼吸变快变浅，十几秒后回落。', 'A touch makes breathing fast and shallow, and it settles after 10 to 20 seconds.') },
  { name: L('关系塑造', 'Relationship'), absent: true, x: L('目前没有做。', 'Not built yet.') },
  { name: L('主动性', 'Initiative'), x: L('目前只记录人常在机器的哪一侧。', 'So far it only records which side of the machine a person is usually on.') },
];

/* ── 05 · 闭合规则与自由度（N08 / N09）────────────────────────────────────── */
export const CLOSURE: readonly { id: string; k: Bi; f: string; x: Bi }[] = [
  {
    id: 'a',
    k: L('闭合条件', 'Closure condition'),
    f: 'Σ(180−β) = 180',
    x: L('三角形零件的折角之和满足这个等式，拱才能闭合并均匀张合。', 'The arch closes and opens evenly only when the angles of its triangular parts satisfy this equation.'),
  },
  {
    id: 'b',
    k: L('自由度', 'Degrees of freedom'),
    f: 'M=2 → F=1',
    x: L('没有导轨时，拱能张合，也能左右摇摆。加上推杆和拱顶的竖直导轨，只剩张合一种运动。', 'Without the rail, the arch can open and can also sway. With the rod and the vertical rail at the apex, opening and closing is the only motion left.'),
  },
];

/* ── 05.5 · 算过的，和算错的（数字对比）──────────────────────────────────── */
export interface Stat {
  k: Bi;
  from: number;
  to: number;
  /** 小数位 */
  dec: number;
  unit: string;
  note: Bi;
}
export const STATS: readonly Stat[] = [
  {
    k: L('导轨挠度', 'Rail deflection'),
    from: 1.55,
    to: 0.34,
    dec: 2,
    unit: 'mm',
    note: L('补背肋 8 × 3 与唇边 4 × 2.5', 'with an 8 × 3 rib and a 4 × 2.5 lip'),
  },
  {
    k: L('导轨极限承载', 'Rail ultimate load'),
    from: 19,
    to: 54,
    dec: 0,
    unit: 'N',
    note: L('同一处加强', 'same reinforcement'),
  },
  {
    k: L('底盘下垂 · 四角 → 通长托条', 'Chassis sag · corners → rails'),
    from: 4.8,
    to: 0.02,
    dec: 2,
    unit: 'mm',
    note: L('同一件底盘，只改变支撑方式', 'same part, different support'),
  },
  {
    k: L('底盘单件质量', 'Mass of one chassis part'),
    from: 104,
    to: 44,
    dec: 0,
    unit: 'g',
    note: L('去掉斜撑，构件减薄', 'braces removed, members thinned'),
  },
];

/* ── 07 · 系统逻辑（N18）与自干扰 ────────────────────────────────────────── */
export interface SysItem {
  x: Bi;
  /** 清单里尚缺的条目：虚线 + 琥珀色 */
  pend?: boolean;
}
export const SYS_COLS: readonly { h: Bi; n: string; items: readonly SysItem[] }[] = [
  {
    // 六路信号照正文的叫法写，器件型号在技术参数里
    h: L('传感', 'Sensing'),
    n: '6',
    items: [
      { x: L('触须电容', 'Feeler capacitive touch') },
      { x: L('外壳电容', 'Shell capacitive touch') },
      { x: L('测距', 'Distance') },
      { x: L('震动', 'Vibration') },
      { x: L('声音', 'Sound') },
      { x: L('内部时钟', 'Internal clock') },
    ],
  },
  {
    // 九类事件 2026-10-07 定（行为引擎 spec §3.2），顺序与引擎的词表相同：
    // PRESENCE · FEELER_TOUCH · SHELL_STROKE · SHELL_HOLD · LIFT · KNOCK · SOUND · ARM_TOUCH · RESISTANCE
    h: L('事件', 'Events'),
    n: '9',
    items: [
      { x: L('有人在场、远近', 'Someone present, near or far') },
      { x: L('触碰触须', 'Feeler touched') },
      { x: L('抚摸、轻拍外壳', 'Shell stroked or patted') },
      { x: L('按住外壳', 'Shell held') },
      { x: L('被拿起', 'Lifted') },
      { x: L('敲击', 'Knock') },
      { x: L('声响', 'Sound') },
      { x: L('触碰臂', 'Arm touched') },
      { x: L('臂上有拉力', 'Pull on the arm') },
    ],
  },
  {
    // 与性格参数表的 14 行对应
    h: L('性格参数', 'Personality'),
    n: '14',
    items: [
      { x: L('呼吸周期 · 幅度', 'Breath period · depth') },
      { x: L('运动速度', 'Motion speed') },
      { x: L('回应延迟 · 幅度', 'Response delay · size') },
      { x: L('自主活动间隔', 'Unprompted movement') },
      { x: L('声音高低 · 时间占比', 'Pitch · share of sound') },
      { x: L('朝向的间隔 · 概率 · 方向', 'Orientation interval · chance · direction') },
      { x: L('受惊阈值 · 停止方式', 'Startle threshold · how it stops') },
      { x: L('对人的趋避', 'Approach or avoidance') },
    ],
  },
  {
    h: L('输出', 'Outputs'),
    n: '6',
    items: [
      { x: L('五道呼吸环', 'Five breathing rings') },
      { x: L('臂', 'Arm') },
      { x: L('两条触须', 'Two feelers') },
      { x: L('旋转底座', 'Rotating base') },
      { x: L('声音', 'Sound') },
      { x: L('灯光', 'Light') },
    ],
  },
];
export const SYS_OUT: { a: Bi; b: Bi } = {
  a: L('事件决定机器的动作', 'Events decide the movements'),
  b: L('同一批事件写成实验记录', 'The same events are written to the experiment log'),
};
export const INTERFERENCE: readonly { a: Bi; b: Bi }[] = [
  { a: L('电机电噪声', 'Motor electrical noise'), b: L('加速度计', 'accelerometer') },
  { a: L('喇叭振动', 'Speaker vibration'), b: L('麦克风', 'microphone') },
  { a: L('手贴住壳体', 'A hand resting on the shell'), b: L('超声读数失效', 'ultrasonic readings fail') },
  { a: L('长按超过十秒', 'A press held over ten seconds'), b: L('电容基线误报松手', 'capacitive baseline reports a release') },
];

/* ── 08 · 现状 ───────────────────────────────────────────────────────────── */
export type Tone = 'amber' | 'green' | 'violet';
export const STATUS_ROWS: readonly {
  k: Bi;
  tone: Tone;
  tag: Bi;
  x: Bi;
  /** 日志引用（与 MDX 里的「→ 日志」同一种：锚点 = log-日期-当日序号） */
  cite?: { date: string; anchor: string };
}[] = [
  { k: L('行为引擎', 'Behaviour engine'), tone: 'green', tag: L('网页版完成', 'Web version done'), x: L('在实验 1-6 的整机仿真里运行。', 'Runs in the simulation of the whole machine in Lab 1-6.') },
  { k: L('实验方案', 'Experimental design'), tone: 'green', tag: L('已定', 'Settled'), x: L('四个周期一场，约 35 分钟。', 'Four cycles per session, about 35 minutes.') },
  { k: L('机身', 'Body'), tone: 'amber', tag: L('未装完', 'Not finished'), x: L('齿条传动没有装完，外皮没有制作。', 'The rack drive is not fully assembled and the skin has not been made.') },
  { k: L('主控程序', 'Controller software'), tone: 'amber', tag: L('待移植', 'To be ported'), x: L('行为引擎还没有移到 ESP32 主控板上。', 'The behaviour engine has not been transferred to the ESP32 board.') },
  { k: L('实验准备', 'Preparation'), tone: 'amber', tag: L('进行中', 'In progress'), x: L('伦理审查、中文版量表和第二名编码员。', 'Ethics review, Chinese versions of the scales and a second coder.') },
];
export const TONE_COLOR: Record<Tone, string> = { amber: AM, green: G, violet: VI };

/* ── 08 · 预测（2026-04-03 写下，尚无数据）──────────────────────────────── */
export interface Prediction {
  /** 条形在 0–100 困扰轴上的区间 */
  lo: number;
  hi: number;
  /** 条右侧的读数；字符串 = 双语通用 */
  v: string | Bi;
  /** 虚线空心条（只有方向、没有数值区间的预测） */
  dash?: boolean;
  b: Bi;
  r: Bi;
  p: Bi;
}
export const PREDICTIONS: readonly Prediction[] = [
  {
    lo: 70,
    hi: 80,
    v: '70–80',
    b: L(
      '亲密行为迅速建立，表现为频繁抚摸、很早就给它取名，停止时出现强烈的握持与言语表达',
      'Intimacy builds fast, with frequent touching and an early name, and with strong holding and speech when it stops',
    ),
    r: L(
      '自评情绪急剧下降，困扰程度 70–80（满分 100），强烈的分离焦虑',
      'Sharp drop in self-rated mood, distress 70–80 of 100, strong separation anxiety',
    ),
    p: L('全程最大的一次皮电反应，心率明显升高', 'The largest skin conductance response of the session, with heart rate clearly up'),
  },
  {
    lo: 80,
    hi: 100,
    v: L('高于周期 1', '> cycle 1'),
    dash: true,
    b: L(
      '预期性焦虑：第二个周期的后半段就出现迹象，触碰变多、趋近变多，形成「抓紧」的模式',
      'Anticipatory anxiety: signs already in the second half of cycle 2, with more touching and approach, forming a "holding on" pattern',
    ),
    r: L('困扰程度可能高于第一次，预期的悲伤叠加实际的悲伤', 'Distress possibly higher than the first time, anticipated grief on top of actual grief'),
    p: L(
      '敏感化而非习惯化：反应不降反升，基线唤醒全程偏高',
      'Sensitisation rather than habituation: responses rise, baseline arousal high across the session',
    ),
  },
  {
    lo: 65,
    hi: 80,
    v: '65–80',
    b: L(
      '最深的依附，同时出现自我保护行为，想靠近又预期失去的矛盾',
      'The deepest attachment, and self-protective behaviour with it, wanting to approach while expecting the loss',
    ),
    r: L(
      '困扰程度 65–80，可能情感溢出，丧失感与失去宠物的经验交织',
      'Distress 65–80, possible emotional overflow, the loss tangled with experience of losing a pet',
    ),
    p: L('持续的高唤醒，主观报告与生理信号高度一致', 'Sustained high arousal, with self-report and physiology closely aligned'),
  },
  {
    lo: 55,
    hi: 75,
    v: '55–75',
    b: L(
      '两条可能的路径：情感疲劳导致撤退、触碰频率骤降，或者继续高投入但行为变得仪式化',
      'Two possible paths: emotional fatigue and withdrawal with touch frequency dropping, or continued high investment that becomes ritualised',
    ),
    r: L('困扰程度 55–75，轻微习惯化但仍然高，并转向意义建构', 'Distress 55–75, with slight habituation but still high, turning toward meaning-making'),
    p: L('生理疲劳的迹象：反应性降低，基线仍高', 'Signs of physiological fatigue: lower reactivity, baseline still high'),
  },
];

/* ── 10 · 技术参数 ───────────────────────────────────────────────────────── */
export interface Spec {
  k: Bi;
  v: Bi;
  /** 数值本身尚待确认：整行值用琥珀色 */
  pending?: boolean;
}
/**
 * 技术参数。2026-10-29 重构：外形、环间距、零件数、臂、触须、执行器按 815.3dm（2026-08-13 作者最新模型，
 * 交接图册 RM-HO-02 / 03 / 05 实测）改写；2026-12-07 用词跟正文走，没确认的说法不上页面。
 */
export const SPECS: readonly Spec[] = [
  { k: L('整机外形', 'Overall size'), v: L('780 × 405 × 382 mm（含臂和侧面伸出的一台电机），机身 387 × 387 mm', '780 × 405 × 382 mm with the arm and one motor that projects at the side, body 387 × 387 mm') },
  { k: L('呼吸环', 'Breathing rings'), v: L('5 道大小不同的剪刀式连杆拱', '5 scissor-linkage arches of different sizes') },
  {
    k: L('呼吸环尺寸', 'Ring sizes'),
    v: L('张开时宽 276–345 mm、拱顶高 103–221 mm，折叠后拱顶降到张开时的 53–56%', 'open width 276–345 mm, apex 103–221 mm, and the folded apex is at 53–56% of its open height'),
  },
  { k: L('环间距', 'Ring pitch'), v: L('85 mm', '85 mm') },
  { k: L('三角形零件', 'Triangular parts'), v: L('66 块，11 种规格', '66 parts in 11 specifications') },
  {
    k: L('主驱动', 'Main drive'),
    v: L('NEMA17（0.51 N·m）+ TMC2209，GT2 皮带 3:1 减速（20T / 60T），中间轴摆动约 336°', 'NEMA17 (0.51 N·m) + TMC2209, GT2 belt 3:1 (20T / 60T), central shaft swings about 336°'),
  },
  {
    k: L('呼吸传动', 'Ring transmission'),
    v: L('钢齿轮 m=1，齿数 32 / 33 / 32 / 29 / 25（S1–S5），钢齿条加打印卡接件，推动每道环的内侧拱脚', 'Steel gears, module 1, 32 / 33 / 32 / 29 / 25 teeth (S1–S5), with steel racks and printed clips pushing the inner feet of each ring'),
  },
  { k: L('旋转台', 'Rotary table'), v: L('汉德保 HDB60XZ45B 蜗轮中空旋转平台 45:1，TMC2209', 'Handebao HDB60XZ45B worm-gear hollow rotary platform, 45:1, TMC2209') },
  { k: L('中间轴', 'Central shaft'), v: L('⌀6 mm D 轴，对边 5.5 mm', '⌀6 mm D-shaft, 5.5 mm across flats') },
  { k: L('峰值设计扭矩', 'Peak design torque'), v: L('0.3–0.5 N·m，主要来自重力与摩擦', '0.3–0.5 N·m, mainly from gravity and friction') },
  { k: L('臂', 'Arm'), v: L('6 节方盒（长 47.7 → 30.8 mm）和 1 个梢端，用 7 根 TPU 短软杆逐节连接', '6 box segments (47.7 → 30.8 mm long) and a tip, joined by 7 short TPU rods') },
  { k: L('鱼线', 'Fishing lines'), v: L('3 根 0.4–0.5 mm 编织 PE 线，各接一台 NEMA17，每根最多收 44 mm', '3 braided PE lines, 0.4–0.5 mm, each on its own NEMA17, up to 44 mm of travel each') },
  { k: L('触须', 'Feelers'), v: L('上段约 49 mm，由 SG90 舵机带动，下段用 3.9 × 3.9 × 26 mm 软杆连着一个小块', 'Upper segment about 49 mm, driven by an SG90 servo, with a small block below on a 3.9 × 3.9 × 26 mm flexible rod') },
  { k: L('执行器', 'Actuators'), v: L('7 个，包括 4 台 NEMA17（呼吸 1、臂 3）、旋转台自带的步进电机和 2 只 SG90', '7 in total: four NEMA17 (one for the rings, three for the arm), the stepper of the rotary table and two SG90') },
  { k: L('底座', 'Base'), v: L('X 形底座，四脚中心约 351 × 351 mm', 'X-shaped base, feet about 351 × 351 mm apart') },
  { k: L('主控', 'Controller'), v: L('ESP32 WROOM-32，双核', 'ESP32 WROOM-32, dual core') },
  { k: L('传感', 'Sensing'), v: L('MPR121 电容触摸 · MPU6050 · 超声测距 · 声音传感器', 'MPR121 capacitive touch · MPU6050 · ultrasonic rangefinder · sound sensor') },
  { k: L('输出', 'Outputs'), v: L('呼吸环 · 臂 · 触须 · 旋转台 · WS2812B 灯 · PAM8403 + 喇叭', 'rings · arm · feelers · rotary table · WS2812B light · PAM8403 + speaker') },
  { k: L('电源', 'Power'), v: L('12 V 5 A，XL4015 降压到 5 V', '12 V 5 A, stepped down to 5 V by an XL4015') },
  { k: L('制造', 'Fabrication'), v: L('以 FDM 打印为主，活动件用 SLS 尼龙或光敏树脂，M2 / M3 标准件', 'Mostly FDM printing, moving parts in SLS nylon or resin, M2 / M3 hardware') },
  { k: L('材料预算', 'Material budget'), v: L('约 ¥300，不含已有库存', 'about ¥300, excluding stock on hand') },
];
/* ── 块里的固定词（稿 UI 表里属于构件的那部分）───────────────────────────── */
export interface BlockUi {
  todo: string;
  process: string;
  foldOpen: string;
  foldClose: string;
  live: string;
  toLab: string;
  lifeTitle: string;
  lifeScale: string;
  lifeNote: string;
  pzKicker: string;
  pzTitle: string;
  pzPick: string;
  touch: string;
  param: string;
  pzNote: string;
  pzIdle: string;
  pzRead: (period: string, depth: string) => string;
  pzResp: (lat: string, strength: string) => string;
  randomPeriod: string;
  randomDepth: string;
  secUnit: string;
  layersNote: string;
  layersOff: string;
  layersOn: string;
  agKicker: string;
  agLeft: string;
  agRight: string;
  agNote: string;
  sysTitle: string;
  sysSub: string;
  prKicker: string;
  prTitle: string;
  prAxis: string;
  prCols: readonly [string, string, string];
  specsAll: (n: number) => string;
  specsFew: string;
}
export const BLOCK_UI: Record<Lang, BlockUi> = {
  zh: {
    todo: '待补',
    process: '过程 · 参照',
    foldOpen: '展开 ↓',
    foldClose: '收起 ↑',
    live: '实时运行',
    toLab: '在实验室打开 ↗',
    lifeTitle: '一场实验的四个生命周期',
    lifeScale: '每个周期约 8 到 9 分钟 · 图中 1 秒约为 1 分钟',
    lifeNote: '一场约 35 分钟。四种性格的先后次序在参与者之间轮换，图中是其中一种。',
    pzKicker: '四种性格的呼吸与回应',
    pzTitle: '同一次触碰，四种回应',
    pzPick: '选择性格',
    touch: '轻触它',
    param: '参数',
    pzNote: '曲线表示呼吸。呼吸、延迟和回应幅度取自下面的参数表，与实验 1-6 使用同一份。',
    pzIdle: '还没有触碰',
    pzRead: (p, d) => `呼吸周期 ${p} · 幅度 ${d}`,
    pzResp: (l, s) => `上一次回应 · 延迟 ${l} 秒 · 幅度${s}`,
    randomPeriod: `${D_PERIOD[0]}–${D_PERIOD[1]} 秒随机`,
    randomDepth: `${pct(D_DEPTH[0])}–${pct(D_DEPTH[1])}% 随机`,
    secUnit: ' 秒',
    layersNote: '每个周期结束时，五层动作同时停止。',
    layersOff: '五层同时停止',
    layersOn: '恢复',
    agKicker: '衰老阶段的呼吸 · 趋势示意',
    agLeft: '衰老开始',
    agRight: '静止 → 下一个周期',
    agNote: '曲线随页面滚动展开，四个按钮切换性格。',
    sysTitle: '行为引擎的输入与输出',
    sysSub: '传感 → 事件 → 性格参数 → 输出',
    prKicker: '预测 · 写于 2026-04-03 · 尚无数据',
    prTitle: '四次停止时的困扰程度',
    prAxis: '困扰 / 100',
    prCols: ['行为', '主观报告', '生理'],
    specsAll: (n) => `全部 ${n} 项参数 ↓`,
    specsFew: '收起 ↑',
  },
  en: {
    todo: 'To come',
    process: 'Process · references',
    foldOpen: 'Show ↓',
    foldClose: 'Hide ↑',
    live: 'live',
    toLab: 'Open in the lab ↗',
    lifeTitle: 'Four life cycles in one session',
    lifeScale: 'each cycle 8 to 9 min · here 1 s is about 1 min',
    lifeNote: 'One session lasts about 35 minutes. The order of the four personalities rotates across participants, and one order is shown here.',
    pzKicker: 'Breathing and response of the four personalities',
    pzTitle: 'One touch, four responses',
    pzPick: 'Select a personality',
    touch: 'Touch it',
    param: 'Parameter',
    pzNote: 'The curve shows breathing. Breathing, delay and response size come from the table below, the same one used in Lab 1-6.',
    pzIdle: 'not touched yet',
    pzRead: (p, d) => `breath ${p} · depth ${d}`,
    pzResp: (l, s) => `last response · delay ${l} s · size ${s}`,
    randomPeriod: `random ${D_PERIOD[0]}–${D_PERIOD[1]} s`,
    randomDepth: `random ${pct(D_DEPTH[0])}–${pct(D_DEPTH[1])}%`,
    secUnit: ' s',
    layersNote: 'At the end of each cycle, all five layers stop together.',
    layersOff: 'Stop all five',
    layersOn: 'Restore',
    agKicker: 'Breathing in the ageing phase · trend only',
    agLeft: 'ageing begins',
    agRight: 'stillness → next cycle',
    agNote: 'The curve draws itself as the page scrolls. The four buttons switch the personality.',
    sysTitle: 'Inputs and outputs of the behaviour engine',
    sysSub: 'sensing → events → personality → outputs',
    prKicker: 'Predictions · written 2026-04-03 · no data yet',
    prTitle: 'Predicted distress at the four stops',
    prAxis: 'distress / 100',
    prCols: ['Behaviour', 'Self-report', 'Physiology'],
    specsAll: (n) => `All ${n} parameters ↓`,
    specsFew: 'Fewer ↑',
  },
};
