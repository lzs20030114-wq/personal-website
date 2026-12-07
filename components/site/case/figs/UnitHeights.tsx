import D from '../../../../src/lib/site/figs/unit-heights.json';
import { Fig, type Lang } from './kit';
import './UnitHeights.css';

/**
 * 项目二 · 台面的高度（2026-12-07）：正对着看的一张剖面，同一比例。主角是坐着的访客与两层台上的猫，两双眼睛一样高；
 * 两侧是沙发前的茶几与餐桌，天花下挂着收起的单元。线稿由 scripts/case-draw/unit-heights.mjs 从实验 2-15 那份几何现算，这里叠标高和名字。
 * 三组座位的左右间隔是排版，高度、家具、人、猫、单元的间隔都按实际尺寸。
 */
const T = {
  zh: {
    title: '台面的高度',
    meta: '剖面 · 同一比例，座位的左右间隔为示意',
    tea: '沙发前的茶几',
    main: '供猫使用的两层台',
    dine: '餐桌',
    eye: '视线高',
    stowed: '收起的单元',
    alt: '房间的剖面。左边，访客坐在沙发上，面前的茶几离地 0.42 m，后半边上方 1.00 m 处另有一层，猫坐在上面。中间，访客坐着，猫坐在离地 0.90 m 的下层布台上，两者眼睛都离地 1.17 m，上层布台离地 1.48 m，盖住背向访客的一半。右边，访客坐在餐椅上，餐桌离地 0.74 m。其余单元收在 3.74 m 高的天花板下。',
  },
  en: {
    title: 'Platform heights',
    meta: 'section · one scale, spacing of the seats schematic',
    tea: 'coffee table by a sofa',
    main: 'two-level unit for a cat',
    dine: 'dining table',
    eye: 'eye level',
    stowed: 'units held beneath the ceiling',
    alt: 'Section through the room. Left, a visitor sits on a sofa with a coffee table 0.42 m above the floor. A second level at 1.00 m covers its far half, and a cat sits on it. Centre, a visitor sits facing a cat on a lower platform 0.90 m above the floor. The eyes of both are 1.17 m above the floor, and an upper platform at 1.48 m covers the half farther from the visitor. Right, a visitor sits on a chair at a dining table 0.74 m high. The other units are held beneath the ceiling at 3.74 m.',
  },
} as const;

/** 离地 m 米在画面上的 y */
const at = (m: number) => D.floor - m * D.S;

/** 标高：短横线画在台面的高度上，小三角的尖点在线上，数写在线上方；dir = 往哪边画，under = 写在天花线下方（线就是天花线，不另画） */
function Level({ x, m, dir = 1, a = false, under = false }: { x: number; m: number; dir?: 1 | -1; a?: boolean; under?: boolean }) {
  const y = at(m);
  const k = under ? 1 : -1;
  return (
    <g className={a ? 'uh__a' : undefined}>
      <path className="dim" d={`${under ? '' : `M${x} ${y}h${dir * 60}`}M${x + dir * 4} ${y + k * 7}h${dir * 8}l${-dir * 4} ${-k * 7}z`} />
      <text className={a ? 'n a' : 'n'} x={x + dir * 18} y={y + (under ? 14 : -5)} textAnchor={dir > 0 ? 'start' : 'end'}>
        {m.toFixed(2)} m
      </text>
    </g>
  );
}

export function UnitHeights({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = T[lang];
  const edge = D.half + 8;
  const mid = (D.eye.x0 + D.eye.x1) / 2;
  return (
    <Fig id={id} title={t.title} meta={t.meta} tone="v" className="fig-heights">
      <div className="cf__sheet cf__scroll">
        <div className="uh" style={{ aspectRatio: `${D.W} / ${D.H}` }}>
          <i aria-hidden="true" className="uh__first" style={{ left: `${((D.eye.x0 - 90) / D.W) * 100}%`, width: `${((D.unit.main + D.half + 70 - D.eye.x0 + 90) / D.W) * 100}%` }} />
          <img src="/work/letting-agent/draw/unit-heights.svg" width={D.W} height={D.H} alt={t.alt} loading="lazy" decoding="async" />
          <svg viewBox={`0 0 ${D.W} ${D.H}`} aria-hidden="true">
            <path className="l l--ah l--dash uh__line" d={`M${D.eye.x0 + 6} ${D.eye.y}H${D.eye.x1 - 5}`} />
            <circle className="uh__eye" cx={D.eye.x0} cy={D.eye.y} r={2.2} />
            <circle className="uh__eye" cx={D.eye.x1} cy={D.eye.y} r={2.2} />
            <text className="t a" x={mid} y={D.eye.y - 9} textAnchor="middle">
              {t.eye} <tspan className="n a">{D.eye.m[0].toFixed(2)} m</tspan>
            </text>
            <Level x={D.unit.main + edge} m={D.top.up} a />
            <Level x={D.unit.main + edge} m={D.top.low} a />
            <Level x={D.unit.tea + edge} m={D.top.teaUp} />
            <Level x={D.unit.tea + edge} m={D.top.tea} />
            <Level x={D.unit.dine - edge} m={D.top.dine} dir={-1} />
            <Level x={D.x0} m={D.room} under />
            <text className="t d" x={(D.stowed.x[1] + D.stowed.x[2]) / 2} y={D.stowed.y + 24} textAnchor="middle">
              {t.stowed}
            </text>
            <text className="t" x={D.unit.tea} y={D.floor + 28} textAnchor="middle">
              {t.tea}
            </text>
            <text className="t a" x={D.unit.main} y={D.floor + 28} textAnchor="middle">
              {t.main}
            </text>
            <text className="t" x={D.unit.dine} y={D.floor + 28} textAnchor="middle">
              {t.dine}
            </text>
          </svg>
        </div>
      </div>
    </Fig>
  );
}
