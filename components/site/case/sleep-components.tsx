import type { ComponentProps } from 'react';
import type { SlotLang } from '../slots';
import { Pick } from '../CaseLang';
import { BodyRule, DayGrid, GapStrip, GroupField, WakeSequence } from './SleepFigures';

/**
 * 项目三 MDX 注册（2026-12-02）。这个项目没有台架，主图是一张平面图：早上的唤醒过程，
 * 按 2607 仓库《时序总表》v0.2 画。它是静态 SVG，中英两份都渲染、由 Pick 挂当前语言那一份
 * （不像活台架只能有一份）。
 */
export function CaseHero() {
  return <Pick en={<WakeSequence lang="en" />} zh={<WakeSequence lang="zh" />} />;
}

export const components = (lang: SlotLang) => ({
  GroupField: (p: ComponentProps<typeof GroupField>) => <GroupField {...p} lang={lang} />,
  DayGrid: (p: ComponentProps<typeof DayGrid>) => <DayGrid {...p} lang={lang} />,
  GapStrip: (p: ComponentProps<typeof GapStrip>) => <GapStrip {...p} lang={lang} />,
  BodyRule: (p: ComponentProps<typeof BodyRule>) => <BodyRule {...p} lang={lang} />,
});
