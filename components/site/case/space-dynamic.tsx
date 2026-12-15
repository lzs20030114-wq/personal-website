'use client';

import dynamic from 'next/dynamic';

/** 项目二专属依赖；默认 SSR 保留原首帧，终态仍随实际台架代码加载，点击时不重新请求。 */
export const CaseHero = dynamic(() => import('../CaseHeroSpace').then((m) => m.CaseHeroSpace));
export const CompareChart = dynamic(() => import('./CompareChart').then((m) => m.CompareChart));
export const BandFold = dynamic(() => import('./figs/BandFold').then((m) => m.BandFold));
export const RingForm = dynamic(() => import('./figs/RingForm').then((m) => m.RingForm));
export const RoundSquare = dynamic(() => import('./figs/RoundSquare').then((m) => m.RoundSquare));
export const RulesLive = dynamic(() => import('./figs/RulesLive').then((m) => m.RulesLive));
export const CloseupsLive = dynamic(() => import('./figs/CloseupsLive').then((m) => m.CloseupsLive));
export const SenseLive = dynamic(() => import('./figs/SenseLive').then((m) => m.SenseLive));
export const SightRays = dynamic(() => import('./figs/SightRays').then((m) => m.SightRays));
export const CameraCases = dynamic(() => import('./figs/CameraCases').then((m) => m.CameraCases));
export const SkinSolidBench = dynamic(() => import('../../lab/SkinSolidBench').then((m) => m.SkinSolidBench));
