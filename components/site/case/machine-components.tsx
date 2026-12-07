import type { ComponentProps, CSSProperties } from 'react';
import type { SlotLang } from '../slots';
import { ClosureCards, Interference, PartGrid, ResearchQuestion, StatusList, SystemLogic } from './CaseBlocks';
import { AgeingCurve, BreathStroke, HandMeeting, LayersToggle, LifeCycle, PersonaBench, Predictions, StartleStrobe, StatCompare, FourBarBench, ArchBench, ArmLive } from './machine-dynamic';
import { RingFamily } from './RingFamily';
import { SpecList } from './SpecList';
import { ArmTendon } from './figs/ArmTendon';
import { ChassisSupport } from './figs/ChassisSupport';
import { MachineExploded } from './figs/MachineExploded';
import { MachineViews } from './figs/MachineViews';

export { CaseHero } from './machine-dynamic';

/** 项目一 MDX 注册；仅组合已有构件，所有参数与首帧保持不变。 */
export const components = (lang: SlotLang) => ({
  ResearchQuestion: (p: ComponentProps<typeof ResearchQuestion>) => <ResearchQuestion {...p} lang={lang} />,
  PartGrid: () => <PartGrid lang={lang} />,
  ClosureCards: (p: ComponentProps<typeof ClosureCards>) => <ClosureCards {...p} lang={lang} />,
  LifeCycle: (p: ComponentProps<typeof LifeCycle>) => <LifeCycle {...p} lang={lang} />,
  PersonaBench: (p: ComponentProps<typeof PersonaBench>) => <PersonaBench {...p} lang={lang} />,
  LayersToggle: () => <LayersToggle lang={lang} />,
  StatCompare: () => <StatCompare lang={lang} />,
  AgeingCurve: (p: ComponentProps<typeof AgeingCurve>) => <AgeingCurve {...p} lang={lang} />,
  SystemLogic: (p: ComponentProps<typeof SystemLogic>) => <SystemLogic {...p} lang={lang} />,
  Interference: () => <Interference lang={lang} />,
  StatusList: () => <StatusList lang={lang} />,
  Predictions: () => <Predictions lang={lang} />,
  SpecList: () => <SpecList lang={lang} />,
  RingFamily: (p: ComponentProps<typeof RingFamily>) => <RingFamily {...p} lang={lang} />,
  // 2026-12-07：原先的台架截图分镜全部换成页面里画的图（MAPPING §94）。线从整机模型现算，画法在 figs/kit
  MachineViews: (p: ComponentProps<typeof MachineViews>) => <MachineViews {...p} lang={lang} />,
  HandMeeting: (p: ComponentProps<typeof HandMeeting>) => <HandMeeting {...p} lang={lang} />,
  StartleStrobe: (p: ComponentProps<typeof StartleStrobe>) => <StartleStrobe {...p} lang={lang} />,
  MachineExploded: (p: ComponentProps<typeof MachineExploded>) => <MachineExploded {...p} lang={lang} />,
  BreathStroke: (p: ComponentProps<typeof BreathStroke>) => <BreathStroke {...p} lang={lang} />,
  ArmTendon: (p: ComponentProps<typeof ArmTendon>) => <ArmTendon {...p} lang={lang} />,
  ChassisSupport: (p: ComponentProps<typeof ChassisSupport>) => <ChassisSupport {...p} lang={lang} />,


  /* ── 项目 01 正文里的求解器活件（2026-09-13 重构指令 §5；2026-10-29 五环 1-4 改成分镜 N22 与线稿 N07，留 1-2、1-3）──
     都是 7 月曲柄方案的求解器，实物 8 月改了驱动——**不重做台架**，按「当时的
     产物」嵌入，图注统一带日期与说明。控制条一律收掉（正文里的图不该带一排按钮），
     要动手去 /lab。
     整机那台**有意不嵌**（用户拍板 2026-09-13）：本页主图位已经在跑 MachineBench，
     正文再放一台就是同一台机器两个 WebGL 上下文，而且两者会抢同一个模块级 handoff
     槽（键名 'machine'，宽限期内两个实例都会去恢复主图的位形）。§6.5 末改为一句话
     指回页顶主图。 */
  // 平面连杆：2026-12-07 起用实验室那台（同一个求解器与状态机），与旁边几台同一副深底画法
  LinkageFigure: () => (
    <div className="cs-cut" style={{ '--cut': '23%', '--ar': '700 / 335' } as CSSProperties}>
      <FourBarBench controls={false} onLight />
    </div>
  ),
  ArchFigure: () => (
    <div className="cs-cut" style={{ '--cut': '23%', '--ar': '700 / 345' } as CSSProperties}>
      <ArchBench controls={false} onLight lang={lang} />
    </div>
  ),
  // 臂：三根鱼线轮流收紧，也可以自己拖（2026-12-07；此前是一条不动的直臂，看不出怎么弯）
  TentacleFigure: () => <ArmLive lang={lang} />,
});
