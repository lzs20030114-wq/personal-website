'use client';

import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { APP_DARK, APP_FONT, APP_ICONS, APP_LIGHT, APP_SCREEN, type AppIcon, type AppTheme } from '../../src/lib/sleep/app-ui';
import { LEAD, SNOOZE_CHOICES, absOf, clockOf, type BedSettings, type LogEntry, type TestKind } from '../../src/lib/sleep/night-sim';
import { WAKE_ORDER, onList, stagesOf, type WakeKey } from '../../src/lib/sleep/wake-plan';
import { SIM_COPY, sayActs, type SimLang } from './sleepAppCopy';

/**
 * Lab 3-2 左边的手机屏 = 界面精细稿的八屏（项目三_App规划.md §10，Claude Design 画布，出稿脚本 scripts/sleep-app/ui/build.mjs）。
 *
 * 这个文件是那份脚本的逐行对应：每一个件（卡片、行、开关、分段、时间线的一行、标签栏、浮层……）的结构和每一个尺寸都照脚本里的
 * 同名函数写，按画板的原尺寸 390 × 844 排，再整体缩放放进台架。颜色、字体、图标与脚本共用一份（src/lib/sleep/app-ui.ts）。
 * 改界面稿时两处一起改，改完跑 `node scripts/sleep-app/ui/compare.mjs <输出目录>`：画板和这里各截一张逐像素比（MAPPING §96.5）。
 *
 * 与画板不同的只有三类，都因为这里是能操作的：
 *   ① 画板上写死的举例换成此刻的设定（起床时间、推迟时间、唤醒顺序、记录）；
 *   ② 稿里没有画的两张浮层，照稿 06 的浮层补的：改起床时间、改下床侧（稿的规则是「改一项时升起一张浮层」）；
 *   ③ 内容比一屏长时可以上下滑。
 * 稿里画了、这台还没有接到床上的：定时放平、入睡后放平、自动动作、记录四个开关（能拨，床不变），
 * 「纠错」「全部组合」「数据管理」「提前唤醒」四处（画出来，不能点）。
 *
 * 这里只管屏上显示什么、点了以后把什么交出去；床怎么执行在 SleepAppBench 与 src/lib/sleep/night-sim.ts。
 */

/** 改的一项管多久：只管下次唤醒，还是以后每次（稿 06） */
export type Scope = 'once' | 'always';
export type AppLog = { entries: LogEntry[]; riseMin: number | null };

type Tab = 'plan' | 'log' | 'set';
type Screen = Tab | 'wake' | 'setup1' | 'setup2' | 'setup3';
type Sheet = { kind: 'limit'; value: number; scope: Scope } | { kind: 'getUp'; value: number; scope: Scope } | { kind: 'side'; value: 1 | -1 };

const TEST_ORDER: TestKind[] = ['lamp', 'vibe', 'sound', 'move', 'floor'];
/** 起床时间能设的范围（分钟），一次挪 5 分钟 */
const GET_UP = { min: 5 * 60, max: 10 * 60, step: 5 };
/** 画板里 Inter 从网上载入；站上用自托管的那一份，它的字体名是 Inter Variable */
const FONT = APP_FONT.replace("'Inter'", "'Inter', 'Inter Variable'");
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** 图标的宽高也写在 style 上：.lab-fig svg 有一条 width:100% 的规则 */
function Svg({ d, size = 24, w = 1.8, color = 'currentColor' }: { d: AppIcon; size?: number; w?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none', display: 'block', width: size, height: size }}>
      <path d={APP_ICONS[d]} />
    </svg>
  );
}

/** 画板里是链接的地方这里是按钮：去掉按钮自带的边、底、内边距 */
const PLAIN: CSSProperties = { padding: 0, border: 0, background: 'transparent', cursor: 'pointer', textAlign: 'left' };

export function SleepAppPhone({
  lang,
  dark = false,
  settings,
  onSettings,
  synced,
  log,
  test,
  tested,
  onTest,
  onStopTest,
  setup = 0,
}: {
  lang: SimLang;
  /** 深色外观（稿里第 4、5 屏画了深色，其余屏用同一套深色颜色） */
  dark?: boolean;
  settings: BedSettings;
  onSettings: (next: BedSettings, scope?: Scope) => void;
  /** 床上存的就是 App 里现在这一份 */
  synced: boolean;
  /** 床交回来的最近一晚的记录 */
  log: AppLog;
  /** 正在测试的那一项 */
  test: TestKind | null;
  tested: ReadonlySet<TestKind>;
  onTest: (k: TestKind) => void;
  onStopTest: () => void;
  /** 台架上每按一次「首次设置」加一：手机屏回到首次设置的第一屏 */
  setup?: number;
}) {
  const C = SIM_COPY[lang];
  const A = C.app;
  const t: AppTheme = dark ? APP_DARK : APP_LIGHT;
  const [screen, setScreen] = useState<Screen>('plan');
  const [sheet, setSheet] = useState<Sheet | null>(null);
  // 稿里画了、这台还没有接到床上的四个开关：只记在屏上
  const [ui, setUi] = useState({ flatAt: true, flatAsleep: true, auto: true, record: true });
  const [seenSetup, setSeenSetup] = useState(setup);
  if (setup !== seenSetup) {
    setSeenSetup(setup);
    setSheet(null);
    setScreen('setup1');
  }

  // 按画板的原尺寸排，再按外框的大小整体缩放
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [k, setK] = useState(0);
  useIsoLayoutEffect(() => {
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

  // 浮层开着时，后面那一屏显示的是正要改成的值（稿 06 的画法）
  const shown: BedSettings =
    sheet?.kind === 'limit' ? { ...settings, limit: sheet.value } : sheet?.kind === 'getUp' ? { ...settings, getUp: sheet.value } : sheet?.kind === 'side' ? { ...settings, side: sheet.value } : settings;
  const g = absOf(shown.getUp);
  const on = onList(shown.on);
  const st = stagesOf(on);
  const T0 = clockOf(g - LEAD);
  const T1 = clockOf(g);
  const T2 = shown.limit > 0 ? clockOf(g + shown.limit) : '';
  const say = (list: Parameters<typeof sayActs>[1]) => (list.length ? sayActs(C, list) : A.plan.none);
  const set = (patch: Partial<BedSettings>, scope?: Scope) => onSettings({ ...settings, ...patch }, scope);
  /** 四样里只剩一样开着时，这一样关不掉 */
  const flip = (key: WakeKey) => {
    if (settings.on[key] && on.length === 1) return;
    set({ on: { ...settings.on, [key]: !settings.on[key] } });
  };

  // ───────────────────────── 共用的件（与 build.mjs 同名、同尺寸） ─────────────────────────
  const glass: CSSProperties = {
    background: t.glass,
    WebkitBackdropFilter: 'blur(22px) saturate(1.7)',
    backdropFilter: 'blur(22px) saturate(1.7)',
    border: `1px solid ${t.glassLine}`,
    boxShadow: `${t.glassShadow}, ${t.glassTop}`,
  };
  const safeTop = <div style={{ height: 58, flex: 'none' }} />;
  /** 一屏的内容；pad 是屏底被标签栏或主按钮盖住的那一截，滑到底时内容能露出来 */
  const column = (inner: ReactNode, pad: number) => (
    <div className="sa-app__col" style={{ height: '100%', display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
      {inner}
      <div style={{ height: pad, flex: 'none' }} />
    </div>
  );
  const bigTitle = (h: string, sub?: string, right?: ReactNode) => (
    <div style={{ padding: '0 20px 16px', display: 'flex', flexDirection: 'column', gap: 4 }}>
      <h1 style={{ margin: 0, fontSize: 34, lineHeight: '41px', fontWeight: 700 }}>{h}</h1>
      {sub ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <p style={{ margin: 0, fontSize: 15, lineHeight: '20px', color: t.ink2 }}>{sub}</p>
          {right}
        </div>
      ) : null}
    </div>
  );
  const card = (inner: ReactNode, extra?: CSSProperties) => (
    <div style={{ margin: '0 16px', background: t.card, borderRadius: 26, padding: '0 16px', display: 'flex', flexDirection: 'column', ...extra }}>{inner}</div>
  );
  const sepLine = <div style={{ height: 1, background: t.sep }} />;
  const rows = (list: ReactNode[]) =>
    list.map((el, i) => (
      <Fragment key={i}>
        {i > 0 ? sepLine : null}
        {el}
      </Fragment>
    ));
  const row = (label: string, { sub, right, h }: { sub?: string; right?: ReactNode; h?: number } = {}) => (
    <div style={{ minHeight: h ?? (sub ? 68 : 52), display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span style={{ fontSize: 17, lineHeight: '22px' }}>{label}</span>
        {sub ? <span style={{ fontSize: 13, lineHeight: '18px', color: t.ink2 }}>{sub}</span> : null}
      </div>
      {right}
    </div>
  );
  const value = (v: string, chev = false) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: t.ink2, flex: 'none' }}>
      <span style={{ fontSize: 17, lineHeight: '22px', fontVariantNumeric: 'tabular-nums' }}>{v}</span>
      {chev ? <Svg d="right" size={18} w={2} color={t.ink3} /> : null}
    </div>
  );
  const toggle = (isOn: boolean, label: string, onFlip: () => void) => (
    <button type="button" role="switch" aria-checked={isOn} aria-label={label} onClick={onFlip} style={{ flex: 'none', height: 44, padding: 0, border: 0, background: 'transparent', display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
      <span style={{ width: 58, height: 30, borderRadius: 999, background: isOn ? t.tintFill : t.track, display: 'flex', alignItems: 'center', justifyContent: isOn ? 'flex-end' : 'flex-start', padding: 2, boxSizing: 'border-box' }}>
        <span style={{ width: 34, height: 26, borderRadius: 999, background: '#FFFFFF', boxShadow: '0 2px 5px rgba(0,0,0,0.22)' }} />
      </span>
    </button>
  );
  const segmented = (opts: readonly number[], sel: number, label: string, pick: (n: number) => void) => (
    <div role="radiogroup" aria-label={label} style={{ flex: 'none', display: 'flex', borderRadius: 999, background: t.fill }}>
      {opts.map((o) => (
        <button key={o} type="button" role="radio" aria-checked={o === sel} onClick={() => pick(o)} style={{ width: 46, height: 44, padding: 3, border: 0, background: 'transparent', cursor: 'pointer' }}>
          <span style={{ height: '100%', borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: o === sel ? 600 : 500, fontVariantNumeric: 'tabular-nums', background: o === sel ? t.seg : 'transparent', boxShadow: o === sel ? t.segShadow : 'none', color: o === sel ? t.ink : t.ink2 }}>{o}</span>
        </button>
      ))}
    </div>
  );
  const primary = (label: string, go: () => void) => (
    <button type="button" onClick={go} style={{ width: '100%', height: 54, padding: 0, border: 0, borderRadius: 999, background: t.tintFill, color: t.onTint, fontSize: 17, lineHeight: '22px', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: t.cta, cursor: 'pointer' }}>
      {label}
    </button>
  );
  const bottomAction = (label: string, go: () => void) => (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '28px 20px 34px', background: `linear-gradient(to bottom, rgba(${t.fade},0), rgba(${t.fade},1) 40%)` }}>{primary(label, go)}</div>
  );
  const circle = (icon: AppIcon, label: string, go: () => void) => (
    <button type="button" aria-label={label} onClick={go} style={{ width: 44, height: 44, padding: 0, borderRadius: '50%', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', color: t.ink, cursor: 'pointer', ...glass }}>
      <Svg d={icon} size={22} w={2} />
    </button>
  );
  /** 实心的圆键（稿 04 起床时间右边那一个的样子） */
  const round = (icon: AppIcon, label: string, go: () => void, disabled = false) => (
    <button type="button" aria-label={label} disabled={disabled} onClick={go} style={{ width: 44, height: 44, padding: 0, border: 0, borderRadius: '50%', background: t.fill, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: t.ink2 }}>
      <Svg d={icon} size={20} w={2} />
    </button>
  );
  const sectionHead = (s: string) => <h2 style={{ margin: 0, padding: '0 32px 8px', fontSize: 13, lineHeight: '18px', fontWeight: 500, color: t.ink2 }}>{s}</h2>;
  const gap = (n: number) => <div style={{ height: n, flex: 'none' }} />;
  const footNote = (s: string, extra?: CSSProperties) => <p style={{ margin: 0, padding: '10px 32px 0', fontSize: 13, lineHeight: '18px', color: t.ink2, ...extra }}>{s}</p>;
  const tabbar = (active: Tab) => {
    const tabs: [Tab, string, AppIcon][] = [
      ['plan', A.tabs.plan, 'sunrise'],
      ['log', A.tabs.log, 'list'],
      ['set', A.tabs.set, 'sliders'],
    ];
    return (
      <>
        <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 120, pointerEvents: 'none', background: `linear-gradient(to bottom, rgba(${t.fade},0), rgba(${t.fade},0.94) 78%)` }} />
        <nav aria-label={A.nav} style={{ position: 'absolute', left: 52, right: 52, bottom: 22, height: 64, boxSizing: 'border-box', padding: 4, borderRadius: 999, display: 'flex', ...glass }}>
          {tabs.map(([key, label, icon]) => (
            <button key={key} type="button" aria-current={key === active ? 'page' : undefined} onClick={() => setScreen(key)} style={{ flex: 1, padding: 0, border: 0, borderRadius: 999, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, background: key === active ? t.tintSoft : 'transparent', color: key === active ? t.tint : t.ink2, cursor: 'pointer' }}>
              <Svg d={icon} size={24} w={1.9} />
              <span style={{ fontSize: 11, lineHeight: '13px', fontWeight: key === active ? 600 : 500 }}>{label}</span>
            </button>
          ))}
        </nav>
      </>
    );
  };
  /** 「唤醒顺序」里的一行：左边时刻，中间节点，右边这一刻做的事，tag 是什么条件下才做 */
  const stepRow = (when: string, what: string, { first = false, last = false, solid = false, color, tag }: { first?: boolean; last?: boolean; solid?: boolean; color?: string; tag?: string } = {}) => (
    <div style={{ display: 'flex', gap: 12, minHeight: 44 }}>
      <div style={{ width: 64, flex: 'none', paddingTop: 12, fontSize: 13, lineHeight: '20px', color: t.ink2, fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}>{when}</div>
      <div style={{ width: 9, flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <span style={{ width: 1, height: 17, background: first ? 'transparent' : t.line }} />
        <span style={{ width: 9, height: 9, borderRadius: '50%', boxSizing: 'border-box', border: `2px solid ${t.tint}`, background: solid ? t.tint : t.card }} />
        <span style={{ width: 1, flex: 1, background: last ? 'transparent' : t.line }} />
      </div>
      <div style={{ flex: 1, minWidth: 0, padding: '12px 0', display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8, fontSize: 15, lineHeight: '20px', color: color ?? t.ink }}>
        <span>{what}</span>
        {tag ? <span style={{ fontSize: 13, lineHeight: '20px', color: t.ink2 }}>{tag}</span> : null}
      </div>
    </div>
  );
  /** 四个时刻各做什么：稿 04、05 两屏共用 */
  const steps = () => {
    const list = [
      stepRow(T0, say(st.pre), { first: true, color: st.pre.length ? undefined : t.ink3 }),
      stepRow(A.plan.onStir, say(st.stir), { color: st.stir.length ? undefined : t.ink3 }),
      stepRow(T1, say(st.at), { solid: true, last: shown.limit === 0, tag: st.forced ? A.plan.tagAuto : A.plan.tagAt }),
    ];
    if (shown.limit > 0) list.push(stepRow(`${A.plan.latest} ${T2}`, say(st.again), { last: true, tag: A.plan.tagAgain }));
    return card(
      list.map((el, i) => <Fragment key={i}>{el}</Fragment>),
      { padding: '6px 16px' },
    );
  };

  // ───────────────────────── 4 唤醒 ─────────────────────────
  const planBody = () => {
    const share = Math.round((LEAD / (LEAD + shown.limit || 1)) * 100);
    const status = (
      <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, lineHeight: '18px', color: t.ink2, flex: 'none' }}>
        {synced ? <Svg d="check" size={15} w={2.2} color={t.tint} /> : null}
        {synced ? A.plan.synced : A.plan.pending}
      </span>
    );
    const hero = (
      <div style={{ margin: '0 16px', background: t.card, borderRadius: 26, padding: '16px 20px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 13, lineHeight: '18px', color: t.ink2 }}>{A.plan.getUp}</span>
            <span style={{ fontSize: 64, lineHeight: '64px', fontWeight: 600, letterSpacing: -2, fontVariantNumeric: 'tabular-nums' }}>{T1}</span>
          </div>
          {round('right', A.plan.edit, () => setSheet({ kind: 'getUp', value: settings.getUp, scope: 'always' }))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div role="img" aria-label={A.plan.bar(T0, T1, T2)} style={{ height: 12, borderRadius: 999, background: t.fill, overflow: 'hidden', display: 'flex', gap: 2 }}>
            <span style={{ width: `${share}%`, background: `linear-gradient(to right, ${t.tintFaint}, ${t.tint})` }} />
            <span style={{ flex: 1, background: `repeating-linear-gradient(135deg, ${t.tint} 0 2px, transparent 2px 6px)`, opacity: 0.6 }} />
          </div>
          <div style={{ position: 'relative', height: 16, fontSize: 12, lineHeight: '16px', color: t.ink2, fontVariantNumeric: 'tabular-nums' }}>
            <span style={{ position: 'absolute', left: 0 }}>{T0}</span>
            <span style={{ position: 'absolute', left: `${share}%`, transform: shown.limit > 0 ? 'translateX(-50%)' : 'translateX(-100%)', color: t.ink, fontWeight: 600 }}>{T1}</span>
            <span style={{ position: 'absolute', right: 0 }}>{T2}</span>
          </div>
        </div>
      </div>
    );
    const pickLimit = (n: number) => {
      if (n !== settings.limit) setSheet({ kind: 'limit', value: n, scope: 'always' });
    };
    return column(
      <>
        {safeTop}
        {bigTitle(A.plan.title, A.plan.setOn, status)}
        {hero}
        {gap(12)}
        {card(
          rows([
            row(A.plan.lead, { right: value(`${LEAD} ${C.min}`, true) }),
            row(A.plan.snooze, { sub: C.min, h: 64, right: segmented(SNOOZE_CHOICES, shown.limit, `${A.plan.snooze} · ${C.min}`, pickLimit) }),
            <button type="button" onClick={() => setScreen('wake')} style={{ ...PLAIN, width: '100%', minHeight: 52, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <span style={{ fontSize: 17, lineHeight: '22px' }}>{A.plan.methods}</span>
              {value(on.length === WAKE_ORDER.length ? A.plan.all : A.plan.some(on.length), true)}
            </button>,
          ]),
        )}
        {gap(20)}
        {sectionHead(A.plan.order)}
        {steps()}
      </>,
      sheet ? 24 : 110,
    );
  };

  // ───────────────────────── 5 唤醒方式 ─────────────────────────
  const wakeBody = () => {
    const W = A.wake;
    const tile = (key: WakeKey) => {
      const y = settings.on[key];
      const [name, sub] = W.keys[key];
      return (
        <button key={key} type="button" aria-pressed={y} onClick={() => flip(key)} style={{ height: 110, border: 0, borderRadius: 26, padding: 14, textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: y ? t.tintFill : t.card, color: y ? t.onTint : t.ink }}>
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: y ? t.onChip : t.fill }}>
              <Svg d={key} size={22} />
            </span>
            <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600 }}>{y ? A.on : A.off}</span>
          </span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 600 }}>{name}</span>
            <span style={{ fontSize: 13, lineHeight: '18px', color: y ? t.onSub : t.ink2 }}>{sub}</span>
          </span>
        </button>
      );
    };
    let more = '';
    if (st.forced) more = W.forced;
    else if (st.data === 'none' && settings.on.sound) more = W.soundAlone;
    else if (st.data === 'weak') more = W.weak;
    else if (on.length === 1 && on[0] === 'vibe') more = W.vibeAlone;
    else if (st.data === 'yes' && on.length > 1) more = W.versusSound;
    return column(
      <>
        {safeTop}
        <div style={{ height: 44, padding: '0 16px 8px', display: 'flex', alignItems: 'center' }}>{circle('left', A.back, () => setScreen('plan'))}</div>
        {bigTitle(W.title, W.sub)}
        <div style={{ margin: '0 16px', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>{WAKE_ORDER.map(tile)}</div>
        {gap(20)}
        {sectionHead(A.plan.order)}
        {steps()}
        {gap(12)}
        <div style={{ margin: '0 16px', borderRadius: 22, padding: '14px 16px', background: t.fill, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600 }}>{W.head[st.data]}</span>
          {more ? <span style={{ fontSize: 13, lineHeight: '18px', color: t.ink2 }}>{more}</span> : null}
          <span style={{ marginTop: 4, minHeight: 24, display: 'flex', alignItems: 'center', gap: 2, fontSize: 13, lineHeight: '18px', fontWeight: 600, color: t.tint }}>
            {W.all}
            <Svg d="right" size={14} w={2.2} />
          </span>
        </div>
      </>,
      24,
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
        {safeTop}
        {bigTitle(L.title, L.sub)}
        <div style={{ margin: '0 16px', background: t.card, borderRadius: 26, padding: '14px 20px 16px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 13, lineHeight: '18px', color: t.ink2 }}>{L.rise}</span>
            <span style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
              <span style={{ fontSize: 44, lineHeight: '46px', fontWeight: 600, letterSpacing: -1, fontVariantNumeric: 'tabular-nums' }}>{log.riseMin ?? '–'}</span>
              <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 600 }}>{C.min}</span>
            </span>
          </div>
          <span style={{ fontSize: 13, lineHeight: '18px', color: t.ink2, textAlign: 'right', paddingBottom: 4 }}>
            {L.avg[0]}
            <br />
            {L.avg[1]}
          </span>
        </div>
        {gap(12)}
        {card(log.entries.map(item), { padding: '8px 16px' })}
      </>,
      110,
    );
  };

  // ───────────────────────── 1–3 首次设置 ─────────────────────────
  const setupNav = (n: number, back?: () => void) => (
    <div style={{ height: 44, padding: '0 16px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      {back ? circle('left', A.prev, back) : <span style={{ width: 44 }} />}
      <div role="img" aria-label={A.setup.step(n)} style={{ display: 'flex', gap: 6 }}>
        {[1, 2, 3].map((i) => (
          <span key={i} style={{ width: i === n ? 22 : 8, height: 8, borderRadius: 999, background: i <= n ? t.tint : t.track }} />
        ))}
      </div>
      <span style={{ width: 44 }} />
    </div>
  );
  const setup1 = () => {
    const K = A.setup.check;
    // 逐项测试：正在测的那一项，或者还没测的第一项，右边是按钮；测过的打勾；后面的写「未测试」
    const current = test ?? TEST_ORDER.find((x) => !tested.has(x)) ?? null;
    const state = (key: TestKind) => {
      if (key === current) {
        const running = test === key;
        return (
          <button type="button" onClick={() => (running ? onStopTest() : onTest(key))} style={{ flex: 'none', height: 44, padding: 0, border: 0, background: 'transparent', display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
            <span style={{ height: 34, padding: '0 16px', borderRadius: 999, background: t.tintFill, color: t.onTint, fontSize: 15, lineHeight: '20px', fontWeight: 600, display: 'flex', alignItems: 'center' }}>{running ? K.stop : K.test}</span>
          </button>
        );
      }
      if (tested.has(key)) {
        return (
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 15, lineHeight: '20px', color: t.ink2, flex: 'none' }}>
            <Svg d="check" size={16} w={2.2} color={t.tint} />
            {K.done}
          </span>
        );
      }
      return <span style={{ fontSize: 15, lineHeight: '20px', color: t.ink3, flex: 'none' }}>{K.todo}</span>;
    };
    return column(
      <>
        {safeTop}
        {setupNav(1)}
        {bigTitle(K.title, K.sub)}
        <div style={{ margin: '0 16px', height: 164, background: t.card, borderRadius: 26, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="322" height="116" viewBox="0 0 300 108" fill="none" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={K.bed} style={{ display: 'block', width: 322, height: 116, flex: 'none' }}>
            <path d="M8 100h284" stroke={t.line} strokeWidth="1.5" />
            <path d="M52 86v14M262 86v14" stroke={t.ink2} strokeWidth="2" />
            <rect x="36" y="78" width="242" height="8" rx="4" stroke={t.ink2} strokeWidth="2" />
            <rect x="28" y="20" width="8" height="66" rx="4" stroke={t.ink2} strokeWidth="2" />
            <path d="M40 22h18" stroke={t.ink2} strokeWidth="4" />
            <path d="M58 72h212" stroke={t.line} strokeWidth="2" strokeDasharray="1 7" />
            <path d="M58 42l84 28l54-12l74 14" stroke={t.tint} strokeWidth="10" />
          </svg>
        </div>
        {gap(12)}
        {card(rows(TEST_ORDER.map((key) => row(K.items[key][0], { sub: K.items[key][1], right: state(key) }))))}
        {footNote(A.set.foot)}
      </>,
      124,
    );
  };
  const setup2 = () => {
    const side = (label: string, v: 1 | -1, arrow: string) => {
      const y = shown.side === v;
      return (
        <button type="button" aria-pressed={y} onClick={() => set({ side: v })} style={{ height: 204, padding: '16px 0 14px', borderRadius: 26, boxSizing: 'border-box', border: `2px solid ${y ? t.tint : 'transparent'}`, background: y ? t.tintSoft : t.card, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', color: y ? t.tint : t.ink2 }}>
          <svg width="124" height="124" viewBox="0 0 124 124" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'block', width: 124, height: 124, flex: 'none' }}>
            <rect x="30" y="8" width="64" height="108" rx="12" fill={t.card} />
            <rect x="40" y="18" width="44" height="18" rx="7" />
            <path d={arrow} />
          </svg>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 17, lineHeight: '22px', fontWeight: y ? 600 : 400, color: y ? t.tint : t.ink }}>
            {y ? <Svg d="check" size={18} w={2.4} /> : null}
            {label}
          </span>
        </button>
      );
    };
    return column(
      <>
        {safeTop}
        {setupNav(2, () => setScreen('setup1'))}
        {bigTitle(A.setup.side.title, A.setup.side.sub)}
        <div role="group" aria-label={A.setup.side.title} style={{ margin: '0 16px', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
          {side(A.set.left, -1, 'M30 70H6M14 62l-8 8l8 8')}
          {side(A.set.right, 1, 'M94 70h24M110 62l8 8l-8 8')}
        </div>
        {gap(12)}
        {card(
          rows([
            <button type="button" onClick={() => setSheet({ kind: 'getUp', value: settings.getUp, scope: 'always' })} style={{ ...PLAIN, width: '100%' }}>
              {row(A.plan.getUp, { right: value(T1, true) })}
            </button>,
            row(A.plan.lead, { right: value(`${LEAD} ${C.min}`, true) }),
          ]),
        )}
      </>,
      124,
    );
  };
  const setup3 = () => {
    const U = A.setup.auto;
    return column(
      <>
        {safeTop}
        {setupNav(3, () => setScreen('setup2'))}
        {bigTitle(U.title, U.sub)}
        {card(
          rows([
            row(A.set.move, { sub: U.moveSub, right: toggle(settings.on.move, A.set.move, () => flip('move')) }),
            row(A.set.flatAt, { sub: U.flatAtSub, right: toggle(ui.flatAt, A.set.flatAt, () => setUi((u) => ({ ...u, flatAt: !u.flatAt }))) }),
            row(U.flatAsleep, { sub: U.flatAsleepSub, right: toggle(ui.flatAsleep, U.flatAsleep, () => setUi((u) => ({ ...u, flatAsleep: !u.flatAsleep }))) }),
            row(A.set.night, { sub: U.nightSub, right: toggle(settings.nightLight, A.set.night, () => set({ nightLight: !settings.nightLight })) }),
          ]),
        )}
        {footNote(U.foot)}
      </>,
      124,
    );
  };

  // ───────────────────────── 8 设置 ─────────────────────────
  const settingsBody = () => {
    const S = A.set;
    return column(
      <>
        {safeTop}
        {bigTitle(S.title)}
        {sectionHead(S.bed)}
        {card(
          rows([
            row(S.flatAt, { sub: S.flatAtTime, right: toggle(ui.flatAt, S.flatAt, () => setUi((u) => ({ ...u, flatAt: !u.flatAt }))) }),
            row(S.night, { right: toggle(settings.nightLight, S.night, () => set({ nightLight: !settings.nightLight })) }),
          ]),
        )}
        {gap(20)}
        {sectionHead(S.wake)}
        {card(
          rows([
            <button type="button" onClick={() => setSheet({ kind: 'side', value: settings.side })} style={{ ...PLAIN, width: '100%' }}>
              {row(S.side, { right: value(shown.side === 1 ? S.right : S.left, true) })}
            </button>,
            row(S.move, { right: toggle(settings.on.move, S.move, () => flip('move')) }),
          ]),
        )}
        {gap(20)}
        {sectionHead(S.general)}
        {card(
          rows([
            row(S.auto, { sub: S.autoSub, right: toggle(ui.auto, S.auto, () => setUi((u) => ({ ...u, auto: !u.auto }))) }),
            row(S.record, { right: toggle(ui.record, S.record, () => setUi((u) => ({ ...u, record: !u.record }))) }),
            row(S.data, { right: <Svg d="right" size={18} w={2} color={t.ink3} /> }),
          ]),
        )}
        {footNote(S.foot, { padding: '14px 32px 0', textAlign: 'center' })}
      </>,
      sheet ? 24 : 110,
    );
  };

  // ───────────────────────── 6 改一项时升起的浮层 ─────────────────────────
  const sheetNode = () => {
    if (!sheet) return null;
    const close = () => setSheet(null);
    const option = (label: string, y: boolean, pick: () => void) => (
      <button type="button" role="radio" aria-checked={y} onClick={pick} style={{ minHeight: 56, padding: 0, border: 0, background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', textAlign: 'left' }}>
        <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: y ? 600 : 400 }}>{label}</span>
        <span style={{ width: 24, height: 24, borderRadius: '50%', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', background: y ? t.tintFill : 'transparent', border: y ? '0' : `2px solid ${t.track}`, color: t.onTint }}>{y ? <Svg d="check" size={16} w={2.6} /> : null}</span>
      </button>
    );
    const group = (label: string, a: ReactNode, b: ReactNode) => (
      <div role="radiogroup" aria-label={label} style={{ background: t.card, borderRadius: 20, padding: '0 16px', display: 'flex', flexDirection: 'column' }}>
        {a}
        {sepLine}
        {b}
      </div>
    );
    const note = (s: string) => <p style={{ margin: 0, padding: '10px 16px 16px', fontSize: 13, lineHeight: '18px', color: t.ink2 }}>{s}</p>;
    let title: string;
    let inner: ReactNode;
    let done: () => void;
    if (sheet.kind === 'side') {
      title = A.set.side;
      inner = (
        <>
          {group(
            A.set.side,
            option(A.set.left, sheet.value === -1, () => setSheet({ ...sheet, value: -1 })),
            option(A.set.right, sheet.value === 1, () => setSheet({ ...sheet, value: 1 })),
          )}
          {note(A.sheet.sideNote)}
        </>
      );
      done = () => set({ side: sheet.value });
    } else {
      const scope = group(
        A.sheet.scope,
        option(A.sheet.once, sheet.scope === 'once', () => setSheet({ ...sheet, scope: 'once' })),
        option(A.sheet.always, sheet.scope === 'always', () => setSheet({ ...sheet, scope: 'always' })),
      );
      if (sheet.kind === 'limit') {
        title = `${A.plan.snooze} ${sheet.value} ${C.min}`;
        inner = (
          <>
            {scope}
            {note(A.sheet.note)}
          </>
        );
        done = () => set({ limit: sheet.value }, sheet.scope);
      } else {
        title = A.plan.getUp;
        inner = (
          <>
            <div style={{ background: t.card, borderRadius: 20, padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              {round('left', A.sheet.earlier, () => setSheet({ ...sheet, value: sheet.value - GET_UP.step }), sheet.value <= GET_UP.min)}
              <span style={{ fontSize: 44, lineHeight: '46px', fontWeight: 600, letterSpacing: -1, fontVariantNumeric: 'tabular-nums' }}>{clockOf(absOf(sheet.value))}</span>
              {round('right', A.sheet.later, () => setSheet({ ...sheet, value: sheet.value + GET_UP.step }), sheet.value >= GET_UP.max)}
            </div>
            {gap(12)}
            {scope}
            {note(A.sheet.note)}
          </>
        );
        done = () => set({ getUp: sheet.value }, sheet.scope);
      }
    }
    return (
      <>
        <div aria-hidden="true" onClick={close} style={{ position: 'absolute', inset: 0, background: t.dim }} />
        <div role="dialog" aria-label={title} style={{ position: 'absolute', left: 8, right: 8, bottom: 8, borderRadius: 36, padding: '8px 16px 16px', display: 'flex', flexDirection: 'column', background: t.sheet, WebkitBackdropFilter: 'blur(30px) saturate(1.7)', backdropFilter: 'blur(30px) saturate(1.7)', border: `1px solid ${t.glassLine}`, boxShadow: `0 -6px 40px rgba(15,19,23,0.22), ${t.glassTop}` }}>
          <div aria-hidden="true" style={{ alignSelf: 'center', width: 36, height: 5, borderRadius: 999, background: t.track }} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 4px 12px' }}>
            <h2 style={{ margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 700 }}>{title}</h2>
            <button type="button" aria-label={A.cancel} onClick={close} style={{ ...PLAIN, width: 44, height: 44, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ width: 30, height: 30, borderRadius: '50%', background: t.fill, display: 'flex', alignItems: 'center', justifyContent: 'center', color: t.ink2 }}>
                <Svg d="close" size={16} w={2.2} />
              </span>
            </button>
          </div>
          {inner}
          {primary(A.done, () => {
            done();
            close();
          })}
        </div>
      </>
    );
  };

  let body: ReactNode;
  let tab: Tab | null = null;
  let action: ReactNode = null;
  if (screen === 'plan') {
    body = planBody();
    tab = 'plan';
  } else if (screen === 'wake') {
    body = wakeBody();
  } else if (screen === 'log') {
    body = logBody();
    tab = 'log';
  } else if (screen === 'set') {
    body = settingsBody();
    tab = 'set';
  } else if (screen === 'setup1') {
    body = setup1();
    action = bottomAction(A.next, () => setScreen('setup2'));
  } else if (screen === 'setup2') {
    body = setup2();
    action = bottomAction(A.next, () => setScreen('setup3'));
  } else {
    body = setup3();
    action = bottomAction(A.done, () => setScreen('plan'));
  }

  return (
    <div ref={boxRef} className="sa-phone" data-theme={t.name}>
      <div
        className="sa-app"
        lang={lang === 'zh' ? 'zh-Hans' : 'en'}
        style={{ width: APP_SCREEN.w, height: APP_SCREEN.h, boxSizing: 'border-box', overflow: 'hidden', background: t.bg, color: t.ink, fontFamily: FONT, WebkitFontSmoothing: 'antialiased', borderRadius: APP_SCREEN.radius, transform: `scale(${k || 1})`, visibility: k ? 'visible' : 'hidden' }}
      >
        <Fragment key={screen}>{body}</Fragment>
        {tab && !sheet ? tabbar(tab) : null}
        {action}
        {sheetNode()}
      </div>
    </div>
  );
}
