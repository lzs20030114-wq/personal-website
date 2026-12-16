'use client';

import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { SPRING } from '../../src/lib/sleep/app-motion';
import { dayOf, nextOf, windowOn, withLimit, withNext, type AppSettings, type NightLog, type Scope } from '../../src/lib/sleep/app-plan';
import { APP_DARK, APP_FONT, APP_LIGHT, APP_SCREEN, type AppIcon, type AppTheme } from '../../src/lib/sleep/app-ui';
import { SNOOZE_CHOICES, absOf, clockOf, type LogEntry, type TestKind } from '../../src/lib/sleep/night-sim';
import { WAKE_ORDER, onList, stagesOf, type WakeKey } from '../../src/lib/sleep/wake-plan';
import { WINDOW, startOf, windowTo, type WakeWindow } from '../../src/lib/sleep/wake-window';
import { Ruler } from './phone/Ruler';
import { Swap } from './phone/Swap';
import { Wheel } from './phone/Wheel';
import { Slide } from './phone/motion';
import { PLAIN, Svg, kit, refuse } from './phone/screens';
import { usePhoneGestures } from './phone/usePhoneGestures';
import { useStack, type Stack } from './phone/useStack';
import { SIM_COPY, sayActs, type SimLang } from './sleepAppCopy';

/**
 * Lab 3-2 左边的手机屏 = 界面精细稿（项目三_App规划.md §10、§12，Claude Design 画布，出稿脚本 scripts/sleep-app/ui/build.mjs）。
 *
 * 各屏在这里拼，共用的件在 ./phone/screens.tsx，结构和每一个尺寸都照脚本里的同名函数写，按画板的原尺寸 390 × 844 排，
 * 再整体缩放放进台架。颜色、字体、图标与脚本共用一份（src/lib/sleep/app-ui.ts）。
 * 改界面稿时两处一起改，改完跑 `node scripts/sleep-app/ui/compare.mjs <输出目录>`：画板和这里各截一张逐像素比（MAPPING §96.5）。
 *
 * 怎么切换（项目三_App规划.md §13）：点进去从右边推进来，返回原路退回；改一项从屏底升起浮层；首次设置整屏盖上来。
 * 用的是同一种弹簧，随时能打断、能用手拖，数在 src/lib/sleep/app-motion.ts，接线在 ./phone/。
 *
 * 与画板不同的只有三类，都因为这里是能操作的：画板上写死的举例换成此刻的设定；内容比一屏长时能上下滑；
 * 稿里没有画、这里会走到的几个样子（唤醒已经开始、没有记录、没有起床用时的一晚）。
 * 稿里画了、这台还没有接到床上的：定时放平、入睡后放平、自动动作的总开关、记录四个开关（能拨，床不变），
 * 「纠错」「全部组合」「导出全部记录」三处（画出来，不能点）。
 */

/** 屏上的日子：此刻是哪一天，下次唤醒是哪一天（日子的数法见 app-plan.ts） */
export interface PhoneNow {
  day: number;
  /** 下次唤醒在哪一天的早上；唤醒正在进行时是这一次 */
  wakeDay: number;
  /** 唤醒已经开始、人还没离床：床正照着做的那三个数。App 里改的从后一次起算 */
  running: { getUp: number; lead: number; limit: number } | null;
}

type Route = 'home' | 'plan' | 'wake' | 'log' | 'set' | 'auto' | 'check' | 'data';
type Step = 1 | 2 | 3;
type SheetKind =
  | { kind: 'limit'; value: number; scope: Scope }
  | { kind: 'span'; which: 'next' | 'work' | 'rest'; value: WakeWindow; by: 'range' | 'getUp' }
  | { kind: 'side'; value: 1 | -1 }
  | { kind: 'wipe' };
type Sheet = SheetKind & { id: number };

const TEST_ORDER: TestKind[] = ['lamp', 'vibe', 'sound', 'move', 'floor'];
const GET_UP_N = (WINDOW.last - WINDOW.first) / WINDOW.step + 1;
/** 开场写的设定日期（界面稿：12 月 12 日） */
const SET_DAY = -2;
/** 画板里 Inter 从网上载入；站上用自托管的那一份，它的字体名是 Inter Variable */
const FONT = APP_FONT.replace("'Inter'", "'Inter', 'Inter Variable'");
const H = APP_SCREEN.h;
const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function SleepAppPhone({
  lang,
  dark = false,
  app: saved,
  onApp,
  now,
  log,
  onWipe,
  test,
  tested,
  onTest,
  onStopTest,
  setup = 0,
}: {
  lang: SimLang;
  /** 深色外观（稿里 04、05 画了深色，其余屏用同一套深色颜色） */
  dark?: boolean;
  app: AppSettings;
  onApp: (next: AppSettings) => void;
  now: PhoneNow;
  /** 床交回来的最近一晚的记录 */
  log: NightLog;
  /** 删除全部记录 */
  onWipe: () => void;
  /** 正在测试的那一项 */
  test: TestKind | null;
  tested: ReadonlySet<TestKind>;
  onTest: (k: TestKind) => void;
  onStopTest: () => void;
  /** 台架上每按一次「首次设置」加一：首次设置整屏盖上来 */
  setup?: number;
}) {
  const C = SIM_COPY[lang];
  const A = C.app;
  const t: AppTheme = dark ? APP_DARK : APP_LIGHT;
  const K = kit(t);
  const { gap, column, bigTitle, card, rows, row, goRow, value, toggle, segmented, stepRow } = K;
  const nav = useStack<Route>('home');
  const guide = useStack<Step>(1);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [closing, setClosing] = useState(false);
  /** 正在 04 的尺子上拖：手底下的那一段，松手才存 */
  const [live, setLive] = useState<WakeWindow | null>(null);
  const [cover, setCover] = useState<'open' | 'leaving' | null>(null);
  // 稿里画了、这台还没有接到床上的四个开关：只记在屏上
  const [ui, setUi] = useState({ flatAt: true, flatAsleep: true, auto: true, record: true });
  const [setDay, setSetDay] = useState(SET_DAY);
  /** 改过几次设定：「已同步」的勾每次重画一遍 */
  const [edits, setEdits] = useState(0);

  const boxRef = useRef<HTMLDivElement | null>(null);
  const appRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const dimRef = useRef<HTMLDivElement | null>(null);
  const coverRef = useRef<HTMLDivElement | null>(null);
  const slides = useRef<{ sheet: Slide; cover: Slide } | null>(null);
  slides.current ??= { sheet: new Slide(), cover: new Slide() };
  const S = slides.current;
  const sheetId = useRef(0);
  const back = useRef<Element | null>(null);

  // 按画板的原尺寸排，再按外框的大小整体缩放
  const [k, setK] = useState(0);
  const kRef = useRef(1);
  kRef.current = k || 1;
  const scaleOf = useCallback(() => kRef.current, []);
  useIso(() => {
    const el = boxRef.current;
    if (!el) return;
    const fit = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) setK(Math.min(w / APP_SCREEN.w, h / APP_SCREEN.h));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ───────────────────────── 浮层、首次设置的进出 ─────────────────────────
  const openSheet = (s: SheetKind) => {
    if (!sheet) back.current = document.activeElement;
    setClosing(false);
    setSheet({ ...s, id: ++sheetId.current });
  };
  const closeSheet = (v = 0) => {
    setClosing(true);
    S.sheet.to(1, SPRING.sheet, {
      v,
      eps: 1 / 400,
      done: () => {
        setSheet(null);
        setClosing(false);
        if (appRef.current?.contains(back.current)) (back.current as HTMLElement).focus({ preventScroll: true });
      },
    });
  };
  const openId = sheet?.id ?? 0;
  useIso(() => {
    const el = sheetRef.current;
    if (!openId || !el) {
      S.sheet.bind(() => []);
      S.sheet.set(1);
      return;
    }
    const h = el.offsetHeight + 8;
    S.sheet.bind((q) => [
      { el, css: { transform: q === 0 ? 'none' : `translate3d(0,${(q * h).toFixed(2)}px,0)` } },
      { el: dimRef.current, css: { opacity: (1 - Math.max(0, Math.min(1, q))).toFixed(4) } },
    ]);
    S.sheet.set(1);
    S.sheet.to(0, SPRING.sheet, { eps: 0.5 / h });
    el.focus({ preventScroll: true });
  }, [openId, S]);

  const [seenSetup, setSeenSetup] = useState(setup);
  if (setup !== seenSetup) {
    setSeenSetup(setup);
    setSheet(null);
    setClosing(false);
    setCover('open');
  }
  const guideReset = useRef(guide.reset);
  guideReset.current = guide.reset;
  useIso(() => {
    if (setup === 0) return;
    guideReset.current(1);
    S.cover.bind((q) => [{ el: coverRef.current, css: { transform: q === 0 ? 'none' : `translate3d(0,${(q * H).toFixed(2)}px,0)` } }]);
    S.cover.set(1);
    S.cover.to(0, SPRING.sheet, { eps: 0.5 / H });
  }, [setup, S]);
  const finishSetup = () => {
    nav.reset('home');
    setCover('leaving');
    S.cover.to(1, SPRING.sheet, { eps: 0.5 / H, done: () => setCover(null) });
  };

  // 换了一屏：键盘焦点跟到新的这一屏上（焦点本来不在手机屏里就不动）
  const topId = nav.entries[nav.entries.length - 1].id;
  const seenTop = useRef(topId);
  useEffect(() => {
    if (seenTop.current === topId) return;
    seenTop.current = topId;
    const a = document.activeElement;
    if (appRef.current?.contains(a)) appRef.current?.querySelector<HTMLElement>(`[data-scr="${topId}"]`)?.focus({ preventScroll: true });
  }, [topId]);

  // 换深浅色：这一下让所有颜色一起过渡
  const seenDark = useRef(dark);
  useIso(() => {
    if (seenDark.current === dark) return;
    seenDark.current = dark;
    const el = appRef.current;
    if (!el) return;
    el.classList.add('is-retheme');
    const id = setTimeout(() => el.classList.remove('is-retheme'), 380);
    return () => clearTimeout(id);
  }, [dark]);

  const front = (cover === 'open' ? guide : nav) as Stack<unknown>;
  const gestures = usePhoneGestures({ root: appRef, sheetEl: sheetRef, dimEl: dimRef, sheet: S.sheet, scale: scaleOf, stack: () => front, closeSheet });
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    if (sheet && !closing) closeSheet();
    else if (front.depth > 1) front.pop();
    else return;
    e.stopPropagation();
  };

  // ───────────────────────── 屏上的数 ─────────────────────────
  // 浮层开着时，后面那一屏显示的是正要改成的值（稿 06 的画法）；收起的那一刻换回存着的
  const draft = (a: AppSettings, s: SheetKind | null): AppSettings => {
    if (!s) return a;
    if (s.kind === 'limit') return withLimit(a, s.value, s.scope);
    if (s.kind === 'span') return s.which === 'next' ? withNext(a, now.wakeDay, s.value) : { ...a, [s.which]: s.value };
    if (s.kind === 'side') return { ...a, side: s.value };
    return a;
  };
  const shown = live ? withNext(saved, now.wakeDay, live) : draft(saved, closing ? null : sheet);
  /** 改设定的三行说的是下一次还没开始的唤醒 */
  const openDay = now.wakeDay + (now.running ? 1 : 0);
  const long = nextOf(shown, openDay);
  const eff = now.running ?? long;
  const cancelled = shown.off && !now.running;
  const g = absOf(eff.getUp);
  const on = onList(shown.on);
  const st = stagesOf(on);
  const T2 = eff.limit > 0 ? clockOf(g + eff.limit) : '';
  const clockAt = (min: number) => clockOf(absOf(min));
  const spanOf = (w: WakeWindow) => `${clockAt(startOf(w))}–${clockAt(w.getUp)}`;
  const R = spanOf(eff);
  const week = A.week(dayOf(now.wakeDay).week);
  const usual = A.plan.usual(A.week(dayOf(now.wakeDay + 1).week), spanOf(windowOn(saved, now.wakeDay + 1)));
  const say = (list: Parameters<typeof sayActs>[1]) => (list.length ? sayActs(C, list) : A.plan.none);
  const commit = (next: AppSettings) => {
    onApp(next);
    setSetDay(now.day);
    setEdits((n) => n + 1);
  };
  const set = (patch: Partial<AppSettings>) => commit({ ...saved, ...patch });
  /** 四样里只剩一样开着时，这一样关不掉 */
  const flip = (key: WakeKey, el: HTMLElement) => {
    if (saved.on[key] && onList(saved.on).length === 1) {
      refuse(el);
      return;
    }
    set({ on: { ...saved.on, [key]: !saved.on[key] } });
  };
  const uiToggle = (key: keyof typeof ui, label: string) => toggle(ui[key], label, () => setUi((u) => ({ ...u, [key]: !u[key] })));
  const backNav = K.backNav(A.back, () => nav.pop());
  const status = (
    <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, lineHeight: '18px', color: t.ink2, flex: 'none' }}>
      <Svg key={edits} className={edits ? 'sa-drawn' : undefined} d="check" size={15} w={2.2} color={t.tint} />
      {A.synced}
    </span>
  );

  // ───────────────────────── 0 主页 ─────────────────────────
  const homeBody = () => {
    const M = A.home;
    const chip = (icon: AppIcon) => (
      <span style={{ width: 36, height: 36, flex: 'none', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: t.tintSoft, color: t.tint }}>
        <Svg d={icon} size={22} />
      </span>
    );
    const head = (icon: AppIcon, name: string, when: string) => (
      <span style={{ minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {chip(icon)}
          <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 600 }}>{name}</span>
        </span>
        {value(when, true)}
      </span>
    );
    const zone = (go: () => void, inner: ReactNode) => (
      <button type="button" className="sa-zone" onClick={go} style={{ ...PLAIN, margin: '0 16px', background: t.card, borderRadius: 26, padding: '10px 16px 20px 20px', display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
        {inner}
      </button>
    );
    const wakeZone = zone(
      () => nav.push('plan'),
      <>
        {head('sunrise', A.plan.title, now.wakeDay === now.day ? M.today : M.tomorrow)}
        {cancelled ? (
          <>
            <span style={{ fontSize: 44, lineHeight: '72px', fontWeight: 600 }}>{A.plan.cancelled}</span>
            <span style={{ minHeight: 28, display: 'flex', alignItems: 'center', fontSize: 15, lineHeight: '20px', color: t.ink2, fontVariantNumeric: 'tabular-nums' }}>{usual}</span>
          </>
        ) : (
          <>
            <span style={{ fontSize: 52, lineHeight: '72px', fontWeight: 600, letterSpacing: -1.5, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{R}</span>
            <span style={{ paddingRight: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <span style={{ fontSize: 15, lineHeight: '20px', color: t.ink2, fontVariantNumeric: 'tabular-nums' }}>{T2 ? A.plan.latestAt(T2) : ''}</span>
              <span style={{ display: 'flex', gap: 6 }}>
                {on.map((key) => (
                  <span key={key} role="img" aria-label={M.use(A.wake.keys[key][0])} style={{ width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: t.fill, color: t.ink2 }}>
                    <Svg d={key} size={17} w={1.7} />
                  </span>
                ))}
              </span>
            </span>
          </>
        )}
      </>,
    );
    const stat = (label: string, v: string, unit?: string) => (
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontSize: 13, lineHeight: '18px', color: t.ink2 }}>{label}</span>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 3 }}>
          <span style={{ fontSize: 28, lineHeight: '34px', fontWeight: 600, letterSpacing: -0.5, fontVariantNumeric: 'tabular-nums' }}>{v}</span>
          {unit ? <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600 }}>{unit}</span> : null}
        </span>
      </span>
    );
    const { asleep, trips, stir, leave } = log;
    const has = asleep !== null && leave !== null;
    const share = (x: number) => (has ? (((Math.floor(x) - Math.floor(asleep)) / (Math.floor(leave) - Math.floor(asleep))) * 100).toFixed(1) : '0');
    const logZone = zone(
      () => nav.push('log'),
      <>
        {head('moon', M.log, M.lastNight)}
        <span style={{ display: 'flex', gap: 12 }}>
          {stat(M.asleep, asleep === null ? M.none : clockOf(asleep))}
          {stat(M.trips, has ? String(trips.length) : M.none, has ? M.times : undefined)}
          {stat(M.rise, log.riseMin === null ? M.none : String(log.riseMin), log.riseMin === null ? undefined : C.min)}
        </span>
        <span style={{ padding: '4px 4px 0 0', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span role="img" aria-label={has ? M.bar(clockOf(asleep), trips.map(clockOf).join(C.sep), stir === null ? '' : clockOf(stir), clockOf(leave)) : M.none} style={{ position: 'relative', height: 12, borderRadius: 999, overflow: 'hidden', display: 'flex', gap: 2 }}>
            <span style={{ flex: 1, background: has ? t.tint : t.fill }} />
            {has && stir !== null ? <span style={{ width: `${(100 - Number(share(stir))).toFixed(1)}%`, background: t.tintFaint }} /> : null}
            {has ? trips.map((x) => <span key={x} style={{ position: 'absolute', top: 0, bottom: 0, left: `${share(x)}%`, width: 3, background: t.card }} />) : null}
          </span>
          <span style={{ position: 'relative', display: 'block', height: 16, fontSize: 12, lineHeight: '16px', color: t.ink2, fontVariantNumeric: 'tabular-nums' }}>
            {has ? (
              <>
                <span style={{ position: 'absolute', left: 0 }}>{clockOf(asleep)}</span>
                {trips.length ? <span style={{ position: 'absolute', left: `${share(trips[0])}%`, transform: 'translateX(-50%)' }}>{clockOf(trips[0])}</span> : null}
                <span style={{ position: 'absolute', right: 0 }}>{clockOf(leave)}</span>
              </>
            ) : null}
          </span>
        </span>
      </>,
    );
    return column(
      <>
        {bigTitle(M.title, <Swap name={String(now.day)}>{A.date(dayOf(now.day))}</Swap>, status)}
        {wakeZone}
        {gap(12)}
        {logZone}
        {gap(12)}
        <button type="button" className="sa-zone" onClick={() => nav.push('set')} style={{ ...PLAIN, margin: '0 16px', minHeight: 68, background: t.card, borderRadius: 26, padding: '0 16px 0 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {chip('bed')}
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 600 }}>{M.bed}</span>
              <span style={{ fontSize: 13, lineHeight: '18px', color: t.ink2 }}>{M.linked}</span>
            </span>
          </span>
          {value(M.settings, true)}
        </button>
      </>,
    );
  };

  // ───────────────────────── 4 唤醒 ─────────────────────────
  // 时间段在 04 的尺子上已经能拖，点大数字进来先开「起床时间」；工作日、休息日两行先开「时间段」
  const openSpan = (which: 'next' | 'work' | 'rest') => openSheet({ kind: 'span', which, value: which === 'next' ? nextOf(saved, now.wakeDay) : saved[which], by: which === 'next' ? 'getUp' : 'range' });
  /** 正拖着、滚着：数字直接跟着手变，不一下一下地换 */
  const rolling = live !== null || (sheet?.kind === 'span' && !closing);
  const workRow = () => goRow(A.plan.work, value(spanOf(shown.work), true, rolling), () => openSpan('work'));
  const restRow = () => goRow(A.plan.rest, value(spanOf(shown.rest), true, rolling), () => openSpan('rest'));
  const gripNames = { all: A.sheet.span, start: A.sheet.start, end: A.sheet.getUp };
  const sayWindow = (w: WakeWindow) => A.sheet.say(clockAt(startOf(w)), clockAt(w.getUp));
  const planBody = () => {
    const P = A.plan;
    const running = now.running !== null;
    const label = running ? P.thisWake(week) : cancelled ? P.nextWakeAt(week, R) : P.nextWake(week);
    const mode = cancelled ? 'off' : 'on';
    const fixed = cancelled || running;
    const info = cancelled ? usual : P.within(T2);
    const hero = (
      <div style={{ margin: '0 16px', background: t.card, borderRadius: 26, padding: '16px 20px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <button type="button" className="sa-hero" disabled={fixed} aria-label={fixed ? undefined : P.edit(week, R)} onClick={() => openSpan('next')} style={{ ...PLAIN, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontSize: 13, lineHeight: '18px', color: t.ink2, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                <Swap name={label} still={rolling}>{label}</Swap>
              </span>
              <Swap name={cancelled ? 'off' : R} still={rolling}>
                <span style={{ display: 'block', whiteSpace: 'nowrap', fontSize: 44, lineHeight: '52px', fontWeight: 600, letterSpacing: -1, fontVariantNumeric: 'tabular-nums' }}>{cancelled ? P.cancelled : R}</span>
              </Swap>
            </span>
            <span aria-hidden="true" className="sa-hero__go" style={{ width: 44, height: 44, marginBottom: 4, flex: 'none', borderRadius: '50%', background: t.fill, display: 'flex', alignItems: 'center', justifyContent: 'center', color: t.ink2, opacity: fixed ? 0 : 1 }}>
              <Svg d="right" size={20} w={2} />
            </span>
          </button>
          <span style={{ height: 20, fontSize: 15, lineHeight: '20px', color: t.ink2, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
            <Swap name={info} still={rolling}>{info}</Swap>
          </span>
        </div>
        <Ruler
          t={t}
          value={eff}
          limit={eff.limit}
          state={cancelled ? 'off' : running ? 'fixed' : 'on'}
          clock={clockAt}
          names={gripNames}
          say={sayWindow}
          onLive={setLive}
          onDone={(w) => {
            setLive(null);
            const next = withNext(saved, now.wakeDay, w);
            if (next.once.getUp !== saved.once.getUp || next.once.lead !== saved.once.lead) commit(next);
          }}
        />
        {running ? (
          <span style={{ height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, lineHeight: '20px', color: t.ink2 }}>{P.running}</span>
        ) : (
          <button type="button" className="sa-press sa-tone" onClick={() => set({ off: !saved.off })} style={{ height: 44, padding: 0, border: 0, borderRadius: 999, background: cancelled ? t.tintFill : t.fill, color: cancelled ? t.onTint : t.ink, fontSize: 15, lineHeight: '20px', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            <Swap name={mode}>{cancelled ? P.restore : P.cancel}</Swap>
          </button>
        )}
      </div>
    );
    const pickLimit = (n: number) => {
      if (n !== long.limit) openSheet({ kind: 'limit', value: n, scope: 'always' });
    };
    return column(
      <>
        {backNav}
        {bigTitle(P.title, <Swap name={String(setDay)}>{P.setOn(dayOf(setDay))}</Swap>, status)}
        {hero}
        {gap(12)}
        {card(
          rows([
            workRow(),
            restRow(),
            row(P.snooze, { sub: C.min, h: 64, right: segmented(SNOOZE_CHOICES, long.limit, `${P.snooze} · ${C.min}`, pickLimit) }),
            goRow(P.methods, value(on.length === WAKE_ORDER.length ? P.all : P.some(on.length), true), () => nav.push('wake')),
          ]),
        )}
      </>,
    );
  };

  // ───────────────────────── 5 唤醒方式 ─────────────────────────
  const wakeBody = () => {
    const W = A.wake;
    const tile = (key: WakeKey) => {
      const y = saved.on[key];
      const [name, sub] = W.keys[key];
      return (
        <button key={key} type="button" className="sa-press sa-tone" aria-pressed={y} onClick={(e) => flip(key, e.currentTarget)} style={{ height: 110, border: 0, borderRadius: 26, padding: 14, textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: y ? t.tintFill : t.card, color: y ? t.onTint : t.ink }}>
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="sa-tone" style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: y ? t.onChip : t.fill }}>
              <Svg d={key} size={22} />
            </span>
            <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600 }}>{y ? A.on : A.off}</span>
          </span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 600 }}>{name}</span>
            <span className="sa-tone" style={{ fontSize: 13, lineHeight: '18px', color: y ? t.onSub : t.ink2 }}>{sub}</span>
          </span>
        </button>
      );
    };
    let more = '';
    if (st.forced) more = W.forced;
    else if (st.data === 'none' && saved.on.sound) more = W.soundAlone;
    else if (st.data === 'weak') more = W.weak;
    else if (on.length === 1 && on[0] === 'vibe') more = W.vibeAlone;
    else if (st.data === 'yes' && on.length > 1) more = W.versusSound;
    // 这一屏说的是下次唤醒起的做法，正在进行的这一次不算
    const gn = absOf(long.getUp);
    const steps = [
      stepRow(clockOf(gn - long.lead), say(st.pre), { first: true, color: st.pre.length ? undefined : t.ink3 }),
      stepRow(A.plan.onStir, say(st.stir), { color: st.stir.length ? undefined : t.ink3 }),
      stepRow(clockOf(gn), say(st.at), { solid: true, last: long.limit === 0, tag: st.forced ? A.plan.tagAuto : A.plan.tagAt }),
    ];
    if (long.limit > 0) steps.push(stepRow(`${A.plan.latest} ${clockOf(gn + long.limit)}`, say(st.again), { last: true, tag: A.plan.tagAgain }));
    return column(
      <>
        {backNav}
        {bigTitle(W.title, W.sub)}
        <div style={{ margin: '0 16px', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>{WAKE_ORDER.map(tile)}</div>
        {gap(20)}
        {K.sectionHead(A.plan.order)}
        {card(steps.map((el, i) => <Fragment key={i}>{el}</Fragment>), { padding: '6px 16px' })}
        {gap(12)}
        <div style={{ margin: '0 16px', borderRadius: 22, padding: '14px 16px', background: t.fill, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600 }}>
            <Swap name={st.data}>{W.head[st.data]}</Swap>
          </span>
          {more ? (
            <span style={{ fontSize: 13, lineHeight: '18px', color: t.ink2 }}>
              <Swap name={more}>{more}</Swap>
            </span>
          ) : null}
          <span style={{ marginTop: 4, minHeight: 24, display: 'flex', alignItems: 'center', gap: 2, fontSize: 13, lineHeight: '18px', fontWeight: 600, color: t.tint }}>
            {W.all}
            <Svg d="right" size={14} w={2.2} />
          </span>
        </div>
      </>,
    );
  };

  // ───────────────────────── 7 记录 ─────────────────────────
  const logBody = () => {
    const L = A.log;
    const n = log.entries.length;
    const openAt = log.entries.findIndex((e) => e.why === 'stir');
    const item = (e: LogEntry, i: number) => {
      const open = i === openAt;
      const line = (
        <div style={{ display: 'flex', gap: 12, minHeight: 46 }}>
          <div style={{ width: 40, flex: 'none', paddingTop: 5, fontSize: 13, lineHeight: '20px', color: t.ink2, fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}>{clockOf(e.at)}</div>
          <div style={{ width: 9, flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <span style={{ width: 1, height: 10, background: i === 0 ? 'transparent' : t.line }} />
            <span style={{ width: 9, height: 9, borderRadius: '50%', boxSizing: 'border-box', border: `2px solid ${t.tint}`, background: open ? t.tint : t.card }} />
            <span style={{ width: 1, flex: 1, background: i === n - 1 || open ? 'transparent' : t.line }} />
          </div>
          <div style={{ flex: 1, minWidth: 0, padding: '4px 0', display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: open ? 600 : undefined }}>{sayActs(C, e.what)}</span>
            <span style={{ fontSize: 13, lineHeight: '18px', color: t.ink2 }}>{C.why[e.why]}</span>
          </div>
        </div>
      );
      if (!open) return <Fragment key={i}>{line}</Fragment>;
      return (
        <div key={i} style={{ margin: '4px -8px', padding: '0 8px 8px', borderRadius: 18, background: t.tintSoft, display: 'flex', flexDirection: 'column' }}>
          {line}
          <div style={{ paddingLeft: 61, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ height: 44, display: 'flex', alignItems: 'center' }}>
              <span style={{ height: 34, padding: '0 14px', borderRadius: 999, background: t.card, color: t.tint, fontSize: 15, lineHeight: '20px', fontWeight: 600, display: 'flex', alignItems: 'center' }}>{L.fix}</span>
            </span>
            <span style={{ fontSize: 13, lineHeight: '18px', color: t.ink2 }}>{L.fixNote}</span>
          </div>
        </div>
      );
    };
    return column(
      <>
        {backNav}
        {bigTitle(L.title, L.sub)}
        <div style={{ margin: '0 16px', background: t.card, borderRadius: 26, padding: '14px 20px 16px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 13, lineHeight: '18px', color: t.ink2 }}>{L.rise}</span>
            <span style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
              <span style={{ fontSize: 44, lineHeight: '46px', fontWeight: 600, letterSpacing: -1, fontVariantNumeric: 'tabular-nums' }}>{log.riseMin ?? A.home.none}</span>
              {log.riseMin === null ? null : <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 600 }}>{C.min}</span>}
            </span>
          </div>
          {n ? (
            <span style={{ fontSize: 13, lineHeight: '18px', color: t.ink2, textAlign: 'right', paddingBottom: 4 }}>
              {L.avg[0]}
              <br />
              {L.avg[1]}
            </span>
          ) : null}
        </div>
        {gap(12)}
        {n ? card(log.entries.map(item), { padding: '8px 16px' }) : card(row(L.empty))}
      </>,
    );
  };

  // ───────────────────────── 1–3 首次设置；1、3 也从设置进 ─────────────────────────
  const setupNav = (n: Step) => (
    <div style={{ height: 44, padding: '0 16px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      {n > 1 ? K.circle('left', A.prev, () => guide.pop()) : <span style={{ width: 44 }} />}
      <div role="img" aria-label={A.setup.step(n)} style={{ display: 'flex', gap: 6 }}>
        {[1, 2, 3].map((i) => (
          <span key={i} style={{ width: i === n ? 22 : 8, height: 8, borderRadius: 999, background: i <= n ? t.tint : t.track }} />
        ))}
      </div>
      <span style={{ width: 44 }} />
    </div>
  );
  const checkBody = (first: boolean) => {
    const Q = A.setup.check;
    // 逐项测试：正在测的那一项，或者还没测的第一项，右边是按钮；测过的打勾；后面的写「未测试」
    const current = test ?? TEST_ORDER.find((x) => !tested.has(x)) ?? null;
    const state = (key: TestKind) => {
      if (key === current) {
        const running = test === key;
        return (
          <button type="button" className="sa-press" onClick={() => (running ? onStopTest() : onTest(key))} style={{ flex: 'none', height: 44, padding: 0, border: 0, background: 'transparent', display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
            <span style={{ height: 34, padding: '0 16px', borderRadius: 999, background: t.tintFill, color: t.onTint, fontSize: 15, lineHeight: '20px', fontWeight: 600, display: 'flex', alignItems: 'center' }}>
              <Swap name={running ? 'stop' : 'test'}>{running ? Q.stop : Q.test}</Swap>
            </span>
          </button>
        );
      }
      if (tested.has(key)) {
        return (
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 15, lineHeight: '20px', color: t.ink2, flex: 'none' }}>
            <Svg className="sa-drawn" d="check" size={16} w={2.2} color={t.tint} />
            {Q.done}
          </span>
        );
      }
      return <span style={{ fontSize: 15, lineHeight: '20px', color: t.ink3, flex: 'none' }}>{Q.todo}</span>;
    };
    return column(
      <>
        {first ? setupNav(1) : backNav}
        {bigTitle(Q.title, Q.sub)}
        {K.bedSide(Q.bed)}
        {gap(12)}
        {card(rows(TEST_ORDER.map((key) => row(Q.items[key][0], { sub: Q.items[key][1], right: state(key) }))))}
        {K.footNote(A.set.foot)}
      </>,
      first ? 124 : 34,
    );
  };
  const sidePair = (cur: 1 | -1, pick: (v: 1 | -1) => void, size?: { h: number; r: number }, margin = '0') => (
    <div role="group" aria-label={A.set.side} style={{ margin, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
      {K.sideTile(-1, A.set.left, cur === -1, () => pick(-1), size)}
      {K.sideTile(1, A.set.right, cur === 1, () => pick(1), size)}
    </div>
  );
  const setup2 = () =>
    column(
      <>
        {setupNav(2)}
        {bigTitle(A.setup.side.title, A.setup.side.sub)}
        {sidePair(shown.side, (v) => set({ side: v }), undefined, '0 16px')}
        {gap(12)}
        {card(rows([workRow(), restRow()]))}
      </>,
      124,
    );
  /** 四项逐项授权：03 和从设置进共用。床体动作、定时放平、起夜灯与 08 的同名开关是同一个 */
  const autoCard = () => {
    const U = A.setup.auto;
    return (
      <>
        {card(
          rows([
            row(A.set.move, { sub: U.moveSub, right: toggle(saved.on.move, A.set.move, (el) => flip('move', el)) }),
            row(A.set.flatAt, { sub: U.flatAtSub, right: uiToggle('flatAt', A.set.flatAt) }),
            row(U.flatAsleep, { sub: U.flatAsleepSub, right: uiToggle('flatAsleep', U.flatAsleep) }),
            row(A.set.night, { sub: U.nightSub, right: toggle(saved.nightLight, A.set.night, () => set({ nightLight: !saved.nightLight })) }),
          ]),
        )}
        {K.footNote(U.foot)}
      </>
    );
  };
  const setup3 = () =>
    column(
      <>
        {setupNav(3)}
        {bigTitle(A.setup.auto.title, A.setup.auto.sub)}
        {autoCard()}
      </>,
      124,
    );
  const autoBody = () =>
    column(
      <>
        {backNav}
        {bigTitle(A.setup.auto.title, A.setup.auto.sub)}
        {card(row(A.set.auto, { sub: A.setup.auto.allSub, right: uiToggle('auto', A.set.auto) }))}
        {gap(12)}
        {autoCard()}
      </>,
    );

  // ───────────────────────── 8 设置、11 数据管理 ─────────────────────────
  const settingsBody = () => {
    const E = A.set;
    const n = [saved.on.move, ui.flatAt, ui.flatAsleep, saved.nightLight].filter(Boolean).length;
    return column(
      <>
        {backNav}
        {bigTitle(E.title)}
        {K.sectionHead(E.bed)}
        {card(
          rows([
            row(E.flatAt, { sub: E.flatAtTime, right: uiToggle('flatAt', E.flatAt) }),
            row(E.night, { right: toggle(saved.nightLight, E.night, () => set({ nightLight: !saved.nightLight })) }),
          ]),
        )}
        {gap(20)}
        {K.sectionHead(E.wake)}
        {card(
          rows([
            goRow(E.side, value(shown.side === 1 ? E.right : E.left, true), () => openSheet({ kind: 'side', value: saved.side })),
            row(E.move, { right: toggle(saved.on.move, E.move, (el) => flip('move', el)) }),
          ]),
        )}
        {gap(20)}
        {K.sectionHead(E.general)}
        {card(
          rows([
            goRow(E.auto, value(!ui.auto ? A.off : n === 4 ? A.plan.all : n === 0 ? A.plan.none : A.plan.some(n), true), () => nav.push('auto')),
            goRow(A.setup.check.title, K.chevron, () => nav.push('check')),
            row(E.record, { right: uiToggle('record', E.record) }),
            goRow(E.data, K.chevron, () => nav.push('data')),
          ]),
        )}
        {K.footNote(E.foot, { padding: '14px 32px 0', textAlign: 'center' })}
      </>,
    );
  };
  const dataBody = () => {
    const D = A.data;
    return column(
      <>
        {backNav}
        {bigTitle(D.title)}
        {card(rows([row(D.send, { right: K.chevron }), goRow(D.wipe, K.chevron, () => openSheet({ kind: 'wipe' }))]))}
        {K.footNote(D.foot)}
      </>,
    );
  };

  // ───────────────────────── 浮层：把手、标题行、主体、屏底的键 ─────────────────────────
  const sheetNode = () => {
    if (!sheet) return null;
    const scopeGroup = (scope: Scope, pick: (s: Scope) => void) => (
      <div role="radiogroup" aria-label={A.sheet.scope} style={{ background: t.card, borderRadius: 20, padding: '0 16px', display: 'flex', flexDirection: 'column' }}>
        {K.option(A.sheet.once, scope === 'once', () => pick('once'))}
        {K.sepLine}
        {K.option(A.sheet.always, scope === 'always', () => pick('always'))}
      </div>
    );
    let title: string;
    let sub = '';
    let body: ReactNode;
    let foot = K.primary(A.done, () => {
      commit(draft(saved, sheet));
      closeSheet();
    });
    const wipe = sheet.kind === 'wipe';
    if (sheet.kind === 'limit') {
      title = `${A.plan.snooze} ${sheet.value} ${C.min}`;
      body = scopeGroup(sheet.scope, (scope) => setSheet({ ...sheet, scope }));
    } else if (sheet.kind === 'span') {
      const { which, id, by } = sheet;
      const w = sheet.value;
      const put = (patch: (s: { value: WakeWindow }) => WakeWindow) => setSheet((s) => (s?.kind === 'span' && s.id === id ? { ...s, value: patch(s) } : s));
      title = which === 'next' ? A.sheet.span : A.plan[which];
      sub = which === 'next' ? A.sheet.once : which === 'work' ? A.sheet.workDays : A.sheet.restDays;
      const ways = [A.sheet.range, A.sheet.getUp] as const;
      body = (
        <>
          {segmented(ways, by === 'range' ? ways[0] : ways[1], A.sheet.by, (v) => setSheet({ ...sheet, by: v === ways[0] ? 'range' : 'getUp' }), { fill: true })}
          {gap(12)}
          <div style={{ background: t.card, borderRadius: 20, paddingTop: 16, display: 'flex', flexDirection: 'column' }}>
            <div aria-live="polite" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
              <span style={{ fontSize: 34, lineHeight: '41px', fontWeight: 600, letterSpacing: -0.5, fontVariantNumeric: 'tabular-nums' }}>{spanOf(w)}</span>
              <span style={{ fontSize: 15, lineHeight: '20px', color: t.ink2 }}>{A.plan.within('')}</span>
            </div>
            {by === 'range' ? (
              <div style={{ height: 168, boxSizing: 'border-box', padding: '12px 16px 0', display: 'flex', flexDirection: 'column', gap: 14 }}>
                <Ruler t={t} value={w} limit={shown.limit} h={64} clock={clockAt} names={gripNames} say={sayWindow} onLive={(v) => put(() => v)} onDone={(v) => put(() => v)} />
                <p style={{ margin: 0, fontSize: 13, lineHeight: '18px', textAlign: 'center', color: t.ink2, fontVariantNumeric: 'tabular-nums' }}>{A.sheet.length(w.lead)}</p>
              </div>
            ) : (
              <Wheel
                t={t}
                label={A.sheet.getUp}
                count={GET_UP_N}
                text={(i) => clockAt(WINDOW.first + i * WINDOW.step)}
                index={Math.round((w.getUp - WINDOW.first) / WINDOW.step)}
                onIndex={(i) => put((s) => windowTo(s.value, WINDOW.first + i * WINDOW.step))}
                scale={scaleOf}
              />
            )}
          </div>
        </>
      );
    } else if (sheet.kind === 'side') {
      title = A.set.side;
      sub = A.setup.side.sub;
      body = sidePair(sheet.value, (v) => setSheet({ ...sheet, value: v }), { h: 180, r: 20 });
    } else {
      title = A.data.wipe;
      sub = A.data.warn;
      body = K.pill(
        A.data.wipeGo,
        () => {
          onWipe();
          closeSheet();
        },
        t.card,
        t.danger,
      );
      foot = K.pill(A.data.cancel, () => closeSheet(), t.fill, t.ink);
    }
    const off = closing ? ({ pointerEvents: 'none' } as const) : undefined;
    return (
      <>
        <div ref={dimRef} aria-hidden="true" onClick={() => closeSheet()} style={{ position: 'absolute', inset: 0, background: t.dim, ...off }} />
        <div key={sheet.id} ref={sheetRef} className="sa-sheet" role={wipe ? 'alertdialog' : 'dialog'} aria-modal="true" aria-label={title} tabIndex={-1} style={{ position: 'absolute', left: 8, right: 8, bottom: 8, borderRadius: 36, padding: '8px 16px 25px', display: 'flex', flexDirection: 'column', background: t.sheet, WebkitBackdropFilter: 'blur(30px) saturate(1.7)', backdropFilter: 'blur(30px) saturate(1.7)', border: `1px solid ${t.glassLine}`, boxShadow: `0 -6px 40px rgba(15,19,23,0.22), ${t.glassTop}`, ...off }}>
          <div aria-hidden="true" style={{ alignSelf: 'center', width: 36, height: 5, borderRadius: 999, background: t.track }} />
          <div style={{ minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 4px 12px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <h2 style={{ margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 700 }}>{title}</h2>
              {sub ? <p style={{ margin: 0, fontSize: 15, lineHeight: '20px', color: t.ink2 }}>{sub}</p> : null}
            </div>
            {wipe ? null : (
              <button type="button" className="sa-press is-round" aria-label={A.close} onClick={() => closeSheet()} style={{ ...PLAIN, width: 44, height: 44, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ width: 30, height: 30, borderRadius: '50%', background: t.fill, display: 'flex', alignItems: 'center', justifyContent: 'center', color: t.ink2 }}>
                  <Svg d="close" size={16} w={2.2} />
                </span>
              </button>
            )}
          </div>
          {body}
          {gap(wipe ? 12 : 16)}
          {foot}
        </div>
      </>
    );
  };

  // ───────────────────────── 一摞屏 ─────────────────────────
  const BODY: Record<Route, () => ReactNode> = {
    home: homeBody,
    plan: planBody,
    wake: wakeBody,
    log: logBody,
    set: settingsBody,
    auto: autoBody,
    check: () => checkBody(false),
    data: dataBody,
  };
  const scr = (ref: (el: HTMLElement | null) => void, id: number, body: ReactNode) => (
    <div key={id} ref={ref} data-scr={id} tabIndex={-1} className="sa-scr" style={{ background: t.bg }}>
      <span aria-hidden="true" className="sa-scr__edge" />
      {body}
      <span aria-hidden="true" className="sa-scr__dim" />
    </div>
  );
  const behind = !!sheet && !closing;

  return (
    <div ref={boxRef} className="sa-phone" data-theme={t.name}>
      <div
        ref={appRef}
        className="sa-app"
        lang={lang === 'zh' ? 'zh-Hans' : 'en'}
        {...gestures}
        onKeyDown={onKey}
        style={{ width: APP_SCREEN.w, height: APP_SCREEN.h, boxSizing: 'border-box', overflow: 'hidden', background: t.bg, color: t.ink, fontFamily: FONT, WebkitFontSmoothing: 'antialiased', borderRadius: APP_SCREEN.radius, transform: `scale(${k || 1})`, visibility: k ? 'visible' : 'hidden' }}
      >
        <div className="sa-cover" inert={cover === 'open' || behind}>
          {nav.entries.map((e) => scr(nav.ref(e.id), e.id, BODY[e.route]()))}
        </div>
        {cover ? (
          <div ref={coverRef} className="sa-cover" inert={cover === 'leaving' || behind}>
            {guide.entries.map((e) =>
              scr(
                guide.ref(e.id),
                e.id,
                <>
                  {e.route === 1 ? checkBody(true) : e.route === 2 ? setup2() : setup3()}
                  {e.route === 3 ? K.bottomAction(A.done, finishSetup) : K.bottomAction(A.next, () => guide.push(e.route === 1 ? 2 : 3))}
                </>,
              ),
            )}
          </div>
        ) : null}
        {sheetNode()}
      </div>
    </div>
  );
}
