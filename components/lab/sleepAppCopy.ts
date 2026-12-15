import type { LogWhat, LogWhy, NightPhase, TestKind } from '../../src/lib/sleep/night-sim';
import type { WakeAct, WakeData, WakeKey } from '../../src/lib/sleep/wake-plan';

/**
 * Lab 3-2 的字，中英各一份。
 * 手机屏上的中文照界面精细稿 12-15 重写后的那一套（项目三_App规划.md §10「界面文案」：标题和设置项用名词、按钮用动词、
 * 不称呼「你」、数字和单位之间留空格）；英文是这次按同样的写法配的。床那一侧的词照案例页（case-sleep.ts 的 WAKE_COPY / NIGHT / PARTS）。
 */
export type SimLang = 'zh' | 'en';

type Copy = {
  aria: string;
  kicker: string;
  title: string;
  noLog: [string, string];
  /** 动作短语之间的分隔 */
  sep: string;
  /** 一串短语里第二个起首字母小写（英文） */
  lower: boolean;
  min: string;
  acts: Record<WakeAct, string>;
  what: Record<Exclude<LogWhat, WakeAct>, string>;
  why: Record<LogWhy, string>;
  phase: Record<NightPhase, string>;
  testing: string;
  app: {
    tabs: { wake: string; log: string; set: string };
    back: string;
    wake: {
      title: string;
      synced: string;
      next: string;
      getUp: string;
      earlier: string;
      later: string;
      lead: string;
      snooze: string;
      methods: string;
      all: string;
      none: string;
      order: string;
      onStir: string;
      latest: string;
      tagAt: string;
      tagAgain: string;
    };
    methods: {
      title: string;
      sub: string;
      keys: Record<WakeKey, [string, string]>;
      rows: [string, string, string, string];
      auto: string;
      head: Record<WakeData, string>;
      forced: string;
      soundAlone: string;
      weak: string;
      vibeAlone: string;
      versusSound: string;
    };
    log: { title: string; sub: string; rise: string };
    set: { title: string; side: string; sideSub: string; left: string; right: string; night: string; nightSub: string; check: string; foot: string };
    check: {
      title: string;
      sub: string;
      test: string;
      stop: string;
      done: string;
      items: Record<TestKind, [string, string?]>;
    };
  };
  out: {
    title: string;
    lamp: string;
    haptic: string;
    sound: string;
    bed: string;
    floor: string;
    sensor: string;
    off: string;
    on: string;
    dim: string;
    weak: string;
    strong: string;
    melody: string;
    tone: string;
    flat: string;
    shifting: string;
    inBed: string;
    stir: string;
    out: string;
    legs: string;
    back: string;
    tip: string;
  };
  time: { aria: string; zones: [string, string] };
  ctl: {
    person: string;
    personHelp: [string, string];
    stir: string;
    key: string;
    leave: string;
    backToBed: string;
    restart: string;
    next: string;
    speed: string;
    speedHelp: [string, string];
    real: string;
    skip: string;
    view: string;
    viewHelp: [string, string];
  };
};

const PERSON_HELP: [string, string] = [
  '人给床的三种反应。体动：传感条检测到人动了，旋律和床体动作提前开始（只在唤醒开始后、起床时间前有效）。推迟键：床边的按键，声音和振动停下，灯保持亮，推迟时间用完再叫一次。离床 / 回床：夜里离床是起夜，起夜灯亮；唤醒开始后离床，唤醒结束，这一晚的记录交给 App。不按的话，人照举例的时刻反应（7:26 体动、7:33 按推迟键、推迟结束后 3 分钟离床）；按了任何一个，后面的反应就都由这里给，「重来」回到举例。',
  'The three ways the person responds to the bed. Movement: the sensor strip detects body movement, and the melody and bed movement start early (only after the wake-up has begun and before the get-up time). Snooze key: the bedside key; sound and vibration stop, the light stays on, and the bed calls once more when the snooze limit runs out. Leave / Back in bed: leaving at night is a night trip and switches the night light on; leaving after the wake-up has begun ends it and hands the night’s log to the app. If nothing is pressed, the person responds at the example times (movement at 7:26, Snooze at 7:33, out of bed 3 minutes after the snooze ends). Once any button is pressed, all later responses come from here; Restart goes back to the example.',
];
const SPEED_HELP: [string, string] = [
  '时间走多快。实时：一秒就是一秒；×10、×60：一秒走 10 秒、1 分钟。床体动作和背板升降时自动放慢到 ×6，看得清动作。「跳过空档」勾着时，床上没有东西在变的那几段（入睡到起夜、起夜到唤醒开始）直接跳过去。',
  'How fast time runs. Real time, or 10 or 60 times faster (one second covers 10 seconds or 1 minute). While the bed is moving it slows to 6 times so the movement can be followed. With Skip idle time on, the stretches in which nothing on the bed changes (asleep to the night trip, the night trip to the start of the wake-up) are jumped over.',
];
const VIEW_HELP: [string, string] = ['切换看床的视角，不改变模型。左侧 / 右侧按躺着的人说。床架在床板底下，用「仰视」看。', 'Switch the view of the bed without changing the model. Left and right are the lying person’s. The frame sits under the boards: use From below.'];

export const SIM_COPY: Record<SimLang, Copy> = {
  zh: {
    aria: '项目三 App 模拟器：左边是手机 App 的四屏，右边是床的立体模型和床上各件硬件此刻的读数；在 App 里设定，时间走到那一刻床自己执行',
    kicker: '实验 3-2 / 项目三',
    title: 'App 模拟器',
    noLog: ['暂无记录', '离床后由床体同步'],
    sep: '、',
    lower: false,
    min: '分钟',
    acts: { ramp: '灯光渐亮', weak: '弱振动', melody: '旋律', move: '床体动作', tone: '保底铃声', strong: '强振动' },
    what: { backUp: '背板抬起', lampDim: '灯光调暗', backFlat: '背板放平', lampOff: '灯光关闭', floorOn: '起夜灯亮起', floorOff: '起夜灯熄灭', stop: '声音、振动停止', end: '唤醒结束' },
    why: { key: '按键', ready: '按键（准备入睡）', asleep: '入睡', leave: '离床', return: '回床', lead: '提前唤醒 30 分钟', stir: '体动', getUp: '起床时间', notAwake: '未醒', snoozeKey: '推迟键', snoozeEnd: '推迟结束' },
    phase: { evening: '睡前', asleep: '睡着', trip: '起夜', pre: '唤醒开始', stir: '检测到体动', at: '到起床时间未醒', snooze: '推迟中', again: '推迟结束', done: '唤醒结束', skipped: '人不在床上，不唤醒' },
    testing: '设备检测',
    app: {
      tabs: { wake: '唤醒', log: '记录', set: '设置' },
      back: '返回',
      wake: {
        title: '唤醒', synced: '已同步', next: '下次唤醒生效', getUp: '起床时间', earlier: '调早 5 分钟', later: '调晚 5 分钟', lead: '提前唤醒', snooze: '推迟时间',
        methods: '唤醒方式', all: '全部', none: '无', order: '唤醒顺序', onStir: '体动时', latest: '最晚', tagAt: '未醒时', tagAgain: '推迟结束',
      },
      methods: {
        title: '唤醒方式', sub: '下次唤醒生效',
        keys: { light: ['灯光', '渐亮'], vibe: ['振动', '间隔'], sound: ['声音', '旋律'], move: ['床体动作', '一次'] },
        rows: ['提前唤醒', '体动时', '未醒时', '推迟结束'],
        auto: '自动启用',
        head: { yes: '有实验数据', weak: '实验数据有限', none: '暂无实验数据' },
        forced: '声音、振动均未选，保底铃声自动启用', soundAlone: '声音单独使用有实验数据', weak: '仅 1 项小型实验', vibeAlone: '效果因人而异', versusSound: '与声音单独使用对比',
      },
      log: { title: '记录', sub: '昨晚', rise: '起床用时' },
      set: { title: '设置', side: '下床侧', sideSub: '床体动作向此侧翻转', left: '左侧', right: '右侧', night: '起夜灯', nightSub: '离床亮起，回床熄灭', check: '设备检测', foot: '设置存储在床体，断网可用' },
      check: {
        title: '设备检测', sub: '逐项测试，需在床边', test: '测试', stop: '停止', done: '已测试',
        items: { lamp: ['床头灯'], vibe: ['振动'], sound: ['声音'], move: ['背板与腿板', '抬腿、抬背、侧翻各一次，可随时停止'], floor: ['起夜灯'] },
      },
    },
    out: {
      title: '床 · 此刻', lamp: '床头灯', haptic: '振动', sound: '声音', bed: '床体', floor: '起夜灯', sensor: '传感条',
      off: '关', on: '亮', dim: '调暗中', weak: '弱 · 间隔', strong: '强', melody: '旋律', tone: '保底铃声', flat: '平', shifting: '升降中',
      inBed: '在床', stir: '体动', out: '离床', legs: '腿', back: '背', tip: '翻',
    },
    time: { aria: '这一晚的时间，可拖动', zones: ['睡前', '夜里'] },
    ctl: {
      person: '人', personHelp: PERSON_HELP, stir: '体动', key: '推迟键', leave: '离床', backToBed: '回床', restart: '重来', next: '下一件事',
      speed: '速度', speedHelp: SPEED_HELP, real: '实时', skip: '跳过空档', view: '视角', viewHelp: VIEW_HELP,
    },
  },
  en: {
    aria: 'Project III app simulator: four screens of the phone app on the left, a 3D model of the bed and a live readout of its hardware on the right; settings are made in the app and the bed carries them out when the time comes',
    kicker: 'Lab 3-2 / Project III',
    title: 'App simulator',
    noLog: ['No log yet', 'Synced from the bed after leaving it'],
    sep: ', ',
    lower: true,
    min: 'min',
    acts: { ramp: 'Light brightens', weak: 'Weak vibration', melody: 'Melody', move: 'Bed movement', tone: 'Fallback tone', strong: 'Strong vibration' },
    what: { backUp: 'Backrest raised', lampDim: 'Light dimmed', backFlat: 'Backrest lowered', lampOff: 'Light off', floorOn: 'Night light on', floorOff: 'Night light off', stop: 'Sound and vibration stopped', end: 'Wake-up ended' },
    why: { key: 'Key', ready: 'Key (ready to sleep)', asleep: 'Asleep', leave: 'Left the bed', return: 'Back in bed', lead: '30 min before', stir: 'Body movement', getUp: 'Get-up time', notAwake: 'Not awake', snoozeKey: 'Snooze key', snoozeEnd: 'Snooze ended' },
    phase: { evening: 'Evening', asleep: 'Asleep', trip: 'Night trip', pre: 'Wake-up begins', stir: 'Body movement detected', at: 'Not awake at get-up time', snooze: 'Snoozed', again: 'Snooze ended', done: 'Wake-up ended', skipped: 'Nobody in bed, no wake-up' },
    testing: 'Device check',
    app: {
      tabs: { wake: 'Wake', log: 'Log', set: 'Settings' },
      back: 'Back',
      wake: {
        title: 'Wake', synced: 'Synced', next: 'Applies next time', getUp: 'Get-up time', earlier: '5 minutes earlier', later: '5 minutes later', lead: 'Lead time', snooze: 'Snooze limit',
        methods: 'Wake methods', all: 'All', none: 'None', order: 'Wake-up sequence', onStir: 'Movement', latest: 'Latest', tagAt: 'if not awake', tagAgain: 'snooze ends',
      },
      methods: {
        title: 'Wake methods', sub: 'Applies next time',
        keys: { light: ['Light', 'Brightens'], vibe: ['Vibration', 'Intervals'], sound: ['Sound', 'Melody'], move: ['Bed movement', 'Once'] },
        rows: ['Lead time', 'On movement', 'If not awake', 'Snooze ends'],
        auto: 'added automatically',
        head: { yes: 'Trial data available', weak: 'Limited trial data', none: 'No trial data' },
        forced: 'No sound or vibration chosen, so the fallback tone is added', soundAlone: 'Sound on its own has trial data', weak: 'One small trial only', vibeAlone: 'Varies between people', versusSound: 'Compared with sound on its own',
      },
      log: { title: 'Log', sub: 'Last night', rise: 'Time to get up' },
      set: { title: 'Settings', side: 'Exit side', sideSub: 'The bed tilts to this side', left: 'Left', right: 'Right', night: 'Night light', nightSub: 'On when leaving the bed, off on return', check: 'Device check', foot: 'Settings are stored on the bed and work offline' },
      check: {
        title: 'Device check', sub: 'Test one by one, at the bedside', test: 'Test', stop: 'Stop', done: 'Tested',
        items: { lamp: ['Headboard light'], vibe: ['Vibration'], sound: ['Sound'], move: ['Backrest and leg board', 'Legs, back and tilt once each; can be stopped at any time'], floor: ['Night light'] },
      },
    },
    out: {
      title: 'Bed · now', lamp: 'Light', haptic: 'Vibration', sound: 'Sound', bed: 'Bed', floor: 'Night light', sensor: 'Sensor',
      off: 'Off', on: 'On', dim: 'Dimming', weak: 'Weak · intervals', strong: 'Strong', melody: 'Melody', tone: 'Fallback tone', flat: 'Flat', shifting: 'Moving',
      inBed: 'In bed', stir: 'Movement', out: 'Out of bed', legs: 'Legs', back: 'Back', tip: 'Tilt',
    },
    time: { aria: 'Time through the night, draggable', zones: ['Evening', 'Night'] },
    ctl: {
      person: 'Person', personHelp: PERSON_HELP, stir: 'Movement', key: 'Snooze key', leave: 'Leave bed', backToBed: 'Back in bed', restart: 'Restart', next: 'Next event',
      speed: 'Speed', speedHelp: SPEED_HELP, real: 'Real time', skip: 'Skip idle time', view: 'View', viewHelp: VIEW_HELP,
    },
  },
};

/** 一串动作 → 屏上的字 */
export const sayActs = (c: Copy, list: readonly (WakeAct | Exclude<LogWhat, WakeAct>)[]): string =>
  list
    .map((k, i) => {
      const s = (c.acts as Record<string, string>)[k] ?? (c.what as Record<string, string>)[k];
      return c.lower && i > 0 ? s.charAt(0).toLowerCase() + s.slice(1) : s;
    })
    .join(c.sep);
