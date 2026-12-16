import { NIGHT, WAKE, snoozeEnd } from '../site/case-sleep';
import { SEQ_T, ease, mechAt, poseAt, type MoveMech, type MovePose } from './wake-move';
import { onList, stagesOf, type WakeAct, type WakeKey, type WakeStages } from './wake-plan';

/**
 * Lab 3-2 的模拟逻辑：App 里的设定 + 钟点 + 人的反应 → 床上每件硬件此刻的状态，和交给 App 的记录。
 * 纯函数，零 DOM；同一组输入任何时候算出同一个结果，所以时间可以往回拖。
 *
 * 规则的出处：
 *   唤醒顺序      src/lib/site/case-sleep.ts 的 WAKE / WAKE_COPY（照 2607《时序总表》v0.2 抄录）
 *   四样任选      ./wake-plan.ts 的 planOf（写法 A：声音和振动都没选时床补上保底铃声，待作者定）
 *   推迟          snoozeEnd：从按键时起算，过了起床时间才按键则从起床时间起算；时间用完再叫一次，之后不能再推迟（功能清单 F4）
 *   一晚的经过    case-sleep.ts 的 NIGHT 十格（靠坐 23:10 · 准备入睡 23:41 · 睡着 0:12 · 起夜 3:20 · …）
 *   床体动作      ./wake-move.ts，与 Lab 3-1 同一份
 *
 * 示意、没有出处的数集中在 SHOW：按键后背板升降多快、睡前灯光多久暗到底、起夜出去多久、弱振动一次振多久、
 * 设备检测每项演示多久。体动、按键、离床的时刻是举例（WAKE 里那一组），人可以在台架上自己给。
 *
 * 模拟器自己补的三处处理（规则里没写）：
 *   ① 检测到体动之前按推迟键不起作用（这时还没有可以推迟的声音）；
 *   ② 起夜灯只管唤醒开始之前的离床，早上离床是唤醒结束；
 *   ③ 唤醒结束后人又回到床上，床不再做什么（功能清单 F8，v1.2 没有定）。
 *   ④ 唤醒时间段不是 30 分钟时，灯光渐亮的四个点按比例伸缩（抄录的只有 30 分钟这一条）。
 *
 * 这里只算一晚。App 里的工作日、休息日、只改一次、取消下次唤醒怎么合成这一晚用的设定，在 ./app-plan.ts。
 */

export type { WakeKey } from './wake-plan';

/** 时间轴的 0 点是 23:00；时间一律是从这一刻起的分钟数（可以带小数） */
export const NIGHT_START = 23 * 60;
/** 一天里的分钟数 → 时间轴上的分钟数 */
export const absOf = (clockMin: number): number => (((clockMin - NIGHT_START) % 1440) + 1440) % 1440;
/** 时间轴上的分钟数 → 钟点 */
export const clockOf = (abs: number): string => {
  const t = (((Math.floor(NIGHT_START + abs + 1e-6)) % 1440) + 1440) % 1440;
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};
const hm = (s: string): number => {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
};
const frame = (key: string): number => absOf(hm(NIGHT.find((f) => f.key === key)!.time.zh));

/** 能调幅度的五样：四种唤醒方式和起夜灯 */
export type LevelKey = WakeKey | 'floor';
export const FULL: Record<LevelKey, boolean> = { light: false, vibe: false, sound: false, move: false, floor: false };

/** 这一晚床上用的那几项 */
export interface BedSettings {
  /** 起床时间：一天里的分钟数 */
  getUp: number;
  /** 唤醒时间段多长：起床时间前多少分钟开始（./wake-window.ts） */
  lead: number;
  /** 这一次唤醒已取消：到点床不做唤醒的任何一样，起夜灯和睡前的动作照常 */
  off: boolean;
  /** 推迟时间（分钟） */
  limit: number;
  /** 唤醒方式：四样各自用不用 */
  on: Record<WakeKey, boolean>;
  /** 下床侧：床体动作向这一侧翻转。+1 = 躺着的人的右手边 */
  side: 1 | -1;
  /** 起夜灯 */
  nightLight: boolean;
  /** 幅度减半的几样（App「记录」里调的）：灯的亮度、振动的强度、声音的音量、床体动作的角度 */
  half: Record<LevelKey, boolean>;
}
/** 唤醒时间段的默认长度（分钟） */
export const LEAD = WAKE.lead;
/** 推迟时间的档（功能清单 F4） */
export const SNOOZE_CHOICES = [0, 10, 20, 30] as const;
export const DEFAULT_SETTINGS: BedSettings = {
  getUp: WAKE.getUp,
  lead: LEAD,
  off: false,
  limit: WAKE.limit,
  on: { light: true, vibe: true, sound: true, move: true },
  side: 1,
  nightLight: true,
  half: FULL,
};

/** 示意的数，没有出处 */
export const SHOW = {
  /** 靠坐的姿态（NIGHT「靠坐」一格画的角度） */
  sit: { back: NIGHT.find((f) => f.key === 'sit')!.back, knee: NIGHT.find((f) => f.key === 'sit')!.knee, tip: 0 } as MovePose,
  /** 按键后背板升到靠坐要几秒 */
  raiseS: 12,
  /** 按「准备入睡」后背板放平要几秒 */
  lowerS: 60,
  /** 睡前床头灯的亮度（0–1，只用来画） */
  evening: 0.55,
  /** 按「准备入睡」后灯多少分钟暗到底 */
  dimMin: 15,
  /** 起夜出去几分钟 */
  tripMin: 4,
  /** 弱振动每个间隔的开头振多少分钟 */
  pulseMin: 0.5,
  /** 传感条上「体动」显示多久 */
  stirShowMin: 0.75,
} as const;

/** 人的事件。asleep 是传感条判定入睡的那一刻，不是人做的动作，放在一起排时间 */
export type PersonKind = 'raise' | 'ready' | 'asleep' | 'leave' | 'return' | 'stir' | 'key';
export interface PersonEvent {
  at: number;
  kind: PersonKind;
}

/** 起床时间、唤醒开始和时间轴终点（时间轴上的分钟数） */
export function nightSpan(s: BedSettings): { wake: number; getUp: number; end: number } {
  const g = absOf(s.getUp);
  return { wake: g - s.lead, getUp: g, end: g + Math.max(s.limit, 5) + 8 };
}

/**
 * 举例的那个人：睡前与起夜照 NIGHT 十格的钟点，早上照 WAKE（起床时间前 4 分钟体动，过 3 分钟按推迟键，推迟结束后 3 分钟离床）。
 * 起床时间与推迟时间改了，早上三件事跟着挪。
 */
export function examplePerson(s: BedSettings): PersonEvent[] {
  const g = absOf(s.getUp);
  const up = frame('up');
  const end = snoozeEnd(WAKE.keyAt, s.limit);
  const after = WAKE.leaveAt - snoozeEnd(WAKE.keyAt, WAKE.limit);
  const leave = (end > WAKE.keyAt ? end : WAKE.keyAt) + after;
  return [
    { at: frame('sit'), kind: 'raise' },
    { at: frame('ready'), kind: 'ready' },
    { at: frame('asleep'), kind: 'asleep' },
    { at: up, kind: 'leave' },
    { at: up + SHOW.tripMin, kind: 'return' },
    { at: g + WAKE.stirAt, kind: 'stir' },
    { at: g + WAKE.keyAt, kind: 'key' },
    { at: g + leave, kind: 'leave' },
  ];
}

/** 开灯后的分钟数 → lux：WAKE.ramp 四个点之间直线相连，到头保持最后一个点 */
export function rampLux(min: number): number {
  const r = WAKE.ramp;
  if (min <= r[0].min) return r[0].lux;
  for (let i = 1; i < r.length; i++) {
    if (min <= r[i].min) {
      const u = (min - r[i - 1].min) / (r[i].min - r[i - 1].min);
      return r[i - 1].lux + (r[i].lux - r[i - 1].lux) * u;
    }
  }
  return r[r.length - 1].lux;
}
const LUX_TOP = WAKE.ramp[WAKE.ramp.length - 1].lux;
/** lux → 画面上的亮度（0–1）。按对数取：1 lux 已经看得出，直线取的话前二十分钟画面上是黑的 */
export const luxLevel = (lux: number): number => Math.min(1, Math.log10(1 + Math.max(0, lux)) / Math.log10(1 + LUX_TOP));

export type LogWhat = WakeAct | 'backUp' | 'lampDim' | 'backFlat' | 'lampOff' | 'floorOn' | 'floorOff' | 'stop' | 'end';
export type LogWhy = 'key' | 'ready' | 'asleep' | 'leave' | 'return' | 'lead' | 'stir' | 'getUp' | 'notAwake' | 'snoozeKey' | 'snoozeEnd';
/** 记录里的一条：几点、床做了什么、因为什么 */
export interface LogEntry {
  at: number;
  what: LogWhat[];
  why: LogWhy;
  /** 这一刻按减半做的几样 */
  half?: LogWhat[];
}

export type NightPhase = 'evening' | 'asleep' | 'trip' | 'pre' | 'stir' | 'at' | 'snooze' | 'again' | 'done' | 'skipped' | 'off';
export interface NightState {
  phase: NightPhase;
  pose: MovePose;
  mech: MoveMech;
  /** 正在做一遍床体动作：做到 wake-move SEQ 的第几步；没在做是 null */
  moveStage: number | null;
  /** 背板正在按键升降（睡前） */
  shifting: boolean;
  /** 床头灯。level 只用来画（0–1），lux 只在唤醒的渐亮里有数 */
  lamp: { level: number; lux: number | null; mode: 'off' | 'evening' | 'dim' | 'dawn' };
  /** 起夜灯 */
  floor: boolean;
  haptic: 'off' | 'weak' | 'strong';
  /** 弱振动是间隔的：这一刻是不是正在振 */
  pulse: boolean;
  sound: 'off' | 'melody' | 'tone';
  sensor: 'in' | 'stir' | 'out';
  inBed: boolean;
  /** 人此刻能给的反应 */
  can: { stir: boolean; key: boolean; leave: boolean; back: boolean };
  /** 早上的几个时刻（时间轴上的分钟数），还没发生的是 null */
  wake: { start: number; getUp: number; stirAt: number | null; keyAt: number | null; snoozeTo: number | null; endAt: number | null };
  /** 这种组合的四个时刻各做什么（与 App「唤醒顺序」同一份） */
  stages: WakeStages;
  /** 到这一刻为止的记录 */
  log: LogEntry[];
  /** 起床用时（分钟）：从检测到体动（旋律、床体动作开始的那一刻）到离床，没有检测到体动就从起床时间算；还没离床是 null。界面稿「记录」一屏的算法 */
  riseMin: number | null;
}

const HALF_OF: Partial<Record<LogWhat, LevelKey>> = { ramp: 'light', weak: 'vibe', strong: 'vibe', melody: 'sound', tone: 'sound', move: 'move', floorOn: 'floor' };
const FLAT: MovePose = { knee: 0, back: 0, tip: 0 };
const REST: MoveMech = { lever: 0, pin: 0, act: '' };
const mix = (a: MovePose, b: MovePose, u: number): MovePose => ({
  knee: a.knee + (b.knee - a.knee) * u,
  back: a.back + (b.back - a.back) * u,
  tip: a.tip + (b.tip - a.tip) * u,
});

/**
 * 第 t 分钟床的状态。只看 t 以前的人的事件：名单里排在后面的（举例的那个人还没做的）不影响现在。
 */
export function nightAt(s: BedSettings, person: readonly PersonEvent[], t: number): NightState {
  const g = absOf(s.getUp);
  const w = g - s.lead;
  const stages = stagesOf(onList(s.on));
  const ev = person.filter((e) => e.at <= t).sort((a, b) => a.at - b.at);
  const log: LogEntry[] = [];

  // ── 人在不在床上；唤醒开始前的离床是起夜，开始后的第一次离床是唤醒结束
  // 唤醒开始那一刻人不在床上（起夜没回来）：这一次不唤醒
  let outAtWake = false;
  if (t >= w) {
    for (const e of ev) {
      if (e.at >= w) break;
      if (e.kind === 'leave') outAtWake = true;
      else if (e.kind === 'return') outAtWake = false;
    }
  }
  let out = false;
  let endAt: number | null = null;
  let tripOn = false;
  for (const e of ev) {
    if (e.kind === 'leave' && !out) {
      out = true;
      if (e.at >= w) {
        if (!outAtWake && endAt === null) endAt = e.at;
      } else {
        tripOn = true;
        if (s.nightLight) log.push({ at: e.at, what: ['floorOn'], why: 'leave' });
      }
    } else if (e.kind === 'return' && out) {
      out = false;
      if (tripOn && e.at < w) {
        tripOn = false;
        if (s.nightLight) log.push({ at: e.at, what: ['floorOff'], why: 'return' });
      }
    }
  }
  const skipped = t >= w && outAtWake;
  const off = s.off && t >= w && !skipped;
  const started = t >= w && !skipped && !off;
  const alive = (x: number): boolean => endAt === null || x < endAt;
  const ended = endAt !== null;

  // ── 睡前：背板按键升降，灯光变暗、关闭
  let seg = { from: FLAT, to: FLAT, at: -1e9, dur: 1 };
  const segAt = (x: number): MovePose => mix(seg.from, seg.to, ease(Math.max(0, Math.min(1, (x - seg.at) / seg.dur))));
  let lampMode: 'evening' | 'dim' | 'off' = 'evening';
  let dimAt = 0;
  let asleepAt: number | null = null;
  for (const e of ev) {
    if (e.at >= w) break;
    if (asleepAt !== null) continue;
    if (e.kind === 'raise') {
      seg = { from: segAt(e.at), to: SHOW.sit, at: e.at, dur: SHOW.raiseS / 60 };
      log.push({ at: e.at, what: ['backUp'], why: 'key' });
    } else if (e.kind === 'ready') {
      seg = { from: segAt(e.at), to: FLAT, at: e.at, dur: SHOW.lowerS / 60 };
      if (lampMode === 'evening') {
        lampMode = 'dim';
        dimAt = e.at;
      }
      log.push({ at: e.at, what: ['lampDim', 'backFlat'], why: 'ready' });
    } else if (e.kind === 'asleep') {
      asleepAt = e.at;
      lampMode = 'off';
      log.push({ at: e.at, what: ['lampOff'], why: 'asleep' });
    }
  }
  const shifting = t < seg.at + seg.dur;

  // ── 早上的四个时刻
  let stirAt: number | null = null;
  let stirSeen = false;
  let keyAt: number | null = null;
  let snoozeTo: number | null = null;
  let atAt: number | null = null;
  let againAt: number | null = null;
  if (started) {
    if (stages.pre.length) log.push({ at: w, what: [...stages.pre], why: 'lead' });
    const stir = ev.find((e) => e.kind === 'stir' && e.at >= w && e.at < g && alive(e.at));
    if (stir) {
      stirAt = stir.at;
      stirSeen = true;
    } else if (t >= g && alive(g)) stirAt = g;
    if (stirAt !== null) {
      if (stages.stir.length) log.push({ at: stirAt, what: [...stages.stir], why: stirSeen ? 'stir' : 'getUp' });
      const from = stirAt;
      const key = ev.find((e) => e.kind === 'key' && e.at >= from && alive(e.at) && g + snoozeEnd(e.at - g, s.limit) > e.at);
      if (key) {
        keyAt = key.at;
        snoozeTo = g + snoozeEnd(key.at - g, s.limit);
      }
    }
    if (t >= g && alive(g) && !(keyAt !== null && keyAt <= g)) {
      atAt = g;
      log.push({ at: g, what: [...stages.at], why: 'notAwake' });
    }
    if (keyAt !== null) log.push({ at: keyAt, what: ['stop'], why: 'snoozeKey' });
    if (snoozeTo !== null && t >= snoozeTo && alive(snoozeTo)) {
      againAt = snoozeTo;
      log.push({ at: snoozeTo, what: [...stages.again], why: 'snoozeEnd' });
    }
    if (endAt !== null) log.push({ at: endAt, what: ['end'], why: 'leave' });
  }
  const snoozing = keyAt !== null && againAt === null && !ended;

  // ── 床体动作：与旋律同时做一次，推迟结束时再做一次；开始了就做完
  const starts: number[] = [];
  if (stirAt !== null && stages.stir.includes('move')) starts.push(stirAt);
  if (againAt !== null && stages.again.includes('move')) starts.push(againAt);
  let pose = segAt(t);
  let mech = REST;
  let moveStage: number | null = null;
  for (const a of starts) {
    const sec = (t - a) * 60;
    if (sec >= 0 && sec < SEQ_T) {
      const at = poseAt(sec);
      pose = s.half.move ? mix(FLAT, at.pose, 0.5) : at.pose;
      mech = mechAt(at.stage, at.u);
      moveStage = at.stage;
    }
  }

  // ── 床头灯
  let lamp: NightState['lamp'];
  if (started && stages.pre.includes('ramp')) {
    const lux = rampLux((((endAt ?? t) - w) * LEAD) / s.lead) * (s.half.light ? 0.5 : 1);
    lamp = { level: luxLevel(lux), lux, mode: 'dawn' };
  } else if (lampMode === 'evening') lamp = { level: SHOW.evening, lux: null, mode: 'evening' };
  else if (lampMode === 'dim') {
    const u = Math.max(0, 1 - (t - dimAt) / SHOW.dimMin);
    lamp = u > 0 ? { level: SHOW.evening * u, lux: null, mode: 'dim' } : { level: 0, lux: null, mode: 'off' };
  } else lamp = { level: 0, lux: null, mode: 'off' };

  // ── 振动、声音
  let haptic: NightState['haptic'] = 'off';
  let pulse = false;
  let sound: NightState['sound'] = 'off';
  if (started && !ended && !snoozing) {
    const now = againAt !== null ? stages.again : atAt !== null ? stages.at : null;
    if (now?.includes('strong')) {
      haptic = 'strong';
      pulse = true;
    } else if (now === null && stages.pre.includes('weak')) {
      haptic = 'weak';
      pulse = (t - w) % WAKE.pulseEvery < SHOW.pulseMin;
    }
    if (now?.includes('tone')) sound = 'tone';
    else if (now === null && stirAt !== null && stages.stir.includes('melody')) sound = 'melody';
  }

  const floor = s.nightLight && tripOn && t < w;
  const stirNow = ev.some((e) => e.kind === 'stir' && e.at >= w && e.at < g && t - e.at < SHOW.stirShowMin);
  const phase: NightPhase = skipped
    ? 'skipped'
    : off
    ? 'off'
    : !started
      ? out
        ? 'trip'
        : asleepAt === null
          ? 'evening'
          : 'asleep'
      : ended
        ? 'done'
        : againAt !== null
          ? 'again'
          : snoozing
            ? 'snooze'
            : atAt !== null
              ? 'at'
              : stirAt !== null
                ? 'stir'
                : 'pre';

  log.sort((a, b) => a.at - b.at);
  for (const e of log) {
    const half = e.what.filter((x) => (HALF_OF[x] ? s.half[HALF_OF[x]] : false));
    if (half.length) e.half = half;
  }
  return {
    phase,
    pose,
    mech,
    moveStage,
    shifting,
    lamp,
    floor,
    haptic,
    pulse,
    sound,
    sensor: out ? 'out' : stirNow ? 'stir' : 'in',
    inBed: !out,
    can: {
      stir: started && !ended && !out && stirAt === null && t < g,
      key: started && !ended && !out && stirAt !== null && keyAt === null && g + snoozeEnd(t - g, s.limit) > t,
      leave: !out && !skipped,
      back: out && t < w,
    },
    wake: { start: w, getUp: g, stirAt, keyAt, snoozeTo, endAt },
    stages,
    log,
    riseMin: started && endAt !== null ? Math.max(0, Math.round(endAt - (stirAt ?? g))) : null,
  };
}

/** 这一刻床上没有东西在变（播放时可以跳过去） */
export const isQuiet = (st: NightState): boolean =>
  (st.phase === 'evening' || st.phase === 'asleep' || st.phase === 'done' || st.phase === 'skipped' || st.phase === 'off') &&
  !st.shifting &&
  st.moveStage === null &&
  st.lamp.mode !== 'dim';

/** 整晚会发生的事的时刻（举例的那个人照做的话），给时间轴画刻度、找下一件事用 */
export function nightMoments(s: BedSettings, person: readonly PersonEvent[]): LogEntry[] {
  return nightAt(s, person, nightSpan(s).end).log;
}

/** 设备检测：App 里按一下「测试」，床立刻演示这一项 */
export type TestKind = 'lamp' | 'vibe' | 'sound' | 'move' | 'floor';
export const TEST_SECONDS: Record<TestKind, number> = { lamp: 4, vibe: 3, sound: 3, move: SEQ_T, floor: 3 };
/** 测试进行到第 sec 秒时床的状态：在 base（此刻本来的状态）上只换被测的那一项 */
export function testAt(kind: TestKind, sec: number, base: NightState): NightState {
  const u = Math.max(0, Math.min(1, sec / TEST_SECONDS[kind]));
  switch (kind) {
    case 'lamp': {
      const level = Math.max(base.lamp.level, ease(1 - Math.abs(2 * u - 1)));
      return { ...base, lamp: { level, lux: null, mode: 'dawn' } };
    }
    case 'vibe':
      return { ...base, haptic: u < 0.5 ? 'weak' : 'strong', pulse: true };
    case 'sound':
      return { ...base, sound: u < 0.5 ? 'melody' : 'tone' };
    case 'floor':
      return { ...base, floor: true };
    case 'move': {
      const at = poseAt(Math.min(sec, SEQ_T - 1e-6));
      return { ...base, pose: at.pose, mech: mechAt(at.stage, at.u), moveStage: at.stage };
    }
  }
}
