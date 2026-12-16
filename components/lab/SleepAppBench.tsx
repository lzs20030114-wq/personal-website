'use client';

import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { DEFAULT_APP, LAST_NIGHT, NO_LOG, bedFor, isRest, logOf, spend, type AppSettings, type NightLog } from '../../src/lib/sleep/app-plan';
import {
  DEFAULT_SETTINGS, SHOW, TEST_SECONDS, clockOf, examplePerson, isQuiet, nightAt, nightMoments, nightSpan, testAt,
  type BedSettings, type LevelKey, type LogEntry, type NightPhase, type NightState, type PersonEvent, type PersonKind, type TestKind,
} from '../../src/lib/sleep/night-sim';
import { SEQ } from '../../src/lib/sleep/wake-move';
import { BED_VIEWS, BackrestBench, type BedDrive, type BedViewKey } from './BackrestBench';
import { LabFold, LabPause, LabViewDock } from './LabCtl';
import { LabControlLabel } from './LabControlLabel';
import { useBenchLang } from './LabLanguage';
import { SleepAppPhone, type PhoneNow } from './SleepAppPhone';
import { phoneBusy } from './phone/motion';
import { SIM_COPY } from './sleepAppCopy';
import { useBenchLoop } from './useBenchLoop';
// 界面稿用的 Inter：自托管，只有打开这台台架时才载入（字体名 Inter Variable）
import '@fontsource-variable/inter/wght.css';
import './sleep-app.css';

/**
 * Lab 3-2 · App 模拟器（2026-12-15，作者「在网页里加一个 lab 作为 app 的模拟器，一边是 app 页面，一边是一个窗口能看到 3d 的床的模型，
 * 我在 app 这里进行操作，如果有床需要进行工作和产生变化的操作，床那边就同步启动」）。
 *
 * 三样东西：
 *   左  手机屏（SleepAppPhone）：界面精细稿，结构和尺寸与出稿脚本逐行对应，改的是 App 里的设定；
 *   右  床：Lab 3-1 那台立体模型原样复用（BackrestBench 的 drive 入口），多画床头灯和起夜灯；下面是六样硬件此刻的读数；
 *   下  这一晚的时间和人的三种反应。
 *
 * 为什么要有时间：按规划稿第 2 节的分工，App 里只有「设备检测」会让床立刻动，其余改的是规则，床到点才执行。
 * 所以 App 里改完，要让时间走到那一刻才看得到床做了什么。时间默认自己走（一秒走一分钟，没有东西在变的几段跳过去），
 * 人照举例的时刻反应；也可以自己按「体动」「推迟键」「离床」。
 *
 * 床怎么执行全在 src/lib/sleep/night-sim.ts（纯函数，同一组输入算出同一个结果，所以时间可以往回拖），
 * App 里的设定怎么变成某一晚用的那一份在 src/lib/sleep/app-plan.ts。这里只管：
 *   ① 时间怎么走，一晚走完到下一天（第 0 晚是 12 月 14 日周一）；
 *   ② 唤醒开始之前 App 里改的随时同步到床上，开始以后这一次不再变；只管一次的几项（仅下次唤醒、取消下次唤醒）这时用掉，
 *      时间拖回到开始之前再还回来；
 *   ③ 人离床以后把这一晚的记录交给 App（在这之前「昨晚」放的是界面稿举例的那一晚）。
 *
 * 示意：项目三是概念设计，没有原型。这台演的是规则，不是实测；体动、按键、离床的时刻是举例。
 */

const SPEEDS = [1, 10, 60] as const;
/** 床体动作和背板升降时最多走多快（倍），看得清动作 */
const MOVE_SPEED = 6;
/** 走到头以后停几秒再从头来 */
const END_HOLD_S = 4;
/** 时间条上三段的分界（占宽）：睡前 | 夜里 | 早上。早上那四十几分钟事情最多，放得最开 */
const ZONE = [0.24, 0.36] as const;
/** 睡前那一段到几分钟为止（0:20，举例的那个人 0:12 睡着） */
const EVENING_END = 80;

type Span = ReturnType<typeof nightSpan>;
const cut = (span: Span): [number, number, number] => [EVENING_END, span.wake - 4, span.end];
const toPos = (t: number, span: Span): number => {
  const [e, w, end] = cut(span);
  if (t <= e) return (Math.max(0, t) / e) * ZONE[0];
  if (t <= w) return ZONE[0] + ((t - e) / (w - e)) * (ZONE[1] - ZONE[0]);
  return ZONE[1] + (Math.min(1, (t - w) / (end - w))) * (1 - ZONE[1]);
};
const toTime = (u: number, span: Span): number => {
  const [e, w, end] = cut(span);
  if (u <= ZONE[0]) return (u / ZONE[0]) * e;
  if (u <= ZONE[1]) return e + ((u - ZONE[0]) / (ZONE[1] - ZONE[0])) * (w - e);
  return w + ((u - ZONE[1]) / (1 - ZONE[1])) * (end - w);
};

type Snap = {
  key: string;
  clock: string;
  pos: number;
  phase: NightPhase;
  lamp: { mode: NightState['lamp']['mode']; lux: number | null };
  haptic: NightState['haptic'];
  pulse: boolean;
  sound: NightState['sound'];
  floor: boolean;
  sensor: NightState['sensor'];
  moveStage: number | null;
  shifting: boolean;
  pose: [number, number, number];
  can: NightState['can'];
  /** 手机屏上的日子 */
  day: number;
  wakeDay: number;
  running: boolean;
  test: TestKind | null;
};
function snapOf(st: NightState, t: number, span: Span, night: number, test: TestKind | null): Snap {
  // 过了零点是第二天；唤醒已经开始、人还没离床时屏上说的仍是这一次，过去以后说下一次
  const day = t < 60 ? night : night + 1;
  const running = st.phase !== 'done' && st.phase !== 'skipped' && st.phase !== 'off' && t >= span.wake;
  const wakeDay = t < span.wake || running ? night + 1 : night + 2;
  const pose: [number, number, number] = [Math.round(st.pose.knee), Math.round(st.pose.back), Math.round(st.pose.tip)];
  const lux = st.lamp.lux === null ? null : Math.round(st.lamp.lux);
  const pos = toPos(t, span);
  const clock = clockOf(t);
  const can = st.can;
  const key = [
    clock, Math.round(pos * 500), st.phase, st.lamp.mode, lux ?? '', st.haptic, st.pulse ? 1 : 0, st.sound, st.floor ? 1 : 0, st.sensor,
    st.moveStage ?? '', st.shifting ? 1 : 0, pose.join(','), can.stir ? 1 : 0, can.key ? 1 : 0, can.leave ? 1 : 0, can.back ? 1 : 0, day, wakeDay, running ? 1 : 0, test ?? '',
  ].join('|');
  return {
    key, clock, pos, phase: st.phase, lamp: { mode: st.lamp.mode, lux }, haptic: st.haptic, pulse: st.pulse, sound: st.sound, floor: st.floor,
    sensor: st.sensor, moveStage: st.moveStage, shifting: st.shifting, pose, can, day, wakeDay, running, test,
  };
}

/** 「次日」两个按钮跳到哪一晚：周一的晚上（次日周二）、周五的晚上（次日周六） */
const NIGHTS = { work: 0, rest: 4 } as const;

const PERSON_WHY = new Set<LogEntry['why']>(['key', 'ready', 'asleep', 'leave', 'return', 'stir', 'snoozeKey']);
const Phone = memo(SleepAppPhone);

export function SleepAppBench({
  active = true,
  controls = true,
  onLight = false,
  lang: explicitLang,
}: {
  active?: boolean;
  controls?: boolean;
  onLight?: boolean;
  lang?: 'en' | 'zh';
}) {
  const lang = useBenchLang(explicitLang);
  const C = SIM_COPY[lang];
  const rootRef = useRef<HTMLDivElement | null>(null);

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<number>(60);
  const [skip, setSkip] = useState(true);
  const [view, setView] = useState<BedViewKey>('axon');
  const [tested, setTested] = useState<ReadonlySet<TestKind>>(() => new Set<TestKind>());
  const [appLog, setAppLog] = useState<NightLog>(LAST_NIGHT);
  const [dark, setDark] = useState(false);
  const [setupN, setSetupN] = useState(0);
  const [plan, setPlan] = useState(() => ({ bed: DEFAULT_SETTINGS, person: examplePerson(DEFAULT_SETTINGS) }));
  const [snap, setSnap] = useState<Snap>(() =>
    snapOf(nightAt(DEFAULT_SETTINGS, examplePerson(DEFAULT_SETTINGS), 0), 0, nightSpan(DEFAULT_SETTINGS), 0, null));

  // 交给循环的当前设定（循环只建一次，按 ref 现读）
  const live = useRef({ settings, paused, speed, skip });
  live.current = { settings, paused, speed, skip };
  const sim = useRef<{
    t: number;
    /** 第几晚 */
    night: number;
    /** 床上存的那一份设定，和它是照 App 的哪一份、哪一晚合成的 */
    bed: BedSettings;
    bedOf: [AppSettings, number];
    /** 只管一次的几项用掉之前、之后的 App 设定：时间拖回去时还原 */
    spent: { before: AppSettings; after: AppSettings } | null;
    /** 人照举例反应，还是由台架上的按钮给 */
    mode: 'example' | 'manual';
    manual: PersonEvent[];
    example: PersonEvent[];
    exampleFor: BedSettings | null;
    moments: number[];
    momentsFor: [BedSettings, PersonEvent[]] | null;
    test: { kind: TestKind; sec: number } | null;
    hold: number;
    /** 已经把哪一次离床的记录交给 App 了 */
    handed: string;
    drag: boolean;
    lamp: number;
    floor: number;
    key: string;
    planFor: [BedSettings, PersonEvent[]] | null;
  } | null>(null);
  sim.current ??= {
    t: 0, night: 0, bed: DEFAULT_SETTINGS, bedOf: [DEFAULT_APP, 0], spent: null, mode: 'example', manual: [], example: [], exampleFor: null, moments: [], momentsFor: null,
    test: null, hold: 0, handed: '', drag: false, lamp: SHOW.evening, floor: 0, key: snap.key, planFor: null,
  };
  const drive = useRef<BedDrive>({ pose: { knee: 0, back: 0, tip: 0 }, mech: { lever: 0, pin: 0, act: '' }, side: 1, lamp: SHOW.evening, floor: 0, inBed: true });

  const personOf = (): PersonEvent[] => {
    const m = sim.current!;
    if (m.mode === 'manual') return m.manual;
    if (m.exampleFor !== m.bed) {
      m.example = examplePerson(m.bed);
      m.exampleFor = m.bed;
    }
    return m.example;
  };
  /** t 以后的下一件事在第几分钟：床的记录里的时刻和人的事件合在一起找 */
  const nextAfter = (t: number): number | null => {
    const m = sim.current!;
    const person = personOf();
    if (!m.momentsFor || m.momentsFor[0] !== m.bed || m.momentsFor[1] !== person) {
      m.moments = [...new Set([...nightMoments(m.bed, person).map((e) => e.at), ...person.map((e) => e.at)])].sort((a, b) => a - b);
      m.momentsFor = [m.bed, person];
    }
    return m.moments.find((x) => x > t) ?? null;
  };
  /** 从 23:00 起走第 night 晚。只管一次的几项用掉了就不再回来 */
  const restart = (night = sim.current!.night): void => {
    const m = sim.current!;
    m.night = night;
    m.spent = null;
    m.t = 0;
    m.mode = 'example';
    m.manual = [];
    m.hold = 0;
    m.handed = '';
    m.test = null;
    m.bed = bedFor(live.current.settings, night);
    m.bedOf = [live.current.settings, night];
  };
  const writeApp = (next: AppSettings): void => {
    live.current.settings = next;
    setSettings(next);
  };

  const step = (dt: number): void => {
    const m = sim.current!;
    const L = live.current;
    // 床还没开始唤醒：App 里改的随时同步到床上；开始以后这一次不再变，只管一次的几项用掉
    const before = m.t < nightSpan(m.bed).wake;
    if (before && m.spent) {
      if (L.settings === m.spent.after) writeApp(m.spent.before);
      m.spent = null;
    }
    if (before && (m.bedOf[0] !== live.current.settings || m.bedOf[1] !== m.night)) {
      m.bed = bedFor(live.current.settings, m.night);
      m.bedOf = [live.current.settings, m.night];
    }
    if (m.test) {
      // 背板与腿板那一项和早上的床体动作一样放快着演，其余几项按原样的秒数
      m.test.sec += dt * (m.test.kind === 'move' ? Math.min(L.speed, MOVE_SPEED) : 1);
      if (m.test.sec >= TEST_SECONDS[m.test.kind]) {
        const k = m.test.kind;
        m.test = null;
        setTested((prev) => (prev.has(k) ? prev : new Set(prev).add(k)));
      }
    } else if (!L.paused && !m.drag) {
      const span = nightSpan(m.bed);
      if (m.t >= span.end) {
        m.hold += dt;
        if (m.hold >= END_HOLD_S) restart(m.night + 1);
      } else {
        const now = nightAt(m.bed, personOf(), m.t);
        const moving = now.moveStage !== null || now.shifting;
        m.t = Math.min(span.end, m.t + (dt * (moving ? Math.min(L.speed, MOVE_SPEED) : L.speed)) / 60);
        // 跳过空档：要看走到的这一刻（不是走之前那一刻）床上还有没有东西在变，否则刚发生的事会被一起跳过去
        if (L.skip && isQuiet(nightAt(m.bed, personOf(), m.t))) {
          const next = nextAfter(m.t);
          const to = next === null ? span.end : next - 1;
          if (to - m.t > 1) m.t = to;
        }
      }
    }
    const person = personOf();
    const span = nightSpan(m.bed);
    const base = nightAt(m.bed, person, m.t);
    const st = m.test ? testAt(m.test.kind, m.test.sec, base) : base;
    const k = 1 - Math.exp(-dt / 0.3);
    m.lamp += (st.lamp.level - m.lamp) * k;
    m.floor += ((st.floor ? 1 : 0) - m.floor) * k;
    drive.current = { pose: st.pose, mech: st.mech, side: m.test ? L.settings.side : m.bed.side, lamp: m.lamp, floor: m.floor * (!m.test && m.bed.half.floor ? 0.5 : 1), inBed: st.inBed, calm: phoneBusy() };
    if (m.t >= span.wake && !m.spent) {
      const now = live.current.settings;
      m.spent = { before: now, after: spend(now) };
      if (m.spent.after !== now) writeApp(m.spent.after);
    }
    // 离床以后，床把这一晚的记录交给 App（唤醒取消了的那一晚也交，没有起床用时）
    const hand = `${m.night}|${base.wake.endAt}`;
    if (base.wake.endAt !== null && hand !== m.handed) {
      m.handed = hand;
      setAppLog(logOf(base, person, m.t));
    }
    if (!m.planFor || m.planFor[0] !== m.bed || m.planFor[1] !== person) {
      m.planFor = [m.bed, person];
      setPlan({ bed: m.bed, person });
    }
    const s = snapOf(m.test ? { ...st, phase: base.phase } : st, m.t, span, m.night, m.test?.kind ?? null);
    if (s.key !== m.key) {
      m.key = s.key;
      setSnap(s);
    }
  };
  const stepRef = useRef(step);
  stepRef.current = step;
  useBenchLoop(rootRef, (dt) => stepRef.current(dt), [], active);

  /** 人给一个反应：从这一刻起，后面的反应都由这里给 */
  const give = (kind: PersonKind): void => {
    const m = sim.current!;
    m.manual = [...personOf().filter((e) => e.at <= m.t), { at: m.t, kind }];
    m.mode = 'manual';
  };
  const jump = (): void => {
    const m = sim.current!;
    const next = nextAfter(m.t + 0.03);
    m.t = next === null ? nightSpan(m.bed).end : next + 0.02;
    m.hold = 0;
  };
  const onWipe = useCallback(() => setAppLog(NO_LOG), []);
  const onTest = useCallback((kind: TestKind) => {
    sim.current!.test = { kind, sec: 0 };
  }, []);
  const onStopTest = useCallback(() => {
    sim.current!.test = null;
  }, []);

  const span = nightSpan(plan.bed);
  const { day, wakeDay, running } = snap;
  const { getUp, lead, limit } = plan.bed;
  const now = useMemo<PhoneNow>(() => ({ day, wakeDay, running: running ? { getUp, lead, limit } : null }), [day, wakeDay, running, getUp, lead, limit]);
  const restNext = isRest(sim.current.night + 1);
  const ticks = useMemo(() => {
    const seen = new Set<number>();
    const out: { pos: number; who: 'person' | 'bed' }[] = [];
    for (const e of nightMoments(plan.bed, plan.person)) {
      const p = Math.round(toPos(e.at, nightSpan(plan.bed)) * 1000);
      if (seen.has(p)) continue;
      seen.add(p);
      out.push({ pos: p / 10, who: PERSON_WHY.has(e.why) ? 'person' : 'bed' });
    }
    return out;
  }, [plan]);

  const O = C.out;
  const lampText = snap.lamp.mode === 'off' ? O.off : snap.lamp.mode === 'dim' ? O.dim : snap.lamp.lux !== null ? `${snap.lamp.lux} lux` : O.on;
  const raised = snap.pose[0] > 0 || snap.pose[1] > 0 || snap.pose[2] > 0;
  /** 照减半做的那几样在读数后面写明；设备检测一律按正常幅度 */
  const halfOf = (key: LevelKey) => (!snap.test && plan.bed.half[key] ? ` · ${O.half}` : '');
  // 步序里写的角度是正常幅度的
  const stepText = (i: number) => (halfOf('move') ? SEQ[i][lang].replace(/(\d+)°/, (_, n: string) => `${Number(n) / 2}°`) : SEQ[i][lang]);
  const bedText = snap.moveStage !== null ? stepText(snap.moveStage) : snap.shifting ? O.shifting : raised ? `${O.back} ${snap.pose[1]}° · ${O.legs} ${snap.pose[0]}°` : O.flat;
  const rows: { k: string; v: string; on: boolean; beat?: boolean }[] = [
    { k: O.lamp, v: lampText, on: snap.lamp.mode !== 'off' },
    { k: O.haptic, v: snap.haptic === 'off' ? O.off : `${snap.haptic === 'weak' ? O.weak : O.strong}${halfOf('vibe')}`, on: snap.haptic !== 'off', beat: snap.pulse },
    { k: O.sound, v: snap.sound === 'off' ? O.off : `${snap.sound === 'melody' ? O.melody : O.tone}${halfOf('sound')}`, on: snap.sound !== 'off', beat: snap.sound !== 'off' },
    { k: O.bed, v: bedText, on: snap.moveStage !== null || snap.shifting || raised },
    { k: O.floor, v: snap.floor ? `${O.on}${halfOf('floor')}` : O.off, on: snap.floor },
    { k: O.sensor, v: snap.sensor === 'in' ? O.inBed : snap.sensor === 'stir' ? O.stir : O.out, on: snap.sensor !== 'in' },
  ];
  const pct = (u: number) => `${(u * 100).toFixed(2)}%`;

  return (
    <div ref={rootRef} className={`lab-wrap sa-wrap${onLight ? ' on-light' : ''}${controls ? '' : ' sa-wrap--preview'}`}>
      <div className="lab-fig sa-fig" role="group" aria-label={C.aria}>
        <Phone lang={lang} dark={dark} app={settings} onApp={setSettings} now={now} log={appLog} onWipe={onWipe} test={snap.test} tested={tested} onTest={onTest} onStopTest={onStopTest} setup={setupN} />
        <div className="sa-bed">
          <div className="sa-view">
            <BackrestBench bare drive={drive} view={view} active={active} lang={lang} />
            <div className="lab-hud tl">
              <div style={{ color: 'var(--slate)' }}>{C.kicker}</div>
              {/* 题栏的字一律转大写；中文题目里的「App」保持原样 */}
              <div style={lang === 'zh' ? { textTransform: 'none' } : undefined}>{C.title}</div>
              <div className="dim">{snap.test ? `${C.testing} · ${C.app.setup.check.items[snap.test][0]}` : C.phase[snap.phase]}</div>
            </div>
            <div className="lab-hud br">
              <div className="sa-clock">{snap.clock}</div>
            </div>
          </div>
          <div className="sa-out" role="list" aria-label={O.title}>
            {rows.map((r) => (
              <div key={r.k} role="listitem" className={`sa-out__row${r.on ? ' is-on' : ''}${r.on && r.beat ? ' is-beat' : ''}`}>
                <span>{r.k}</span>
                <b>{r.v}</b>
              </div>
            ))}
          </div>
          <div className="sa-time">
            <div className="sa-time__track" aria-hidden="true">
              <i className="sa-time__zone" style={{ left: 0, width: pct(ZONE[0]) }} />
              <i className="sa-time__zone" style={{ left: pct(ZONE[0]), width: pct(ZONE[1] - ZONE[0]) }} />
              <i className="sa-time__zone" style={{ left: pct(ZONE[1]), right: 0 }} />
              <i className="sa-time__done" style={{ width: pct(snap.pos) }} />
              {ticks.map((tk) => (
                <i key={tk.pos} className="sa-time__tick" data-who={tk.who} style={{ left: `${tk.pos}%` }} />
              ))}
            </div>
            <div className="sa-time__names" aria-hidden="true">
              <span style={{ left: 0 }}>{C.time.zones[0]}</span>
              <span style={{ left: pct(ZONE[0]), paddingLeft: 4 }}>{C.time.zones[1]}</span>
              <span className="is-clock" style={{ left: pct(toPos(span.wake, span)) }}>{clockOf(span.wake)}</span>
              <span className="is-clock" style={{ left: pct(toPos(span.getUp, span)) }}>{clockOf(span.getUp)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1000}
              step={1}
              value={Math.round(snap.pos * 1000)}
              aria-label={C.time.aria}
              aria-valuetext={snap.clock}
              onPointerDown={() => { sim.current!.drag = true; }}
              onPointerUp={() => { sim.current!.drag = false; }}
              onPointerCancel={() => { sim.current!.drag = false; }}
              onBlur={() => { sim.current!.drag = false; }}
              onChange={(e) => {
                const m = sim.current!;
                m.t = toTime(Number(e.target.value) / 1000, nightSpan(m.bed));
                m.hold = 0;
              }}
            />
          </div>
        </div>
      </div>
      {controls ? (
        <div className="lab-ctl lab-ctl--tiered">
          <div className="lab-ctl__row lab-ctl__solve">
            <div className="grp">
              <LabControlLabel help={C.ctl.personHelp} lang={lang}>
                {C.ctl.person}
              </LabControlLabel>
              <button type="button" disabled={!snap.can.stir} onClick={() => give('stir')}>
                {C.ctl.stir}
              </button>
              <button type="button" disabled={!snap.can.key} onClick={() => give('key')}>
                {C.ctl.key}
              </button>
              {snap.can.back ? (
                <button type="button" onClick={() => give('return')}>
                  {C.ctl.backToBed}
                </button>
              ) : (
                <button type="button" disabled={!snap.can.leave} onClick={() => give('leave')}>
                  {C.ctl.leave}
                </button>
              )}
            </div>
            <div className="grp">
              <LabControlLabel help={C.ctl.appHelp} lang={lang}>
                {C.ctl.app}
              </LabControlLabel>
              <button
                type="button"
                onClick={() => {
                  sim.current!.test = null;
                  setTested(new Set<TestKind>());
                  setSetupN((n) => n + 1);
                }}
              >
                {C.ctl.setup}
              </button>
            </div>
            <div className="grp">
              <LabControlLabel help={C.ctl.dayHelp} lang={lang}>
                {C.ctl.day}
              </LabControlLabel>
              <span className="seg">
                {(['work', 'rest'] as const).map((d) => (
                  <button key={d} type="button" className={(d === 'rest') === restNext ? 'active' : undefined} onClick={() => restart(NIGHTS[d])}>
                    {C.ctl[d]}
                  </button>
                ))}
              </span>
            </div>
          </div>
          <div className="lab-ctl__row">
            <div className="grp lab-play">
              <LabPause lang={lang} paused={paused} onChange={setPaused} />
              <button type="button" onClick={() => { restart(); setPaused(false); }}>
                {C.ctl.restart}
              </button>
              <button type="button" onClick={jump}>
                {C.ctl.next}
              </button>
            </div>
            <div className="grp">
              <LabControlLabel help={C.ctl.speedHelp} lang={lang}>
                {C.ctl.speed}
              </LabControlLabel>
              <span className="seg">
                {SPEEDS.map((n) => (
                  <button key={n} type="button" className={n === speed ? 'active' : undefined} onClick={() => setSpeed(n)}>
                    {n === 1 ? C.ctl.real : `×${n}`}
                  </button>
                ))}
              </span>
            </div>
            <LabFold>
              <div className="grp">
                <label>
                  <input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} />
                  {C.ctl.skip}
                </label>
              </div>
              <div className="grp">
                <label>
                  <input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} />
                  {C.ctl.dark}
                </label>
              </div>
            </LabFold>
            <LabViewDock>
              <LabControlLabel help={C.ctl.viewHelp} lang={lang}>
                {C.ctl.view}
              </LabControlLabel>
              <span className="seg">
                {BED_VIEWS.map((v) => (
                  <button key={v.key} type="button" className={v.key === view ? 'active' : undefined} onClick={() => setView(v.key)}>
                    {lang === 'zh' ? v.zh : v.en}
                  </button>
                ))}
              </span>
            </LabViewDock>
          </div>
        </div>
      ) : null}
    </div>
  );
}
