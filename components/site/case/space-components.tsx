import type { ComponentProps } from 'react';
import type { SlotLang } from '../slots';
import { BandFold, CameraCases, CloseupsLive, CompareChart, RingForm, RoundSquare, RulesLive, SenseLive, SightRays, SkinSolidBench } from './space-dynamic';
import { RuleFigure } from './RuleFigure';
import { NearMount } from './figs/NearMount';
import { UnitHeights } from './figs/UnitHeights';
import { GuideEffect } from './figs/GuideEffect';

export { CaseHero } from './space-dynamic';

/** 项目二 MDX 注册；保留现有 HUD、编制、布局和语言参数。 */
export const components = (lang: SlotLang) => ({
  CompareChart: (p: ComponentProps<typeof CompareChart>) => <CompareChart {...p} lang={lang} />,
  // 「布带单元的结构与成形」一节的活件：四条布带经过同一次收缩，启用的扣子不同，折成四种形状（Lab 2-2）。
  // 控制条收掉，要调去 /lab；角上的字与正文同一套说法（布带、扣子）。
  SkinSolidFigure: () => (
    <SkinSolidBench
      controls={false}
      // 正文里的台架是深色仪表，框是稿的深色活件框；onLight 让台架自带深底与深色 token，
      // 不依赖外层是什么底（globals.css 记过 2026-07-27 的裸奔回归）
      onLight
      hud={
        lang === 'en'
          ? {
              kicker: 'Lab 2-2',
              title: 'One contraction, four shapes',
              sub: 'Four fabric bands · different fasteners in use',
              hint: '',
              aria: 'Four fabric bands go through the same contraction. Different fasteners close on each one, and the bands fold into four different shapes.',
            }
          : {
              kicker: 'Lab 2-2',
              title: '同一次收缩，四种形状',
              sub: '四条布带 · 启用的扣子不同',
              hint: '',
              aria: '四条布带经过同一次收缩，各自启用的扣子不同，折成四种形状。',
            }
      }
    />
  ),
  // 规则图（2026-11-29）：「方法」节里什么规则让单元动作，页面里现画的三张（行走 · 站着 · 坐着）
  RuleFigure: (p: ComponentProps<typeof RuleFigure>) => <RuleFigure {...p} lang={lang} />,
  // 2026-12-07：原先的台架截图分镜换成页面里画的图，正文点名的实验 2-14 / 2-16 / 2-17 直接放活件（MAPPING §94）
  UnitHeights: (p: ComponentProps<typeof UnitHeights>) => <UnitHeights {...p} lang={lang} />,
  GuideEffect: (p: ComponentProps<typeof GuideEffect>) => <GuideEffect {...p} lang={lang} />,
  BandFold: (p: ComponentProps<typeof BandFold>) => <BandFold {...p} lang={lang} />,
  RingForm: (p: ComponentProps<typeof RingForm>) => <RingForm {...p} lang={lang} />,
  RoundSquare: (p: ComponentProps<typeof RoundSquare>) => <RoundSquare {...p} lang={lang} />,
  RulesLive: () => (
    <NearMount ratio="1008 / 505">
      <RulesLive lang={lang} />
    </NearMount>
  ),
  CloseupsLive: () => (
    <NearMount ratio="1008 / 496">
      <CloseupsLive lang={lang} />
    </NearMount>
  ),
  SenseLive: () => (
    <NearMount ratio="772 / 570">
      <SenseLive lang={lang} />
    </NearMount>
  ),
  // 2026-12-14：「传感器的配置」一节的两张图。定位的原理是一张可点的图（每台摄像头一条视线，叠在一起交在一点）；
  // 九个情形里摄像头的输入点到哪个取哪份数据，快滚到时才挂载
  SightRays: (p: ComponentProps<typeof SightRays>) => <SightRays {...p} lang={lang} />,
  CameraCases: (p: ComponentProps<typeof CameraCases>) => (
    <NearMount minHeight={720}>
      <CameraCases {...p} lang={lang} />
    </NearMount>
  ),
});
