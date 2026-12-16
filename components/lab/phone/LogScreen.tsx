import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import type { AppSettings, NightLog } from '../../../src/lib/sleep/app-plan';
import type { AppTheme } from '../../../src/lib/sleep/app-ui';
import { AVERAGE, ZONES, bodyAt, changedIn, firstOf, flat, levelOf, nearest, sameLevel, shareOf, wayOf, timeAt, viewOfLog, waysOf, withLevel, zoneAt, type Level, type LogView, type Zone } from '../../../src/lib/sleep/log-view';
import { clockOf, type LevelKey, type LogEntry } from '../../../src/lib/sleep/night-sim';
import { SIM_COPY, sayActs, type SimLang } from '../sleepAppCopy';
import { PLAIN, Svg, refuse, type Kit } from './screens';
import { holdBusy } from './motion';

/**
 * 07 记录（界面稿，与出稿脚本的 logBody 逐行对应）。
 * 上面三个数：睡眠、入睡、起床用时，各写和近两周平均差多少。
 * 中间一条是整晚：深色 = 睡着，浅色 = 清醒，断开 = 离床，圆点 = 床做的动作；拖游标看任何一刻，松手停到最近的一件事上。
 * 下面是这一段里的每一件事；床自己做的动作能展开，选下次正常、减半还是停用，改的是床的设定，下一晚照着做。
 */
const LEVELS: readonly Level[] = ['full', 'half', 'off'];
/** 游标两头各留出半个把手 */
const PAD = 10;
const leftOf = (v: LogView, t: number): string => `calc(${PAD}px + (100% - ${PAD * 2}px) * ${shareOf(v, t).toFixed(5)})`;

export function LogScreen({ t, K, lang, log, app, onApp }: { t: AppTheme; K: Kit; lang: SimLang; log: NightLog; app: AppSettings; onApp: (next: AppSettings) => void }) {
  const C = SIM_COPY[lang];
  const L = C.app.log;
  const v = useMemo(() => viewOfLog(log), [log]);
  const [seen, setSeen] = useState(log);
  const [sel, setSel] = useState<LogEntry | null>(() => v && firstOf(v, 'morning'));
  const [open, setOpen] = useState(true);
  /** 正拖着：手底下是几点 */
  const [drag, setDrag] = useState<number | null>(null);
  const strip = useRef<HTMLDivElement | null>(null);
  /** 刚按的那一组分段：停不掉时晃它 */
  const hit = useRef<HTMLDivElement | null>(null);
  if (seen !== log) {
    setSeen(log);
    setSel(v && firstOf(v, 'morning'));
    setOpen(true);
    setDrag(null);
  }
  if (!v || !sel) return K.card(K.row(L.empty));

  const at = drag ?? flat(sel.at);
  // 停在一件事上时认这件事所在的那一段：入睡那一刻算睡前的最后一件
  const zone: Zone = drag === null ? (ZONES.find((z) => v.entries[z].includes(sel)) ?? 'morning') : zoneAt(v, at);
  const all = ZONES.flatMap((z) => v.entries[z]);
  const near = (x: number): LogEntry => nearest(v, x);
  const clock = (x: number) => clockOf((x + 1440) % 1440);

  const down = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0 || !e.isPrimary) return;
    const el = e.currentTarget;
    const timeOf = (clientX: number): number => {
      const r = strip.current!.getBoundingClientRect();
      const pad = (PAD * r.width) / strip.current!.offsetWidth;
      return timeAt(v, (clientX - r.left - pad) / (r.width - pad * 2));
    };
    el.setPointerCapture(e.pointerId);
    let x = timeOf(e.clientX);
    setDrag(x);
    const move = (ev: PointerEvent): void => {
      if (ev.pointerId !== e.pointerId) return;
      holdBusy(120);
      x = timeOf(ev.clientX);
      setDrag(x);
    };
    const up = (ev: PointerEvent): void => {
      if (ev.pointerId !== e.pointerId) return;
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      setDrag(null);
      if (ev.type === 'pointercancel') return;
      setSel(near(x));
      setOpen(true);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  const onKey = (e: KeyboardEvent): void => {
    const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    setSel(all[Math.max(0, Math.min(all.length - 1, all.indexOf(sel) + by))]);
  };
  const put = (way: LevelKey, level: Level, el: HTMLElement): void => {
    const next = withLevel(app, way, level);
    if (next) onApp(next);
    else refuse(el);
  };

  // ── 三个数
  const diff = (d: number, [more, less]: readonly [string, string]): string => (d === 0 ? L.same : L.diff(Math.abs(d), d > 0 ? more : less));
  const stat = (label: string, parts: [string, string?][], note: string, grow = 1) => (
    <div style={{ flex: grow, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <span style={{ fontSize: 13, lineHeight: '18px', color: t.ink2 }}>{label}</span>
      <span style={{ display: 'flex', alignItems: 'baseline', gap: 3, whiteSpace: 'nowrap' }}>
        {parts.map(([n, unit], i) => (
          <span key={i} style={{ display: 'contents' }}>
            <span style={{ fontSize: 28, lineHeight: '34px', fontWeight: 600, letterSpacing: -0.5, fontVariantNumeric: 'tabular-nums' }}>{n}</span>
            {unit ? <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600 }}>{unit}</span> : null}
          </span>
        ))}
      </span>
      <span style={{ height: 18, fontSize: 13, lineHeight: '18px', color: t.ink2, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{note}</span>
    </div>
  );
  const none: [string, string?][] = [[C.app.home.none]];
  const slept = log.asleep !== null;

  // ── 一件事
  const list = v.entries[zone];
  const hot = drag === null ? sel : near(at);
  const item = (e: LogEntry, i: number) => {
    const on = e === hot;
    const ways = waysOf(e);
    const shown = on && open && drag === null && ways.length > 0;
    const changed = changedIn(app, e);
    const same = sameLevel(e, changed);
    const names = (list: readonly LevelKey[]) => list.map((k) => L.ways[k]).join(C.sep);
    const past = sameLevel(e, (e.half ?? []).map((x) => ({ way: wayOf(x)!, level: 'half' })));
    return (
      <div key={`${e.at}|${e.why}`} className="sa-log" style={{ margin: '0 -8px', padding: '0 8px', borderRadius: 18, background: on ? t.tintSoft : 'transparent' }}>
        <button
          type="button"
          aria-expanded={ways.length ? shown : undefined}
          aria-current={on || undefined}
          onClick={() => {
            setOpen(on && ways.length ? !open : true);
            setSel(e);
          }}
          style={{ ...PLAIN, width: '100%', display: 'flex', gap: 12, minHeight: 44 }}
        >
          <span style={{ width: 40, flex: 'none', paddingTop: 3, fontSize: 13, lineHeight: '20px', color: t.ink2, fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}>{clockOf(e.at)}</span>
          <span style={{ width: 9, flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <span style={{ width: 1, height: 8, background: i === 0 ? 'transparent' : t.line }} />
            <span style={{ width: 9, height: 9, borderRadius: '50%', boxSizing: 'border-box', border: `2px solid ${t.tint}`, background: on ? t.tint : t.card }} />
            <span style={{ width: 1, flex: 1, background: i === list.length - 1 || shown ? 'transparent' : t.line }} />
          </span>
          <span style={{ flex: 1, minWidth: 0, padding: '3px 0', display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: on ? 600 : 400 }}>{sayActs(C, e.what)}</span>
            <span style={{ fontSize: 13, lineHeight: '18px', color: t.ink2 }}>
              {C.why[e.why]}
              {past ? ` · ${L.wasHalf(names(past.ways))}` : ''}
              {changed.length ? <span style={{ color: t.tint, fontWeight: 600 }}> · {same ? L.next(names(same.ways), L.levels[same.level]) : L.nextMixed}</span> : null}
            </span>
          </span>
          {ways.length ? (
            <span className="sa-log__chev" style={{ flex: 'none', alignSelf: 'center', transform: `rotate(${shown ? -90 : 90}deg)` }}>
              <Svg d="right" size={18} w={2} color={on ? t.tint : t.ink3} />
            </span>
          ) : null}
        </button>
        {ways.length ? (
          <div className="sa-log__more" inert={!shown} style={{ display: 'grid', gridTemplateRows: shown ? '1fr' : '0fr' }}>
            <div style={{ minHeight: 0, overflow: 'hidden', paddingLeft: 73 }}>
              {ways.map(({ way }) => (
                <div key={way} style={{ height: 48, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontSize: 13, lineHeight: '44px', whiteSpace: 'nowrap' }}>{L.nextOf(L.ways[way])}</span>
                  <div onClickCapture={(ev) => { hit.current = ev.currentTarget; }}>{K.segmented(LEVELS.map((x) => L.levels[x]), L.levels[levelOf(app, way)], L.nextOf(L.ways[way]), (x) => put(way, LEVELS.find((k) => L.levels[k] === x)!, hit.current!))}</div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <>
      <div style={{ margin: '0 16px', background: t.card, borderRadius: 26, padding: '14px 16px 14px 20px', display: 'flex', gap: 12 }}>
        {stat(L.sleep, slept ? [[String(Math.floor(v.sleep / 60)), L.h], [String(v.sleep % 60), L.m]] : none, slept ? diff(v.sleep - AVERAGE.sleep, L.longer) : '', 1.5)}
        {stat(L.asleep, slept ? [[clockOf(log.asleep!)]] : none, slept ? diff(Math.floor(flat(log.asleep!)) - AVERAGE.asleep, L.later) : '')}
        {stat(L.rise, log.riseMin === null ? none : [[String(log.riseMin), C.min]], log.riseMin === null ? '' : diff(log.riseMin - AVERAGE.rise, L.longer))}
      </div>
      {K.gap(12)}
      <div style={{ margin: '0 16px', background: t.card, borderRadius: 26, padding: '12px 16px 14px', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ padding: '0 4px', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{clock(at)}</span>
          <span style={{ fontSize: 15, lineHeight: '20px', color: t.ink2 }}>{L.body[bodyAt(v, at)]}</span>
        </div>
        <div
          ref={strip}
          data-own=""
          className={`sa-night${drag === null ? '' : ' is-held'}`}
          role="slider"
          tabIndex={0}
          aria-label={L.strip}
          aria-valuemin={0}
          aria-valuemax={all.length - 1}
          aria-valuenow={all.indexOf(hot)}
          aria-valuetext={`${clock(at)} ${L.body[bodyAt(v, at)]}${C.sep}${sayActs(C, hot.what)}`}
          onPointerDown={down}
          onKeyDown={onKey}
          style={{ position: 'relative', height: 44 }}
        >
          <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: 4, bottom: 4, borderRadius: 14, overflow: 'hidden', background: t.tintFaint }}>
            {/* 离床的断口画在睡着的色块上面 */}
            {(['asleep', 'out'] as const).flatMap((s) => ZONES.flatMap((z) => v.bands[z].filter((b) => b.body === s).map((b) => ({ ...b, z })))).map((b) => (
              <span key={`${b.z}${b.from}`} style={{ position: 'absolute', top: 0, bottom: 0, left: leftOf(v, b.from), width: `max(3px, calc((100% - ${PAD * 2}px) * ${(shareOf(v, b.to) - shareOf(v, b.from)).toFixed(5)}))`, background: b.body === 'asleep' ? t.tint : t.card }} />
            ))}
            {all.filter((e) => waysOf(e).length && bodyAt(v, flat(e.at)) !== 'out').map((e) => (
              <span key={`${e.at}|${e.why}`} style={{ position: 'absolute', top: '50%', left: leftOf(v, flat(e.at)), width: 6, height: 6, margin: '-3px 0 0 -3px', borderRadius: '50%', background: bodyAt(v, flat(e.at)) === 'asleep' ? t.card : t.tint }} />
            ))}
          </div>
          <span aria-hidden="true" className="sa-night__knob" style={{ position: 'absolute', top: 0, bottom: 0, left: leftOf(v, at), width: 14, marginLeft: -7, borderRadius: 7, background: '#FFFFFF', boxShadow: '0 1px 5px rgba(0,0,0,0.32)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ width: 2, height: 16, borderRadius: 999, background: '#2F5F86' }} />
          </span>
        </div>
        {K.segmented(ZONES.map((z) => L.zones[z]), L.zones[zone], L.zone, (x) => {
          const first = firstOf(v, ZONES.find((z) => L.zones[z] === x)!);
          if (first) setSel(first);
          setOpen(true);
        }, { fill: true })}
      </div>
      {K.gap(12)}
      <div key={zone} className="sa-log__list" style={{ margin: '0 16px', background: t.card, borderRadius: 26, padding: '6px 16px', display: 'flex', flexDirection: 'column' }}>
        {list.length ? list.map(item) : K.row(C.app.home.none)}
      </div>
    </>
  );
}
