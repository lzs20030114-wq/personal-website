/**
 * 案例页 · 九个情形里摄像头的输入（CameraCases，2026-12-14）：九个情形的名字与数据的形状。
 *
 * 每个情形一份数据 public/work/letting-agent/cameras/NN.json，由 `node scripts/cohabit-sense/rule-camera-sheets.mjs <目录> web`
 * 写出，与 项目二_感知层/rule-camera/ 的九张图同一刻、同一份读数与判定（src/lib/space/sense-vignette.ts）。
 * 数据里的图是 SVG 片段（颜色是页面的变量，人和猫的名字是记号 @P@ / @C@，由页面换成当前语言的字），句子中英两份。
 * 页面点到哪个情形才取哪一份。守门 camera-cases.test.ts：九份都在、形状对、英文里没有中文、颜色都换成了变量。
 */
export type Bi = { zh: string; en: string };

export interface Frag {
  w: number;
  h: number;
  svg: string;
}
export interface CaseText {
  title: string;
  /** 解出的状态：谁、读成什么、几项读数（数字包在 <b> 里） */
  read: { who: string; state: string; items: string[] }[];
  /** 对上的规则与它的判据 */
  judge: { name: string; rows: string[] };
  /** 单元的动作；tag = 涉及的那一台的编号 */
  act: { s: string; tag?: number; acc?: boolean; mute?: boolean }[];
}
export interface CameraCaseData {
  no: string;
  key: string;
  /** 取的是演示里的第几秒 */
  t: number;
  cams: Frag[];
  room: Frag;
  judge: Frag;
  act: Frag;
  text: { zh: CaseText; en: CaseText };
}

/** 九个情形，次序与九张图相同；名字用正文的说法 */
export const CAMERA_TABS: { no: string; name: Bi }[] = [
  { no: '01', name: { zh: '没有人和猫', en: 'Empty room' } },
  { no: '02', name: { zh: '猫在单元上', en: 'Cat on a unit' } },
  { no: '03', name: { zh: '路过', en: 'Passing by' } },
  { no: '04', name: { zh: '约束：台角', en: 'Constraint: corner' } },
  { no: '05', name: { zh: '站立注视', en: 'Standing and watching' } },
  { no: '06', name: { zh: '桌面', en: 'Tabletop' } },
  { no: '07', name: { zh: '约束：头顶', en: 'Constraint: overhead' } },
  { no: '08', name: { zh: '落座', en: 'Taking a seat' } },
  { no: '09', name: { zh: '相遇', en: 'Encounter' } },
];

/** 打开时先看哪个：「路过」，与上一张定位原理的图是同一刻 */
export const CAMERA_FIRST = '03';

export const cameraCaseUrl = (no: string): string => `/work/letting-agent/cameras/${no}.json`;

/** 片段里的名字记号换成当前语言的字 */
export function cameraNames(svg: string, lang: 'zh' | 'en'): string {
  return svg.split('@P@').join(lang === 'zh' ? '访客' : 'Visitor').split('@C@').join(lang === 'zh' ? '猫' : 'Cat');
}
