import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { APP_ICONS, type AppIcon, type AppTheme } from '../../../src/lib/sleep/app-ui';
import { prefersReduced } from './motion';
import { Swap } from './Swap';

/**
 * 手机屏共用的件，与出稿脚本 scripts/sleep-app/ui/build.mjs 的同名函数逐行对应，数字原样。
 * 一个主题出一套（kit(t)），各屏在 ../SleepAppPhone.tsx 里拼。
 * 按下、拨动、换选中这些小动作的过渡写在 ../sleep-app.css 的 .sa-row / .sa-press / .sa-switch / .sa-seg 等类上。
 */

/** 图标的宽高也写在 style 上：.lab-fig svg 有一条 width:100% 的规则 */
export function Svg({ d, size = 24, w = 1.8, color = 'currentColor', className }: { d: AppIcon; size?: number; w?: number; color?: string; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none', display: 'block', width: size, height: size }}>
      <path d={APP_ICONS[d]} />
    </svg>
  );
}

/** 画板里是链接的地方这里是按钮：去掉按钮自带的边、底、内边距 */
export const PLAIN: CSSProperties = { padding: 0, border: 0, background: 'transparent', cursor: 'pointer', textAlign: 'left' };

/** 关不掉的时候左右轻晃一下 */
export const refuse = (el: HTMLElement): void => {
  if (!prefersReduced()) el.animate([0, -5, 4, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 300, easing: 'ease-out' });
};

export const kit = (t: AppTheme) => {
  const glass: CSSProperties = {
    background: t.glass,
    WebkitBackdropFilter: 'blur(22px) saturate(1.7)',
    backdropFilter: 'blur(22px) saturate(1.7)',
    border: `1px solid ${t.glassLine}`,
    boxShadow: `${t.glassShadow}, ${t.glassTop}`,
  };
  const gap = (n: number) => <div style={{ height: n, flex: 'none' }} />;
  const safeTop = gap(58);
  /** 一屏的内容；pad 是屏底被主按钮盖住的那一截，滑到底时内容能露出来 */
  const column = (inner: ReactNode, pad = 34) => (
    <div className="sa-app__col" style={{ height: '100%', overflowY: 'auto' }}>
      <div className="sa-app__in" style={{ display: 'flex', flexDirection: 'column' }}>
        {safeTop}
        {inner}
        {gap(pad)}
      </div>
    </div>
  );
  const bigTitle = (h: string, sub?: ReactNode, right?: ReactNode) => (
    <div style={{ position: 'relative', padding: '0 20px 16px', display: 'flex', flexDirection: 'column', gap: 4 }}>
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
    <div style={{ margin: '0 16px', background: t.card, borderRadius: 26, padding: '0 16px', display: 'flex', flexDirection: 'column', overflow: 'hidden', ...extra }}>{inner}</div>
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
  /** 能点进去的一行：按下去整行变深，松手慢慢退 */
  const goRow = (label: string, right: ReactNode, go: () => void) => (
    <button type="button" className="sa-row" onClick={go} style={{ ...PLAIN, display: 'block', width: '100%' }}>
      {row(label, { right })}
    </button>
  );
  const chevron = <Svg d="right" size={18} w={2} color={t.ink3} />;
  const value = (v: string, chev = false, still = false) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: t.ink2, flex: 'none' }}>
      <span style={{ fontSize: 17, lineHeight: '22px', fontVariantNumeric: 'tabular-nums' }}>
        <Swap name={v} still={still}>{v}</Swap>
      </span>
      {chev ? chevron : null}
    </div>
  );
  const toggle = (isOn: boolean, label: string, onFlip: (el: HTMLElement) => void) => (
    <button type="button" role="switch" className="sa-switch" aria-checked={isOn} aria-label={label} onClick={(e) => onFlip(e.currentTarget)} style={{ flex: 'none', height: 44, padding: 0, border: 0, background: 'transparent', display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
      <span className="sa-switch__track" style={{ width: 58, height: 30, borderRadius: 999, background: isOn ? t.tintFill : t.track, display: 'flex', alignItems: 'center', padding: 2, boxSizing: 'border-box' }}>
        <span className="sa-switch__knob" style={{ width: 34, height: 26, borderRadius: 999, background: '#FFFFFF', boxShadow: '0 2px 5px rgba(0,0,0,0.22)', transform: `translateX(${isOn ? 20 : 0}px)` }} />
      </span>
    </button>
  );
  /** 分段：选中的那一块是一个会滑的白块，字在它上面 */
  const segmented = <T extends string | number,>(opts: readonly T[], sel: T, label: string, pick: (n: T) => void, { fill = false, unit = '' }: { fill?: boolean; unit?: string } = {}) => (
    <div role="radiogroup" aria-label={label} style={{ position: 'relative', flex: 'none', display: 'flex', borderRadius: 999, background: t.fill }}>
      <span aria-hidden="true" className="sa-seg__pill" style={{ position: 'absolute', left: 0, top: 0, width: `${100 / opts.length}%`, height: 44, padding: 3, boxSizing: 'border-box', transform: `translateX(${Math.max(0, opts.indexOf(sel)) * 100}%)` }}>
        <span style={{ display: 'block', height: '100%', borderRadius: 999, background: t.seg, boxShadow: t.segShadow }} />
      </span>
      {opts.map((o) => (
        <button key={o} type="button" role="radio" aria-checked={o === sel} onClick={() => pick(o)} className="sa-seg" style={{ position: 'relative', ...(fill ? { flex: 1 } : { width: 46 }), height: 44, padding: 3, border: 0, background: 'transparent', cursor: 'pointer' }}>
          <span style={{ height: '100%', borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: o === sel ? 600 : 500, fontVariantNumeric: 'tabular-nums', color: o === sel ? t.ink : t.ink2 }}>
            {o}
            {unit}
          </span>
        </button>
      ))}
    </div>
  );
  const pill = (label: string, go: () => void, bg: string, color: string, shadow?: string) => (
    <button type="button" className="sa-press" onClick={go} style={{ width: '100%', height: 54, padding: 0, border: 0, borderRadius: 999, background: bg, color, fontSize: 17, lineHeight: '22px', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: shadow, cursor: 'pointer' }}>
      {label}
    </button>
  );
  const primary = (label: string, go: () => void) => pill(label, go, t.tintFill, t.onTint, t.cta);
  const bottomAction = (label: string, go: () => void) => (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '28px 20px 34px', background: `linear-gradient(to bottom, rgba(${t.fade},0), rgba(${t.fade},1) 40%)` }}>{primary(label, go)}</div>
  );
  const circle = (icon: AppIcon, label: string, go: () => void) => (
    <button type="button" className="sa-press is-round" aria-label={label} onClick={go} style={{ width: 44, height: 44, padding: 0, borderRadius: '50%', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', color: t.ink, cursor: 'pointer', ...glass }}>
      <Svg d={icon} size={22} w={2} />
    </button>
  );
  /** 左上角的返回：单独一行，大标题在它下面 */
  const backNav = (label: string, go: () => void) => <div style={{ height: 44, padding: '0 16px 8px', display: 'flex', alignItems: 'center' }}>{circle('left', label, go)}</div>;
  const sectionHead = (s: string) => <h2 style={{ margin: 0, padding: '0 32px 8px', fontSize: 13, lineHeight: '18px', fontWeight: 500, color: t.ink2 }}>{s}</h2>;
  const footNote = (s: string, extra?: CSSProperties) => <p style={{ margin: 0, padding: '10px 32px 0', fontSize: 13, lineHeight: '18px', color: t.ink2, ...extra }}>{s}</p>;
  /** 一列带节点的时间：唤醒顺序和记录两屏的竖线 */
  const stepRow = (when: string, what: string, { first = false, last = false, solid = false, color, tag }: { first?: boolean; last?: boolean; solid?: boolean; color?: string; tag?: string } = {}) => (
    <div style={{ display: 'flex', gap: 12, minHeight: 44 }}>
      <div style={{ width: 64, flex: 'none', paddingTop: 12, fontSize: 13, lineHeight: '20px', color: t.ink2, fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}>{when}</div>
      <div style={{ width: 9, flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <span style={{ width: 1, height: 17, background: first ? 'transparent' : t.line }} />
        <span style={{ width: 9, height: 9, borderRadius: '50%', boxSizing: 'border-box', border: `2px solid ${t.tint}`, background: solid ? t.tint : t.card }} />
        <span style={{ width: 1, flex: 1, background: last ? 'transparent' : t.line }} />
      </div>
      <div style={{ flex: 1, minWidth: 0, padding: '12px 0', display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8, fontSize: 15, lineHeight: '20px', color: color ?? t.ink }}>
        <span>
          <Swap name={what}>{what}</Swap>
        </span>
        {tag ? <span style={{ fontSize: 13, lineHeight: '20px', color: t.ink2 }}>{tag}</span> : null}
      </div>
    </div>
  );
  /** 下床侧的一块：02 和从设置进的浮层共用。枕头画在下面，图的左右就是平躺的人自己的左右 */
  const sideTile = (v: 1 | -1, label: string, y: boolean, pick: () => void, { h = 204, r = 26 } = {}) => (
    <button type="button" className="sa-press sa-tone" aria-pressed={y} onClick={pick} style={{ height: h, padding: '16px 0 14px', borderRadius: r, boxSizing: 'border-box', border: `2px solid ${y ? t.tint : 'transparent'}`, background: y ? t.tintSoft : t.card, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', color: y ? t.tint : t.ink2 }}>
      <svg width="124" height="124" viewBox="0 0 124 124" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'block', width: 124, height: 124, flex: 'none' }}>
        <rect x="30" y="8" width="64" height="108" rx="12" fill={t.card} />
        <rect x="40" y="88" width="44" height="18" rx="7" />
        <path d="M30 78h64M30 70h64" />
        <path d={v === -1 ? 'M30 54H6M14 46l-8 8l8 8' : 'M94 54h24M110 46l8 8l-8 8'} />
      </svg>
      <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 17, lineHeight: '22px', fontWeight: y ? 600 : 400, color: y ? t.tint : t.ink }}>
        {y ? <Svg d="check" size={18} w={2.4} /> : null}
        {label}
      </span>
    </button>
  );
  /** 01 的床体侧视图 */
  const bedSide = (label: string) => (
    <div style={{ margin: '0 16px', height: 164, background: t.card, borderRadius: 26, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width="322" height="116" viewBox="0 0 300 108" fill="none" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={label} style={{ display: 'block', width: 322, height: 116, flex: 'none' }}>
        <path d="M8 100h284" stroke={t.line} strokeWidth="1.5" />
        <path d="M52 86v14M262 86v14" stroke={t.ink2} strokeWidth="2" />
        <rect x="36" y="78" width="242" height="8" rx="4" stroke={t.ink2} strokeWidth="2" />
        <rect x="28" y="20" width="8" height="66" rx="4" stroke={t.ink2} strokeWidth="2" />
        <path d="M40 22h18" stroke={t.ink2} strokeWidth="4" />
        <path d="M58 72h212" stroke={t.line} strokeWidth="2" strokeDasharray="1 7" />
        <path d="M58 42l84 28l54-12l74 14" stroke={t.tint} strokeWidth="10" />
      </svg>
    </div>
  );
  /** 浮层里二选一的一行 */
  const option = (label: string, y: boolean, pick: () => void) => (
    <button type="button" role="radio" aria-checked={y} onClick={pick} style={{ minHeight: 56, padding: 0, border: 0, background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', textAlign: 'left' }}>
      <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: y ? 600 : 400 }}>{label}</span>
      <span style={{ width: 24, height: 24, borderRadius: '50%', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', background: y ? t.tintFill : 'transparent', border: y ? '0' : `2px solid ${t.track}`, color: t.onTint }}>{y ? <Svg className="sa-pop" d="check" size={16} w={2.6} /> : null}</span>
    </button>
  );
  return { gap, column, bigTitle, card, sepLine, rows, row, goRow, chevron, value, toggle, segmented, pill, primary, bottomAction, circle, backNav, sectionHead, footNote, stepRow, sideTile, bedSide, option };
};
export type Kit = ReturnType<typeof kit>;
