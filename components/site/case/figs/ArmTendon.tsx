import D from '../../../../src/lib/site/figs/arm-tendon.json';
import { Fig, type Lang } from './kit';
import './ArmTendon.css';

/**
 * 项目一 · 臂里的鱼线（2026-12-07）：上面是整条臂的侧面，伸直（实线）与收紧一根鱼线以后（细线）；
 * 下面是根部两节放大三倍的纵剖面与同高的端面。绿线 = 同一根鱼线。
 * 臂的线由 scripts/case-draw/arm-tendon.mjs 从网格与求解器现算（public/work/reincarnation-machine/draw/arm-tendon.svg），这里叠鱼线、构件名与端面。
 */
const T = {
  zh: {
    title: '臂里的鱼线',
    meta: '侧面 · 剖面 ×3 · 端面 ×3 · 细线 = 收紧后',
    cap: '另外两根鱼线走法相同，各转 120°。',
    line: '鱼线',
    rod: '软杆',
    plate: '端板',
    guide: '导块',
    pull: '收紧',
    alt: '臂的侧面、剖面和端面线稿。上面的鱼线收紧后，整条臂向上弯曲。在每一节方盒里，鱼线从端板上方的窗口进入，越过轴线，绕过中间导块的下缘，再回到另一块端板上方的窗口。端面图里三根鱼线各从一个窗口通到轴线对面。',
  },
  en: {
    title: 'Fishing line inside the arm',
    meta: 'side · section ×3 · end view ×3 · thin = tightened',
    cap: 'The other two lines run the same way, each turned by 120°.',
    line: 'fishing line',
    rod: 'flexible rod',
    plate: 'end plate',
    guide: 'guide',
    pull: 'pull',
    alt: 'Line drawings of the arm from the side, in section and from the end. When the upper fishing line is tightened, the whole arm bends upwards. In every box segment the line enters through a window at the top of one end plate, crosses the axis, passes under the guide in the middle and returns to the window at the top of the other end plate. In the end view each of the three lines runs from its window to the opposite side of the axis.',
  },
} as const;

export function ArmTendon({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = T[lang];
  const { end: e, YA, YB, K3 } = D;
  const X = (s: number) => D.XR - (s - D.S0) * K3; // 臂上的位置（mm，从根部量起）→ 剖面图
  const R = (r: number) => YB - r * K3; // 离轴高度（mm）→ 剖面图
  const cx = D.W - D.M - 19.7 * K3 - 9; // 端面的中线
  const [z0, z1] = D.zoom;
  const zm = (z0 + z1) / 2;
  const top = R(16) - 18; // 剖面上方一排名字
  return (
    <Fig id={id} title={t.title} meta={t.meta} cap={t.cap} className="fig-tendon">
      <div className="cf__sheet cf__scroll">
        <div className="at" style={{ aspectRatio: `${D.W} / ${D.H}` }}>
          <img src="/work/reincarnation-machine/draw/arm-tendon.svg" width={D.W} height={D.H} alt={t.alt} loading="lazy" decoding="async" />
          <svg viewBox={`0 0 ${D.W} ${D.H}`} aria-hidden="true">
            {/* 侧面：鱼线、收紧的方向、下面放大的是哪两节 */}
            <path className="at__line at__line--s" d={`${D.a}M${D.root[0]} ${D.root[1]}H844M835 ${D.root[1] - 5}l9 5l-9 5`} />
            <text className="t a" x={856} y={D.root[1] + 4.5}>
              {t.pull}
            </text>
            <path className="dim" d={`M${z0} ${YA + 38}v7H${zm - 16}M${zm + 16} ${YA + 45}H${z1}v-7`} />
            <text className="n" x={zm} y={YA + 49} textAnchor="middle">
              ×3
            </text>

            {/* 剖面 */}
            <path className="at__axis" d={`M${D.M} ${YB}H${D.W - D.M}M${cx} ${YB - 87}V${YB + 102}`} />
            <path className="at__line" d={D.b} />
            <path className="lead" d={`M${X(84.5)} ${top + 6}V${R(10.6)}M${X(47.2)} ${top + 6}V${R(8.4)}M${X(84.5)} ${R(-1.5) + 5}v13M${X(19.9) + 6} ${R(-14.5)}h12`} />
            <circle cx={X(84.5)} cy={R(10.6)} r={1.8} fill="var(--cs-dim)" />
            <circle cx={X(47.2)} cy={R(8.4)} r={1.8} fill="var(--cs-dim)" />
            <text className="t a" x={X(84.5)} y={top} textAnchor="middle">
              {t.line}
            </text>
            <text className="t" x={X(47.2)} y={top} textAnchor="middle">
              {t.guide}
            </text>
            <text className="t" x={X(84.5)} y={R(-1.5) + 33} textAnchor="middle">
              {t.rod}
            </text>
            <text className="t" x={X(19.9) + 24} y={R(-14.5) + 4.5}>
              {t.plate}
            </text>

            {/* 端面：窗口与槽口和剖面同高；实心点 = 窗口，空心点 = 导块上对面的槽口 */}
            <path className="lead" d={`M${D.XR + 14} ${YB - e.rw}H${cx - 81}M${X(19.9) + 6} ${YB + e.rg}H${cx - 67}`} />
            <g transform={`translate(${cx} ${YB})`}>
              <path className="l l--s l--dash" d={e.guide} />
              <path className="l l--o" d={e.plate} />
              {[120, 240, 0].map((a) => (
                <g key={a} transform={`rotate(${a})`}>
                  <path className="l l--s" d={e.window} />
                  <path className={a ? 'l l--s' : 'at__line'} d={`M0 ${-e.rw}V${e.rg}`} />
                  <circle className={a ? 'l l--s fill-bg' : 'at__line fill-bg'} cy={e.rg} r={3.4} />
                  <circle cy={-e.rw} r={3.4} fill={a ? 'var(--cs-ink)' : 'var(--cf-ah)'} />
                </g>
              ))}
              <circle className="l l--s fill-bg" r={1.5 * K3} />
            </g>
          </svg>
        </div>
      </div>
    </Fig>
  );
}
