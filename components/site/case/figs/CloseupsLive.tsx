'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { VignetteKey } from '../../../../src/lib/space/cohabit-vignette';
import { CohabitSpaceBench, type VignetteEmbed } from '../../../lab/CohabitSpaceBench';
import { useReducedMotion } from '../hooks';
import type { Lang } from './kit';
import './CloseupsLive.css';

/**
 * 六个特写（实验 2-16，2026-12-07）：左边是台架的立体画面，右边一列是六个特写的名字，选中的那个写一句说明和台上字母的图例。
 * 放完一个自动接下一个；画面、脚本与每台的形都是实验室那一份，这里只定放哪个、从哪一秒起、镜头取多大。
 * 前三个对应正文的规则，后三个是没有写入规则的形态（正文的分法）。高度取自脚本（cohabit-vignette）。
 */
interface Scene {
  key: VignetteKey;
  name: { zh: string; en: string };
  say: { zh: string; en: string };
  /** 台上的字母是什么：字母 · 名称 · 台面离地（m） */
  units: { tag: string; zh: string; en: string; m: string }[];
  speed: number;
  /** 减弱动态效果时停在脚本的第几秒 */
  still: number;
  /** 从哪个方向看：吊杆不挡住人和猫 */
  yaw: number;
}

/** 镜头按场地大小取：3 × 3 台与 2 × 2 台 */
const AIM = { wide: { h: 1.04, px: 137 }, near: { h: 1.08, px: 156 } };

const SCENES: Scene[] = [
  {
    key: 'guide',
    name: { zh: '落座后的引导', en: 'Guidance after a visitor sits down' },
    say: { zh: '两台倾斜的单元先后落下，猫沿台面走到座位前方的两层单元上。', en: 'Two tilted units come down in turn, and the cat walks along them to the two-level unit in front of the seat.' },
    units: [
      { tag: 'A', zh: '餐桌', en: 'dining table', m: '0.74' },
      { tag: 'B', zh: '倾斜的台面', en: 'tilted platform', m: '0.42–0.66' },
      { tag: 'C', zh: '倾斜的台面', en: 'tilted platform', m: '0.66–0.90' },
      { tag: 'D', zh: '两层，猫在下层', en: 'two levels, cat on the lower', m: '0.90' },
    ],
    speed: 4,
    still: 46.5,
    yaw: -0.94,
  },
  {
    key: 'tea',
    name: { zh: '茶几与猫的台共用一台单元', en: 'Coffee table and cat platform sharing one unit' },
    say: { zh: '朝沙发的一半是茶几，背向沙发的一半上方多出一层，猫从旁边的台走上去。', en: 'The half facing the sofa is a coffee table. A second level covers the other half, and the cat walks onto it from the platform beside it.' },
    units: [
      { tag: 'A', zh: '茶几，上方一层给猫', en: 'coffee table, cat level above', m: '0.42 / 1.00' },
      { tag: 'B', zh: '猫的台', en: 'cat platform', m: '1.00' },
    ],
    speed: 3,
    still: 23,
    yaw: -0.98,
  },
  {
    key: 'giveway',
    name: { zh: '访客经过时的避让', en: 'Giving way when a visitor passes by' },
    say: { zh: '访客走近时，挡路的布带先收起，人通过以后再放下。', en: 'The bands in the way are drawn up as the visitor approaches and come down again once the person has passed.' },
    units: [{ tag: 'A–D', zh: '落下的单元', en: 'lowered units', m: '1.05' }],
    speed: 2,
    still: 10,
    yaw: -0.34,
  },
  {
    key: 'cavity',
    name: { zh: '两台单元连成的通道', en: 'Passage made by joining two units' },
    say: { zh: '两台单元的上下层连成一条通道，可供两只猫停留。', en: 'The upper and lower levels of two units join into a passage with room for two cats.' },
    units: [{ tag: 'A B', zh: '下层与上层', en: 'lower and upper levels', m: '0.90 / 1.48' }],
    speed: 3,
    still: 29,
    yaw: -0.9,
  },
  {
    key: 'counter',
    name: { zh: '站立时使用的桌面', en: 'Tabletop for a standing visitor' },
    say: { zh: '上层是站立时使用的桌面，猫停在下层。', en: 'The upper level is a tabletop for a standing visitor, and the cat stays on the lower level.' },
    units: [
      { tag: 'A', zh: '下层与上层', en: 'lower and upper levels', m: '0.47 / 1.05' },
      { tag: 'B', zh: '同高的台面', en: 'platform at the same height', m: '1.05' },
    ],
    speed: 3,
    still: 22,
    yaw: -0.94,
  },
  {
    key: 'step',
    name: { zh: '一半低、一半高的台面', en: 'Platform with a low half and a high half' },
    say: { zh: '猫先跳上低的一半，再走到高的一半和旁边的台面上。', en: 'The cat jumps onto the low half, then walks to the high half and onto the platform beside it.' },
    units: [
      { tag: 'A', zh: '低的一半与高的一半', en: 'low half and high half', m: '0.65 / 1.05' },
      { tag: 'B', zh: '同高的台面', en: 'platform at the same height', m: '1.05' },
    ],
    speed: 3,
    still: 27,
    yaw: -0.3,
  },
];

const COPY = {
  zh: { groups: ['对应规则的特写', '没有写入规则的形态'], aria: (s: string) => `立体特写：${s}`, list: '六个特写' },
  en: { groups: ['Scenes that correspond to the rules', 'Forms not in the rules'], aria: (s: string) => `Close-up scene: ${s}`, list: 'Six close-up scenes' },
};

export function CloseupsLive({ lang }: { lang: Lang }) {
  const c = COPY[lang];
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  // 开场直接从访客走到椅子旁放起；之后每个从头放
  const [first, setFirst] = useState(true);
  const bar = useRef<HTMLElement>(null);
  const s = SCENES[i];
  const go = (k: number) => {
    setFirst(false);
    setI(k);
  };
  const end = useRef(() => undefined as void);
  useEffect(() => {
    end.current = () => go((i + 1) % SCENES.length);
  }, [i]);

  const embed: VignetteEmbed = useMemo(
    () => ({
      scene: s.key,
      label: c.aria(s.name[lang]),
      from: reduced ? s.still : first ? 8.5 : 0,
      speed: s.speed,
      still: reduced,
      aim: { ...(s.key === 'guide' || s.key === 'tea' ? AIM.wide : AIM.near), yaw: s.yaw },
      onTime: (t, d) => {
        if (bar.current) bar.current.style.transform = `scaleX(${(t / d).toFixed(4)})`;
      },
      onEnd: () => end.current(),
    }),
    [s, c, lang, reduced, first],
  );

  return (
    <div className="cl">
      <div className="cl__view">
        {/* 减弱动态效果时换一次 key：从停着的那一刻重新摆 */}
        <CohabitSpaceBench key={reduced ? 'still' : 'live'} vignette controls={false} lang={lang} embed={embed} />
      </div>
      <div className="cl__list" role="group" aria-label={c.list}>
        {SCENES.map((q, k) => (
          <div key={q.key} className="cl__item" data-on={k === i || undefined}>
            {k % 3 === 0 ? <span className="cl__h">{c.groups[k / 3]}</span> : null}
            <button type="button" aria-pressed={k === i} onClick={() => go(k)}>
              {q.name[lang]}
            </button>
            {k === i ? (
              <div className="cl__say">
                <i className="cl__bar" aria-hidden="true"><i ref={bar} /></i>
                <p>{q.say[lang]}</p>
                <ul>
                  {q.units.map((u) => (
                    <li key={u.tag}>
                      <b>{u.tag}</b>
                      <span>{u[lang]}</span>
                      <em>{u.m} m</em>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
