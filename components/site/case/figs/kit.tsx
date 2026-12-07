import type { CSSProperties, ReactNode } from 'react';
import './kit.css';

/**
 * 案例页配图的共用件（2026-12-07）：图框、尺寸线、引线标注、手的平面轮廓。都是纯 SVG / HTML，服务端与客户端组件都能用。
 * 画法规则写在 kit.css 开头；样张是 MachineViews.tsx（项目一的三视图）。
 */
export type Lang = 'zh' | 'en';
/** 项目色：g 项目一 · v 项目二 · b 项目三 */
export type Tone = 'g' | 'v' | 'b';

export function Fig({
  id,
  title,
  meta,
  cap,
  tone = 'g',
  className,
  style,
  children,
}: {
  id: string;
  title: string;
  /** 题头右侧的一行小字：比例、符号图例 */
  meta?: ReactNode;
  /** 图注：成句的说明只放这里 */
  cap?: ReactNode;
  tone?: Tone;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <figure className={`cf cf--${tone}${className ? ` ${className}` : ''}`} style={style}>
      <span className="cs-panel__row">
        <span className="cs-id">
          {id} · {title}
        </span>
        {meta ? <span className="cs-dim">{meta}</span> : null}
      </span>
      {children}
      {cap ? <figcaption className="cf__cap">{cap}</figcaption> : null}
    </figure>
  );
}

/** 尺寸线：两端短竖线 + 居中的数。水平给 x1 x2 y，竖直给 y1 y2 x；ext = 往图形方向伸出的界线长度（带正负号） */
export function Dim({ x1, x2, y1, y2, x, y, label, ext = 0 }: { x1?: number; x2?: number; y1?: number; y2?: number; x?: number; y?: number; label: string; ext?: number }) {
  if (y !== undefined && x1 !== undefined && x2 !== undefined) {
    const mid = (x1 + x2) / 2;
    const half = label.length * 3.6 + 7;
    return (
      <g>
        <path className="dim" d={`M${x1} ${y}H${mid - half}M${mid + half} ${y}H${x2}M${x1} ${y - 5}V${y + 5}M${x2} ${y - 5}V${y + 5}${ext ? `M${x1} ${y}v${ext}M${x2} ${y}v${ext}` : ''}`} />
        <text className="n" x={mid} y={y + 4} textAnchor="middle">
          {label}
        </text>
      </g>
    );
  }
  if (x !== undefined && y1 !== undefined && y2 !== undefined) {
    const mid = (y1 + y2) / 2;
    return (
      <g>
        <path className="dim" d={`M${x} ${y1}V${mid - 11}M${x} ${mid + 11}V${y2}M${x - 5} ${y1}H${x + 5}M${x - 5} ${y2}H${x + 5}${ext ? `M${x} ${y1}h${ext}M${x} ${y2}h${ext}` : ''}`} />
        <text className="n" x={x} y={mid + 4} textAnchor="middle">
          {label}
        </text>
      </g>
    );
  }
  return null;
}

/** 引线标注：字在 at，细线拉到 to，落点一个小圆点 */
export function Tag({ at, to, children, anchor = 'start', accent = false, elbow }: { at: [number, number]; to: [number, number]; children: ReactNode; anchor?: 'start' | 'middle' | 'end'; accent?: boolean; elbow?: [number, number] }) {
  const from = elbow ?? at;
  return (
    <g>
      <path className="lead" d={`M${from[0]} ${from[1]}L${to[0]} ${to[1]}`} />
      <circle cx={to[0]} cy={to[1]} r={1.8} fill="var(--cs-dim)" />
      <text className={accent ? 't a' : 't'} x={at[0]} y={at[1]} textAnchor={anchor}>
        {children}
      </text>
    </g>
  );
}

/**
 * 一只手的平面轮廓（右手，掌心向下），毫米，原点在腕，手指朝 +y。手长 183、掌宽 82（GB/T 10000 中位数附近）。
 * 画法：同一组粗线先用线色画一遍，再用底色窄一圈画一遍，得到合并后的轮廓。
 * s = 每毫米多少像素；rot = 手指方向（度，0 = 图上方，顺时针）；arm = 画多长的前臂（毫米）
 */
export function Hand({ x, y, s, rot = 0, flip = false, arm = 70, bg = 'oklch(0.165 0.03 222)', ink = 'var(--cs-ink)', w = 1.5 }: { x: number; y: number; s: number; rot?: number; flip?: boolean; arm?: number; bg?: string; ink?: string; w?: number }) {
  const k = w / s; // 轮廓线宽换成毫米
  const limbs = (d: number) => (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* 前臂的末端开口：底色那一遍长出一点，把线色的端头盖掉 */}
      {arm ? <path d={`M0 ${-arm - (d ? 0 : 2)}L0 8`} strokeWidth={56 + d} strokeLinecap="butt" /> : null}
      <path d="M-16 16L-22 84L24 78L17 16Z" strokeWidth={32 + d} fill="currentColor" />
      <path d="M-28 92L-35 160" strokeWidth={17.5 + d} />
      <path d="M-9 96L-10.5 174" strokeWidth={18 + d} />
      <path d="M10.5 92L14 165" strokeWidth={17 + d} />
      <path d="M28.5 82L38 138" strokeWidth={15 + d} />
      <path d="M-24 26L-52 62L-64 94" strokeWidth={20 + d} />
    </g>
  );
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${flip ? -s : s} ${-s})`}>
      <g style={{ color: ink }} stroke={ink}>
        {limbs(k * 2)}
      </g>
      <g style={{ color: bg }} stroke={bg}>
        {limbs(0)}
      </g>
    </g>
  );
}
