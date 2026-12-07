import type { ComponentProps } from 'react';
import type { SlotLang } from '../slots';
import { Pick } from '../CaseLang';
import { AppScreens, BackMove, BedHero, BedParts, BodyRule, GapStrip, LampTwoUse, NightStrip, WakeSteps } from './SleepFigures';
import { BackrestFigure } from './sleep-dynamic';
import { NearMount } from './figs/NearMount';

/**
 * 项目三 MDX 注册（2026-12-02）。这个项目没有台架，主图是一张平面图：早上那一刻的床和人。
 * 它是静态 SVG，中英两份都渲染、由 Pick 挂当前语言那一份（不像活台架只能有一份）。
 */
export function CaseHero() {
  return <Pick en={<BedHero lang="en" />} zh={<BedHero lang="zh" />} />;
}

export const components = (lang: SlotLang) => ({
  NightStrip: (p: ComponentProps<typeof NightStrip>) => <NightStrip {...p} lang={lang} />,
  WakeSteps: (p: ComponentProps<typeof WakeSteps>) => <WakeSteps {...p} lang={lang} />,
  BedParts: (p: ComponentProps<typeof BedParts>) => <BedParts {...p} lang={lang} />,
  BackMove: (p: ComponentProps<typeof BackMove>) => <BackMove {...p} lang={lang} />,
  BodyRule: (p: ComponentProps<typeof BodyRule>) => <BodyRule {...p} lang={lang} />,
  LampTwoUse: (p: ComponentProps<typeof LampTwoUse>) => <LampTwoUse {...p} lang={lang} />,
  AppScreens: (p: ComponentProps<typeof AppScreens>) => <AppScreens {...p} lang={lang} />,
  GapStrip: (p: ComponentProps<typeof GapStrip>) => <GapStrip {...p} lang={lang} />,
  // 实验 3-1 的立体台架（2026-12-07）
  BackrestFigure: () => (
    <NearMount ratio="772 / 578">
      <BackrestFigure lang={lang} />
    </NearMount>
  ),
});
