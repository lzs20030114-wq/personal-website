// 项目三 · 现有产品与先例的对照图（2026-12-13）。
//
// 数据只有下面 ROWS 一张表。报告 reports/项目三_现有产品与先例.md 的总表由它打印，图也从它画，
// 改一处两边都变。表里每一格的字都照原材料写，原材料没说的写「原材料里没有」，不在这里补。
//
// 用法：
//   node scripts/sleep-precedents/matrix.mjs [输出目录=项目三_现有产品与先例]
//       出图 matrix.svg + matrix.png（行 = fig 不为空的产品，末行是本项目；列 = 渐亮光 / 声音 / 振动 / 床体动作）
//   node scripts/sleep-precedents/matrix.mjs --more [输出目录]
//       图上多画三列：感知 / 不靠手机和云 / 离床才结束（这三列的问号多，原材料没有专门查过）
//   node scripts/sleep-precedents/matrix.mjs --table
//       把总表和各行的网址按 Markdown 打印出来，贴进报告
//   出图时顺带核对报告里的总表是不是和这里一致，只打印一行结果，不改报告。
//
// 画法守 CLAUDE.md 的出图原则：平面、黑白为主、只有本项目那一行用项目三的石板蓝、图上只留产品名、列名和一行符号图例。
// PNG 用本机的 Chrome（或 Edge）无头截图，窗口尺寸取整；找不到浏览器就只出 SVG。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const OUT = resolve(args.find((a) => !a.startsWith('--')) ?? join(root, '项目三_现有产品与先例'));
const REPORT = join(root, 'reports', '项目三_现有产品与先例.md');

// ───────────────────────── 数据 ─────────────────────────
// 四样（light / sound / vib / bed）与后三项（sense / phone / end）每格写成 [取值, 说明]。
//   own  ●  装在产品上（后三项：有感知 / 写明不用手机或断网照常 / 离床才结束）
//   ext  ○  靠另一件设备（end：只在专利里写了离床取消）
//   no   ·  没有，或读到的材料没有写它用于叫醒
//   unk  ？ 读到的材料没写清、只见搜索摘要，或几处说法不一
//   na      不适用（研究、专利）
// fig：图上用的短名；null = 只进报告的总表，不进图。group 只用于图上的分组。
const own = (s = '') => ['own', s], ext = (s = '') => ['ext', s], no = (s = '') => ['no', s], unk = (s = '') => ['unk', s], na = (s = '不适用') => ['na', s];
const NONE = '原材料里没有';

export const ROWS = [
  // ── 床 ──
  {
    name: '慕思 鸿蒙智选智能床 Pro（含 Pro H-DESIGN）', fig: '慕思 鸿蒙智选智能床 Pro', group: '床',
    status: '在售。首款 2025-09-26 发布，Pro H-DESIGN 2026-03-20 发布',
    light: ext('「稳态起床」按设定时间联动全屋的声、光、温，用的是鸿蒙智家里的其他设备'),
    sound: ext('同左'),
    vib: no(),
    bed: own('「柔感唤醒」到点后床分三段逐进式唤醒，三段各由哪个执行器完成没有查到'),
    other: '鼾声抬背 15°、深睡联动新风、拍一拍触发场景，都不用于叫醒',
    sense: own('床内压电传感（心率、呼吸、翻身、鼾声）。唤醒到点触发，没有窗口，不看分期'),
    phone: unk('入口是华为智慧生活 App，星闪蓝牙连接。官网写星闪无网直连 35 m 内可控，另有拍一拍和语音。是否依赖云未查到'),
    end: no('「直到用户关闭」，用什么关原材料里没有'),
    srcType: '厂商自述（华为支持文档、慕思官网、新华网与快科技通稿）',
    verify: '新华网正文由主线程复核。华为支持页与慕思官网页由检索代理读，标「官方页面已读」',
    src: '〔竞〕§1、§2、§5；〔联〕§1.1；〔报〕产品表；〔核〕§一；〔执〕§四、§五',
    urls: ['https://consumer.huawei.com/cn/support/content/zh-cn16068004/', 'https://www.derucci.com/products/info.html?id=57', 'https://www.news.cn/jiaju/20260323/b70b506dfd2b4fefbdaf34711837756d/c.html', 'https://news.mydrivers.com/1/1077/1077973.htm'],
  },
  {
    name: '慕思 T11+', fig: null, group: '床',
    status: '在售，2025 年发布',
    light: no(), sound: no(), vib: no(),
    bed: own('「轻柔唤醒」到设定时间由床垫气囊柔和起伏，床架不动'),
    other: '功能表里有联动窗帘，是否用于唤醒没写',
    sense: own('压电陶瓷传感器。唤醒按设定时间'),
    phone: unk(NONE), end: unk(NONE),
    srcType: '厂商自述（36氪文章，品牌方供图供数）',
    verify: '官网 T11+ 页跳回首页，没有取到参数表',
    src: '〔执〕§四、§五；〔报〕「床体振动能叫醒人」一节',
    urls: ['https://eu.36kr.com/zh/p/3576857453493120'],
  },
  {
    name: 'Paramount Bed Active Sleep BED', fig: 'Paramount Active Sleep BED', group: '床',
    status: '在售（日本）。2019 年上市，2024-04 改款',
    light: no(), sound: no(), vib: no(),
    bed: own('起床时背板自动抬起，自动抬起的角度最多可设 30°，初代最多 10°'),
    other: '入睡后床面自动放平，每分钟 1°',
    sense: own('床垫下的 Active Sleep ANALYZER。触发条件各处说法不同：到点、临近起床时刻检测到体动、检测到较浅睡眠'),
    phone: unk(NONE), end: unk(NONE),
    srcType: '媒体报道（家电 Watch 2024、PHILE WEB 2024、Gizmodo Japan 2019、BCN 2019）。相关论文见 Nozoe 等 2020 一行',
    verify: '官方说明书没有读到（链接 404）。BCN 一条只见摘要。没有效果数据',
    src: '〔重〕报告「分格的床和侧倾的床都有」一节，笔记 prior_art_beds §5、wake_physiology §7；〔执〕§四、§五；〔挤〕「家用电动床」一节',
    urls: ['https://kaden.watch.impress.co.jp/docs/news/1586525.html', 'https://www.phileweb.com/news/gadget/202404/23/2802.html', 'https://www.gizmodo.jp/2019/10/active-sleep-bed-ceatec2019.html', 'https://www.bcnretail.com/topics_detail8/20190325_111591.html', 'https://www.jst.go.jp/coi/research/seika/jigyoka_07.html'],
  },
  {
    name: 'Tempur TEMPUR-Ergo Smart Base', fig: 'Tempur Ergo Smart Base', group: '床',
    status: '在售（Tempur UK 页面 2026-11-23 列有价格）',
    light: no(),
    sound: ext('闹铃由手机 App 发出'),
    vib: own('床架轻振动，双人各自独立'),
    bed: no('升降只用于打鼾时抬上身，最多 12°'),
    other: '',
    sense: own('床垫下传感器（Sleeptracker-AI）。在所选唤醒窗口内找较浅的睡眠阶段'),
    phone: no('关闹钟必须用手机（2022 年评测）'),
    end: no('在手机上关'),
    srcType: '厂商自述（Tempur UK 产品页）。媒体评测（Homes & Gardens 2022）',
    verify: '两个页面都打开读过。窗口长度没有在页面上看到，美国官网功能页是空的',
    src: '〔联〕§1.1、§2、§4；〔报〕产品表；〔组〕「产品里用户现在能怎么选」一节',
    urls: ['https://uk.tempur.com/beds/browse-bed-collections/tempur-ergo-smart-base/', 'https://www.homesandgardens.com/reviews/tempur-pedic-tempur-ergo-smart-base-review'],
  },
  {
    name: 'Eight Sleep Pod（官网现为 Pod 6）', fig: 'Eight Sleep Pod', group: '床',
    status: '在售',
    light: no(),
    sound: unk('Pod 5 Ultra 另加声音闹钟一说只见搜索摘要。Base 带扬声器'),
    vib: own('本人一侧胸口位置的振动，无声'),
    bed: no('Base 的抬升，页面只写用于打鼾和缓解背部压力'),
    other: '温度。2020 年官方博客写起床前降温，现产品页写温热',
    sense: own('床罩传感器（分期、心率、鼾声、室温）。是否在浅睡时叫醒，材料里说法不一'),
    phone: no('依赖云。2025 年 10 月 AWS 故障时调不了温、放不平床、改不了闹钟，之后的备用模式由手机 App 经蓝牙直连'),
    end: unk(NONE),
    srcType: '厂商自述。云故障是媒体报道（BNN Bloomberg 2025-10-23）',
    verify: '备用模式的官方博客由主线程复核。三个产品页打开读过',
    src: '〔竞〕§1、§2、§5；〔联〕§1.1、§4；〔报〕产品表；〔重〕笔记 prior_art_beds §5；〔组〕同上',
    urls: ['https://www.eightsleep.com/product/pod5ultra/', 'https://www.eightsleep.com/blog/gentle-rise-to-start-day', 'https://www.eightsleep.com/blog/backup-mode', 'https://www.bnnbloomberg.ca/business/2025/10/23/smart-bed-company-reveals-new-outage-mode-after-aws-crash-leaves-sleepers-with-uncomfortable-nights-rest/'],
  },
  {
    name: 'Bryte Balance PRO', fig: 'Bryte Balance PRO', group: '床',
    status: '在售',
    light: no(), sound: no(), vib: no(),
    bed: own('「Silent Wake」到设定时间由床垫内气囊的无声运动唤醒，床架不动'),
    other: '每侧有独立的唤醒日程',
    sense: own('床内气囊传感（压力、心率、呼吸）。按设定的起床时间，没有窗口，不看分期'),
    phone: unk('未查到。App 用蓝牙连接，WiFi 用于设置和日报'),
    end: unk(NONE),
    srcType: '厂商自述（产品页、FAQ）',
    verify: '页面打开读过，运动的形式和提前量页面没写',
    src: '〔联〕§1.1、§2；〔报〕产品表；〔执〕§四、§五；〔竞〕§2',
    urls: ['https://www.bryte.com/how-it-works', 'https://www.bryte.com/faq'],
  },
  {
    name: 'Leggett & Platt Prodigy 2.0', fig: 'Leggett & Platt Prodigy 2.0', group: '床',
    status: '在售',
    light: unk('床下灯可随闹钟设成起床场景，是否渐亮没写'),
    sound: unk('评测写「不够再用声音」，声音从哪里发出没写'),
    vib: own('「Gentle Wake」用床里的按摩振动电机当静音闹钟'),
    bed: unk('闹钟是否抬背板没有查到'),
    other: '',
    sense: unk(NONE),
    phone: unk('闹钟在 App 里设，早上是否要用手机原材料里没有'),
    end: unk(NONE),
    srcType: '零售商评测（BedPlanet 等）',
    verify: '没有查到厂商文档。评测所称专利的专利号没有查到',
    src: '〔重〕报告「分格的床和侧倾的床都有」一节，笔记 prior_art_beds §5',
    urls: ['https://bedplanet.com/blogs/adjustable-bed-reviews-articles/leggett-platt-prodigy-2-0-adjustable-base-review'],
  },
  {
    name: 'Sleep Number 360 smart bed', fig: null, group: '床',
    status: '品牌和业务 2026-07-31 起归 Sleep Country Canada。2026-03 产品线由 12 款减为 7 款',
    light: no(),
    sound: unk('2017 年发布口径是窗口内最浅睡眠时响闹钟，用什么执行没说明'),
    vib: no(), bed: no(),
    other: '床下灯在离床时亮，用于起夜。鼾声抬头。足部预热',
    sense: own('床内气压传感（在床、离床、心率、呼吸、体动）。2017 年口径有窗口和分期'),
    phone: unk('床下灯的自动模式要求床在线并登录 App。闹钟的现况没有核实。2026 年的 ComfortMode 系列写无需 App 和联网'),
    end: unk('产品怎么结束原材料里没有，其专利见 US11766136B2 一行'),
    srcType: '媒体报道（MacRumors 2017）。厂商新闻稿。SEC 文件',
    verify: '官方支持站 403，帮助页内容经搜索摘要核实。窗口功能现在还有没有未核实',
    src: '〔竞〕§2；〔联〕§1.1、§2；〔报〕产品表；〔核〕§六；〔执〕§五',
    urls: ['https://www.macrumors.com/2017/01/03/ces-2017-sleep-number-360-smart-bed/', 'https://www.sec.gov/Archives/edgar/data/0000827187/000095010326008891/dp248362_ex9901.htm'],
  },
  {
    name: 'Sleepme Dock Pro（Chilipad）', fig: null, group: '床',
    status: '在售，App 已改名 Chilipad',
    light: no(), sound: no(), vib: no(), bed: no(),
    other: '用逐渐加温叫醒（warm alarm）',
    sense: own('床单下的非穿戴追踪器'),
    phone: no('设备须在线，计划须激活，须会员'),
    end: unk(NONE),
    srcType: '厂商帮助页。媒体评测（Digital Trends 2022）',
    verify: '按子任务报告转录，未逐条复核',
    src: '〔竞〕§2；〔执〕§四；〔报〕「温度在睡前有依据」一节',
    urls: ['https://help.sleep.me/hiber-ai/what-is-hiber-ai-and-its-features', 'https://www.digitaltrends.com/home/chilipad-dock-pro-review-migrated/'],
  },
  {
    name: '顾家 月影 M6 智能床垫', fig: null, group: '床',
    status: '在售',
    light: no(), sound: no(), vib: no(),
    bed: unk('「晨间自定义轻柔唤醒」有 2 分钟速醒和 5 分钟舒醒两种模式，用什么执行没写'),
    other: '',
    sense: unk(NONE), phone: unk(NONE), end: unk(NONE),
    srcType: '推广榜单（新浪 2026-06-29）',
    verify: '文中没有提生态联动，没有别的来源',
    src: '〔联〕§1.1',
    urls: ['https://sina.cn/news/detail/5315199755097088.html'],
  },
  {
    name: '米家与 8H（Feel X Pro）', fig: null, group: '床',
    status: '未核实',
    light: unk(), sound: unk(), vib: unk(), bed: unk(),
    other: '宣传稿写入睡时关灯、醒来时窗帘拉开。8H 的起床模式没有找到官方或用户描述',
    sense: unk('宣传稿没说入睡和醒来怎么判定。手环「睡着、醒来」作米家条件只见用户视频'),
    phone: no('米家没有中枢网关时，所有控制指令经小米云发送'),
    end: unk(NONE),
    srcType: '宣传稿（中华网 2025-09-02）。用户视频。小米官方开源文档',
    verify: '未核实',
    src: '〔联〕§1.1、§3；〔竞〕§2；〔执〕§四 Gaps',
    urls: ['https://mtz.china.com/touzi/2025/0902/187620.html', 'https://raw.githubusercontent.com/XiaoMi/ha_xiaomi_home/main/doc/README_zh.md'],
  },
  // ── 床头设备 ──
  {
    name: 'Amazon Halo Rise', fig: 'Amazon Halo Rise', figNote: '已停产', group: '床头设备',
    status: '2022-09 发布，2023-04 宣布停售，2023-08-01 起设备和 App 停止工作',
    light: own('自带唤醒灯，模拟日出'),
    sound: ext('与 Echo 音箱同步，用歌曲唤醒'),
    vib: no(), bed: no(),
    other: '',
    sense: own('床头的非接触传感器。在设定窗口内按分期选时刻'),
    phone: no('停止服务后设备不能再用。语音控制要另有 Alexa 音箱'),
    end: no('机身的关闭键和贪睡键，评测称键小且相邻，不能用语音停'),
    srcType: '厂商自述。媒体评测（Engadget 2023）。媒体报道（CNBC 2023）',
    verify: '页面打开读过',
    src: '〔联〕§1.1、§2、§4；〔报〕产品表；〔竞〕§2 补充',
    urls: ['https://www.aboutamazon.com/news/devices/amazon-halo-rise', 'https://www.engadget.com/amazon-halo-rise-review-an-unobtrusive-bedside-sleep-tracker-thats-surprisingly-helpful-130037788.html', 'https://www.cnbc.com/2023/04/26/amazon-halo-fitness-wearable-dead-in-latest-cost-cutting-move.html'],
  },
  {
    name: 'Hatch Restore 3', fig: 'Hatch Restore 3', group: '床头设备',
    status: '在售',
    light: own('日出渐亮，时长 5–60 分钟（Hatch 博客）'),
    sound: own('声音到点才开始，渐亮阶段不出声（只见搜索摘要）'),
    vib: no(), bed: no(),
    other: '',
    sense: no('没有睡眠监测，全部定时'),
    phone: own('机身按键，不用手机也能操作。部分内容要订阅'),
    end: unk('原材料里没有写明，评测提到顶部有一只大按钮'),
    srcType: '厂商自述（新闻稿、官网、博客）。评测',
    verify: '帮助中心 403，闹钟设置只见搜索摘要。2026-07-24 的连接故障条目只见搜索摘要',
    src: '〔竞〕§2；〔联〕§1.1、§3 未核实线索；〔灯〕§8；〔组〕同上；〔硬〕「起夜光、扬声器、按键」一节',
    urls: ['https://www.hatch.co/restore-3', 'https://www.hatch.co/blog/sunrise-alarm-clock-wake-up-refreshed', 'https://help.hatch.co/hc/en-us/articles/28694001183383-Sunrise-Alarms'],
  },
  {
    name: 'Sleepace Nox 加 RestOn', fig: null, group: '床头设备',
    status: '2015 年产品，现况未核实',
    light: own('Nox 是床头的灯和音箱'),
    sound: own('同左'),
    vib: no(), bed: no(),
    other: '入睡后关灯',
    sense: own('床垫上的睡眠带。判定进入最浅睡眠时，在闹钟时间前 30 分钟内唤醒'),
    phone: unk(NONE), end: unk(NONE),
    srcType: '媒体报道（New Atlas 2015）',
    verify: '官网打不开',
    src: '〔联〕§1.1、§2；〔报〕产品表',
    urls: ['https://newatlas.com/sleepace-nox-reston-smart-sleep/38178'],
  },
  {
    name: 'Withings Aura', fig: null, group: '床头设备',
    status: '2014 年产品，停产的说法只见搜索摘要',
    light: own('床头灯'),
    sound: own('床头音箱'),
    vib: no(), bed: no(),
    other: '评测称闹钟突兀、叫醒的时间奇怪、光过亮',
    sense: own('床垫下传感器。在接近所选时间、顾及睡眠周期的时刻唤醒'),
    phone: unk(NONE), end: unk(NONE),
    srcType: '媒体评测（TechCrunch 2014）',
    verify: '评测页打开读过',
    src: '〔联〕§1.1、§2、§4；〔报〕产品表下「已核实的失败原因」一段',
    urls: ['https://techcrunch.com/2014/10/14/withings-aura-review'],
  },
  {
    name: '唤醒灯单品（Philips HF3520、Lumie Bodyclock Luxe 750DAB）', fig: null, group: '床头设备',
    status: NONE,
    light: own('HF3520 标 300 lux、日出 20–40 分钟。Lumie 日出 15–90 分钟'),
    sound: unk('原材料只抄了灯的参数'),
    vib: no(), bed: no(),
    other: '',
    sense: unk(NONE), phone: unk(NONE), end: unk(NONE),
    srcType: '厂商自述（产品单页）',
    verify: '页面全文读过。300 lux 的测量距离厂商没注明',
    src: '〔灯〕§8；〔报〕「灯要分三个位置和两个通道」一节',
    urls: ['https://www.documents.philips.com/assets/20211230/ddb96779d4a347979b3cae0e00cf86b6.pdf'],
  },
  {
    name: 'Casper Glow Light', fig: null, group: '床头设备',
    status: NONE,
    light: own('App 可设渐进日出'),
    sound: no(), vib: no(), bed: no(),
    other: '摇一摇给夜间起身用的柔光，翻转开始渐暗',
    sense: no('没有睡眠监测'),
    phone: unk('日出在 App 里设'),
    end: unk(NONE),
    srcType: '厂商自述',
    verify: '官方页全文读过',
    src: '〔灯〕§8；〔硬〕「床头灯」一节',
    urls: ['https://casper.com/glow-light/'],
  },
  // ── 灯和 App、平台 ──
  {
    name: 'Philips Hue（Wake up）', fig: 'Philips Hue', group: '灯和 App',
    status: '在用',
    light: own('在闹钟前 20–30 分钟开始渐亮'),
    sound: no('闹钟要另设'),
    vib: no(), bed: no(),
    other: '',
    sense: no('没有感知，全部定时'),
    phone: own('自动化存在 Bridge 上，断网仍运行（官方 FAQ）'),
    end: no('不适用，它不是闹钟'),
    srcType: '厂商自述',
    verify: '页面打开读过',
    src: '〔竞〕§1、§2；〔联〕§1.1；〔报〕产品表',
    urls: ['https://www.philips-hue.com/en-us/explore-hue/propositions/wellbeing/wake-up', 'https://www.philips-hue.com/en-gb/explore-hue/how-it-works'],
  },
  {
    name: 'Sleep Cycle（手机 App）', fig: 'Sleep Cycle', group: '灯和 App',
    status: '在用，现况未逐项核实',
    light: ext('iOS 上可让 HomeKit 或 Hue 灯在醒来过程中渐亮'),
    sound: own('手机闹钟'),
    vib: unk('振动可作闹钟不够时的保底，只见搜索摘要'),
    bed: no(),
    other: '',
    sense: own('手机麦克风。在浅睡窗口内唤醒'),
    phone: no('手机须放在床边'),
    end: no('在手机上关或贪睡。智能贪睡把每次贪睡缩短，到窗口结束为止（只见搜索摘要）'),
    srcType: '厂商自述（帮助页 403，经搜索摘要核实）。媒体报道（iCulture 2020）',
    verify: '窗口长度官方两处页面不一致，一处 10–30 分钟，一处 10–45 分钟',
    src: '〔竞〕§2；〔联〕§1.1；〔组〕笔记 §8',
    urls: ['https://support.sleepcycle.com/hc/articles/207670385', 'https://www.iculture.nl/nieuws/sleep-cycle-homekit', 'https://support.sleepcycle.com/hc/en-us/articles/7858323091356-What-is-the-Smart-Alarm-Clock'],
  },
  {
    name: 'Sleep as Android 加 Hue 或 IKEA 灯', fig: null, group: '灯和 App',
    status: '在用',
    light: ext('灯在声音闹钟之前先渐亮'),
    sound: own('手机闹钟'),
    vib: no(), bed: no(),
    other: '起夜暂停跟踪时自动开暗红夜灯',
    sense: own('手机'),
    phone: no('手机 App'),
    end: unk(NONE),
    srcType: '官方文档',
    verify: '文档页打开读过。窗口加分期的说明页没有打开',
    src: '〔联〕§1.1',
    urls: ['https://sleep.urbandroid.org/docs/devices/smart_light.html'],
  },
  {
    name: 'Google Assistant「Gentle Sleep & Wake」加 Hue（含 Nest Hub 第二代）', fig: null, group: '灯和 App',
    status: '2019 年上线，现况未核实',
    light: ext('Hue 灯用半小时渐亮'),
    sound: own('音箱上的 Assistant 闹钟'),
    vib: no(), bed: no(),
    other: '',
    sense: own('Nest Hub 第二代有床边雷达和麦克风，官方说明睡眠不能启动例程，只能定时'),
    phone: unk(NONE), end: unk(NONE),
    srcType: '媒体报道（9to5Google 2019）。官方帮助页',
    verify: 'Nest Hub 的 Sunrise Alarm 只见搜索摘要',
    src: '〔联〕§1.1；〔竞〕§2',
    urls: ['https://9to5google.com/2019/04/17/home-gentle-sleep-wake-hue/', 'https://support.google.com/googlenest/answer/10357093'],
  },
  {
    name: 'Samsung SmartThings 加 Galaxy Watch 或 Ring', fig: null, group: '灯和 App',
    status: '2025-04 起在用',
    light: no(), sound: no(), vib: no(), bed: no(),
    other: '判定醒来以后开窗帘、放音乐，是醒后的动作（原笔记的推断）',
    sense: ext('穿戴设备判定的实际入睡和醒来时间'),
    phone: unk(NONE),
    end: no('不适用'),
    srcType: '厂商自述（Samsung Newsroom）',
    verify: '页面打开读过',
    src: '〔联〕§1.1、§2；〔报〕产品表',
    urls: ['https://news.samsung.com/global/samsung-announces-latest-smartthings-update'],
  },
  {
    name: 'Apple（iPhone、Apple Watch、HomeKit）', fig: null, group: '灯和 App',
    status: '在用',
    light: ext('快捷指令的「起床」按计划时间触发，可带 HomeKit 设备'),
    sound: unk(NONE),
    vib: unk('手表静音模式下起床闹钟只有手腕触感，只见搜索摘要'),
    bed: no(),
    other: '',
    sense: ext('手表的睡眠追踪不能作触发，分期在睡眠结束后才写入'),
    phone: no('在 iPhone 上运行（原表标推断）'),
    end: unk(NONE),
    srcType: '官方帮助页。开发者论坛上的工程师答复。媒体报道（9to5Mac）',
    verify: '按子任务报告转录，未逐条复核',
    src: '〔竞〕§2；〔报〕「传感在线只能可靠回答」一节；〔组〕笔记 §8',
    urls: ['https://support.apple.com/en-ca/guide/shortcuts/apd932ff833f/ios', 'https://developer.apple.com/forums/thread/849362'],
  },
  {
    name: '华为（手表、手环加鸿蒙设备）', fig: null, group: '灯和 App',
    status: '在用',
    light: unk(), sound: unk(), vib: unk(), bed: no(),
    other: '检测到入睡后可触发场景，起床场景未查到。穿戴的智能闹钟开启科学睡眠后只在清醒状态提前提醒',
    sense: ext('手表、手环。另有毫米波康养传感器，数据本地分析'),
    phone: no('运动健康 App 须在后台运行，要蓝牙和联网'),
    end: unk(NONE),
    srcType: '厂商自述（华为支持页、官网）',
    verify: '按子任务报告转录，未逐条复核',
    src: '〔竞〕§2；〔报〕「按分期择时没有对照证据」一节；〔联〕§1.1',
    urls: ['https://consumer.huawei.com/cn/support/content/zh-cn16052999/', 'https://consumer.huawei.com/cn/support/content/zh-cn15502272/'],
  },
  {
    name: 'Alarmy（任务式闹钟 App）', fig: null, group: '灯和 App',
    status: NONE,
    light: no(),
    sound: own('手机闹钟'),
    vib: no(), bed: no(),
    other: '',
    sense: no(NONE),
    phone: no('手机 App'),
    end: no('关闹钟的方式有按按钮、拍照、摇手机、做算术四种'),
    srcType: '论文（Oh 等 2020，211,273 名用户的日志）',
    verify: '仅摘要',
    src: '〔组〕「支持和反对让用户自己选」一节，笔记第 6 节',
    urls: ['https://doi.org/10.3390/app10113993'],
  },
  // ── 研究、专利、标准、个人制作 ──
  {
    name: 'Campanella 等 2024（实验室试验，29 人各 4 夜）', fig: null, group: '研究与专利',
    status: '研究',
    light: own('检测到浅睡后灯从 0 渐亮到 300 lux'),
    sound: own('自然声和音乐，起床前 2 分钟开始'),
    vib: no(), bed: no(),
    other: '室温从起床前 45 分钟起累计升高 3 °F。醒后的反应测试和困倦评分与蜂鸣闹钟没有显著差别，干预夜的睡眠效率更低',
    sense: own('床垫下传感器，起床前 15–30 分钟内连续 5 分钟浅睡即触发'),
    phone: na(), end: na(),
    srcType: '论文',
    verify: '全文。企业资助（Delos Living，四名作者受雇于该公司）',
    src: '〔报〕「按分期择时没有对照证据」一节与证据部分；本仓库案例页的折叠块',
    urls: ['https://pmc.ncbi.nlm.nih.gov/articles/PMC10969141'],
  },
  {
    name: 'Nozoe 等 2020（午睡研究，江户川大学与 Paramount Bed）', fig: null, group: '研究与专利',
    status: '研究',
    light: no(),
    sound: unk('用什么叫醒，摘要里没有'),
    vib: no(),
    bed: own('叫醒前把电动床上半段抬起，大学页面写约 10°、约 3 秒'),
    other: '只有抬起的条件下醒后主观困倦减轻',
    sense: na(), phone: na(), end: na(),
    srcType: '论文',
    verify: '仅摘要，样本量和效应量不在摘要里。五位作者里两位来自 Paramount 的研究所',
    src: '〔重〕报告「慢而平滑的整体运动助眠」一节，笔记 wake_physiology §7；〔组〕「两两组合里有直接比较的四种」一节',
    urls: ['https://pubmed.ncbi.nlm.nih.gov/32200205/', 'https://www.edogawa-u.ac.jp/facility/research/research2301.html'],
  },
  {
    name: 'Sleep Number 专利 US11766136B2（优先权 2013-03-14）', fig: null, group: '研究与专利',
    status: '专利，2023-09-26 授权',
    light: no(), sound: no(), vib: no(),
    bed: own('改变气囊压力、调整床架位置或按摩'),
    other: '改变温度。几种唤醒动作可以组合或排序',
    sense: own('心率、呼吸、体动。在用户设的窗口内找较浅睡眠，找不到就在窗口末尾唤醒'),
    phone: na(),
    end: ext('检测到离床可以取消闹钟'),
    srcType: '专利',
    verify: '只读了说明书，权利要求没有读到',
    src: '〔联〕§2、§6；〔报〕产品表下一段',
    urls: ['https://patents.google.com/patent/US11766136'],
  },
  {
    name: 'Sleep Number 专利 US12029323B2（优先权 2013-03-14）', fig: null, group: '研究与专利',
    status: '专利，2024-07-09 授权',
    light: no(), sound: no(),
    vib: own('垫体按预定设定振动'),
    bed: no(),
    other: '同时把垫体温度调到唤醒温度，权利要求里叫 dual alarm',
    sense: na(NONE), phone: na(), end: na(),
    srcType: '专利',
    verify: '读到权利要求。权利要求 1 不含灯光或声音',
    src: '〔联〕§6',
    urls: ['https://patents.google.com/patent/US12029323'],
  },
  {
    name: 'Bryte 专利 US11503918B2（优先权 2018-05-01）', fig: null, group: '研究与专利',
    status: '专利，2022-11-22 授权',
    light: ext('唤醒序列开始时经无线启动灯具'),
    sound: own('闹钟可以是声音'),
    vib: no(),
    bed: own('气室充放气的运动'),
    other: '香氛、睡眠面温度、房间温控器',
    sense: own('按睡眠阶段调温'),
    phone: na(), end: na(),
    srcType: '专利',
    verify: '只读了说明书，权利要求没有读到。Bryte 产品页没有写这些联动',
    src: '〔联〕§6、§7；〔报〕产品表下一段',
    urls: ['https://patents.google.com/patent/US11503918'],
  },
  {
    name: '英国标准 BS 5446-3 里的聋人火灾报警套件', fig: null, group: '研究与专利',
    status: '标准',
    light: no('用的是频闪灯'),
    sound: own('低频发声器'),
    vib: own('振动垫'),
    bed: no(),
    other: '标准的说明部分写低频发声器与振动垫合用时叫醒效果最好',
    sense: na(), phone: na(), end: na(),
    srcType: '标准',
    verify: '二手转述',
    src: '〔组〕「两两组合里有直接比较的四种」「十五种组合」两节',
    urls: [],
  },
  {
    name: 'Colin Furze 的弹射床（2015）', fig: null, group: '研究与专利',
    status: '个人制作，没有出售',
    light: no('带闪灯'),
    sound: own('喇叭'),
    vib: no(),
    bed: own('闹钟响时两个气缸把床整个掀起'),
    other: '',
    sense: na(), phone: na(), end: na(),
    srcType: '媒体报道（Hackaday、UPI、ABC）',
    verify: '来由有两种说法',
    src: '〔重〕报告「分格的床和侧倾的床都有」一节，笔记 prior_art_beds §5',
    urls: ['https://hackaday.com/2015/07/31/waking-up-is-easy-with-this-bed-ejection-system'],
  },
  // ── 本项目（图上末行，只有这一行用点缀色）──
  {
    name: '本项目（概念设计）', fig: '本项目（概念设计）', group: '本项目', self: true,
    status: '图板和一个可以操作的立体模型，没有功能原型，没有人体实验',
    light: own('床头灯在起床时间前 30 分钟开始渐亮'),
    sound: own('床里的扬声器，先低音量的旋律，到点加保底铃声'),
    vib: own('床垫下的触觉层，先弱后强'),
    bed: own('一次床体动作，形状还在比较'),
    other: '不调节温度，不用气囊，不联动房间里的设备',
    sense: own('床垫下的一条传感条（体动、心率、在床离床）。灯定时启动，有体动就加声音和床体动作，到点保底。判断深睡的能力按 5 到 10 年后的技术设定'),
    phone: own('时序由床自带的控制器执行，夜里和早上的操作在床边的实体按键上。App 用于白天设定和离床后回看'),
    end: own('最多推迟一次，没有关闭键，离开床才结束'),
    srcType: '作者的设计文档',
    verify: '床体动作、床头灯被背板挡成间接光等是设计假设',
    src: '本仓库 `content/work/project-iii/index.zh.mdx`；〔目〕第一、二节',
    urls: [],
  },
];

// ───────────────────────── 总表（Markdown）─────────────────────────
const SYM = { own: '●', ext: '○', no: '·', unk: '？', na: '不适用' };
const four = ([v, s]) => (s ? `${SYM[v]} ${s}` : SYM[v]);
const plain = ([v, s]) => s || { own: '有', ext: '靠另一件设备', no: '没有', unk: NONE, na: '不适用' }[v];
export function tableMd() {
  const head = ['产品或先例', '状态', '渐亮光', '声音', '振动', '床体动作', '另外', '靠什么感知，怎么触发', '手机或云', '怎么结束', '出处类型', '核实程度（照原材料）', '出处'];
  const lines = [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`];
  for (const r of ROWS) {
    const cells = [r.self ? `**${r.name}**` : r.name, r.status, four(r.light), four(r.sound), four(r.vib), four(r.bed), r.other || '·', plain(r.sense), plain(r.phone), plain(r.end), r.srcType, r.verify, r.src];
    lines.push(`| ${cells.join(' | ')} |`);
  }
  return lines;
}
export function urlsMd() {
  return ROWS.filter((r) => r.urls.length).map((r) => `- ${r.name}：${r.urls.join(' ； ')}`);
}

if (has('--table')) {
  console.log(tableMd().join('\n'));
  console.log('');
  console.log(urlsMd().join('\n'));
  process.exit(0);
}

// ───────────────────────── 图 ─────────────────────────
const MORE = has('--more');
const COLS = [
  { key: 'light', label: '渐亮光' },
  { key: 'sound', label: '声音' },
  { key: 'vib', label: '振动' },
  { key: 'bed', label: '床体动作' },
];
const COLS2 = MORE
  ? [
      { key: 'sense', label: '感知' },
      { key: 'phone', label: '不靠手机和云' },
      { key: 'end', label: '离床才结束' },
    ]
  : [];
const figRows = ROWS.filter((r) => r.fig);
const others = figRows.filter((r) => !r.self);
if (others.length < 8 || others.length > 12) throw new Error(`图上要 8 到 12 个产品，现在是 ${others.length} 个`);
if (!figRows.at(-1).self) throw new Error('图的末行必须是本项目');

const FONT = `font-family="'Noto Sans CJK SC','Microsoft YaHei','PingFang SC','Source Han Sans SC','WenQuanYi Zen Hei',sans-serif"`;
const PAPER = '#fbfaf7', INK = '#222', MUTE = '#8a847a', HAIR = '#cfc8ba';
const ACC = '#315b72'; // 项目三石板蓝：PROJECT_GROUPS 里 project-iii 的 accent = var(--slate) = oklch(0.45 0.06 235)
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const n1 = (v) => (Math.round(v * 10) / 10).toString();
const T = (x, y, s, o = {}) => `<text x="${n1(x)}" y="${n1(y)}" font-size="${o.size ?? 13}" fill="${o.fill ?? INK}" text-anchor="${o.anchor ?? 'start'}"${o.bold ? ' font-weight="700"' : ''} ${FONT}>${s}</text>`;
const L = (x1, y1, x2, y2, o = {}) => `<line x1="${n1(x1)}" y1="${n1(y1)}" x2="${n1(x2)}" y2="${n1(y2)}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 0.8}"/>`;
function mark(v, cx, cy, c) {
  if (v === 'own') return `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="7" fill="${c}"/>`;
  if (v === 'ext') return `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="6.1" fill="none" stroke="${c}" stroke-width="1.7"/>`;
  if (v === 'unk') return T(cx, cy + 5.2, '?', { size: 15, fill: MUTE, anchor: 'middle' });
  return `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="1.5" fill="${HAIR}"/>`;
}

const M = 30, GW = 66, NW = 232, CW = 88, CW2 = 100, SPLIT = 26, ROW = 36, GGAP = 10, SGAP = 16;
const xName = M + GW;
const xCol = (i) => xName + NW + CW * (i + 0.5);
const x2Col = (i) => xName + NW + CW * COLS.length + SPLIT + CW2 * (i + 0.5);
const W = Math.ceil(xName + NW + CW * COLS.length + (MORE ? SPLIT + CW2 * COLS2.length : 0) + M);
const yHead = 46, yRule = 60;

let g = '';
// 列名
COLS.forEach((c, i) => (g += T(xCol(i), yHead, c.label, { anchor: 'middle' })));
COLS2.forEach((c, i) => (g += T(x2Col(i), yHead, c.label, { anchor: 'middle' })));
g += L(M, yRule, W - M, yRule, { w: 1.1 });
// 行
let y = yRule, prevGroup = null;
for (const r of figRows) {
  if (prevGroup !== null && r.group !== prevGroup) {
    if (r.self) {
      y += SGAP / 2;
      g += L(M, y, W - M, y, { stroke: ACC, w: 1.6 });
      y += 2;
    } else {
      g += L(M, y, W - M, y, { stroke: INK, w: 0.8 });
      y += GGAP / 2;
    }
  } else if (prevGroup !== null) {
    g += L(xName, y, W - M, y, { stroke: HAIR, w: 0.6 });
  }
  const cy = y + ROW / 2, c = r.self ? ACC : INK;
  if (r.group !== prevGroup && !r.self) g += T(M, cy + 4, esc(r.group), { size: 11, fill: MUTE });
  const note = r.figNote ? `<tspan dx="8" font-size="10.5" fill="${MUTE}">${esc(r.figNote)}</tspan>` : '';
  g += T(xName, cy + 4.6, esc(r.fig) + note, { fill: c, bold: !!r.self });
  COLS.forEach((col, i) => (g += mark(r[col.key][0], xCol(i), cy, c)));
  COLS2.forEach((col, i) => (g += mark(r[col.key][0], x2Col(i), cy, c)));
  y += ROW;
  prevGroup = r.group;
}
g += L(M, y, W - M, y, { stroke: ACC, w: 1.6 });
if (MORE) {
  const xs = xName + NW + CW * COLS.length + SPLIT / 2;
  g += L(xs, yRule - 26, xs, y, { stroke: HAIR, w: 0.8 });
}
// 一行符号图例
const LEGEND = MORE
  ? [['own', '有'], ['ext', '靠另一件设备，或只见于专利'], ['unk', '读到的材料没写清'], ['no', '没有']]
  : [['own', '装在产品上'], ['ext', '靠另一件设备'], ['unk', '读到的材料没写清'], ['no', '没有']];
const yLeg = y + 30;
let lx = xName;
for (const [v, s] of LEGEND) {
  g += mark(v, lx + 7, yLeg - 4, INK);
  g += T(lx + 20, yLeg, s, { size: 11, fill: MUTE });
  lx += 20 + s.length * 11.4 + 22;
}
const H = Math.ceil(yLeg + 24);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${PAPER}"/>${g}</svg>`;

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'matrix.svg'), svg);

// PNG：本机无头 Chrome / Edge（做法同 scripts/sleep-backrest/motion-draw.mjs，窗口尺寸取整）
const browsers = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
const exe = browsers.find((p) => existsSync(p));
if (!exe) console.log('（没有找到 Chrome / Edge，只出 SVG）');
else {
  const html = join(OUT, '.matrix.html');
  writeFileSync(html, `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;overflow:hidden}svg{display:block}</style></head><body>${svg}</body></html>`);
  const r = spawnSync(exe, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2', `--window-size=${W},${H}`, `--screenshot=${join(OUT, 'matrix.png')}`, pathToFileURL(html).href], { stdio: 'pipe' });
  if (r.status !== 0) console.log('PNG 失败', String(r.stderr).slice(0, 300));
  spawnSync(process.platform === 'win32' ? 'cmd' : 'rm', process.platform === 'win32' ? ['/c', 'del', html] : ['-f', html]);
}
console.log(`已出 matrix（${others.length} 个产品加本项目，${COLS.length + COLS2.length} 列，${W}×${H}）→ ${OUT}`);

// 报告里的总表是不是和这张表一致（只看，不改）
if (existsSync(REPORT)) {
  const text = readFileSync(REPORT, 'utf8').replace(/\r\n/g, '\n');
  const miss = tableMd().filter((l) => !text.includes(l));
  console.log(miss.length ? `报告总表有 ${miss.length} 行和脚本不一致，用 --table 重新打印后贴回去` : '报告总表与脚本一致');
}
