'use client';

import dynamic from 'next/dynamic';

/** 项目三的客户端加载边界（同 machine-dynamic / space-dynamic）：实验 3-1 的台架只在用到时取代码。 */
export const BackrestFigure = dynamic(() => import('./figs/BackrestFigure').then((m) => m.BackrestFigure));
