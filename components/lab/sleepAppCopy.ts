import type { Body, Level, Zone } from '../../src/lib/sleep/log-view';
import type { LevelKey, LogWhat, LogWhy, NightPhase, TestKind } from '../../src/lib/sleep/night-sim';
import type { WakeAct, WakeData, WakeKey } from '../../src/lib/sleep/wake-plan';

/**
 * Lab 3-2 的字，中英各一份。
 * 手机屏上的中文与界面精细稿逐字相同（scripts/sleep-app/ui/build.mjs；写法见 项目三_App规划.md §10「界面文案」：标题和设置项用名词、按钮用动词、
 * 不称呼「你」、数字和单位之间留空格）；英文按同样的写法配。稿里没有、站上补的几个词：本次唤醒、唤醒已开始、今早、暂无记录。床那一侧的词照案例页（case-sleep.ts 的 WAKE_COPY / NIGHT / PARTS）。
 */
export type SimLang = 'zh' | 'en';

type Copy = {
  aria: string;
  kicker: string;
  title: string;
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
    back: string;
    prev: string;
    next: string;
    done: string;
    close: string;
    on: string;
    off: string;
    /** 12 月 14 日 周一 */
    date: (d: { month: number; date: number; week: number }) => string;
    week: (w: number) => string;
    synced: string;
    home: {
      title: string;
      tomorrow: string;
      today: string;
      lastNight: string;
      use: (name: string) => string;
      log: string;
      asleep: string;
      trips: string;
      times: string;
      rise: string;
      none: string;
      bar: (asleep: string, trips: string, stir: string, leave: string) => string;
      bed: string;
      linked: string;
      settings: string;
    };
    plan: {
      title: string;
      setOn: (d: { month: number; date: number }) => string;
      nextWake: (week: string) => string;
      nextWakeAt: (week: string, at: string) => string;
      thisWake: (week: string) => string;
      running: string;
      cancelled: string;
      usual: (week: string, at: string) => string;
      cancel: string;
      restore: string;
      edit: (week: string, at: string) => string;
      /** 将在这段时间内唤醒；latest 为空时不提推迟 */
      within: (latest: string) => string;
      latestAt: (at: string) => string;
      work: string;
      rest: string;
      snooze: string;
      methods: string;
      all: string;
      some: (n: number) => string;
      order: string;
      onStir: string;
      latest: string;
      tagAt: string;
      tagAuto: string;
      tagAgain: string;
      none: string;
    };
    /** 各张浮层 */
    sheet: { scope: string; once: string; always: string; span: string; workDays: string; restDays: string; by: string; range: string; getUp: string; start: string; length: (n: number) => string; say: (a: string, b: string) => string };
    wake: {
      title: string;
      sub: string;
      keys: Record<WakeKey, [string, string]>;
      half: string;
      head: Record<WakeData, string>;
      forced: string;
      soundAlone: string;
      weak: string;
      vibeAlone: string;
      versusSound: string;
      all: string;
    };
    log: {
      title: string;
      sub: string;
      empty: string;
      sleep: string;
      h: string;
      m: string;
      asleep: string;
      rise: string;
      /** 和近两周平均的差：n 分钟，多还是少、晚还是早 */
      diff: (n: number, word: string) => string;
      longer: [string, string];
      later: [string, string];
      same: string;
      /** 那条时间：名字和人的三种状态 */
      strip: string;
      body: Record<Body, string>;
      zone: string;
      zones: Record<Zone, string>;
      /** 调整下次 */
      ways: Record<LevelKey, string>;
      nextOf: (way: string) => string;
      levels: Record<Level, string>;
      /** ways 为空 = 这一刻的每一样 */
      next: (ways: string, level: string) => string;
      nextMixed: string;
      wasHalf: (ways: string) => string;
    };
    set: {
      title: string;
      bed: string;
      wake: string;
      general: string;
      flatAt: string;
      flatAtTime: string;
      night: string;
      side: string;
      left: string;
      right: string;
      move: string;
      auto: string;
      record: string;
      data: string;
      foot: string;
    };
    data: { title: string; send: string; wipe: string; foot: string; warn: string; wipeGo: string; cancel: string };
    setup: {
      step: (n: number) => string;
      check: { title: string; sub: string; test: string; stop: string; done: string; todo: string; bed: string; items: Record<TestKind, [string, string?]> };
      side: { title: string; sub: string };
      auto: { title: string; sub: string; allSub: string; moveSub: string; flatAtSub: string; flatAsleep: string; flatAsleepSub: string; nightSub: string; foot: string };
    };
  };
  out: {
    title: string;
    half: string;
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
    app: string;
    appHelp: [string, string];
    setup: string;
    day: string;
    dayHelp: [string, string];
    work: string;
    rest: string;
    dark: string;
    view: string;
    viewHelp: [string, string];
  };
};

const ZH_WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const EN_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const EN_MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const PERSON_HELP: [string, string] = [
  '人给床的三种反应。体动：传感条检测到人动了，旋律和床体动作提前开始（只在唤醒开始后、起床时间前有效）。推迟键：床边的按键，声音和振动停下，灯保持亮，推迟时间用完再叫一次。离床 / 回床：夜里离床是起夜，起夜灯亮；唤醒开始后离床，唤醒结束，这一晚的记录交给 App。不按的话，人照举例的时刻反应（7:26 体动、7:33 按推迟键、推迟结束后 3 分钟离床）；按了任何一个，后面的反应就都由这里给，「重来」回到举例。',
  'The three ways the person responds to the bed. Movement: the sensor strip detects body movement, and the melody and bed movement start early (only after the wake-up has begun and before the get-up time). Snooze key: the bedside key; sound and vibration stop, the light stays on, and the bed calls once more when the snooze limit runs out. Leave / Back in bed: leaving at night is a night trip and switches the night light on; leaving after the wake-up has begun ends it and hands the night’s log to the app. If nothing is pressed, the person responds at the example times (movement at 7:26, Snooze at 7:33, out of bed 3 minutes after the snooze ends). Once any button is pressed, all later responses come from here; Restart goes back to the example.',
];
const SPEED_HELP: [string, string] = [
  '时间走多快。实时：一秒就是一秒；×10、×60：一秒走 10 秒、1 分钟。床体动作和背板升降时自动放慢到 ×6，看得清动作。「跳过空档」勾着时，床上没有东西在变的那几段（入睡到起夜、起夜到唤醒开始）直接跳过去。',
  'How fast time runs. Real time, or 10 or 60 times faster (one second covers 10 seconds or 1 minute). While the bed is moving it slows to 6 times so the movement can be followed. With Skip idle time on, the stretches in which nothing on the bed changes (asleep to the night trip, the night trip to the start of the wake-up) are jumped over.',
];
const APP_HELP: [string, string] = [
  '手机屏从主页开始，唤醒、记录、床三个区各点进一屏。「记录」里的那条时间能拖，床自己做的动作点开可以选下次正常、减半或停用，下一晚床照着做。返回用左上角的键，或者把这一屏往右拖；浮层往下拖就收起。唤醒时间段在「唤醒」一屏上直接拖：拖中间整段移动，拖两头改长短（15 至 60 分钟），点空的地方整段挪过去；点大数字可以只定起床时间，时间段由它往前推。「首次设置」把手机屏带到床装好那天的三步：设备检测（逐项测试，床立刻动）、下床侧、自动动作。',
  'The phone starts on Home, whose three areas (Wake, Log, Bed) each open a screen. In Log the strip of the night can be dragged, and each action the bed took opens to set it to full, half or off next time; the bed follows on the next night. Go back with the key at the top left or by dragging the screen to the right; drag a sheet down to dismiss it. The wake window is dragged directly on the Wake screen: the middle moves it, either end changes its length (15 to 60 minutes), and a tap on an empty part brings it there. Tap the large figures to set only the get-up time, and the window is counted back from it. First-run setup takes the phone to the three steps of the day the bed is installed: Device check (item by item, and the bed acts at once), Exit side, Automatic actions.',
];
const DAY_HELP: [string, string] = [
  '这一晚过后是哪一种日子。工作日：今晚是 12 月 14 日周一，明早周二；休息日：今晚是 12 月 18 日周五，明早周六，按休息日的唤醒时间叫。一晚走完以后自动到下一天。',
  'Which kind of day follows this night. Workday: tonight is Monday 14 December, tomorrow is Tuesday. Rest day: tonight is Friday 18 December and tomorrow is Saturday, so the rest-day wake window applies. When a night ends the next one follows.',
];
const VIEW_HELP: [string, string] = ['切换看床的视角，不改变模型。左侧 / 右侧按躺着的人说。床架在床板底下，用「仰视」看。', 'Switch the view of the bed without changing the model. Left and right are the lying person’s. The frame sits under the boards: use From below.'];

export const SIM_COPY: Record<SimLang, Copy> = {
  zh: {
    aria: '项目三 App 模拟器：左边是手机 App（界面精细稿），右边是床的立体模型和床上各件硬件此刻的读数；在 App 里设定，时间走到那一刻床自己执行',
    kicker: '实验 3-2 / 项目三',
    title: 'App 模拟器',
    sep: '、',
    lower: false,
    min: '分钟',
    acts: { ramp: '灯光渐亮', weak: '弱振动', melody: '旋律', move: '床体动作', tone: '保底铃声', strong: '强振动' },
    what: { backUp: '背板抬起', lampDim: '灯光调暗', backFlat: '背板放平', lampOff: '灯光关闭', floorOn: '起夜灯亮起', floorOff: '起夜灯熄灭', stop: '声音、振动停止', end: '唤醒结束' },
    why: { lead: '唤醒时间开始', key: '按键', ready: '按键（准备入睡）', asleep: '入睡', leave: '离床', return: '回床', stir: '体动', getUp: '起床时间', notAwake: '未醒', snoozeKey: '推迟键', snoozeEnd: '推迟结束' },
    phase: { evening: '睡前', asleep: '睡着', trip: '起夜', pre: '唤醒开始', stir: '检测到体动', at: '到起床时间未醒', snooze: '推迟中', again: '推迟结束', done: '唤醒结束', skipped: '人不在床上，不唤醒', off: '本次唤醒已取消' },
    testing: '设备检测',
    app: {
      back: '返回', prev: '上一步', next: '下一步', done: '完成', close: '关闭', on: '开', off: '关',
      date: (d) => `${d.month} 月 ${d.date} 日 ${ZH_WEEK[d.week]}`,
      week: (w) => ZH_WEEK[w],
      synced: '已同步',
      home: {
        title: '主页', tomorrow: '明早', today: '今早', lastNight: '昨晚', use: (name) => `${name}，开`,
        log: '记录', asleep: '入睡', trips: '起夜', times: '次', rise: '起床用时', none: '无',
        bar: (asleep, trips, stir, leave) => `${asleep} 入睡${trips ? `，${trips} 起夜` : ''}${stir ? `，${stir} 体动` : ''}，${leave} 离床`,
        bed: '床', linked: '已连接', settings: '设置',
      },
      plan: {
        title: '唤醒', setOn: (d) => `${d.month} 月 ${d.date} 日设定`, nextWake: (w) => `下次唤醒 · ${w}`, nextWakeAt: (w, at) => `下次唤醒 · ${w} ${at}`, thisWake: (w) => `本次唤醒 · ${w}`,
        running: '唤醒已开始', cancelled: '已取消', usual: (w, at) => `${w} ${at} 照常`, cancel: '取消下次唤醒', restore: '恢复下次唤醒', edit: (w, at) => `下次唤醒时间，${w} ${at}`,
        within: (latest) => `将在这段时间内唤醒${latest ? `，推迟后最晚 ${latest}` : ''}`, latestAt: (at) => `推迟后最晚 ${at}`,
        work: '工作日唤醒时间', rest: '休息日唤醒时间', snooze: '推迟时间', methods: '唤醒方式', all: '全部', some: (n) => `${n} 项`, order: '唤醒顺序',
        onStir: '体动时', latest: '最晚', tagAt: '未醒时', tagAuto: '未醒时 · 自动启用', tagAgain: '推迟结束', none: '无',
      },
      sheet: { scope: '生效范围', once: '仅下次唤醒', always: '以后每次', span: '唤醒时间', workDays: '周一至周五', restDays: '周六、周日', by: '设定方式', range: '时间段', getUp: '起床时间', start: '开始唤醒', length: (n) => `时长 ${n} 分钟`, say: (a, b) => `${a} 至 ${b}` },
      wake: {
        title: '唤醒方式', sub: '下次唤醒起生效',
        half: '幅度减半',
        keys: { light: ['灯光', '渐亮'], vibe: ['振动', '间隔'], sound: ['声音', '旋律'], move: ['床体动作', '一次'] },
        head: { yes: '有实验数据', weak: '实验数据有限', none: '暂无实验数据' },
        forced: '声音、振动均未选，保底铃声自动启用', soundAlone: '声音单独使用有实验数据', weak: '仅 1 项小型实验', vibeAlone: '效果因人而异', versusSound: '与声音单独使用对比',
        all: '全部组合',
      },
      log: {
        title: '记录', sub: '昨晚 · 对比近两周平均', empty: '暂无记录',
        sleep: '睡眠', h: '小时', m: '分', asleep: '入睡', rise: '起床用时',
        diff: (n, w) => `${w} ${n} 分钟`, longer: ['多', '少'], later: ['晚', '早'], same: '持平',
        strip: '昨晚的时间', body: { awake: '清醒', asleep: '睡着', out: '离床' }, zone: '时段', zones: { evening: '睡前', night: '夜里', morning: '早上' },
        ways: { light: '灯光', vibe: '振动', sound: '声音', move: '床体动作', floor: '起夜灯' }, nextOf: (w) => `下次${w}`,
        levels: { full: '正常', half: '减半', off: '停用' }, next: (w, v) => `下次${w}${v}`, nextMixed: '下次已调整', wasHalf: (w) => `${w || '幅度'}减半`,
      },
      set: {
        title: '设置', bed: '睡前', wake: '唤醒', general: '通用', flatAt: '定时放平', flatAtTime: '23:30', night: '起夜灯', side: '下床侧', left: '左侧', right: '右侧',
        move: '床体动作', auto: '自动动作', record: '记录', data: '数据管理', foot: '设置存储在床体，断网可用',
      },
      data: { title: '数据管理', send: '导出全部记录', wipe: '删除全部记录', foot: '原始信号存储在床体', warn: '删除后无法恢复', wipeGo: '删除', cancel: '取消' },
      setup: {
        step: (n) => `第 ${n} 步，共 3 步`,
        check: {
          title: '设备检测', sub: '逐项测试，需在床边', test: '测试', stop: '停止', done: '已测试', todo: '未测试', bed: '床体侧视图，背板与腿板抬起',
          items: { lamp: ['床头灯'], vibe: ['振动'], sound: ['声音'], move: ['背板与腿板', '抬腿、抬背、侧翻各一次，可随时停止'], floor: ['起夜灯'] },
        },
        side: { title: '下床侧', sub: '床体动作向此侧翻转' },
        auto: {
          title: '自动动作', sub: '逐项授权，可随时更改', allSub: '唤醒与以下各项自动执行', moveSub: '唤醒时抬腿、抬背、侧翻，随后放平', flatAtSub: '23:30 背板放平、灯光调暗',
          flatAsleep: '入睡后放平', flatAsleepSub: '半躺入睡时缓慢放平，仅一次', nightSub: '离床亮起，回床熄灭', foot: '自动动作后可按床边撤销键恢复，仅睡前有效',
        },
      },
    },
    out: {
      title: '床 · 此刻', half: '减半', lamp: '床头灯', haptic: '振动', sound: '声音', bed: '床体', floor: '起夜灯', sensor: '传感条',
      off: '关', on: '亮', dim: '调暗中', weak: '弱 · 间隔', strong: '强', melody: '旋律', tone: '保底铃声', flat: '平', shifting: '升降中',
      inBed: '在床', stir: '体动', out: '离床', legs: '腿', back: '背', tip: '翻',
    },
    time: { aria: '这一晚的时间，可拖动', zones: ['睡前', '夜里'] },
    ctl: {
      person: '人', personHelp: PERSON_HELP, stir: '体动', key: '推迟键', leave: '离床', backToBed: '回床', restart: '重来', next: '下一件事',
      speed: '速度', speedHelp: SPEED_HELP, real: '实时', skip: '跳过空档', app: 'App', appHelp: APP_HELP, setup: '首次设置', day: '次日', dayHelp: DAY_HELP, work: '工作日', rest: '休息日', dark: '深色外观', view: '视角', viewHelp: VIEW_HELP,
    },
  },
  en: {
    aria: 'Project III app simulator: the phone app on the left (the interface draft), a 3D model of the bed and a live readout of its hardware on the right; settings are made in the app and the bed carries them out when the time comes',
    kicker: 'Lab 3-2 / Project III',
    title: 'App simulator',
    sep: ', ',
    lower: true,
    min: 'min',
    acts: { ramp: 'Light brightens', weak: 'Weak vibration', melody: 'Melody', move: 'Bed movement', tone: 'Fallback tone', strong: 'Strong vibration' },
    what: { backUp: 'Backrest raised', lampDim: 'Light dimmed', backFlat: 'Backrest lowered', lampOff: 'Light off', floorOn: 'Night light on', floorOff: 'Night light off', stop: 'Sound and vibration stopped', end: 'Wake-up ended' },
    why: { lead: 'Wake window begins', key: 'Key', ready: 'Key (ready to sleep)', asleep: 'Asleep', leave: 'Left the bed', return: 'Back in bed', stir: 'Body movement', getUp: 'Get-up time', notAwake: 'Not awake', snoozeKey: 'Snooze key', snoozeEnd: 'Snooze ended' },
    phase: { evening: 'Evening', asleep: 'Asleep', trip: 'Night trip', pre: 'Wake-up begins', stir: 'Body movement detected', at: 'Not awake at get-up time', snooze: 'Snoozed', again: 'Snooze ended', done: 'Wake-up ended', skipped: 'Nobody in bed, no wake-up', off: 'This wake-up is cancelled' },
    testing: 'Device check',
    app: {
      back: 'Back', prev: 'Previous step', next: 'Next', done: 'Done', close: 'Close', on: 'On', off: 'Off',
      date: (d) => `${EN_WEEK[d.week]} ${d.date} ${EN_MONTH[d.month - 1]}`,
      week: (w) => EN_WEEK[w],
      synced: 'Synced',
      home: {
        title: 'Home', tomorrow: 'Tomorrow', today: 'This morning', lastNight: 'Last night', use: (name) => `${name}, on`,
        log: 'Log', asleep: 'Asleep', trips: 'Night trips', times: '', rise: 'Getting up', none: 'None',
        bar: (asleep, trips, stir, leave) => `Asleep ${asleep}${trips ? `, night trip ${trips}` : ''}${stir ? `, movement ${stir}` : ''}, out of bed ${leave}`,
        bed: 'Bed', linked: 'Connected', settings: 'Settings',
      },
      plan: {
        title: 'Wake', setOn: (d) => `Set on ${d.date} ${EN_MONTH[d.month - 1]}`, nextWake: (w) => `Next wake-up · ${w}`, nextWakeAt: (w, at) => `Next wake-up · ${w} ${at}`, thisWake: (w) => `This wake-up · ${w}`,
        running: 'Wake-up in progress', cancelled: 'Cancelled', usual: (w, at) => `${w} ${at} as usual`, cancel: 'Cancel next wake-up', restore: 'Restore next wake-up', edit: (w, at) => `Next wake window, ${w} ${at}`,
        within: (latest) => `Wakes within this window${latest ? `, ${latest} with snooze` : ''}`, latestAt: (at) => `${at} with snooze`,
        work: 'Workday wake window', rest: 'Rest-day wake window', snooze: 'Snooze limit', methods: 'Wake methods', all: 'All', some: (n) => `${n} of 4`, order: 'Wake-up sequence',
        onStir: 'Movement', latest: 'By', tagAt: 'if not awake', tagAuto: 'if not awake · added automatically', tagAgain: 'snooze ends', none: 'None',
      },
      sheet: { scope: 'Applies to', once: 'Next wake-up only', always: 'Every time', span: 'Wake window', workDays: 'Monday to Friday', restDays: 'Saturday and Sunday', by: 'Set by', range: 'Window', getUp: 'Get-up time', start: 'Wake-up begins', length: (n) => `${n} min long`, say: (a, b) => `${a} to ${b}` },
      wake: {
        title: 'Wake methods', sub: 'From the next wake-up',
        half: 'At half',
        keys: { light: ['Light', 'Brightens'], vibe: ['Vibration', 'Intervals'], sound: ['Sound', 'Melody'], move: ['Bed movement', 'Once'] },
        head: { yes: 'Trial data available', weak: 'Limited trial data', none: 'No trial data' },
        forced: 'No sound or vibration chosen, so the fallback tone is added', soundAlone: 'Sound on its own has trial data', weak: 'One small trial only', vibeAlone: 'Varies between people', versusSound: 'Compared with sound on its own',
        all: 'All combinations',
      },
      log: {
        title: 'Log', sub: 'Last night · against two-week average', empty: 'No records',
        sleep: 'Sleep', h: 'h', m: 'min', asleep: 'Asleep', rise: 'Getting up',
        diff: (n, w) => `${n} min ${w}`, longer: ['more', 'less'], later: ['later', 'earlier'], same: 'Same',
        strip: 'Time through last night', body: { awake: 'Awake', asleep: 'Asleep', out: 'Out of bed' }, zone: 'Part of the night', zones: { evening: 'Evening', night: 'Night', morning: 'Morning' },
        ways: { light: 'light', vibe: 'vibration', sound: 'sound', move: 'movement', floor: 'night light' }, nextOf: (w) => `Next ${w}`,
        levels: { full: 'Full', half: 'Half', off: 'Off' }, next: (w, v) => `next ${w || 'time'} ${v.toLowerCase()}`, nextMixed: 'next time changed', wasHalf: (w) => `${w ? `${w} ` : ''}at half`,
      },
      set: {
        title: 'Settings', bed: 'Bedtime', wake: 'Wake-up', general: 'General', flatAt: 'Timed lowering', flatAtTime: '23:30', night: 'Night light', side: 'Exit side', left: 'Left', right: 'Right',
        move: 'Bed movement', auto: 'Automatic actions', record: 'Log', data: 'Data', foot: 'Settings are stored on the bed and work offline',
      },
      data: { title: 'Data', send: 'Export all records', wipe: 'Delete all records', foot: 'Raw signals are stored on the bed', warn: 'This cannot be undone', wipeGo: 'Delete', cancel: 'Cancel' },
      setup: {
        step: (n) => `Step ${n} of 3`,
        check: {
          title: 'Device check', sub: 'Test one by one, at the bedside', test: 'Test', stop: 'Stop', done: 'Tested', todo: 'Not tested', bed: 'Side view of the bed with the backrest and leg board raised',
          items: { lamp: ['Headboard light'], vibe: ['Vibration'], sound: ['Sound'], move: ['Backrest and leg board', 'Legs, back and tilt once each; can be stopped at any time'], floor: ['Night light'] },
        },
        side: { title: 'Exit side', sub: 'The bed tilts to this side' },
        auto: {
          title: 'Automatic actions', sub: 'Authorised one by one, changeable', allSub: 'Wake-up and the items below run on their own', moveSub: 'Lifts the legs and back and tilts on waking, then lowers', flatAtSub: '23:30: backrest lowers, light dims',
          flatAsleep: 'Lowering after sleep onset', flatAsleepSub: 'Lowers slowly if sleep begins while reclined, once', nightSub: 'On when leaving the bed, off on return', foot: 'The bedside undo key reverses an automatic action, before sleep only',
        },
      },
    },
    out: {
      title: 'Bed · now', half: 'half', lamp: 'Light', haptic: 'Vibration', sound: 'Sound', bed: 'Bed', floor: 'Night light', sensor: 'Sensor',
      off: 'Off', on: 'On', dim: 'Dimming', weak: 'Weak · intervals', strong: 'Strong', melody: 'Melody', tone: 'Fallback tone', flat: 'Flat', shifting: 'Moving',
      inBed: 'In bed', stir: 'Movement', out: 'Out of bed', legs: 'Legs', back: 'Back', tip: 'Tilt',
    },
    time: { aria: 'Time through the night, draggable', zones: ['Evening', 'Night'] },
    ctl: {
      person: 'Person', personHelp: PERSON_HELP, stir: 'Movement', key: 'Snooze key', leave: 'Leave bed', backToBed: 'Back in bed', restart: 'Restart', next: 'Next event',
      speed: 'Speed', speedHelp: SPEED_HELP, real: 'Real time', skip: 'Skip idle time', app: 'App', appHelp: APP_HELP, setup: 'First-run setup', day: 'Next day', dayHelp: DAY_HELP, work: 'Workday', rest: 'Rest day', dark: 'Dark appearance', view: 'View', viewHelp: VIEW_HELP,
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
