import D from '../../../../src/lib/site/figs/machine-views.json';
import { Dim, Fig, Hand, Tag, type Lang } from './kit';
import './MachineViews.css';

/**
 * 项目一 · 外形与尺寸（2026-12-07，取代四格台架截图）：侧面、正面、俯视三张正投影线稿，同一比例，上下左右对位。
 * 线由 scripts/case-draw/machine-views.mjs 从整机模型现算（public/work/reincarnation-machine/draw/views.svg），
 * 这里叠尺寸线、构件名和一只同比例的手。绿线 = 五道呼吸环，其余奶白。
 */
const T = {
  zh: {
    title: '外形与尺寸',
    meta: '侧面 · 正面 · 俯视 · 同一比例，mm',
    rings: '呼吸环 ×5',
    arm: '臂',
    feeler: '触须 ×2',
    base: '旋转底座',
    hand: '手，同一比例',
    alt: '机器的侧面、正面和俯视线稿。机身 387 × 387 × 382 mm，臂伸直时全长 780 mm。五道拱形呼吸环立在机身上方，臂从机身前端伸出，两条触须垂在机身下方，底部是四脚底座。',
  },
  en: {
    title: 'Form and size',
    meta: 'side · front · top · one scale, mm',
    rings: 'breathing rings ×5',
    arm: 'arm',
    feeler: 'feelers ×2',
    base: 'rotating base',
    hand: 'a hand at the same scale',
    alt: 'Line drawings of the machine from the side, front and top. The body measures 387 × 387 × 382 mm, and the whole machine is 780 mm long with the arm straight. Five arched breathing rings stand on the body, the arm extends from its front end, two feelers hang below, and the base has four feet.',
  },
} as const;

export function MachineViews({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = T[lang];
  const [sx, sy, sw, sh] = D.side;
  const [fx, , fw] = D.front;
  const [, ty, , th] = D.top;
  const yd = sy + sh + 22;
  const g = D.tags;
  // 右下角空着的一格放一只同比例的手
  const hx = fx + fw / 2;
  const hy = ty + th / 2;
  return (
    <Fig id={id} title={t.title} meta={t.meta}>
      <div className="cf__sheet cf__scroll">
        <div className="mv" style={{ aspectRatio: `${D.W} / ${D.H}` }}>
          <img src="/work/reincarnation-machine/draw/views.svg" width={D.W} height={D.H} alt={t.alt} loading="lazy" decoding="async" />
          <svg viewBox={`0 0 ${D.W} ${D.H}`} aria-hidden="true">
            {/* 两张图之间：机身长与全长；正面下方是宽，两列之间是高 */}
            <Dim x1={D.baseX[0]} x2={D.baseX[1]} y={yd} label="387" />
            <Dim x1={sx} x2={sx + sw} y={yd + 22} label="780" ext={-34} />
            <Dim x1={fx} x2={fx + fw} y={yd} label="387" />
            <Dim x={fx - 40} y1={sy} y2={sy + sh} label="382" />
            <Tag at={[g.rings[0] - 238, 70]} elbow={[g.rings[0] - 238 + (lang === 'zh' ? 64 : 112), 66]} to={[g.rings[0] - 64, 92]} accent>
              {t.rings}
            </Tag>
            <Tag at={[g.arm[0], g.arm[1] - 42]} elbow={[g.arm[0], g.arm[1] - 36]} to={[g.arm[0], g.arm[1] - 12]} anchor="middle">
              {t.arm}
            </Tag>
            <Tag at={[D.baseX[0] - 12, sy + sh - 20]} elbow={[D.baseX[0] - 8, sy + sh - 18]} to={[D.baseX[0] + 18, sy + sh - 6]} anchor="end">
              {t.base}
            </Tag>
            <Tag at={[g.feeler[0] + 34, g.feeler[1] + 4]} elbow={[g.feeler[0] + 30, g.feeler[1]]} to={g.feeler as [number, number]}>
              {t.feeler}
            </Tag>
            <Hand x={hx} y={hy + 70} s={D.k} rot={-4} arm={34} />
            <text className="n" x={hx} y={hy + 122} textAnchor="middle">
              {t.hand}
            </text>
          </svg>
        </div>
      </div>
    </Fig>
  );
}
