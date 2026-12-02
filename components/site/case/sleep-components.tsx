import type { ComponentProps } from 'react';
import type { SlotLang } from '../slots';
import { Pick } from '../CaseLang';
import { GapStrip, KeepBars, SurveyField } from './SleepFigures';

/**
 * 项目三 MDX 注册（2026-12-02）。这个项目没有台架，主图是一张由问卷汇总数画的平面图；
 * 它是静态 SVG，中英两份都渲染、由 Pick 挂当前语言那一份（不像活台架只能有一份）。
 */
export function CaseHero() {
  return <Pick en={<SurveyField lang="en" />} zh={<SurveyField lang="zh" />} />;
}

export const components = (lang: SlotLang) => ({
  KeepBars: (p: ComponentProps<typeof KeepBars>) => <KeepBars {...p} lang={lang} />,
  GapStrip: (p: ComponentProps<typeof GapStrip>) => <GapStrip {...p} lang={lang} />,
});
