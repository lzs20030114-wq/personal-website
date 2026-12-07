import D from '../../../../src/lib/site/figs/machine-exploded.json';
import { Fig, type Lang } from './kit';
import './MachineExploded.css';

/**
 * 项目一 · 整机分解（2026-12-07，取代交接图册的立体爆炸图）：正面与侧面两张正投影线稿，同一组零件在两张图里移开同样的高度，
 * 左右同高，构件名写在中间一栏。线由 scripts/case-draw/machine-exploded.mjs 从整机模型现算，这里叠字、引线和中心线。
 * 绿线 = 五道呼吸环；虚线 = 模型里没有、按安装位置补画的件（电机、齿轮齿条、旋转台）。
 */
const T = {
  zh: {
    title: '整机分解',
    meta: '正面 · 侧面 · 同一比例 · 虚线 = 示意',
    rows: { ring: '呼吸环 ×5', guide: '竖直导轨 ×5', foot: '拱脚导轨 ×5', drive: '中间轴、齿轮、齿条', chassis: '底盘', arm: '臂和三台电机', feeler: '触须 ×2', cage: '支架', table: '旋转台', base: '底座' },
    motor: '中间轴的电机',
    alt: '机器的正面和侧面分解线稿，从上到下是五道呼吸环、五副竖直导轨和拱脚导轨、带齿轮和齿条的中间轴、底盘、臂和三台电机、两条触须、中间轴的电机、支架、旋转台和四脚底座。',
  },
  en: {
    title: 'Exploded view',
    meta: 'front · side · one scale · dashed = schematic',
    rows: { ring: 'breathing rings ×5', guide: 'vertical guide rails ×5', foot: 'foot rails ×5', drive: 'central shaft, gears, racks', chassis: 'chassis', arm: 'arm and three motors', feeler: 'feelers ×2', cage: 'support frame', table: 'rotary table', base: 'base' },
    motor: 'shaft motor',
    alt: 'Exploded line drawings of the machine from the front and the side. From top to bottom: five breathing rings, five vertical guide rails with their foot rails, the central shaft with gears and racks, the chassis, the arm and its three motors, two feelers, the motor of the central shaft, the support frame, the rotary table and the four-footed base.',
  },
} as const;

type Row = keyof (typeof T)['zh']['rows'];

/** 字宽估算（12.5px）：中文一格，西文按宽窄三档 */
const width = (s: string) => [...s].reduce((w, c) => w + (c > '\u2e80' ? 12.5 : 'mw'.includes(c) ? 10.6 : 'ijlfrt ,'.includes(c) ? 3.8 : 6.9), 0);

export function MachineExploded({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = T[lang];
  return (
    <Fig id={id} title={t.title} meta={t.meta} className="fig-exploded">
      <div className="cf__sheet cf__scroll">
        <div className="mx" style={{ aspectRatio: `${D.W} / ${D.H}` }}>
          <img src="/work/reincarnation-machine/draw/machine-exploded.svg" width={D.W} height={D.H} alt={t.alt} loading="lazy" decoding="async" />
          <svg viewBox={`0 0 ${D.W} ${D.H}`} aria-hidden="true">
            {D.axis.map((a) => (
              <path key={a.x} className="mx__axis" d={a.seg.map(([p, q]) => `M${a.x} ${p}V${q}`).join('')} />
            ))}
            {(Object.keys(t.rows) as Row[]).map((r) => {
              const [y, l, s] = D.rows[r];
              const w = width(t.rows[r]) / 2 + 10;
              return (
                <g key={r}>
                  {/* 臂只往侧面引：正面图里它前面隔着触须 */}
                  <path className="lead" d={`${r === 'arm' ? '' : `M${l + 6} ${y}H${D.cx - w}`}M${D.cx + w} ${y}H${s - 6}`} />
                  <text className={r === 'ring' ? 't a' : 't'} x={D.cx} y={y + 4.5} textAnchor="middle">
                    {t.rows[r]}
                  </text>
                </g>
              );
            })}
            <text className="t" x={D.motor} y={D.rows.arm[0] + 4.5} textAnchor="middle">
              {t.motor}
            </text>
          </svg>
        </div>
      </div>
    </Fig>
  );
}
