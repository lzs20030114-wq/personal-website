/**
 * /lab 目录（2026-09-17，用户手绘立项「左边加一列目录，可以直接概览整体，想看什么直接点击跳转」）。
 *
 * 这是 /lab 页的**唯一**台架清单：页面上每台的题头（Lab 编号 + 标题）与图框顶线颜色
 * 都从这里取，左栏目录也从这里画 ⇒ 目录与页面不可能各说各话（守门另卡「页面里每个
 * `no=` 都登记在此、此处每条都在页面里」）。
 *
 * 结构 = 项目 → 段 → 台架，与页面上的 ProjectRule / ScaleRule 一一对应：
 * 项目一、项目三没有段（六台直接挂项目下，segment 只有一条、不出段头）；项目二按尺度六段
 * （2026-09-03 收纳 + 09-03/09-04 追加的 Ⅴ Ⅵ + 09-17/09-20 的 Ⅶ 单元组合）。编号按项目（2026-09-13 拍板）。
 *
 * kernel：'2d' = 2D 内核 · '3d' = 3D 内核；Lab 2-10 / 2-11 是 2D canvas 平面，按 2D 记。
 * 颜色不再跟内核走（2026-10-25 用户拍板「颜色只表示项目」）：稿内原是 2D 绿 / 3D 紫，
 * 与项目色（项目一绿、项目二紫）撞在同一屏——项目一的 1-3–1-6 成了紫的。现在图框顶线、
 * 目录圆点与刻度一律按项目上色（labAccent），内核类型只由题头的 kind 文字标出。
 */
export type LabKernel = "2d" | "3d";

export interface LabBench {
  /** 页面编号「项目-序号」，锚点 `#lab${no}` */
  no: string;
  title: string;
  kernel: LabKernel;
  /** 原主页预览文案，现与台架目录共用编号。 */
  description: string;
  meta: string;
  /** 台架类型一行（题头「LAB 1-1 — 类型」）——09 Lab Page 稿 */
  kind: string;
  /** 画面框里自绘光标的动词（「drag to orbit」）——09 Lab Page 稿 */
  verb: string;
}

export interface LabSegment {
  /** 段序号（罗马数字）；项目一唯一那段没有段头，n 为 '' */
  n: string;
  label: string;
  /** 段头右侧副题（页面 ScaleRule 的 sub） */
  sub: string;
  benches: LabBench[];
}

export interface LabGroup {
  /** 项目 slug；目录里作分组键 */
  key: "project-i" | "project-ii" | "project-iii";
  label: string;
  /** 项目头右侧副题（页面 ProjectRule 的 sub） */
  sub: string;
  segments: LabSegment[];
}

export const LAB_INDEX: readonly LabGroup[] = [
  {
    key: "project-i",
    label: "Project I — Reincarnation machine",
    sub: "Lab 1-1 – 1-6 · two linkage kernels and a behaviour engine",
    segments: [
      {
        n: "",
        label: "",
        sub: "",
        benches: [
          { no: "1-1", title: "Four-bar linkage", kernel: "2d", description: 'Drag a joint to move the four-bar mechanism and trace its path.', meta: '36 tests · SVG', kind: 'SVG · 2D kernel', verb: 'drag a joint' },
          { no: "1-2", title: "Arch ring solver", kernel: "2d", description: 'The S4 scissor arch, driven by a crank-slider.', meta: 'Kernel untouched · SVG', kind: 'SVG · 2D kernel', verb: 'drag the apex' },
          { no: "1-3", title: "Tendon tentacle", kernel: "3d", description: 'Bend seven vertebrae with three tendons spaced at 120°.', meta: 'Orbit camera · WebGL', kind: 'WebGL · 3D kernel', verb: 'drag to orbit' },
          { no: "1-4", title: "Five-ring shell", kernel: "3d", description: 'Five rings opening and closing together.', meta: 'Calibrated stops · WebGL', kind: 'WebGL · 3D kernel', verb: 'drag to orbit' },
          { no: "1-5", title: "Full assembly", kernel: "3d", description: 'One shaft drives five rings; three tendons bend the arm.', meta: 'Real solids · WebGL', kind: 'WebGL · fixed view', verb: 'views by button' },
          // 2026-10-07 用户拍板「行为引擎单独拆一个 lab 作为 1-6」：同一台整机、同一个 MachineBench，
          // 驱动换成行为引擎（src/lib/linkage/behavior/），1-5 回到纯编排。
          { no: "1-6", title: "Behaviour engine", kernel: "3d", description: 'The full machine lives four lives, one persona each, and responds to touch.', meta: 'Four personas · WebGL', kind: 'WebGL · behaviour engine', verb: 'touch the machine' },
        ],
      },
    ],
  },
  {
    key: "project-ii",
    label: "Project II — Letting Agent",
    sub: "Lab 2-1 – 2-17 · shape-changing units and the behaviour that moves them",
    segments: [
      {
        n: "Ⅰ",
        label: "One band",
        sub: "Lab 2-1 – 2-3 · what a unit is",
        benches: [
          { no: "2-1", title: "Contractile skin units", kernel: "2d", description: 'Four bond patterns turn a contracting strip into four shapes.', meta: 'Python parity · SVG', kind: 'SVG · research-code port', verb: 'watch it form' },
          { no: "2-2", title: "Skin units, solid", kernel: "3d", description: 'The four fabric bands in 3D, with visible sections and bonds.', meta: 'Shared 3D rig · WebGL', kind: 'WebGL', verb: 'drag to orbit' },
          { no: "2-3", title: "Two structures, one band", kernel: "3d", description: 'Two structures on one strip, with an adjustable gap.', meta: '5 dual bands · WebGL', kind: 'WebGL', verb: 'drag to orbit' },
        ],
      },
      {
        n: "Ⅱ",
        label: "A row",
        sub: "Lab 2-4 · transitions along a line",
        benches: [{ no: "2-4", title: "Series", kernel: "3d", description: 'Compare a graded series with a platform splitting in two.', meta: '2 plans · WebGL', kind: 'WebGL', verb: 'drag to orbit' }],
      },
      {
        n: "Ⅲ",
        label: "A ring",
        sub: "Lab 2-5 – 2-7 · the row closed into a loop",
        benches: [
          { no: "2-5", title: "Cylinder of units", kernel: "3d", description: 'Twenty bands form a level, undulating, changing, split or double platform.', meta: '5 plans · radius · WebGL', kind: 'WebGL', verb: 'drag to orbit' },
          { no: "2-6", title: "Layers within one unit", kernel: "3d", description: 'Round to square, with independent shelf sizes, tilts, gaps and joins.', meta: 'Target + forming bands · WebGL', kind: 'WebGL · multi-view', verb: 'drag to orbit' },
          { no: "2-7", title: "A square ring", kernel: "3d", description: 'Vary each band’s reach to change a round platform into a square.', meta: 'Three depths · WebGL', kind: 'WebGL', verb: 'drag to orbit' },
        ],
      },
      {
        n: "Ⅳ",
        label: "A room",
        sub: "Lab 2-8 · the field at real scale",
        benches: [{ no: "2-8", title: "Four by four", kernel: "3d", description: 'Sixteen rings in a room, with a 1.70 m figure for scale.', meta: '16 live rings · WebGL', kind: 'WebGL · 16 live rings', verb: 'drag to orbit' }],
      },
      {
        n: "Ⅴ",
        label: "Between units",
        sub: "Lab 2-9 · what two, three, four, nine units can be to each other",
        benches: [{ no: "2-9", title: "Between units", kernel: "3d", description: 'Arrange 2, 3, 4 or 9 rings and compare their spacing, heights and timing.', meta: '4 clusters · 5 relations · 2 timings · WebGL', kind: 'WebGL', verb: 'drag to orbit' }],
      },
      {
        n: "Ⅵ",
        label: "People",
        sub: "Lab 2-10 – 2-12 · behaviour reaching the units",
        benches: [
          { no: "2-10", title: "A person walks through", kernel: "2d", description: 'Move one person and watch nearby units respond to their floor trace.', meta: '6 behaviours · 3 grids · canvas', kind: 'Canvas · plan', verb: 'drag the person' },
          { no: "2-11", title: "A few people", kernel: "2d", description: 'Place or drag people to see how their overlapping views affect the units.', meta: 'Up to 8 people · live · canvas', kind: 'Canvas · up to 8 people', verb: 'click to add' },
          { no: "2-12", title: "A cat in the room", kernel: "2d", description: 'Watch a cat move across the units; occupied platforms stay open and the next landing activates ahead.', meta: '3 sequences + free movement · canvas', kind: 'Canvas · cat behaviour', verb: 'drag the cat' },
        ],
      },
      {
        n: "Ⅶ",
        label: "Compositions",
        sub: "Lab 2-13 · platforms joined high to low",
        benches: [{ no: "2-13", title: "Joined platforms", kernel: "3d", description: 'Join round or square platforms into steps, ramps and enclosures.', meta: '8 figures · round & square · WebGL', kind: 'WebGL', verb: 'drag to orbit' }],
      },
      {
        n: "Ⅷ",
        label: "Together",
        sub: "Lab 2-14 – 2-17 · people and cats in one room, with the loop closed · 2-14 reruns the case study comparison · 2-16 small studies · 2-17 how the room senses them",
        benches: [
          { no: "2-14", title: "People and cats together", kernel: "2d", description: 'Visitors walk, stand or sit; resident cats live on the units. Sitting down leads a cat over, and the four encounter events are counted.', meta: '2 rules · 3 spaces · 4 events · canvas', kind: 'Canvas · two species', verb: 'drag a body' },
          // 2026-10-21：同一套仿真放进 Lab 2-8 那间房，立体看——作者「老师也说我们缺一个直接演示立体空间里单元改变空间和其中的动物的直观演示」
          { no: "2-15", title: "People and cats together, in 3D", kernel: "3d", description: 'The Lab 2-14 simulation in the Lab 2-8 room: sixty-four square units, filling the room, descend, retract and give way over visitors and cats.', meta: '8×8 · 6 visitors · 2 cats · WebGL', kind: 'WebGL · two species', verb: 'drag to orbit' },
          // 2026-11-09：老师建议做 2×2 / 3×3 的小样（项目二_小样方案.md）：同一种方台、同一个格距，按脚本演一个用途场景，不跑仿真
          { no: "2-16", title: "Small studies, 2×2 and 3×3", kernel: "3d", description: 'Small patches of the Lab 2-15 room, each staging one thing the room does: a cat drawn up from the floor to a seat, a coffee table with a cat shelf, a shared cavity, a shelf under a counter, a low then high step, giving way. Each unit’s shape comes from the earlier labs, named in the legend.', meta: '6 studies · scripted · WebGL', kind: 'WebGL · scripted', verb: 'drag to orbit' },
          // 2026-11-19：感知层（项目二_感知层.md）——作者「把它做立体的：一些平面视图，旁边生成一个用点抽象的立体模型」
          { no: "2-17", title: "How the space knows where people and cats are", kernel: "2d", description: 'Left, what the cameras in the upper corners see, drawn as points and lines; right, the 3D model rebuilt from them, with people as point skeletons and cats as a few points, and what each is read to be doing. Ordinary or depth cameras; scheme B solves each body from its distances to four fixed points.', meta: '3 ways to read · 4 camera layouts · canvas', kind: 'Canvas · sensing', verb: 'drag to orbit' },
        ],
      },
    ],
  },
  {
    // 2026-12-06 作者「新开一个项目 3 的 lab，讨论背板抬起的问题，这次要立体的」：项目三第一台。
    // 几何与出图脚本共用 src/lib/sleep/backrest.ts（项目三_背板分块设计.md）；项目没有名字，用桶名「睡眠研究」。
    key: "project-iii",
    label: "Project III — Sleep research",
    sub: "Lab 3-1 – 3-2 · the bed and its app",
    segments: [
      {
        n: "",
        label: "",
        sub: "",
        benches: [
          { no: "3-1", title: "How the backrest lifts", kernel: "3d", description: 'The legs lift, then the upper body, and the bed tilts to one side: boards, mattress and a person in 3D, with three ways of cutting the backrest.', meta: '3 schemes · 2 directions · WebGL', kind: 'WebGL · bed geometry', verb: 'drag to orbit' },
          { no: "3-2", title: "App simulator", kernel: "3d", description: 'The phone app on one side and the bed on the other: change a setting in the app, let the night run, and the bed carries it out when the time comes.', meta: '11 screens · 15 combinations · WebGL', kind: 'WebGL · app and bed', verb: 'tap the phone' },
        ],
      },
    ],
  },
];

/** 全部台架，页序 */
export const LAB_BENCHES: readonly LabBench[] = LAB_INDEX.flatMap((g) =>
  g.segments.flatMap((s) => s.benches),
);

/** 按编号取台架；页面 Bench 用它取题头与顶线色，没登记的编号构建期直接抛 */
export function labBench(no: string): LabBench {
  const b = LAB_BENCHES.find((x) => x.no === no);
  if (!b)
    throw new Error(`lab-index: Lab ${no} 未登记（src/lib/site/lab-index.ts）`);
  return b;
}

/** 项目色 token（项目序号从 0 起）：项目一绿、项目二紫、其后石板蓝（「筹备中」同色）。 */
export function projectAccent(i: number): string {
  return i === 0 ? "var(--accent)" : i === 1 ? "var(--accent-2)" : "var(--slate)";
}

/** 台架的图框顶线 / 目录圆点 / 刻度颜色 = 所属项目的颜色（编号「项目-序号」取项目位）。 */
export function labAccent(no: string): string {
  return projectAccent(Number(no.split("-")[0]) - 1);
}

/** 锚点 id（与 planHash / LegacyLabHash 同一套：`lab1-1`） */
export function labAnchor(no: string): string {
  return `lab${no}`;
}
