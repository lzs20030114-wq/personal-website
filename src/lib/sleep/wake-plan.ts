/**
 * 灯光、振动、声音、床体动作四样任选的十五种组合：各自在什么时候动、到点的保底是什么、有没有叫醒数据。
 * 2026-12-15 从 scripts/sleep-app/combos.mjs 搬进站内（做 Lab 3-2 App 模拟器时）：线框与组合表（scripts/sleep-app/draft.mjs）、
 * 界面精细稿（scripts/sleep-app/ui/build.mjs）和站上的模拟器共用这一份；改规则只改这里的 planOf。
 *
 * 四样各自在什么时候动，照现在定下的唤醒顺序（content/work/project-iii「三十分钟内的唤醒顺序」）：
 *   灯光     起床时间前 lead 分钟起渐亮，醒后保持亮
 *   振动     同一时刻起间隔弱振动；到起床时间仍未醒，强振动
 *   声音     检测到体动或心率上升后放旋律（最晚到起床时间）；到起床时间仍未醒，保底铃声
 *   床体动作 与旋律同时做一次；推迟结束时再做一次
 * 保底：到起床时间仍未醒时用的那一样。有叫醒数据的只有声音和振动（组合研究「四样各自单用」）。
 *   写法 A（模型的建议，待作者定）：声音和强振动至少留一样；两样都没选时，床自己补上保底铃声。
 *   写法 B：照用户选的来，两样都没选就没有保底。
 */
export type WakeKey = 'light' | 'vibe' | 'sound' | 'move';

export const CH: readonly { key: WakeKey; zh: string }[] = [
  { key: 'light', zh: '灯光' },
  { key: 'vibe', zh: '振动' },
  { key: 'sound', zh: '声音' },
  { key: 'move', zh: '床体动作' },
];

/** 叫醒有没有数据：照组合研究「十五种组合」一表的第二列。键 = 选了哪几样，按 灯/振/声/动 的顺序拼 */
export const DATA: Record<string, [string, string]> = {
  light: ['none', '没有'],
  sound: ['yes', '有'],
  vibe: ['yes', '有，看人'],
  move: ['none', '没有'],
  'light+sound': ['yes', '有，比的是单用声'],
  'light+vibe': ['none', '没有'],
  'light+move': ['none', '没有'],
  'vibe+sound': ['yes', '有，比的是单用声'],
  'sound+move': ['weak', '一项，弱'],
  'vibe+move': ['none', '没有'],
  'light+vibe+sound': ['none', '没有'],
  'light+sound+move': ['none', '没有'],
  'light+vibe+move': ['none', '没有'],
  'vibe+sound+move': ['none', '没有'],
  'light+vibe+sound+move': ['none', '没有'],
};

/**
 * 一种组合在四个时刻各做什么。forced = 两样保底都没选、床自己补上的那一样（写法 A）。
 * 只用到 CH 与 DATA 两个名字，界面稿把这个函数的源码原样放进能切开关的那一屏。
 */
export const planOf = (on: readonly WakeKey[]) => {
  const has = (k: WakeKey) => on.includes(k);
  const pre = [has('light') && '灯渐亮', has('vibe') && '间隔弱振动'].filter(Boolean) as string[];
  const stir = [has('sound') && '旋律', has('move') && '床体动作一次'].filter(Boolean) as string[];
  const floor = [has('sound') && '保底铃声', has('vibe') && '强振动'].filter(Boolean) as string[];
  const forced = floor.length === 0;
  const at = forced ? ['保底铃声（床补上）'] : floor;
  const again = [...at, has('move') && '床体再动作一次'].filter(Boolean) as string[];
  const key = on.join('+');
  return { on, key, name: on.map((k) => CH.find((c) => c.key === k)!.zh).join(' + '), pre, stir, at, again, forced, data: DATA[key] };
};

/** 四样的固定顺序（DATA 的键按它拼） */
export const WAKE_ORDER: readonly WakeKey[] = CH.map((c) => c.key);
/** 四个开关 → 按固定顺序排好的名单 */
export const onList = (on: Record<WakeKey, boolean>): WakeKey[] => WAKE_ORDER.filter((k) => on[k]);

/**
 * 床做的六种唤醒动作。模拟器按它判断每一刻哪样在工作；规则仍只有 planOf 一份，这里只是把它给出的短语对到键上。
 * 「保底铃声（床补上）」与「保底铃声」是同一种动作，区别记在 forced 上；两次床体动作也是同一种。
 */
export type WakeAct = 'ramp' | 'weak' | 'melody' | 'move' | 'tone' | 'strong';
const ACT_OF: Record<string, WakeAct> = {
  灯渐亮: 'ramp',
  间隔弱振动: 'weak',
  旋律: 'melody',
  床体动作一次: 'move',
  保底铃声: 'tone',
  强振动: 'strong',
  '保底铃声（床补上）': 'tone',
  床体再动作一次: 'move',
};
export type WakeData = 'yes' | 'weak' | 'none';
export interface WakeStages {
  /** 提前唤醒开始时 */
  pre: WakeAct[];
  /** 检测到体动时（最晚到起床时间） */
  stir: WakeAct[];
  /** 到起床时间仍未醒 */
  at: WakeAct[];
  /** 推迟结束 */
  again: WakeAct[];
  /** 声音和振动都没选，保底铃声由床补上 */
  forced: boolean;
  /** 这种组合有没有叫醒的试验数据；四样都没选时没有这一格，记成 none */
  data: WakeData;
}
export const stagesOf = (on: readonly WakeKey[]): WakeStages => {
  const p = planOf(on);
  const acts = (list: string[]): WakeAct[] =>
    list.map((x) => {
      const k = ACT_OF[x];
      if (!k) throw new Error(`wake-plan: planOf 给出了没有登记的动作「${x}」`);
      return k;
    });
  return { pre: acts(p.pre), stir: acts(p.stir), at: acts(p.at), again: acts(p.again), forced: p.forced, data: (p.data?.[0] ?? 'none') as WakeData };
};
