'use client';

import { useState, type ReactNode } from 'react';
import { LEAD, SNOOZE_CHOICES, absOf, clockOf, type BedSettings, type LogEntry, type TestKind } from '../../src/lib/sleep/night-sim';
import { WAKE_ORDER, onList, stagesOf, type WakeKey } from '../../src/lib/sleep/wake-plan';
import { SIM_COPY, sayActs, type SimLang } from './sleepAppCopy';

/**
 * Lab 3-2 左边的手机屏：界面精细稿（项目三_App规划.md §10，Claude Design 画布）里的四屏改写成站上的组件。
 * 唤醒（稿 04）· 唤醒方式（稿 05）· 记录（稿 07）· 设置（稿 08 里对床起作用的三行）· 设备检测（稿 01）。
 * 视觉规则照画布的深色那一套：内容用不透明的卡片，只有标签栏和返回键是玻璃；圆角从外到内一级级变小；只用一种石板蓝。
 * 尺寸全部用 em 写，整块屏跟着外面给的字号一起缩放（sleep-app.css 里按台架的高度给字号）。
 *
 * 这里只管屏上显示什么、点了以后把什么交出去；床怎么执行在 SleepAppBench 与 src/lib/sleep/night-sim.ts。
 */

type Screen = 'wake' | 'methods' | 'log' | 'set' | 'check';
export type AppLog = { entries: LogEntry[]; riseMin: number | null };

const IC = {
  light: 'M12 8.3a3.7 3.7 0 1 0 0 7.4a3.7 3.7 0 1 0 0-7.4zM12 3.2v2M12 18.8v2M3.2 12h2M18.8 12h2M5.8 5.8l1.4 1.4M16.8 16.8l1.4 1.4M5.8 18.2l1.4-1.4M16.8 7.2l1.4-1.4',
  vibe: 'M12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2zM8.4 8.5a5 5 0 0 0 0 7M15.6 8.5a5 5 0 0 1 0 7M5.4 6a9 9 0 0 0 0 12M18.6 6a9 9 0 0 1 0 12',
  sound: 'M9.5 17.5V6.5l9-2v11M9.5 17.5a2.3 2.3 0 1 1-4.6 0a2.3 2.3 0 1 1 4.6 0zM18.5 15.5a2.3 2.3 0 1 1-4.6 0a2.3 2.3 0 1 1 4.6 0z',
  move: 'M3 18.5h18M5 18.5v2M19 18.5v2M4 14.5h7.5l7.5-6.5',
  floor: 'M3.5 9.5h17v4.5h-17zM7 17.5v2M12 17.5v2.5M17 17.5v2',
  right: 'M9.5 6l6 6l-6 6',
  left: 'M14.5 6l-6 6l6 6',
  minus: 'M6 12h12',
  plus: 'M6 12h12M12 6v12',
  wake: 'M3.5 18.5h17M7 18.5a5 5 0 0 1 10 0M12 6.5v2.5M5.4 10.4l1.6 1.6M18.6 10.4l-1.6 1.6',
  log: 'M9 7h10.5M9 12h10.5M9 17h10.5M4.6 7h.01M4.6 12h.01M4.6 17h.01',
  set: 'M4 8h8.5M17.5 8H20M4 16h2.5M11.5 16H20M15 5.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5zM9 13.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z',
} as const;
const TEST_ICON: Record<TestKind, keyof typeof IC> = { lamp: 'light', vibe: 'vibe', sound: 'sound', move: 'move', floor: 'floor' };
const TEST_ORDER: TestKind[] = ['lamp', 'vibe', 'sound', 'move', 'floor'];

/** 图标的宽高写在 style 上：.lab-fig svg 有一条 width:100% 的规则，不写会被撑满 */
const Icon = ({ d, size = 1.5 }: { d: keyof typeof IC; size?: number }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ width: `${size}em`, height: `${size}em`, flex: 'none' }}>
    <path d={IC[d]} />
  </svg>
);

const Switch = ({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} className="sa-switch" onClick={() => onChange(!on)}>
    <i />
  </button>
);

function Choice<T extends string | number>({ value, options, label, onChange }: { value: T; options: readonly { key: T; label: string }[]; label: string; onChange: (v: T) => void }) {
  return (
    <span className="sa-choice" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.key)} type="button" role="radio" aria-checked={o.key === value} onClick={() => onChange(o.key)}>
          {o.label}
        </button>
      ))}
    </span>
  );
}

export function SleepAppPhone({
  lang,
  settings,
  onSettings,
  synced,
  log,
  test,
  tested,
  onTest,
  onStopTest,
}: {
  lang: SimLang;
  settings: BedSettings;
  onSettings: (next: BedSettings) => void;
  /** 床上存的就是 App 里现在这一份 */
  synced: boolean;
  /** 床交回来的那一晚的记录；还没有是 null */
  log: AppLog | null;
  /** 正在测试的那一项 */
  test: TestKind | null;
  tested: ReadonlySet<TestKind>;
  onTest: (k: TestKind) => void;
  onStopTest: () => void;
}) {
  const C = SIM_COPY[lang];
  const A = C.app;
  const [screen, setScreen] = useState<Screen>('wake');
  const tab = screen === 'methods' ? 'wake' : screen === 'check' ? 'set' : screen;
  const g = absOf(settings.getUp);
  const on = onList(settings.on);
  const st = stagesOf(on);
  const set = (patch: Partial<BedSettings>) => onSettings({ ...settings, ...patch });
  const say = (list: Parameters<typeof sayActs>[1]) => (list.length ? sayActs(C, list) : A.wake.none);

  const head = (title: string, sub: ReactNode, back?: Screen) => (
    <header className="sa-head">
      {back ? (
        <button type="button" className="sa-back" aria-label={A.back} onClick={() => setScreen(back)}>
          <Icon d="left" size={1.4} />
        </button>
      ) : null}
      <h3>{title}</h3>
      <p>{sub}</p>
    </header>
  );

  let body: ReactNode;
  if (screen === 'wake') {
    const steps: { when: string; what: string; tag?: string }[] = [];
    if (st.pre.length) steps.push({ when: clockOf(g - LEAD), what: say(st.pre) });
    if (st.stir.length) steps.push({ when: A.wake.onStir, what: say(st.stir) });
    steps.push({ when: clockOf(g), what: say(st.at), tag: A.wake.tagAt });
    if (settings.limit > 0) steps.push({ when: `${A.wake.latest} ${clockOf(g + settings.limit)}`, what: say(st.again), tag: A.wake.tagAgain });
    body = (
      <>
        {head(A.wake.title, synced ? A.wake.synced : A.wake.next)}
        <section className="sa-card sa-hero">
          <span className="sa-cap">{A.wake.getUp}</span>
          <div className="sa-hero__row">
            <button type="button" className="sa-round" aria-label={A.wake.earlier} disabled={settings.getUp <= 5 * 60} onClick={() => set({ getUp: settings.getUp - 5 })}>
              <Icon d="minus" size={1.3} />
            </button>
            <b className="sa-hero__time">{clockOf(g)}</b>
            <button type="button" className="sa-round" aria-label={A.wake.later} disabled={settings.getUp >= 10 * 60} onClick={() => set({ getUp: settings.getUp + 5 })}>
              <Icon d="plus" size={1.3} />
            </button>
          </div>
          <div className="sa-bar" aria-hidden="true">
            <i className="sa-bar__lead" style={{ flexGrow: LEAD }} />
            {settings.limit > 0 ? <i className="sa-bar__snooze" style={{ flexGrow: settings.limit }} /> : null}
          </div>
          <div className="sa-bar__ticks" aria-hidden="true">
            <span style={{ left: 0 }}>{clockOf(g - LEAD)}</span>
            <span style={{ left: `${(LEAD / (LEAD + settings.limit)) * 100}%`, transform: settings.limit > 0 ? 'translateX(-50%)' : 'translateX(-100%)' }}>{clockOf(g)}</span>
            {settings.limit > 0 ? <span style={{ right: 0 }}>{clockOf(g + settings.limit)}</span> : null}
          </div>
        </section>
        <section className="sa-card">
          <div className="sa-row">
            <span>{A.wake.lead}</span>
            <span className="sa-val">{LEAD} {C.min}</span>
          </div>
          <div className="sa-row">
            <span>
              {A.wake.snooze}
              <small>{C.min}</small>
            </span>
            <Choice value={settings.limit} label={A.wake.snooze} options={SNOOZE_CHOICES.map((n) => ({ key: n, label: String(n) }))} onChange={(v) => set({ limit: v })} />
          </div>
          <button type="button" className="sa-row sa-row--link" onClick={() => setScreen('methods')}>
            <span>{A.wake.methods}</span>
            <span className="sa-val">
              {on.length === WAKE_ORDER.length ? A.wake.all : on.length ? on.map((k) => A.methods.keys[k][0]).join(C.sep) : A.wake.none}
              <Icon d="right" size={1.1} />
            </span>
          </button>
        </section>
        <h4 className="sa-sec">{A.wake.order}</h4>
        <section className="sa-card sa-steps">
          {steps.map((s, i) => (
            <div key={i} className="sa-step">
              <span className="sa-step__when">{s.when}</span>
              <span className="sa-step__what">
                {s.what}
                {s.tag ? <small>{s.tag}</small> : null}
              </span>
            </div>
          ))}
        </section>
      </>
    );
  } else if (screen === 'methods') {
    const M = A.methods;
    const more = st.forced ? M.forced : st.data === 'none' && settings.on.sound ? M.soundAlone : st.data === 'weak' ? M.weak : on.join('+') === 'vibe' ? M.vibeAlone : st.data === 'yes' && on.length > 1 ? M.versusSound : '';
    const rows: [string, string, string?][] = [
      [M.rows[0], say(st.pre)],
      [M.rows[1], say(st.stir)],
      [M.rows[2], say(st.at), st.forced ? M.auto : undefined],
    ];
    if (settings.limit > 0) rows.push([M.rows[3], say(st.again)]);
    body = (
      <>
        {head(M.title, M.sub, 'wake')}
        <div className="sa-tiles">
          {WAKE_ORDER.map((k: WakeKey) => (
            <button key={k} type="button" className="sa-tile" aria-pressed={settings.on[k]} onClick={() => set({ on: { ...settings.on, [k]: !settings.on[k] } })}>
              <Icon d={k} size={1.7} />
              <b>{M.keys[k][0]}</b>
              <small>{M.keys[k][1]}</small>
            </button>
          ))}
        </div>
        <section className="sa-card">
          {rows.map(([k, v, tag]) => (
            <div key={k} className="sa-row sa-row--stack">
              <span className="sa-cap">{k}</span>
              <span>
                {v}
                {tag ? <small className="sa-tag">{tag}</small> : null}
              </span>
            </div>
          ))}
        </section>
        <p className="sa-note">
          <b>{M.head[st.data]}</b>
          {more ? <span>{more}</span> : null}
        </p>
      </>
    );
  } else if (screen === 'log') {
    body = (
      <>
        {head(A.log.title, log ? A.log.sub : C.noLog[1])}
        {log ? (
          <>
            {log.riseMin !== null ? (
              <section className="sa-card sa-hero sa-hero--log">
                <span className="sa-cap">{A.log.rise}</span>
                <b className="sa-hero__time">
                  {log.riseMin}
                  <small>{C.min}</small>
                </b>
              </section>
            ) : null}
            <section className="sa-card sa-steps">
              {log.entries.map((e, i) => (
                <div key={i} className="sa-step">
                  <span className="sa-step__when">{clockOf(e.at)}</span>
                  <span className="sa-step__what">
                    {sayActs(C, e.what)}
                    <small>{C.why[e.why]}</small>
                  </span>
                </div>
              ))}
            </section>
          </>
        ) : (
          <p className="sa-empty">{C.noLog[0]}</p>
        )}
      </>
    );
  } else if (screen === 'set') {
    const S = A.set;
    body = (
      <>
        {head(S.title, synced ? A.wake.synced : A.wake.next)}
        <section className="sa-card">
          <div className="sa-row">
            <span>
              {S.side}
              <small>{S.sideSub}</small>
            </span>
            <Choice value={settings.side} label={S.side} options={[{ key: -1 as const, label: S.left }, { key: 1 as const, label: S.right }]} onChange={(v) => set({ side: v })} />
          </div>
          <div className="sa-row">
            <span>
              {S.night}
              <small>{S.nightSub}</small>
            </span>
            <Switch on={settings.nightLight} label={S.night} onChange={(v) => set({ nightLight: v })} />
          </div>
        </section>
        <section className="sa-card">
          <button type="button" className="sa-row sa-row--link" onClick={() => setScreen('check')}>
            <span>{S.check}</span>
            <span className="sa-val">
              {tested.size}/{TEST_ORDER.length}
              <Icon d="right" size={1.1} />
            </span>
          </button>
        </section>
        <p className="sa-foot">{S.foot}</p>
      </>
    );
  } else {
    const K = A.check;
    body = (
      <>
        {head(K.title, K.sub, 'set')}
        <section className="sa-card">
          {TEST_ORDER.map((k) => {
            const running = test === k;
            const [name, sub] = K.items[k];
            return (
              <div key={k} className={`sa-row${running ? ' is-live' : ''}`}>
                <span className="sa-row__lead">
                  <Icon d={TEST_ICON[k]} size={1.35} />
                  <span>
                    {name}
                    {sub || tested.has(k) ? <small>{tested.has(k) && !running ? K.done : sub}</small> : null}
                  </span>
                </span>
                <button type="button" className="sa-pill" disabled={test !== null && !running} onClick={() => (running ? onStopTest() : onTest(k))}>
                  {running ? K.stop : K.test}
                </button>
              </div>
            );
          })}
        </section>
        <p className="sa-foot">{A.set.foot}</p>
      </>
    );
  }

  return (
    <div className="sa-phone" lang={lang === 'zh' ? 'zh-Hans' : 'en'}>
      <div className="sa-screen" key={screen}>
        {body}
      </div>
      <nav className="sa-tab" aria-label={C.title}>
        {(['wake', 'log', 'set'] as const).map((k) => (
          <button key={k} type="button" aria-current={tab === k ? 'page' : undefined} onClick={() => setScreen(k)}>
            <Icon d={k} size={1.45} />
            <span>{A.tabs[k]}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
