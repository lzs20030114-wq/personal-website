import type { ReactNode } from 'react';
import { LabPanel, LabWorkspace, type LabAttachments } from '../../../components/lab/LabWorkspace';
import { LAB_1_6_TABLES } from '../../../src/lib/site/lab-1-6-tables';
import './workspace.css';
import './lab-dark.css';
import { LabIntro, LabProjectRule, LabScaleRule } from '../../../components/lab/LabChrome';
import { LegacyLabHash } from '../../../components/lab/LegacyLabHash';
import { LabIndex } from '../../../components/lab/LabIndex';
import { labAccent, labBench } from '../../../src/lib/site/lab-index';
import { FourBarBench } from '../../../components/lab/FourBarBench';
import { ArchBench } from '../../../components/lab/ArchBench';
import { TentacleBench } from '../../../components/lab/TentacleBench';
import { RingsBench } from '../../../components/lab/RingsBench';
import { MachineBench } from '../../../components/lab/MachineBench';
import { SkinBench } from '../../../components/lab/SkinBench';
import { SkinSolidBench } from '../../../components/lab/SkinSolidBench';
import { SkinRingBench } from '../../../components/lab/SkinRingBench';
import { SkinLayersBench } from '../../../components/lab/SkinLayersBench';
import { SkinSeriesBench } from '../../../components/lab/SkinSeriesBench';
import { SkinGridBench } from '../../../components/lab/SkinGridBench';
import { SkinDualBench } from '../../../components/lab/SkinDualBench';
import { SquareRingBench } from '../../../components/lab/SquareRingBench';
import { SkinClusterBench } from '../../../components/lab/SkinClusterBench';
import { WalkPlanBench, WalkPlanNotes } from '../../../components/lab/WalkPlanBench';
import { CrowdPlanBench, CrowdPlanNotes } from '../../../components/lab/CrowdPlanBench';
import { CatPlanBench, CatPlanNotes } from '../../../components/lab/CatPlanBench';
import { CohabitBench, CohabitNotes } from '../../../components/lab/CohabitBench';
import { CohabitSpaceBench } from '../../../components/lab/CohabitSpaceBench';
import { SkinComboBench } from '../../../components/lab/SkinComboBench';
import { SenseBench } from '../../../components/lab/SenseBench';
import { BackrestBench } from '../../../components/lab/BackrestBench';
import { SleepAppBench } from '../../../components/lab/SleepAppBench';

export const metadata = { title: 'The lab' };

/**
 * The lab（Lab-Modernist 稿 → MAPPING §7）：台架目录见 lab-index，深色语言与 case/log 一致。
 * 2026-09-28 插入 Lab 2-6 多层台，后续编号顺延；目标几何与首轮真实截面成形分开呈现。
 * 2026-09-29 UI 试用版：LabWorkspace / LabPanel 复用原台架，提供可调目录、可收说明与原位放大。
 * 原稿的固定 300px 说明栏由自适应分栏替代；完整正文、规格、颜色编码及项目/尺度编排保留。
 * 原有求解台架跑的是站内 TS 内核，不是视频、不是二次实现：Lab.01–05 = src/lib/linkage（封盘零改，
 * 项目一），Lab.06–13 = src/lib/space（项目二皮肤单元引擎，Python 研究代码的 1:1 移植）；
 * Lab.14–15 = src/lib/space/unit-activation + crowd-plan（项目二带行为层的两台：一个人走过 / 几个人在场——
 * 平面、2D canvas，规则来自作者 07-20 的原型；2026-09-04 立项，第六段 Ⅵ People）。
 *
 * 项目二七台按**尺度**收成四段（2026-09-03 用户拍板「七台四段」——此前九台按立项时间排，
 * 读者看完 4×4 的房间又跳回单条带）：一条带 → 一排 → 一圈 → 一间房；段内按形态族
 * （目录四形态 → 双结构 → 捏分 → 方形）。一台 = 一种排布，编制 = 形态族：
 * 06 二维剖面（SVG）· 07 立体带 · 08 双结构带（原 11）｜09 序列 = 原 08 目录渐变 + 原 12
 * 捏分十级｜10 圆筒环 = 原 09 三编制 + 原 13 捏分环 · 11 方形环（原 14）｜12 环阵列场地（原 10）。
 * 46 种离散差分一档不少，冻在 src/lib/space/lab-variants.test.ts；折进编制按钮的差分用
 * `/lab#labNN-<plan>` 直达（如 #lab10-split）。编号按新页序连续；文档里的旧号见 CLAUDE.md 对照表。
 * 2026-09-03 加第五段 Ⅴ Between units（Lab.13 单元关系）：尺度主轴到「一间房」封顶，Ⅴ 开的是第二条轴
 * ——几个单元**之间**能是什么关系（距离 / 高度 / 形态），编号顺延不重排。
 * 2026-09-04 加第六段 Ⅵ A person（Lab.14 一个人走过）：行为层第一次接进来，问的是「人这样走一遍，哪一群单元被激活」。
 * 2026-08-18 起页面按项目分组（MAPPING §16）——log 页先例：多项目共用一条主线。
 * 2026-09-17 加第七段 Ⅶ Compositions（Lab 2-13 单元组合）；2026-09-20 用户纠偏为「同一种平台一圈起伏、几个单元首尾相接、
 * 接缝处接高接低」（首版按目录形态换槽位，读错了）：每个单元一个相位 + 一段高度，接法五种预设，用户的图形按预设追加；编号顺延不重排。
 * 2026-09-13 编号改按项目（用户拍板）：Lab.01–05 → Lab 1-1…1-5，Lab.06–15 → Lab 2-1…2-11；
 * 锚点 `#lab1-1`／`#lab2-5-split`，旧哈希 `#lab10(-split)` 由 LegacyLabHash + planFromHash 照认。
 * 上面各条注释里的两位编号是写下时的号（历史），对照见 CLAUDE.md「Lab 编号对照」。
 * 2026-09-17 左栏目录（用户手绘立项）：`.lab-layout` 两列——左 `.lab-rail` 吸顶目录（LabIndex，
 * 滚动读位 + 滑动标记 + 进度线 + 平滑跳转）、右 `.lab-main` 原有全部内容。台架清单只有一份
 * = src/lib/site/lab-index.ts：Bench 的题头与顶线色、ProjectRule / ScaleRule 的字都从它取。
 * 页宽为此放到 1560（`.shell--lab`），否则台架图框要让出目录那一列；<1280 目录回落成页顶芯片带。
 */
function Bench({
  no,
  lede,
  specs,
  children,
  notes,
  attachments,
  defaultDetails,
  readout,
}: {
  no: string;
  lede: string;
  specs: [string, string][];
  children: ReactNode;
  notes?: ReactNode;
  attachments?: LabAttachments;
  defaultDetails?: boolean;
  /** 说明栏里放规则读数（目前只有 2-14） */
  readout?: boolean;
}) {
  const { title, description, kind, verb } = labBench(no);
  return <LabPanel no={no} title={title} description={description} accent={labAccent(no)} kind={kind} verb={verb} lede={lede} specs={specs} notes={notes} attachments={attachments} defaultDetails={defaultDetails} readout={readout}>{children}</LabPanel>;
}

export default function LabPage() {
  return (
    <>
      <div className="ground-plane ld-ground" aria-hidden />
      <div className="ld-dots" aria-hidden />
      <LegacyLabHash />
      <div className="shell shell--lab pg-dark">
        <LabIntro />
        <LabWorkspace index={<LabIndex />}>
        <LabProjectRule i={0} />

        <Bench
          no="1-1"
          lede="Drag a free joint to drive the four-bar linkage. Release it to see the crank resume and the coupler trace its path."
          specs={[
            ['Kernel', '2D PBD · Gauss–Seidel'],
            ['Tests', '36 tests'],
            ['Render', 'SVG · live coupler trace'],
            ['Drive', 'Any free node · release damping'],
          ]}
        >
          <FourBarBench />
        </Bench>

        <Bench
          no="1-2"
          lede="Drag the apex, feet or crank pin to move the S4 scissor arch. Slot stops limit its travel."
          specs={[
            ['Kernel', 'Shared 2D core'],
            ['Instance', 'S4 M3×1.000 · 14 plates'],
            ['Stops', 'Dual-end slot clamp · fixed step'],
            ['Drive', 'Apex / feet / crank pin'],
          ]}
        >
          <ArchBench />
        </Bench>

        <Bench
          no="1-3"
          lede="Adjust three tendons to bend seven box vertebrae. Drag to rotate the scanned model."
          specs={[
            ['Kernel', 'LinkageSolver3D · symmetric GS'],
            ['Mesh', '107k tri · real scan'],
            ['Camera', 'Drag to orbit · zoom controls · wheel zoom when expanded'],
            ['Drive', 'Tendon sliders · critical damping'],
          ]}
        >
          <TentacleBench />
        </Bench>

        <Bench
          no="1-4"
          lede="Five rings open and close together at 85 mm spacing. Adjust the phase and skin to inspect the structure."
          specs={[
            ['Family', 'S1–S5 · ladder 0 / 2 / 4 / 8'],
            ['Choreo', 'In-phase · ω 0.8 · step 1/120 s'],
            ['Peaks', '0.24–0.42 mm'],
            ['Drive', 'Run · phase · skin · views'],
          ]}
        >
          <RingsBench />
        </Bench>

        <Bench
          no="1-5"
          lede="A shaft swings through 180° to open and close five rings. Three tendons bend the large arm."
          specs={[
            ['Bodies', 'Real solids · adjustable skin'],
            ['Drive', 'One shaft · five cranks · in phase'],
            ['Stroke', '180° reciprocating · apex ≡ 2R'],
            ['Arm', 'Three tendons · same solver as Lab 1-3'],
            ['Caveats', 'Speed not to scale · small-arm motion choreographed'],
          ]}
        >
          <MachineBench />
        </Bench>

        {/* 2026-10-07 用户拍板把行为引擎从 1-5 拆出来单独成台：同一台整机、同一个 MachineBench，
            behavior = 驱动换成行为引擎（spec = 轮回机器_行为引擎spec.md §6.3）。旧深链 #lab1-5-behavior 由
            planHash.normalizedLabHash 转到这里。 */}
        <Bench
          no="1-6"
          defaultDetails={false}
          lede="The machine lives four lives, one persona each. Your pointer is a person’s hand: the machine has to see it first, then, by persona, reaches toward it, turns side-on to keep away from it, or looks elsewhere; bring it to the large arm and the arm may wrap it. Click a small arm or the shell, or use the controls to simulate a person nearby, sounds or being lifted."
          specs={[
            ['Personas', 'Warm · Calm · Avoidant · Random · one per life'],
            ['Life', 'Birth · growth · ageing · dying · blank'],
            ['Stimuli', 'Presence · hand · touch · grasp · sound · lift'],
            ['Hand', 'Seen within ±120° after its reaction time · reach, keep away side-on, or look elsewhere'],
            ['Clock', 'Life clock ×1–×20 · motion stays real-time'],
            ['Log', 'JSON Lines · sensor, engine and life events'],
            ['Output', 'Live panel · tendon take-up mm · servo, shaft and turntable angles · sound · light'],
            ['Machine', 'Same assembly as Lab 1-5 · breath drives the crank'],
            ['Caveats', 'Rhythms not hardware-verified · yaw is a placeholder'],
          ]}
          attachments={LAB_1_6_TABLES}
        >
          <MachineBench behavior actuatorLab />
        </Bench>

        {/* 项目二尚未定名：与 log 页 PROJECT_GROUPS 同一措辞（描述而非标题），定名后一并改 */}
        <LabProjectRule i={1} />

        <LabScaleRule i={0} />

        <Bench
          no="2-1"
          lede="A hanging strip contracts into a pocket, bulb, ledge or stairs. Each shape uses a different pattern of locking bonds."
          specs={[
            ['Kernel', 'Position-based · Verlet + projection'],
            ['Source', 'Research-code port · parity ≤ 1e-9'],
            ['Bonds', 'Zipper locks · forming only'],
            ['Drive', 'One contraction ℓ · four bond maps'],
            ['Render', 'SVG · smoothing affects drawing only'],
          ]}
        >
          <SkinBench />
        </Bench>

        <Bench
          no="2-2"
          lede="Rotate the four shapes from Lab 2-1 as solid fabric bands. Section edges show the material thickness and locking bonds."
          specs={[
            ['Kernel', 'Lab 2-1’s 2D engine'],
            ['Band', 'Extruded section · thickness 5'],
            ['Camera', 'Drag to orbit · preset views'],
            ['Bonds', 'Visible on both section edges'],
            ['Render', 'WebGL'],
          ]}
        >
          <SkinSolidBench />
        </Bench>

        <Bench
          no="2-3"
          lede="One strip forms two structures under the same contraction. Choose a pair and adjust the fixed segment between them to compare how independently they fold."
          specs={[
            ['Band', 'Fixed · free A · fixed · free B · fixed'],
            ['Pairs', 'Four matching pairs · bulb above ledge'],
            ['Gap', '16 / 29 / 48 nodes'],
            ['Independence', 'Gap ≥ 29: identical to separate runs; ≥ 16: difference < 1 px'],
            ['Drive', 'One contraction ℓ for both structures'],
          ]}
        >
          <SkinDualBench />
        </Bench>

        <LabScaleRule i={1} />

        <Bench
          no="2-4"
          lede="Compare a 12-band transition from bulb to stepped box with a 10-stage split from one box into two platforms. Pack the bands together or spread them into a row."
          specs={[
            ['Series', 'Graded: 12 bands · split: 10 stages'],
            ['Gradient', 'Bond length 0.10 → 0.32'],
            ['Split', 'Platforms 12 px thick · depth 40 px · final gap 28 px'],
            ['Bonds', 'Outer ladder · seam zipper · face-corner bonds'],
            ['Shape fit', 'Silhouette difference 0.3–3.7 px'],
            ['Layout', 'Packed body or spread row'],
          ]}
        >
          <SkinSeriesBench />
        </Bench>

        <LabScaleRule i={2} />

        <Bench
          no="2-5"
          lede="Twenty contracting bands form a platform around a tube. Choose a level, undulating, changing, split or double platform, then adjust the radius."
          specs={[
            ['Ring', '20 bands · five arrangements'],
            ['Undulation', 'One shape placed at heights from 18% to 71% of the strip'],
            ['Split', 'Two shelves, each 16 px thick · gap varies from 0 to 100 px'],
            ['Double', 'Two level shelves · constant 100 px gap'],
            ['Radius', 'Adjustable · gaps between bands widen with it'],
            ['Skin', 'Opacity 0–1 · default 0.35; split/double 0.15'],
            ['Limit', 'Independent 2D sections; no forces between bands'],
          ]}
        >
          <SkinRingBench />
        </Bench>

        <Bench
          no="2-6"
          lede="Morph the ring from round to square and adjust shelf sizes, tilts and gaps. Join depth ranges from 0% to 100%: 100% meets both rims; 50% fills the inner half. Forming bands and skin follow the assembly; Sections shows the original solve."
          specs={[
            ['Views', 'Target geometry · forming bands'],
            ['Baseline', 'Lab 2-5 double platform · thickness 16 · gap 100 · reach 83.2'],
            ['Tilt', '0–20° per layer · assembly preview'],
            ['Radius', '70–130 per layer · maximum axis-to-rim distance'],
            ['Ring shape', 'Five steps from circle to square · fixed maximum radius'],
            ['Skin', 'Opacity 0–100% · default 35% · cutouts stay open'],
            ['Outline', '360° / 180° / 90° / 240° / two 90° sectors'],
            ['Joins', 'One sector or two opposite sectors · depth 0–100%'],
            ['Forming', 'Four profiles · 20 base slots, split at gaps and square corners'],
            ['Limit', 'No circumferential forces; shape, size, join depth and tilt are assembly previews'],
          ]}
        >
          <SkinLayersBench />
        </Bench>

        <Bench
          no="2-7"
          lede="Twenty bands with different reaches form a square around a round mast. Change the outline from circle to square, or choose an undulating or split platform."
          specs={[
            ['Bands', '20 total: 8 face · 8 edge · 4 corner'],
            ['Outline', 'Five steps from circle to square'],
            ['Flat', 'Side 169 px · platform height 36 px · rim error < 0.9 px'],
            ['Reach', 'Round 54 px · square 56 / 64 / 89 px'],
            ['Undulation', '40 px height range'],
            ['Split', 'Shelves 16 px thick · gap 0–100 px · seam centre stays level'],
            ['Split outline', 'Side 223 px · 338 nodes per band'],
            ['Layout', 'Single ring or 4×4 · fixed radius'],
            ['Limit', 'Split faces held straight by a placement rule during forming'],
          ]}
        >
          <SquareRingBench />
        </Bench>

        <LabScaleRule i={3} />

        <Bench
          no="2-8"
          lede="Sixteen rings fill a room beside a 1.70 m figure. Change the form for the whole field or by row; adjust the radius to change the spacing."
          specs={[
            ['Field', '4×4 rings · 20 bands each'],
            ['Scale', 'Figure 1.70 m · room 3.74 m · ring width 1.04 m'],
            ['Height', 'Platform underside 1.08 m'],
            ['Spacing', 'Tracks radius · ring gap = 1.5× gap between bands'],
            ['Forms', 'Same throughout or one per row'],
            ['Skin', 'Adjustable membrane opacity, 0–1'],
          ]}
        >
          <SkinGridBench />
        </Bench>

        <LabScaleRule i={4} />

        <Bench
          no="2-9"
          lede="Arrange two, three, four or nine rings. Compare gaps, touching edges, steps and interleaving, then make them form together or in sequence. Combinations that would collide are disabled."
          specs={[
            ['Unit', 'Lab 2-5 ring · 20 bands · 202 nodes'],
            ['Clusters', '2 / 3 / 4 / 9 rings'],
            ['Relations', 'Apart · touching · apart stepped · touching stepped · interleaved'],
            ['Height', 'Up to 0.35 m; shape stays unchanged'],
            ['Interleave', 'Step must clear the forming body by 6 px'],
            ['Timing', 'Together or staggered by 150 steps'],
            ['Scale', 'Lab 2-8 room · 1.70 m figure'],
          ]}
        >
          <SkinClusterBench />
        </Bench>

        <LabScaleRule i={5} />

        <Bench
          no="2-10"
          notes={<WalkPlanNotes />}
          lede="Move one person through the room and watch nearby units form. The floor records time spent within view. Follow mode withdraws the structure as that trace fades; lock mode keeps it formed."
          specs={[
            ['Grid', '4×4 / 6×6 / 8×8 · Lab 2-8 room'],
            ['Trace', '0.1 m floor cells · capped at the threshold · linear fade'],
            ['Reading', 'Mean trace by cell or footprint'],
            ['Forming', 'Mean ≥ threshold × floor share; default share 50%'],
            ['Demo', 'Threshold 2 s · fade 6 s · follow mode'],
            ['View', 'Reach 0.22–2.0 m, default 1.5 m · angle 60°–360°, default 180°'],
            ['Clearance', 'Platform radius + body 0.22 m + margin 0.15 m; walking lane twice this width'],
            ['Prototype', '15 s threshold · 2%/s decay, uncapped; differs from this demo'],
            ['Limit', 'Activation only; no behaviour-to-shape rule'],
            ['In the project', 'The project’s starting rule: units follow the floor trace. Run with resident cats against fixed shelves (Lab 2-14, trace rule, 4×4), it gave the fewest stops beside a cat, so the current rule in Lab 2-14 forms units for a purpose'],
          ]}
        >
          <WalkPlanBench workspace />
        </Bench>

        <Bench
          no="2-11"
          notes={<CrowdPlanNotes />}
          lede="Place up to eight people, drag them or let them wander. Their floor traces add where their views overlap, so units can form sooner. Activation and clearance use the same rules as Lab 2-10."
          specs={[
            ['People', 'Click to add · hold to drag · − removes the last'],
            ['Wander', '0.7 m/s · walks 0.5–2 m, occasionally 3.5 m · pauses 8–45 s'],
            ['Response', 'Follow: withdraw as traces fade · lock: keep formed'],
            ['Overlap', 'Two simultaneous views add trace at twice the rate'],
            ['Grid', '4×4 / 6×6 / 8×8 · Lab 2-8 room'],
            ['Limit', 'Random wandering for demonstration; not a model of human behaviour'],
            ['In the project', 'The project’s starting rule: units follow the floor trace. Run with resident cats against fixed shelves (Lab 2-14, trace rule, 4×4), it gave the fewest stops beside a cat, so the current rule in Lab 2-14 forms units for a purpose'],
          ]}
        >
          <CrowdPlanBench workspace />
        </Bench>

        <Bench
          no="2-12"
          notes={<CatPlanNotes />}
          lede="The cat lives on the units. Its current platform stays open; the next landing forms before it moves. Choose a behaviour, click a destination or drag the cat onto a unit."
          specs={[
            ['Behaviour', 'Pass through · seated / lying rest · toy play · free sequence'],
            ['Trace', 'Visits leave traces on platform surfaces'],
            ['Response', 'Occupied units stay open; the next landing activates before departure'],
            ['Limit', 'Plan view only; transfer reach, jump height and loads are not simulated'],
          ]}
        >
          <CatPlanBench workspace />
        </Bench>

        <LabScaleRule i={6} />

        <Bench
          no="2-13"
          lede="Join round or square platforms into steps, ramps and enclosures. Adjust each unit’s height range and orientation, then read the height difference at each seam. The square rising arrangement retains an 8 cm step."
          specs={[
            ['Figures', 'Descent · rise · enclosure · step · ramp · three-part ramp · hollow · arch'],
            ['Units', 'Round from Lab 2-5 · square from Lab 2-7'],
            ['Controls', 'Crest band 0–19 · height slice 0–100% · split opening direction'],
            ['Range', 'Round 0.35 m · square 0.16 m'],
            ['Seams', 'Level within 3 cm · square rise includes an 8 cm step'],
            ['Spacing', 'Touching at peak reach or separated by the family’s gap'],
            ['Scale', '1.70 m figure · round surface 1.39–1.73 m · cavity height 0.39 m'],
            ['Limit', 'Single-row assembly; no interaction between units'],
          ]}
        >
          <SkinComboBench workspace />
        </Bench>

        <LabScaleRule i={7} />

        <Bench
          no="2-14"
          readout
          notes={<CohabitNotes />}
          lede="Visitors walk the floor; resident cats live on the units and can jump down to the floor. In the default rule the room is the one drawn in Lab 2-15: sixty-four square units fill it, and six two-seat sofas, two armchairs set at an angle and six dining chairs give twenty seats. Walking triggers nothing, standing still to watch a cat lays one step for it, and sitting down leads a cat step by step to the unit in front of the seat and brings the unit before the seat down as a table. Visitors have bodies and most come in pairs. Formed units are walls for people and footing for cats, and a unit that would trap someone holds back. Four encounter events are counted as they happen."
          specs={[
            ['Room', 'Lab 2-8 room · walk / stand / sit rule: the same room as Lab 2-15, 8×8 square units filling the room at 0.83 m pitch (square platform 0.69 m) · trace rule: 4×4 real round units, 6×6 / 8×8 scaled · the case study buttons keep the round units at 0.60 m pitch in the middle of the room that the case study chart was run with'],
            ['Seats', 'Furniture is its own layer: the standard layout groups the seats round tables along the walls and leaves the middle to the cats and to walking, as cat cafés do (and as Sommer & Ross 1958 found people talk more in groups round small tables than in chairs along the walls): two corner L-shaped sofa groups, two groups of a sofa with an armchair turned 45°, two wall-side tables for two and two single seats facing the middle, 20 seats, sizes as in Lab 2-15; add, remove and drag pieces, and turn them in 15° steps · units still hang over the furniture, only those over a seated head stay up · the unit a cat is led to is 1.0–1.5 m from the seat; in the standard layout it is never the one that comes down as the table'],
            ['Tables', 'When someone sits down, one unit in front of the seat comes down as their table; it goes back up when the last person using it stands. Which unit is set by geometry: in front of the seat and covering its centre line, over no seated head, clear of the furniture. Sofa and armchair: near edge 0.30–0.46 m from the front (the usual coffee-table gap; for a piece turned 45° it is the corner of the unit that faces it), top at 0.42 m, just below the 0.43 m seat. Pieces that want the same height share a unit: both seats of a sofa, the two sofas of an L, a sofa and its armchair, the two chairs of a table for two. Dining chair: top at 0.74 m, its underside 0.22 m above the seat; the edge sits just past the knees and within reach of the arm (0.615–0.712 m from the backrest). Every top is 6.5 cm thick. It moves at the moment of sitting down or standing up, not later (Lee et al. 2019: an automatic desk that moved during the change of task disturbed people least), at 80 mm/s like a fast electric desk. Units nobody sits at stay at 1.05 m, near standing elbow height, except the two-level ones (next row)'],
            ['Postures', 'Walk: no trigger, no trace · stand 3 s watching a cat (≤ 3 m, ±25°): one step for that cat, once per stop · sit: a route from the nearest free cat to the unit in front of the seat, one step formed at a time · the cat takes an offered step half the time'],
            ['Visitors', 'Walk / stand / sit rule: bodies 0.44 m wide, one person per aisle crossing; in an aisle one waits and, after 1.5 s, goes another way; with the units filling the room, a crossing whose four neighbouring units are all stowed is open floor, so a walker passes someone standing there instead of waiting (the two step aside on screen; now and then two still end up on one crossing for a second or two, a known flaw) · about 70% come in parties, mostly pairs (Moussaïd et al. 2010), standing within 0.92 m of whoever leads and sitting together; a companion who did not get a seat looks for a free one near the leader again every 3–12 s · spots and seats chosen at least 1.35 m from strangers if possible, otherwise at least 1 m, and kept once chosen · up to 12 people'],
            ['Pace', 'Visitors stand still 3–12 s, go to sit at about one stop in three and then sit 10–30 minutes; watching a cat still takes 10–30 s. No study measures how long cat café visitors sit; cafés sell 30–60 minute slots and many visitors book one to two hours, so one visit holds two or three sittings. The case study comparison and the case buttons keep 8–45 s, one stop in two and 90–240 s'],
            ['Lead to', 'The unit in front of the seat (1.0–1.5 m) · the unit beside the seat (nearest unit not over the head; contact can only happen there) · in front first, then beside · with the units filling the room, each step goes to the first such unit that is over no seated head at that moment, so a seated neighbour does not hold it back; if there is none, that cat is not led'],
            ['Cat model', 'Walk / stand / sit rule: staying costs calibrated to Mertens & Turner 1988 (19 cats × 12 seated strangers: ignored, 78% of the time beyond 1 m and 2% contact; engaged, 34% and 33%), reproduced within a few points; a calibration, not a validation · cats jump down and back up in all three spaces: the chance of picking a platform rises with the visitors within 1.5 m, set so that a cat spends about 49% of its time on platforms in the fixed space with 6 people (Hirsch et al. 2025); jumping straight up from the floor waits 10 s longer than going up by way of a sofa · trace rule: demonstration values'],
            ['Passage cost', 'Formed unit = wall for people (≥ 50% formed) · not for cats · people route along the aisles'],
            ['Giving way', 'Only the bands in the way (default): of a unit’s 20 bands, those within body + clearance of a person or in the corridor ahead on their route retract to the post (cloth back up, engine retractStep to r = 1) in ≈ 2 s and come back behind them · bands under a cat never retract · whole unit: the Lab 2-11 clearance gate'],
            ['Staying cost', 'Person, walk / stand / sit rule: nobody leaves because someone comes close; distance from strangers is kept by where people choose to stand and sit · person, trace rule: another within 1.35 m for 2 s → leave · Cat: visitor within 1 m tolerated for a while (longer when watched) → retreat, then keeps away for a while (walk / stand / sit rule: calibrated values; trace rule: 6 s, 14 s, 15 s)'],
            ['Rules', 'R1 space writes units only · R2 bodies read costs only · R3 bodies choose · R4 judged by events · R5 nobody trapped (when only the bands in the way retract it is a door, so it only bites when cat-held bands close the last exit; with the units filling the room it holds back only a unit that would cut off someone who still has a way out)'],
            ['Events', 'Co-gaze ≥ 1 s · co-warmth 0.5–1.5 m ≥ 2 s · contact < 0.5 m · crossing through the 1.5 m domain'],
            ['Comparison', 'Live units · fixed (even rows formed; in the walk / stand / sit rule the units that would box someone in, or whose corners would cut a crossing off from the doors, are left out) · empty room · all three with the same seats; in the walk / stand / sit rule cats can use the floor in all three, so the empty room is the floor alone'],
            ['Sources', '1.35 m and 0.92 m stranger and acquaintance distances (Sorokowska et al. 2017, 42 countries) · 1.0–1.2 m between waiting strangers (Küpper & Seyfried 2023) · parties (Moussaïd et al. 2010) · 1 m cat band and 78% reference (Mertens & Turner 1988) · cats on high levels (Hirsch et al. 2025) · jump cost (Sicuto de Oliveira et al. 2015)'],
            ['Limit', 'Timings, sitting times and the 1/3 approach chance are demonstration values; how much more a cat prefers platforms when it is crowded is not measured (three settings are run); no invitation gesture, so the empty event is not counted'],
            ['Case study runs', 'Rerun the case study scenes: the starting rule (trace, 4×4, 3 people, 1 cat) and the current rule with 3 / 6 / 12 visitors and 1 / 2 / 3 cats · seed 101 of the comparison’s 32, fixed 1/30 s step, so a run here equals that seed offline · the case study reports the mean of all 32 · links #lab2-14-trace, -crowd3, -crowd6, -crowd12'],
            ['Rule readout', 'The side panel lists the rules (human–cat relationships · regardless of the relationship · not read) and lights the ones that hold at this moment, with who they concern, how many times each has held and the last 90 s of simulated time · the plan marks each unit coming down with its rule and a line to the person or cat behind it · click a unit to see why it is down or held · the last three triggers sit above the rules, each written as sense → read as → act; hover one to ring its unit on the plan · one source: cohabit-reasons.ts, the same code the offline audit uses · walk / stand / sit rule with live units only'],
          ]}
        >
          <CohabitBench workspace />
        </Bench>

        <Bench
          no="2-15"
          readout
          lede="The Lab 2-14 simulation drawn in the Lab 2-8 room: sixty-four square units, filling the whole room, are stowed under the ceiling, six visitors walk, stand and sit, four cats live on the platforms. A unit the rules call for first comes down to working height and then forms, bands in a person's way retract on their own, and the four encounter events are counted at the bottom right. Each unit is the Lab 2-7 square ring at its flat setting, scaled to the 8×8 pitch; the platforms double as tables. The round rings stay in the earlier labs, where they show how the form is made."
          specs={[
            ['Room', 'Lab 2-8 room (6.64 m square, 3.74 m high) · 8×8 units filling the room at 0.83 m pitch · square platform 0.69 m · stowed under the ceiling plate until triggered'],
            ['Tables', 'When someone sits down, one unit in front of the seat comes down as their table; it goes back up when the last person using it stands. Which unit is set by geometry: in front of the seat and covering its centre line, over no seated head, clear of the furniture. Sofa and armchair: near edge 0.30–0.46 m from the front (the usual coffee-table gap; for a piece turned 45° it is the corner of the unit that faces it), top at 0.42 m, just below the 0.43 m seat. Pieces that want the same height share a unit: both seats of a sofa, the two sofas of an L, a sofa and its armchair, the two chairs of a table for two. Dining chair: top at 0.74 m, its underside 0.22 m above the seat; the edge sits just past the knees and within reach of the arm (0.615–0.712 m from the backrest). Every top is 6.5 cm thick. It moves at the moment of sitting down or standing up, not later (Lee et al. 2019: an automatic desk that moved during the change of task disturbed people least), at 80 mm/s like a fast electric desk. Units nobody sits at stay at 1.05 m, near standing elbow height, except the two-level ones (next row)'],
            ['Forms', 'A unit used as a table keeps the height set by its furniture. A unit lowered for a cat takes one of three forms, drawn when it starts to come down and kept until it goes back up: a flat platform, two levels with the upper platform over half the unit, or two levels all round. Two levels means the band pays out all 338 nodes (a flat platform pays out 168 and keeps the rest on the reel in the top clamp) as two 6.5 cm platforms 0.52 m apart, with the same square outline; the lower one sits at the bottom of the band, like the flat platform. The lower platform is at 0.90 m, so a cat sitting on it has its eyes level with a seated visitor’s (site figures: about 1.17 m and 0.27 m). The top of the upper platform, 1.48 m, stays below a standing visitor’s eyes. Within 1.5 m of a seated visitor (the co-warmth band) the draw favours the half-roofed form, open toward that visitor: 60% half-roofed, 15% all round, 25% flat. Elsewhere the odds are 20%, 10% and 70%, and the roofed half lies along one of the four sides. The cat sits under the roofed half and looks toward the open side. A unit over a dining chair (back 0.85 m) stays flat. The draw uses the run’s seed, the unit and how many times it has come down, so the same seed gives the same room. The odds are demonstration values. Only the 3D view changes: the plan model is untouched and the counts are those of flat platforms'],
            ['Furniture', 'Sizes from ergonomic references: two-seat sofa 1.40 × 0.80 m, seat 0.43 m high and 0.60 m deep, arms 0.12 m wide and 0.62 m high, back 0.80 m; dining chair 0.50 × 0.52 m, seat 0.45 m high and 0.42 m deep, back 0.85 m; armchair 0.80 × 0.80 m, made like the sofa (seat 0.43 m, 0.56 m between the arms); any piece can stand at any angle'],
            ['Pace', 'Visitors stand still 3–12 s, go to sit at about one stop in three and then sit 10–30 minutes; watching a cat still takes 10–30 s. No study measures how long cat café visitors sit; cafés sell 30–60 minute slots and many visitors book one to two hours, so one visit holds two or three sittings. The case study comparison and the case buttons keep 8–45 s, one stop in two and 90–240 s'],
            ['Time', '×1 / ×8 / ×10 / ×20 / ×40 / ×60 playback; the simulation is stepped in 0.05 s pieces, so faster playback runs the same rules'],
            ['Driver', 'CohabitSim with the case study configuration and square units (the case study chart was run with round units): walk / stand / sit rule · only the bands in the way retract · visitors with bodies and parties · cats can use the floor · cat costs calibrated to Mertens & Turner 1988 · lead to the unit in front of the seat'],
            ['Band shapes', 'Three engine runs for the flat platform (face, edge and corner depth) and six for the two-level form (the three depths, with and without the upper platform; baked in a background thread once the simulation is running, and until then those units come down flat), each baked to 48 forming, 36 retraction and 24 giving-way keyframes; each band picks its frame from its unit’s degree and how far it has retracted. Switching from forming to retraction frames can show a small jump. A band giving way to a person follows the engine’s own straightening retraction from its formed shape and ends flat on the post; its spare cloth is taken up into the top clamp, so all twenty bands of a unit stay attached at the same top and bottom. A semi-transparent membrane spans each pair of neighbouring bands. The padding of each band sits above the box, so below the formed platform only about 0.16 m of band runs down to the bottom end (0.29 m with the padding split above and below the box)'],
            ['Mechanism', 'A modelling assumption read from the Blender model, still to be confirmed: a top clamp ring holds the first 5 nodes of all twenty bands, with a take-up reel for each band holding the cloth the platform does not use, and hangs from the ceiling on a five-stage telescopic aluminium hanger (84 mm across at the top, 52 mm at the bottom); a bottom clamp ring holds the last 5 nodes, with a rubber bumper ring underneath; a four-stage telescopic core joins the hubs of the two clamp rings, so as the unit forms the hanger lengthens by as much as the core shortens. Each bond is two pads on the cloth with a locking strut between them, drawn orange once it is fastened (the colour of the bond lines in the other labs). The motor box above the ceiling is not drawn'],
            ['Skin', 'On by default, can be switched off: an opaque outer skin in a matte warm grey wraps each unit. One panel covers each band and one joint panel spans each gap between neighbouring bands, so the twenty bands read as one closed shell; both ends tuck under the clamp rings. Where bands give way to a person, the joint panels at the edge of the opening part and the inside shows through. With the skin off, the bands, keys and the translucent membranes between bands are shown. How the skin is divided and how its joints open is a modelling assumption'],
            ['Scale', 'The Lab 2-7 square ring at its flat setting with a thinner top (6.5 cm instead of 0.15 m, the keys reset so the square stays the same size), scaled by the pitch ratio (0.67) and then by 1.54, so the plan’s platform circle is the square’s incircle. The band is cut at 338 nodes like the longest form; the platform pays out 168 and the rest is wound up in the top clamp, where a band giving way also puts its spare cloth. A unit of this size has not been built or solved'],
            ['Figures', 'Blocky 1.70 m people (joint proportions from Drillis & Contini) who walk, stand, sit and turn their heads, dressed in twelve outfits (long or short sleeves, jacket, hoodie, trousers, shorts, skirt, four hairstyles, caps, beanies, glasses, backpacks); blocky cats in five poses and seven coats (cow, tabby, white, black, calico, tuxedo, ginger) that wrap around the post inside the square; outfits and coats are dealt at random each run, no two alike'],
            ['Spaces', 'Live · fixed (even rows formed, leaving out any square whose corners would cut a crossing off from the doors) · empty room, same seats and bodies'],
            ['Events', 'Lines at chest height while an event lasts: green co-gaze · purple co-warmth · rose contact · grey crossing'],
            ['Rule readout', 'The side panel shows the same readout as Lab 2-14: the rules, lit while they hold, and above them the last three triggers, each written as sense → read as → act (what the units saw, which rule that matches, which unit moves and how) · above each unit that is coming down hangs the mark of its rule; the unit of the newest trigger, or of the trigger under the pointer, is highlighted · hover a rule to keep only its marks · one source: cohabit-reasons.ts, the same code the offline audit uses · live units only'],
            ['Limit', 'The bands are not 1,280 separate solves; frames are taken from nine trajectories. The platform shown is the terminal shape, slightly smaller than the peak envelope the plan uses for walls and spacing. The stowed bundle (0.15 of the band length) is a placeholder shape. A square’s corners point at the aisle crossings, so a crossing next to a platform that cannot retract (a cat on it, or the fixed space) cannot be stood on: visitors step aside, and a cat waits before moving onto a platform whose corner would press into someone'],
          ]}
        >
          <CohabitSpaceBench workspace />
        </Bench>

        <Bench
          no="2-16"
          lede="Small studies: a 2×2 or 3×3 patch cut from the Lab 2-15 room, with the same square units at the same 0.83 m spacing, each staging one thing the room does for a visitor or a cat. Where the visitor and the cats go, and when each unit comes down, are written in a script. The shape each unit takes is not: one function reads what the unit is doing (a table, a step on the way to a seat, the unit by the seat, a counter, a platform level with the next unit, one end of a shared cavity, a low-then-high step, giving way) and works the shape out from the earlier labs. Lab 2-15 will use the same function. The letters on the units match the legend under the picture, which names the labs each shape comes from. These are design proposals; the research counts are still those of Lab 2-14 and 2-15."
          specs={[
            ['Studies', 'Sitting down draws a cat up from the floor (3×3): the unit in front of the chair drops first as a 0.74 m table; then the room lays a path for a cat on the floor, one step at a time: the first unit 0.42 m on the cat’s side rising to 0.66 m, the second turning toward the seat and rising to 0.90 m, level at every seam; the unit by the seat forms two levels, the lower at 0.90 m and the upper over the back half · Coffee table and cat shelf (3×3): in front of the sofa, the half facing the sofa forms only the lower platform, a 0.42 m coffee table, and the back half forms both, the upper at 1.00 m level with the cat’s own unit · Two units, one cavity (2×2): two units form two full levels side by side and the gaps between their platforms join into one cavity about 0.83 m long; two cats, one at each end · A shelf under the standing counter (2×2): two levels all round, the upper at 1.05 m as a standing counter and the lower at 0.47 m where a cat lies; the next unit is level with the upper · Low half, then high half (2×2): half at 0.65 m, half at 1.05 m, level with the next unit; a cat lands low first, then steps up · Giving way at a crossing (2×2): four platforms at 1.05 m around one aisle crossing; a visitor walks in, stands, walks out, and only the bands in the way retract'],
            ['Room', 'n × 0.83 m square (1.66 m or 2.49 m), the same pitch, platform (0.69 m square, 6.5 cm thick), bands, mechanism and skin as Lab 2-15'],
            ['Heights', 'Standing platform 1.05 m · dining table 0.74 m · coffee table 0.42 m, upper platform above it 1.00 m · two-level lower platform 0.90 m, 0.52 m clear to the upper one · path 0.42 → 0.66 → 0.90 · counter: lower 0.47, upper 1.05 · step: 0.65 / 1.05'],
            ['Driver', 'A script, looped: unit descent (3 s to working height, 5 s to form), visitor paths and seats, cat positions and poses, jumps up and down. Shapes come from one function (cohabit-design): given what a unit is doing, it picks the shape and lists the earlier labs it draws on; in the first study it is handed the same readings the Lab 2-15 room gives (who is seated, which unit is their table, which path the room has laid for which cat). Giving way is worked out from the visitor’s path the way Lab 2-14 does it: a band retracts when it comes within body radius + 0.15 m of where the visitor is or will be in the next 3 s'],
            ['Basis', 'How each shape follows from what the unit is doing, and what still needs the author: 项目二_形态与组合的连接.md · earlier plans for the studies: 项目二_小样方案.md'],
            ['Limit', 'Scripted, not simulated; nothing here is counted. Cats jumping up and down are drawn as a short lift, not a jump. Sloped and stepped tops are drawn by raising single bands of the baked platform, a pure translation (measured: shape changes by ≤ 0.005 px), with the cloth below the platform stretched straight down the post. Three things from the earlier labs are not shown: a low two-level gap a cat can lie in (0.12–0.24 m, not baked yet), a joined thick section between two levels (at this size only at the corners), and an upper level on its own (not baked yet)'],
          ]}
        >
          <CohabitSpaceBench workspace vignette />
        </Bench>

        <Bench
          no="2-17"
          lede="How the room knows where the visitors and cats are, and what they are doing. Scheme A uses cameras in the upper corners; the images on the left are drawn as points and lines, one point for each joint. With ordinary cameras a point seen by two or more is placed where their sight lines meet, and a point seen by one is known only to lie on its sight line. Depth cameras also measure how far a point is, so one camera is enough within their range. The 3D model on the right is rebuilt from those readings alone, and the line under each name is what is read from it: standing, walking or sitting, leaning in, which cat someone is watching; for a cat, standing, sitting or lying and on which surface. Pink means read wrong, checked against the simulation. Scheme B is shown as a principle: one point on each person and cat, its distances to four fixed points solved by least squares for position and height. The scene is the Lab 2-15 room with the same six visitors and four cats."
          specs={[
            ['Scene', 'Lab 2-15 room (6.64 m square, 3.74 m high), 64 square units, 20 seats, 6 visitors and 4 cats · visitor pace from the study set (a sitting lasts 1.5–4 minutes) so that people move about · the simulation itself still uses true positions; the sensing study measures how the guide fares once the room reads these sensors instead'],
            ['Cameras', '3.4 m up, below the stowed units, aimed at the room centre · ordinary cameras 100° × 70°; depth cameras 75° × 65° and measure depth from 0.5 to 5.5 m (the order of a common time-of-flight depth camera in its far mode) · four layouts: two on one wall, two in opposite corners, four corners, corners plus wall midpoints (the four extra ones are drawn on the right only)'],
            ['Points', 'People: fifteen points (head, nose, neck, shoulders, elbows, wrists, hips, knees, ankles) from the site’s 1.70 m figure; cats: seven points (head, neck, back, rump, two on the tail, feet) · whether a point is seen is judged every 0.1 s against the same occluders as the study: the units at their current height, the furniture and other people’s bodies · the nose counts as seen only when the camera is within 60° of where the person is looking'],
            ['Solving', 'Ordinary cameras: each camera that sees a point gives a sight line with a 0.005 rad detection error (about 5 pixels); two or more lines are met by least squares; with one line the point is kept on it nearest its last position · depth cameras: two or more still meet sight lines (angles are more precise than depth); with one camera the measured depth places the point (error 1.5 cm + 0.4% of the distance) · scheme B: four distances, each with a 0.08 m error and 0.35 m too long when measured through a body (other people’s or the wearer’s own), solved by Gauss–Newton least squares for position and height; the mirror solution above the fixed points is dropped · errors drift slowly (0.6 s time constant) · all error figures are modelling assumptions'],
            ['Reading', 'People: hips below 0.71 m (or the head below 1.40 m when the hips are not placed) = sitting; moving over 0.3 m/s in the last second = walking; seated with the neck 12° ahead of the hips = leaning in; where someone looks comes from the face when a camera sees it (±12°) or else from the shoulders (±25°), and a cat within 3 m and ±25° of it counts as watched, the same rule as the simulation · cats: the surface under the cat is looked up in the room (floor, furniture top, or a formed unit at its current height), then rump, head and neck heights above it tell standing, sitting and lying · scheme B: sitting is read from the seat pads and the unit a cat is on from the load cells; the solved height alone is shown for comparison'],
            ['Measured', '4 runs × 600 s, read every 0.5 s · ordinary cameras: standing people’s points placed 65–66% (two cameras), 91% (four corners), 97% (corners and midpoints); placed points off by 2–4 cm (median) · depth cameras: with two cameras 77–79% (one camera is enough), with four or eight about the same as ordinary cameras · reading: sitting / standing / walking right about 96% for every layout; which cat someone watches right about 66% with two cameras, 82–83% with four, 86–87% with eight, depth or not; cats’ posture right 93–98% when seen · scheme B: position off by 0.08 m (median) when all four distances are direct, 0.21 m with one through a body, 0.29 m with two; at least one is through a body 77% of the time; one long distance shows as disagreement only 41% of the time; height alone tells sitting from standing 74% of the time'],
            ['Limit', 'Only what the sensors read is drawn; following the same person from frame to frame and telling bodies apart are assumed to work, and joints are assumed detected wherever they are in view (a real detector also misses and mislabels joints, which depth helps with and this model does not count); depth is taken at the joint, not at the body’s surface. The images are drawn from the model, not rendered from real cameras'],
          ]}
        >
          <SenseBench workspace />
        </Bench>

        {/* 项目三（2026-12-06 起有台架）：几何与出图脚本共用 src/lib/sleep/backrest.ts，方案见 项目三_背板分块设计.md */}
        <LabProjectRule i={2} />

        <Bench
          no="3-1"
          lede="The bed movement of Project III, which is there to wake the person. It has three moves and then returns to flat. The thighs lift 10°, so the knee rises and the person does not slide toward the foot. The upper body lifts 30°. The bed then tilts 20° to one side. The backrest is cut along two diagonals, so only the head triangle and the far side piece tilt. Three ways of cutting it can be compared: the first draft; the pelvis-edge version, where the piece under the pelvis rises with the back and never tips; and the pelvis-edge version with the far side of the seat also cut into slats that step down to the knee. The shapes show where things go. The boards are drawn as blocks and the mattress as one piece lying over them."
          specs={[
            ['Bed', '1200 × 2000 mm (suggested width) · mattress 220 mm · boards drawn 25 mm thick · hip line 935 mm and knee line 1334 mm from the head end, the same values as the case study figures · the person is the middle reference figure, drawn flat on the mattress'],
            ['Mattress', 'One piece, 220 mm thick, not fixed to the boards · each point of it follows the board under it; near a joint it is carried by the boards on both sides (within 110 mm, half the mattress thickness, at the layer the pivots sit in, and wider the farther a layer is from the pivots: 135 mm at the top and 305 mm underneath with the default pivots), in proportion to how much of each lies within that distance, so folds are rounded and the slat steps become a slope · the triangle of the seat between the hip line and the first slat cut, on the far side, does not lift and carries no mattress; the mattress above it is carried by the back piece and the first slat, and with the movement complete its underside is 80–125 mm clear of that board at the far edge · a drawn shape, not a foam calculation'],
            ['Movement', 'Thighs 10° (5 s) → upper body 30° (7 s) → a 3 s pause while the tilt is unlocked → tilt 20° to one side (7 s) → hold → back to flat in reverse order: tilt back (5 s), lock (1.5 s), upper body down (5 s), thighs down (5 s); the same steps and durations as the frame design of 12-10 · the person stays lying down throughout · the three sliders set any pose and stop the playback'],
            ['Legs', 'The thigh section (the seat) turns about the hip line. The calf board is hinged to it at the knee, at board level, and its foot end rests on the frame and slides, so the knee rises like a ridge and the foot end stays down · this is how the case study’s side views draw it'],
            ['Schemes', 'First draft: both diagonals start at the middle of the hip line and run to 340 mm either side of the centre at the head end · Pelvis edge: they start 180 mm either side of the centre and cross 611 mm from the head end, leaving a triangle under the pelvis; across the hip line the far side piece stands 0 mm above the seat inside the pelvis and 126 mm at the far edge · Slats: the far side of the seat between the hip and the knee is cut into 6, 8 or 10 slats on one long hinge along the pelvis edge; with six, their far ends stand 89, 74, 60, 45, 30 and 15 mm up when the bed has tipped 20°'],
            ['Frame', 'The frame mechanism of the 12-10 design, seventh revision: back and leg actuators; curved slotted plates at the hip and along the two diagonals, centred on the pivots, with rollers running in them; four taper pins and the drum that pulls them; the tipping lever; a cam shaft under the slats on each side · the parts working in the current step are in the project colour · it sits under the boards, so use From below · the same geometry as the frame model page; beams, brackets and part sections are sketches · drawn only for the chosen version (slats, 6, pivots 195 above the boards) · this replaces the 12-06 sketch of a straight bar'],
            ['Pivots', '195 mm above the boards (the version chosen on 12-10, the default): the pivots sit in the continuous upper layer of the mattress, so its top is squeezed by only 17 mm at the hip, and the boards move about 133 mm apart under the mattress there, taken up by crosswise grooves cut in its underside (not drawn) · At the mattress top: the top is not squeezed, the boards turn about a line 220 mm above them and move further apart underneath · On the boards: the boards are hinged to each other directly, and the top of the mattress is squeezed shorter where a fold closes · the motion at the pivot layer is the same in all three · the knee hinge is on the boards in each'],
            ['Readout', 'First draft and pelvis edge: how far the far hip corner of the back piece has risen and moved toward the feet · slats: the far-end height of each slat, how far the back corner still is from the first slat while tipping, and how much longer the mattress top is than a straight run from the back corner to the knee (76 mm at 20°, which no way of cutting the boards removes)'],
            ['Limit', 'Geometry only: no loads; the frame mechanism is drawn as designed but its forces are not computed. The mattress is a shape drawn to follow the boards, so where it is squeezed or stretched is not solved. With the pivots above the boards, gaps open between the boards under the mattress; the chosen version takes the one at the hip with grooves cut in the underside, which are not drawn, and the drawing simply keeps the mattress in one piece. The default scheme, pelvis edge with slats, is the one being taken forward as of 12-09; the number of slats is not fixed'],
          ]}
        >
          <BackrestBench />
        </Bench>

        {/* Lab 3-2（2026-12-15）：App 模拟器。规则在 src/lib/sleep/night-sim.ts，床的立体模型是 3-1 那一台，方案见 项目三_App规划.md */}
        <Bench
          no="3-2"
          lede="The phone app of Project III on the left and the bed on the right. The app only sets rules: the wake windows of workdays and rest days, the snooze limit, which of the four wake methods to use, the side the bed tilts to, and the night light; the next wake-up can be cancelled. The bed stores the rules and carries them out when the time comes, so this bench also runs a clock, one night after another. Change something in the app, let the time reach the morning, and the bed does it. Only Device check makes the bed act at once. After the person leaves the bed, the bed hands the night’s log to the app."
          specs={[
            ['App', 'The interface draft of 12-16, laid out at the size of the artboards (390 × 844) and scaled to fit · Home has three areas: Wake, Log and Bed · Wake opens the next wake-up (a wake window dragged on a ruler, cancel and restore), the wake windows of workdays and rest days, the snooze limit and Wake methods · drag the middle of the window to move it, or either end to make it 15 to 60 minutes long; or set only the get-up time and the window is counted back from it · Bed opens Settings: exit side, automatic actions, device check, data · changing a value raises a sheet from the bottom · First-run setup covers the screen with its three steps · a screen slides in from the right and goes back with the key at the top left or a drag to the right; a sheet is dragged down to dismiss it; both can be caught halfway · structure and dimensions follow the script that generates the artboards line by line; colours, font and icons come from one shared file · light by default, dark under More'],
            ['Bed', 'The 3D model of Lab 3-1 (boards, mattress, person, frame mechanism) with a headboard, the headboard light and the night light added · the whole picture darkens and brightens with the headboard light · vibration and sound cannot be seen, so six readouts under the bed give the state of each part at this moment'],
            ['Night', 'Each night starts at 23:00: sitting against the backrest at 23:10, ready to sleep at 23:41, asleep at 0:12, a night trip at 3:20, then the wake-up · the same night as the ten frames in the case study · the first is Monday 14 December, and when one night ends the next one follows; Next day jumps to the night before a workday or a rest day · time runs one minute per second and slows to 6× while the bed moves; stretches in which nothing changes are skipped · the time bar can be dragged in both directions'],
            ['Wake-up', 'Begins at the start of the wake window, 30 minutes before the get-up time by default: the light brightens (1 lux after 5 minutes, 13 after 15, 78 after 24, 250 at the get-up time; stretched in proportion for other lengths) and the haptic layer vibrates weakly every 3 minutes · on body movement, or at the get-up time at the latest, the melody and one bed movement · at the get-up time, if the person is still in bed, the fallback tone and strong vibration are added · the Snooze key stops sound and vibration and keeps the light on; when the limit runs out the bed calls once more and the key no longer works · leaving the bed ends the wake-up'],
            ['Methods', 'Each of the four can be switched off, but not all of them: the last one left on stays on, 15 combinations, by the rule in the planning note · the fallback follows the sound and vibration switches, and when both are off the bed adds the fallback tone by itself (a suggestion the author has not yet confirmed) · the app lists what the bed will do at each of the four moments and whether trials have tested that combination'],
            ['Records', 'Last night’s sleep (length, time asleep, time to get up, each against the two-week average, which is an example figure) and what the bed did · drag along the strip to read the time and whether the person was awake, asleep or out of bed; on release it stops at the nearest event · an action the bed took by itself opens to three choices for next time, full, half and off: half the light level, vibration strength, volume or tilt and lift angles · the change is stored with the settings and the bed follows it on the next night; the following log says which actions ran at half'],
            ['Person', 'Three responses: body movement, the Snooze key, and leaving or returning to the bed · by default the person responds at the example times (movement 4 minutes before the get-up time, Snooze 3 minutes after it, out of bed 3 minutes after the snooze ends) · pressing any of the buttons takes over from that moment'],
            ['Sync', 'Until the wake-up begins, every change in the app reaches the bed at once · once it has begun the bed keeps the settings it started with, the app cannot change or stop it, and what is changed then counts from the following wake-up · Workdays are Monday to Friday and rest days Saturday and Sunday, by the day of getting up; public holidays are not worked out · a change marked Next wake-up only and a cancelled wake-up count once and are used up when that wake-up would begin · a cancelled morning has no light, vibration, sound or bed movement; the night light still works · Home and Log open with the example night of the draft; after the person has left the bed they show this night'],
            ['Limit', 'A concept design with no prototype: the bench plays the rules, it does not show measurements · drawn as in the draft but not connected to the bed: the switches Timed lowering, Lowering after sleep onset, Automatic actions and Log can be flipped and change nothing, and All combinations and Export cannot be tapped · added here because the draft has no artboard for them: the Wake screen while a wake-up is running, and Home and Log without records · Chinese text uses the system font where the draft uses Noto Sans SC · the rest-day time of 9:00 is an example · the times at which the person moves, presses the key and leaves are examples; how fast the backrest moves on a key press, how long the evening light takes to dim, how long a weak vibration lasts and how long each device test runs are illustrative · three cases the rules do not cover are handled by the bench: the Snooze key does nothing before body movement is detected, the night light only answers to leaving the bed before the wake-up begins, and returning to bed after the wake-up has ended does nothing'],
          ]}
        >
          <SleepAppBench />
        </Bench>
        </LabWorkspace>
      </div>
    </>
  );
}
