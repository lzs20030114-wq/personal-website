// 项目三 · App 规划稿的配图与组合表（2026-12-13，方案稿，作者还没定；见 项目三_App规划.md）。
//
// 七张（出图原则：只画平面的图，黑白为主，石板蓝只给这张图要读者盯住的那一样，图上少写字；线框里的字是界面上的字）：
//   app-flow        一天里 App、床边按键、床三者各管什么，规则怎么存到床上、记录怎么回到 App
//   app-routes      页面的关系（作者 2026-12-14）：打开先到主页；初始设置设一次不变，每天睡前的闹钟设置每天可能改，
//                   用过以后在昨晚的记录里逐条改；规则怎么到床上
//   app-wireframes  线框，主页和六屏排一排：主页 · 初始设置 1、2、3、8 · 每天睡前的闹钟设置 4 · 昨晚的记录 7。
//                   第 5 屏 12-14 并进第 4 屏、第 6 屏同日撤掉，两个号空着，其余屏号不变
//   app-home        主页六格：平常的样子、点一块展开成第 7 屏或第 4 屏、夜里、唤醒进行中、第一次打开
//   app-daily       第二路的那一屏（第 4 屏）七格：点哪里展开什么，加明早不叫、没连上床时改了两种样子
//   app-record      昨晚的记录（第 7 屏）五格：一条一条的，点开哪一条，在里面改
//   wake-combos     灯光、振动、声音、床体动作四样任选的十五种组合：各自在什么时候动、到点的保底是什么、有没有叫醒数据
//
// 举例的那个早上（在 7:00–7:30 之间唤醒、最晚推迟到 7:40、7:26 体动、7:33 按键、7:43 离开床）取站上同一份
// src/lib/site/case-sleep.ts 的 WAKE / clock / snoozeEnd。床体动作三步的角度取 src/lib/sleep/backrest.ts 的 GETUP。
// 组合有没有数据照 reports/唤醒方式组合研究.md「十五种组合」一表。
//
// 用法：node scripts/sleep-app/draft.mjs [输出目录=项目三_App]
//   同时把十五种组合的表按 Markdown 打到标准输出（规划稿 §5 的表就是这份输出）。
//   PNG 用本机的 Chrome（或 Edge）无头截图；找不到就只出 SVG。
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(process.argv[2] ?? join(root, '项目三_App'));
mkdirSync(OUT, { recursive: true });
const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const CS = await server.ssrLoadModule('/src/lib/site/case-sleep.ts');
const BR = await server.ssrLoadModule('/src/lib/sleep/backrest.ts');
await server.close();
const { WAKE, clock, snoozeEnd } = CS;
const { GETUP } = BR;
const END = snoozeEnd(WAKE.keyAt, WAKE.limit);

const FONT = `font-family="'Noto Sans CJK SC','Microsoft YaHei','PingFang SC','Source Han Sans SC','WenQuanYi Zen Hei',sans-serif"`;
const PAPER = '#fbfaf7', INK = '#222', MUTE = '#8a847a', HAIR = '#cfc8ba', SOFT = '#ebe6dc', ACC = '#315b72', ACC_L = '#c9d8e2';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const T = (x, y, s, o = {}) =>
  `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${o.size ?? 11}" fill="${o.fill ?? INK}" text-anchor="${o.anchor ?? 'start'}"${o.bold ? ' font-weight="700"' : ''} ${FONT}>${esc(s)}</text>`;
const L = (x1, y1, x2, y2, o = {}) =>
  `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 0.8}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.end ? ' marker-end="url(#arr)"' : ''}/>`;
const R = (x, y, w, h, o = {}) =>
  `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${o.rx ?? 0}" fill="${o.fill ?? 'none'}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 0.8}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`;
const C = (x, y, r, o = {}) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${o.fill ?? 'none'}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 0.8}"/>`;
const head = (W, H) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${PAPER}"/>` +
  `<defs><marker id="arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0.8L7 4L0 7.2Z" fill="${INK}"/></marker>` +
  `<marker id="arrA" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0.8L7 4L0 7.2Z" fill="${ACC}"/></marker></defs>`;
const files = [];

// ───────────────────────── 十五种组合 ─────────────────────────
// 四样各自在什么时候动，照现在定下的唤醒顺序（content/work/project-iii「三十分钟内的唤醒顺序」）：
//   灯光     起床时间前 lead 分钟起渐亮，醒后保持亮
//   振动     同一时刻起间隔弱振动；到起床时间仍未醒，强振动
//   声音     检测到体动或心率上升后放旋律（最晚到起床时间）；到起床时间仍未醒，保底铃声
//   床体动作 与旋律同时做一次；推迟结束时再做一次
// 保底：到起床时间仍未醒时用的那一样。有叫醒数据的只有声音和振动（组合研究「四样各自单用」）。
//   写法 A（模型的建议，待作者定）：声音和强振动至少留一样；两样都没选时，床自己补上保底铃声。
//   写法 B：照用户选的来，两样都没选就没有保底。
const CH = [
  { key: 'light', zh: '灯光' },
  { key: 'vibe', zh: '振动' },
  { key: 'sound', zh: '声音' },
  { key: 'move', zh: '床体动作' },
];
/** 叫醒有没有数据：照组合研究「十五种组合」一表的第二列。键 = 选了哪几样，按 灯/振/声/动 的顺序拼 */
const DATA = {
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
const combos = [];
for (let n = 1; n <= 4; n++) {
  const walk = (start, picked) => {
    if (picked.length === n) return combos.push(picked.slice());
    for (let i = start; i < 4; i++) walk(i + 1, [...picked, CH[i].key]);
  };
  walk(0, []);
}
/** 一种组合在四个时刻各做什么。forced = 两样保底都没选、床自己补上的那一样（写法 A） */
const planOf = (on) => {
  const has = (k) => on.includes(k);
  const pre = [has('light') && '灯渐亮', has('vibe') && '间隔弱振动'].filter(Boolean);
  const stir = [has('sound') && '旋律', has('move') && '床体动作一次'].filter(Boolean);
  const floor = [has('sound') && '保底铃声', has('vibe') && '强振动'].filter(Boolean);
  const forced = floor.length === 0;
  const at = forced ? ['保底铃声（床补上）'] : floor;
  const again = [...at, has('move') && '床体再动作一次'].filter(Boolean);
  const key = on.join('+');
  return { on, key, name: on.map((k) => CH.find((c) => c.key === k).zh).join(' + '), pre, stir, at, again, forced, data: DATA[key] };
};
const PLANS = combos.map(planOf);
if (PLANS.length !== 15 || PLANS.some((p) => !p.data)) throw new Error('组合表不齐');
{
  const dash = (a) => (a.length ? a.join('，') : '—');
  const rows = PLANS.map((p) => `| ${p.name} | ${dash(p.pre)} | ${dash(p.stir)} | ${dash(p.at)} | ${dash(p.again)} | ${p.data[1]} |`);
  console.log(['| 选了哪几样 | 起床时间之前 | 有动静以后 | 到起床时间仍未醒 | 推迟结束那一次 | 叫醒有没有数据 |', '|---|---|---|---|---|---|', ...rows].join('\n'));
  console.log(`\n两样保底都没选的有 ${PLANS.filter((p) => p.forced).length} 种；含声音的 ${PLANS.filter((p) => p.on.includes('sound')).length} 种；有叫醒数据的 ${PLANS.filter((p) => p.data[0] !== 'none').length} 种。`);
}

// ───────────────────────── 1. 分工：App、床边按键、床 ─────────────────────────
{
  const W = 1120, H = 470;
  const x0 = 150, colW = 186, y0 = 92, rowH = 104;
  const cols = ['白天', '睡前', '夜里', `唤醒时期，${clock(-WAKE.lead)} 起`, '离开床以后'];
  const lanes = ['手机 App', '床边按键', '床'];
  let g = head(W, H);
  g += T(40, 34, '一天里 App、床边按键、床各管什么', { size: 14, bold: true });
  g += T(40, 52, '规则在白天和睡前定好、存到床上；夜里和早上不用手机；离开床以后记录回到 App', { size: 10, fill: MUTE });
  cols.forEach((c, i) => {
    g += T(x0 + colW * i + colW / 2, y0 - 12, c, { size: 11, anchor: 'middle', bold: true });
    if (i) g += L(x0 + colW * i, y0 - 4, x0 + colW * i, y0 + rowH * 3, { stroke: HAIR, w: 0.7 });
  });
  lanes.forEach((l, j) => {
    g += T(40, y0 + rowH * j + rowH / 2 + 4, l, { size: 12, bold: true });
    g += L(40, y0 + rowH * j, x0 + colW * 5, y0 + rowH * j, { stroke: j ? HAIR : INK, w: j ? 0.7 : 1 });
  });
  g += L(40, y0 + rowH * 3, x0 + colW * 5, y0 + rowH * 3, { stroke: INK, w: 1 });
  /** 一格里的几行字；acc = 这一格是 App 在做事 */
  const cell = (i, j, lines, o = {}) => {
    const x = x0 + colW * i + 12, y = y0 + rowH * j + 12, w = colW - 44, h = lines.length * 16 + 12; // 右边留一道给上下走的箭头
    let s = '';
    if (o.none) return T(x0 + colW * i + colW / 2, y0 + rowH * j + rowH / 2 + 4, '—', { size: 12, fill: MUTE, anchor: 'middle' }) + (o.note ? T(x0 + colW * i + colW / 2, y0 + rowH * j + rowH / 2 + 22, o.note, { size: 9.5, fill: MUTE, anchor: 'middle' }) : '');
    s += R(x, y, w, h, { rx: 3, fill: o.acc ? ACC_L : '#fff', stroke: o.acc ? ACC : INK, w: o.acc ? 1.1 : 0.8 });
    lines.forEach((t, k) => (s += T(x + 9, y + 18 + 16 * k, t, { size: 10.5 })));
    return s;
  };
  // 手机 App
  g += cell(0, 0, ['在哪段时间里唤醒', '最晚推迟到几点', '唤醒用哪几样'], { acc: true });
  g += cell(1, 0, ['看一眼，不改就不用点', '改过以后问一次', '明早不叫'], { acc: true });
  g += cell(2, 0, [], { none: true, note: '不发通知' });
  g += cell(3, 0, [], { none: true, note: '不能在这里停止唤醒' });
  g += cell(4, 0, ['昨晚的记录', '每次动作和原因', '逐条点开改'], { acc: true });
  // 床边按键
  g += cell(0, 1, [], { none: true });
  g += cell(1, 1, ['升降背板', '开始收束', '撤销'], {});
  g += cell(2, 1, ['夜里主动触发', '（给什么没有定）'], {});
  g += cell(3, 1, ['推迟', '停止或反向背板'], {});
  g += cell(4, 1, [], { none: true });
  // 床
  g += cell(0, 2, ['把规则存在本地', '断网照常'], {});
  g += cell(1, 2, ['灯变暗，背板放平', '判定入睡'], {});
  g += cell(2, 2, ['不动，不发声，不发光', '下床时起夜灯亮'], {});
  g += cell(3, 2, ['灯、振动、声音', '一次床体动作', '到点的保底'], {});
  g += cell(4, 2, ['唤醒结束', '把记录交给 App'], {});
  // 规则往下存，记录往上交
  const down = (i, dx, label) => {
    const x = x0 + colW * i + dx;
    return L(x, y0 + rowH * 0 + 78, x, y0 + rowH * 2 + 10, { stroke: ACC, w: 1.2, dash: '4 3' }).replace('/>', ' marker-end="url(#arrA)"/>') + T(x + 6, y0 + rowH * 1 + rowH / 2 + 34, label, { size: 9.5, fill: ACC });
  };
  g += down(0, colW - 16, '规则');
  g += down(1, colW - 16, '规则');
  {
    const x = x0 + colW * 4 + colW - 16;
    g += L(x, y0 + rowH * 2 + 10, x, y0 + rowH * 0 + 78, { stroke: ACC, w: 1.2, dash: '4 3' }).replace('/>', ' marker-end="url(#arrA)"/>');
    g += T(x - 6, y0 + rowH * 1 + rowH / 2 + 34, '记录', { size: 9.5, fill: ACC, anchor: 'end' });
  }
  g += R(40, H - 48, 14, 10, { rx: 2, fill: ACC_L, stroke: ACC, w: 1 }) + T(60, H - 39, 'App 在做事', { size: 10, fill: MUTE });
  g += L(150, H - 43, 182, H - 43, { stroke: ACC, w: 1.2, dash: '4 3' }) + T(188, H - 39, '规则与记录在 App 和床之间走', { size: 10, fill: MUTE });
  g += T(W - 40, H - 39, '方案示意，作者还没定', { size: 10, fill: MUTE, anchor: 'end' });
  files.push(['app-flow', { W, H, svg: g + '</svg>' }]);
}

// ───────────────────────── 1b. 页面的关系：主页、两路、记录 ─────────────────────────
// 作者 2026-12-14：设一次就不变的设置归一路（从哪边下床、哪些灯亮），每天睡前可能改的闹钟设置归另一路。
// 同日作者同意第二路并成一屏（第 5 屏并进第 4 屏、第 6 屏撤掉，两个号空着），并要屏内做扩展和差分、不做成固定的页面。
// 再往后作者要昨晚的记录能逐条点开、在里面改，并问是不是该有一个主页。主页画成两屏收起来的样子：点哪一块，哪一块展开。
// 屏号沿用线框的。主页怎么排、「第 3 屏没同意的，第 4 屏那一块选不了」是模型推的，作者没有单独说过。
{
  const W = 1120, H = 812;
  const CX = 180, CR = 964, CW = 154, COL = [226, 408, 590, 796];
  const bedX = 1000, bedW = 80;
  const O = { y: 88, h: 100, top: 104, ch: 68 };
  const A = { y: 208, h: 152, top: 238, ch: 108 };
  const B = { y: 416, h: 198, top: 446, ch: 138 };
  const D = { y: 636, h: 128, top: 666, ch: 84 };
  let g = head(W, H);
  g += T(40, 34, 'App 的页面：主页、两路和记录', { size: 14, bold: true });
  g += T(40, 52, '打开先到主页。设一次就不变的归一路，每天睡前可能改的闹钟设置归另一路，用过以后在昨晚的记录里逐条改。屏号同线框，第 5、6 两个号空着', { size: 10, fill: MUTE });
  /** 一路的外框与左边的名字 */
  const lane = (o, tag, title, sub, acc) => {
    let s = R(CX, o.y, CR - CX, o.h, { rx: 6, stroke: HAIR, w: 0.8 });
    if (tag) s += T(40, o.y + 22, tag, { size: 10, fill: MUTE });
    const y0 = o.y + (tag ? 44 : 30);
    title.forEach((t, i) => (s += T(40, y0 + 18 * i, t, { size: 13, bold: true, fill: acc ? ACC : INK })));
    return s + T(40, y0 + 18 * title.length + 2, sub, { size: 10, fill: MUTE });
  };
  /** 一屏：屏号、屏名、屏上的几项。以 ◦ 开头的一项前面画一个小圈 */
  const card = (x, o, no, name, lines, acc) => {
    let s = R(x, o.top, CW, o.ch, { rx: 5, fill: acc ? ACC_L : '#fff', stroke: acc ? ACC : INK, w: acc ? 1.1 : 0.9 });
    s += T(x + 10, o.top + 19, no, { size: 11.5, bold: true }) + T(x + (no ? 26 : 10), o.top + 19, name, { size: 11.5, bold: true });
    s += L(x, o.top + 28, x + CW, o.top + 28, { stroke: acc ? ACC : HAIR, w: 0.7 });
    lines.forEach((t, k) => {
      const mark = t.startsWith('◦');
      if (mark) s += C(x + 13.5, o.top + 41.5 + 16 * k, 2.8, { stroke: INK, w: 1.1 });
      s += T(x + (mark ? 21 : 10), o.top + 45 + 16 * k, mark ? t.slice(1) : t, { size: 10 });
    });
    return s;
  };
  /** 一屏右边的虚线框：这一屏点开能展开什么、不同时候什么样 */
  const more = (o, lines, acc) => {
    const x = COL[1], w = COL[2] + CW - COL[1];
    let s = R(x, o.top, w, o.ch, { rx: 5, stroke: acc ? ACC : MUTE, w: 0.9, dash: '4 3' });
    lines.forEach(([t, kind], k) => {
      if (kind === 'rule') s += L(x, o.top + t, x + w, o.top + t, { stroke: acc ? ACC_L : HAIR, w: 0.8 });
      else s += T(x + 12, o.top + t[0], t[1], { size: kind === 'b' ? 10.5 : 10, bold: kind === 'b', fill: kind === 'm' ? MUTE : INK });
    });
    return s + (acc ? L(COL[0] + CW + 3, mid(o), x - 2, mid(o), { stroke: ACC, w: 1 }).replace('/>', ' marker-end="url(#arrA)"/>') : L(COL[0] + CW + 3, mid(o), x - 2, mid(o), { end: true, w: 1 }));
  };
  const mid = (o) => o.top + o.ch / 2;
  const cap = (x, o, s) => T(x, o.top - 8, s, { size: 9.5, fill: MUTE });
  const next = (x, cy) => L(x + CW + 3, cy, x + CW + 25, cy, { end: true, w: 1 });
  const path = (d, o = {}) => `<path d="${d}" fill="none" stroke="${o.acc ? ACC : INK}" stroke-width="${o.acc ? 1.2 : 1}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''} marker-end="url(#${o.acc ? 'arrA' : 'arr'})"/>`;
  const dashA = (d) => path(d, { acc: true, dash: '4 3' });

  // 主页：打开 App 先到这里
  g += lane(O, '', ['主页'], '打开 App 先到这里');
  g += card(COL[0], O, '', '主页', ['昨晚 · 今晚 · 明早', '点哪一块，哪一块展开']);
  g += more(O, [[[20, '同一页，不同时候的样子'], 'b'], [[38, '夜里（暗屏）· 唤醒进行中 · 第一次打开']], [[56, '昨晚、明早两块 = 第 7 屏、第 4 屏收起来的样子'], 'm']]);
  {
    // 从主页到各屏：左边一根干线往下，分到三路的头一屏；设置从主页角上的记号进
    const tx = 203, hy = mid(O), gy = (O.y + O.h + A.y) / 2, x8 = COL[3] + CW - 14;
    [A, B, D].forEach((o) => (g += path(`M${COL[0]} ${hy}H${tx}V${mid(o)}H${COL[0] - 2}`)));
    g += path(`M${COL[0] + CW - 16} ${O.top + O.ch}V${gy}H${x8}V${A.top - 2}`);
  }

  // 第一路：初始设置
  g += lane(A, '第一路', ['初始设置'], '设一次，之后不变');
  g += cap(COL[0], A, '第一次打开时走一遍');
  g += card(COL[0], A, '1', '连上床', ['床头灯、振动、声音、', '背板和腿板、起夜灯', '各试一次']) + next(COL[0], mid(A));
  g += card(COL[1], A, '2', '下床的一侧', ['左侧或右侧']) + next(COL[1], mid(A));
  {
    // 两张小的床的平面：往左下床、往右下床
    const cy = A.top + 76;
    [[COL[1] + 50, -1], [COL[1] + 104, 1]].forEach(([cx, side]) => {
      g += R(cx - 10, cy - 15, 20, 30, { rx: 2, fill: '#fff', w: 0.9 }) + R(cx - 7, cy - 12, 14, 6, { rx: 1, stroke: MUTE, w: 0.7 });
      g += L(cx + side * 3, cy + 5, cx + side * 26, cy + 5, { end: true, w: 1 });
    });
  }
  g += card(COL[2], A, '3', '床自动做的事', ['睡前：灯变暗、背板放平', '夜里：背板放平、起夜灯', '◦唤醒时期：床体动作', '唤醒时期：到点的保底']);
  g += cap(COL[3], A, '从主页角上的记号进');
  g += card(COL[3], A, '8', '设置', ['第 2、3 屏的各项', '自动做的事全部关掉', '记录，导出或删除']);

  // 第二路：每天睡前的闹钟设置
  g += lane(B, '第二路', ['每天睡前的', '闹钟设置'], '每天都可能改', true);
  g += cap(COL[0], B, '点「今晚」或「明早」那一块');
  g += card(COL[0], B, '4', '明早的计划', ['今晚床头灯几点变暗', '在哪段时间里唤醒', '最晚推迟到几点', '灯光 · 振动 · 声音', '◦床体动作', '明早不叫'], true);
  // 这一屏不做成固定的页面：点开能展开，不同时候样子不同（画在 app-daily）
  g += more(B, [
    [[20, '同一屏，点开能展开'], 'b'],
    [[38, '今晚的时刻 · 时间条（四样各在什么时候动）· 一块']],
    [[56, '改过以后，底下问一次：只改这一次，还是以后都这样']],
    [70, 'rule'],
    [[90, '同一屏，不同时候的样子'], 'b'],
    [[108, '明早不叫 · 没连上床时改了']],
    [[126, '夜里、唤醒进行中打开 App，见到的是主页'], 'm'],
  ], true);
  {
    // 第 3 屏没同意的那一样，第 4 屏的那一块选不了
    const gy = (A.y + A.h + B.y) / 2, x3 = COL[2] + CW / 2, x4 = COL[0] + CW - 16;
    g += path(`M${x3} ${A.top + A.ch}V${gy}H${x4}V${B.top - 2}`, { dash: '3 3' });
    g += T((x3 + x4) / 2, gy - 6, '这里没同意的，那一块选不了', { size: 9.5, fill: MUTE, anchor: 'middle' });
  }

  // 昨晚的记录：一条一条的，点开哪一条，在里面改（画在 app-record）
  g += lane(D, '', ['昨晚的记录'], '用过以后，逐条改');
  g += cap(COL[0], D, '点「昨晚」那一块');
  g += card(COL[0], D, '7', '昨晚的记录', ['床的每次动作和原因', '逐条点开，在里面改', '起床用时']);
  g += more(D, [[[20, '同一屏，点开哪一条，哪一条展开'], 'b'], [[40, '做得多大、多亮、多响：在这一条里改']], [[58, '什么时候做、用不用：指到第 4 屏或者设置']], [[76, '人自己按键做的那几条点不开'], 'm']]);

  // 床：定下的规则都存在床上，记录从床回到 App
  g += R(bedX, A.y, bedW, B.y + B.h - A.y, { rx: 6, fill: '#fff', w: 1 });
  {
    const by = (A.y + B.y + B.h) / 2, bx = bedX + bedW / 2, xr = COL[2] + CW + 3;
    g += T(bx, by - 8, '床', { size: 14, bold: true, anchor: 'middle' });
    g += T(bx, by + 12, '规则存在本地', { size: 9.5, fill: MUTE, anchor: 'middle' }) + T(bx, by + 26, '断网照常', { size: 9.5, fill: MUTE, anchor: 'middle' });
    g += dashA(`M${COL[3] + CW + 3} ${mid(A)}H${bedX - 2}`) + T((COL[3] + CW + bedX) / 2, mid(A) - 7, '规则', { size: 9.5, fill: ACC, anchor: 'middle' });
    g += dashA(`M${xr} ${mid(B)}H${bedX - 2}`) + T((COL[3] + CW / 2), mid(B) - 7, '存到床上', { size: 9.5, fill: ACC, anchor: 'middle' });
    g += dashA(`M${bx - 14} ${B.y + B.h}V${mid(D) - 12}H${xr}`) + T(bx - 20, (B.y + B.h + mid(D)) / 2 - 4, '记录', { size: 9.5, fill: ACC, anchor: 'end' });
    g += dashA(`M${xr} ${mid(D) + 12}H${bx + 14}V${B.y + B.h + 2}`) + T(bx + 20, (B.y + B.h + mid(D)) / 2 + 12, '改过的', { size: 9.5, fill: ACC });
  }

  const ly = H - 26;
  g += L(40, ly - 4, 62, ly - 4, { end: true, w: 1 }) + T(68, ly, '从主页进', { size: 10, fill: MUTE });
  g += R(128, ly - 9, 14, 10, { rx: 2, fill: ACC_L, stroke: ACC, w: 1 }) + T(148, ly, '每天都可能改的那一路', { size: 10, fill: MUTE });
  g += L(276, ly - 4, 308, ly - 4, { stroke: ACC, w: 1.2, dash: '4 3' }) + T(314, ly, '规则与记录在 App 和床之间走', { size: 10, fill: MUTE });
  g += T(W - 40, ly, '分两路、第二路并成一屏、记录里逐条改是作者 12-14 定的。主页怎么排、「选不了」是模型推的', { size: 10, fill: MUTE, anchor: 'end' });
  files.push(['app-routes', { W, H, svg: g + '</svg>' }]);
}

// ───────────────────────── 2. 线框 ─────────────────────────
// 四张：
//   app-wireframes  主页和六屏排一排。主页；第一路 = 初始设置（第 1、2、3、8 屏）；第二路 = 每天睡前的闹钟设置（第 4 屏）；昨晚的记录（第 7 屏）
//   app-home        主页六格：平常的样子，点一块展开成第 7 屏或第 4 屏，夜里、唤醒进行中、第一次打开
//   app-daily       第二路的那一屏七格：点哪里展开什么，加明早不叫、没连上床时改了
//   app-record      昨晚的记录五格：点开哪一条，在里面改
// 作者 2026-12-14 的几轮意见，这里照改：
//   第 3 屏  每一项先说在哪个时期、再说是哪样功能（睡前 / 夜里 / 唤醒时期），不写成情景句
//   第 4 屏  不写死一个起床时间加「提前多久」：一根时间条，用户在上面选一段，在这段时间里唤醒；后面接一段更灰的条，设推迟时间
//   第 5 屏  灯光、振动、声音、床体动作做成四块去选。作者同意把它并进第 4 屏，号空着
//   第 6 屏  和第 4 屏看不出区别。它本来是改过以后的一问，撤掉、号空着，那一问收进第 4 屏
//   「明早不叫」加在第 4 屏；今晚床头灯变暗的时刻也放到第 4 屏（每天可能改，归第二路）
//   屏内做扩展和差分，不做成固定的页面（作者：「把这个每一个屏幕内部是可以进行一些扩展啊，或者是一些差分呢」）
//   昨晚的记录  「这一条一条的，我点开哪一个，然后在里面就有详细的具体怎么改」。原来的「这个不对」（点一下，床替你减半）去掉
//   主页        「是不是应该设计一个主页啊？目前没有主页，就是那个打开 APP 之后见到的一个页面」。模型画成两屏收起来的样子：
//               从上到下昨晚、今晚、明早，点哪一块哪一块展开成整屏。夜里、唤醒进行中打开 App 见到的是主页（原来画在 app-daily 的 4·8、4·9）
// 时间条只换了表示法，时序没有变：这一段的左头 = 起床时间前 lead 分钟（灯开始亮），右头 = 起床时间（到点），灰条的右头 = 最晚再叫一次的时刻。
// 到点的保底放在第 3、8 屏是模型的建议（规划稿第 7 节第 13 条），作者还没定。
{
  const PW = 250, PH = 520, GAP = 34, MX = 44, TOP = 82, HEAD = 50, CAP = 42;
  const GREY = '#b9b3a6';
  const n = (v) => v.toFixed(1);
  let COLS = 6, W = 0, H = 0, g = '';
  /** 开一张新图：一排 cols 只手机，共 rows 排 */
  const sheet = (cols, rows) => {
    COLS = cols;
    W = MX * 2 + PW * cols + GAP * (cols - 1);
    H = TOP + (HEAD + PH + CAP) * rows + 6;
    g = head(W, H);
  };
  /** 第 k 个位置（从左到右、从上到下）的左上角 */
  const at = (k) => [MX + (PW + GAP) * (k % COLS), TOP + HEAD + (HEAD + PH + CAP) * Math.floor(k / COLS)];
  /** 一排上面的名字：从第 k0 个位置到第 k1 个位置 */
  const heading = (k0, k1, tag, name, sub, acc) => {
    const [x0, y] = at(k0), x1 = at(k1)[0] + PW;
    g += L(x0, y - 36, x1, y - 36, { stroke: acc ? ACC : INK, w: 1.2 });
    if (tag) g += T(x0, y - 15, tag, { size: 10.5, fill: MUTE });
    g += T(x0 + (tag ? 44 : 0), y - 15, name, { size: 13, bold: true, fill: acc ? ACC : INK });
    g += T(x1, y - 15, sub, { size: 10, fill: MUTE, anchor: 'end' });
  };
  /** 一只手机的框，返回内容区左上角与宽 */
  const phone = (k, no, name, sub) => {
    const [x, y] = at(k);
    g += R(x, y, PW, PH, { rx: 22, fill: '#fff', stroke: INK, w: 1.1 });
    g += L(x + PW / 2 - 22, y + 12, x + PW / 2 + 22, y + 12, { stroke: INK, w: 2.2 });
    g += T(x, y + PH + 22, no, { size: 11, bold: true, fill: sub ? MUTE : INK }) + T(x + (no ? no.length * 7 + 15 : 0), y + PH + 22, name, { size: 11, bold: !!sub || !no });
    if (sub) g += T(x, y + PH + 37, sub, { size: 9.5, fill: MUTE });
    return { x: x + 18, y: y + 40, w: PW - 36, bottom: y + PH - 22 };
  };
  const title = (f, s, sub) => {
    g += T(f.x, f.y + 6, s, { size: 15, bold: true });
    if (sub) g += T(f.x, f.y + 24, sub, { size: 10, fill: MUTE });
    return f.y + (sub ? 44 : 30);
  };
  const rule = (f, y) => ((g += L(f.x, y, f.x + f.w, y, { stroke: HAIR, w: 0.8 })), y);
  const toggle = (x, y, on) => R(x, y, 30, 16, { rx: 8, fill: on ? ACC : '#fff', stroke: on ? ACC : INK, w: 0.9 }) + C(on ? x + 22 : x + 8, y + 8, 5.5, { fill: '#fff', stroke: on ? ACC : INK, w: 0.9 });
  /** 一行：左边名字，右边值或开关 */
  const row = (f, y, label, o = {}) => {
    g += T(f.x, y + 16, label, { size: 11.5 });
    if (o.sub) g += T(f.x, y + 31, o.sub, { size: 9.5, fill: MUTE });
    if (o.value) g += T(f.x + f.w, y + 16, o.value, { size: 11.5, anchor: 'end', bold: !!o.bold, fill: o.fill ?? INK });
    if (o.toggle !== undefined) g += toggle(f.x + f.w - 30, y + 4, o.toggle);
    const h = o.sub ? 42 : 28;
    rule(f, y + h);
    return y + h + 2;
  };
  const section = (f, y, s) => ((g += T(f.x, y + 14, s, { size: 9.5, fill: MUTE })), y + 22);
  const button = (f, s, o = {}) => {
    const y = f.bottom - 30;
    g += R(f.x, y, f.w, 30, { rx: 15, fill: o.ghost ? '#fff' : INK, stroke: INK, w: 1 });
    g += T(f.x + f.w / 2, y + 19.5, s, { size: 11.5, anchor: 'middle', fill: o.ghost ? INK : '#fff' });
  };
  const seg = (f, y, opts, sel) => {
    const w = f.w / opts.length;
    opts.forEach((s, i) => {
      g += R(f.x + w * i, y, w, 24, { fill: i === sel ? ACC : '#fff', stroke: i === sel ? ACC : INK, w: 0.9 });
      g += T(f.x + w * i + w / 2, y + 16, s, { size: 11, anchor: 'middle', fill: i === sel ? '#fff' : INK });
    });
    return y + 34;
  };
  /** 一个勾选的小片（到点的保底用） */
  const chip = (xr, y, s, on) => {
    const w = s.length * 9.5 + 12;
    return [R(xr - w, y, w, 18, { rx: 9, fill: on ? ACC_L : '#fff', stroke: on ? ACC : INK, w: 0.9 }) + T(xr - w / 2, y + 12.5, s, { size: 9.5, anchor: 'middle' }), xr - w - 4];
  };
  /** 床的平面小图：人往哪一侧下床（side = 1 右，−1 左） */
  const bedPlan = (cx, cy, side, sel) => {
    let s = R(cx - 26, cy - 40, 52, 80, { rx: 3, fill: sel ? ACC_L : '#fff', stroke: sel ? ACC : INK, w: sel ? 1.2 : 0.9 });
    s += R(cx - 20, cy - 34, 40, 14, { rx: 2, stroke: sel ? ACC : MUTE, w: 0.8 });
    const x1 = cx + side * 8, x2 = cx + side * 46;
    s += L(x1, cy + 8, x2, cy + 8, { stroke: sel ? ACC : INK, w: 1.2 }).replace('/>', ` marker-end="url(#${sel ? 'arrA' : 'arr'})"/>`);
    return s;
  };
  /** 四样各一个图标，画在 (cx, cy)，占 s 见方 */
  const icon = (kind, cx, cy, s, col, w = 1.4) => {
    const n = (v) => v.toFixed(1);
    const P = (d) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (kind === 'light') {
      let d = '';
      for (let k = 0; k < 8; k++) {
        const a = (Math.PI / 4) * k, c = Math.cos(a), si = Math.sin(a);
        d += `M${n(cx + c * s * 0.34)} ${n(cy + si * s * 0.34)}L${n(cx + c * s * 0.5)} ${n(cy + si * s * 0.5)}`;
      }
      return C(cx, cy, s * 0.2, { stroke: col, w }) + P(d);
    }
    if (kind === 'vibe') {
      const u = s * 0.25;
      const wave = (dy) => `M${n(cx - s * 0.5)} ${n(cy + dy)}q${n(u / 2)} ${n(-s * 0.26)} ${n(u)} 0t${n(u)} 0t${n(u)} 0t${n(u)} 0`;
      return P(wave(-s * 0.17) + wave(s * 0.17));
    }
    if (kind === 'sound') {
      const x0 = cx - s * 0.46, x1 = cx - s * 0.26, x2 = cx - s * 0.04, ax = cx + s * 0.04, a = Math.PI / 4.2;
      const body = `M${n(x0)} ${n(cy - s * 0.12)}H${n(x1)}L${n(x2)} ${n(cy - s * 0.32)}V${n(cy + s * 0.32)}L${n(x1)} ${n(cy + s * 0.12)}H${n(x0)}Z`;
      const arc = (r) => `M${n(ax + r * Math.cos(a))} ${n(cy - r * Math.sin(a))}A${n(r)} ${n(r)} 0 0 1 ${n(ax + r * Math.cos(a))} ${n(cy + r * Math.sin(a))}`;
      return P(body + arc(s * 0.22) + arc(s * 0.42));
    }
    // 床的侧面：上身抬起，膝拱起，下面是床架
    const pts = [[-0.5, -0.3], [-0.1, 0.08], [0.2, -0.04], [0.52, 0.08]].map(([a, b]) => `${n(cx + a * s)} ${n(cy + b * s)}`);
    return P(`M${pts.join('L')}`) + P(`M${n(cx - s * 0.52)} ${n(cy + s * 0.26)}H${n(cx + s * 0.54)}M${n(cx - s * 0.44)} ${n(cy + s * 0.26)}v${n(s * 0.12)}M${n(cx + s * 0.46)} ${n(cy + s * 0.26)}v${n(s * 0.12)}`);
  };
  /** 四样里的一块。state：'on' 选上 · 'off' 没选 · 'no' 初始设置里没同意、选不了 · 'dim' 明早不叫时的样子（选了什么还留着）。高过 64 的是大块，右上角带勾 */
  const tile = (x, y, w, h, c, state, o = {}) => {
    const on = state === 'on', no = state === 'no', dim = state === 'dim', mid = h > 64;
    const col = on ? ACC : no || dim ? MUTE : INK;
    let s = R(x, y, w, h, { rx: mid ? 8 : 6, fill: on ? ACC_L : dim ? SOFT : '#fff', stroke: dim ? HAIR : col, w: on ? 1.2 : 0.9, dash: no ? '3 3' : undefined });
    s += icon(c.key, x + w / 2, y + h * (mid ? 0.4 : 0.37), mid ? 30 : 20, col, mid ? 1.5 : 1.2);
    s += T(x + w / 2, y + h - (mid ? 13 : 9), c.zh, { size: mid ? 11.5 : 9.5, bold: mid, anchor: 'middle', fill: no || dim ? MUTE : INK });
    if (mid || o.mark) s += check(x + w - (mid ? 14 : 11), y + (mid ? 14 : 11), mid ? 6.5 : 5, on ? ACC : dim ? GREY : null, no);
    return s;
  };
  /** 右上角的勾：fill 给了就是实心带勾，没给是空圈 */
  const check = (mx, my, r, fill, faint) =>
    fill
      ? C(mx, my, r, { fill, stroke: fill }) + `<path d="M${n(mx - r * 0.46)} ${n(my + 0.2)}l${n(r * 0.33)} ${n(r * 0.35)}l${n(r * 0.6)} ${n(-r * 0.7)}" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`
      : C(mx, my, r, { fill: '#fff', stroke: faint ? HAIR : MUTE, w: 0.9 });
  /**
   * 时间条。石板蓝的一段（a…b）= 在这段时间里唤醒，后面接一段更灰的（b…b+lim）= 推迟时间。分钟数以举例的起床时间为 0。
   * 三个圆点是能拖的地方。返回画好的条和分钟数到横坐标的换算。o 里的几种样子：
   *   grip 中间三道竖线，按住能整段挪 · ghost [a, b] 挪之前在哪（虚框）· hollow 明早不叫（只剩虚框）· handles: false 不能拖
   *   now 现在走到哪一分钟（走过的深、没走的浅，加一根竖线）· plan 整段画浅（定下的），实际发生的另画
   */
  const timeBar = (x, y, w, h, a, b, lim, o = {}) => {
    const t0 = o.t0 ?? -60, t1 = o.t1 ?? 40, X = (t) => x + ((t - t0) / (t1 - t0)) * w;
    let s = R(x, y, w, h, { rx: 4, fill: SOFT, stroke: HAIR, w: 0.8 });
    for (let t = Math.ceil(t0 / 10) * 10; t <= t1; t += 10) {
      const major = ((t % 30) + 30) % 30 === 0;
      s += L(X(t), y + h + 2, X(t), y + h + (major ? 8 : 5), { stroke: major ? INK : HAIR, w: 0.8 });
      if (major && o.labels !== false) s += T(X(t), y + h + 20, clock(t), { size: 9.5, fill: MUTE, anchor: t === t0 ? 'start' : 'middle' });
    }
    if (o.ghost) s += R(X(o.ghost[0]), y, X(o.ghost[1]) - X(o.ghost[0]), h, { stroke: MUTE, w: 0.9, dash: '3 3' });
    if (o.hollow) {
      s += R(X(a), y, X(b) - X(a), h, { fill: '#fff', stroke: MUTE, w: 0.9, dash: '3 3' });
      if (lim > 0) s += R(X(b), y, X(b + lim) - X(b), h, { fill: '#fff', stroke: HAIR, w: 0.9, dash: '3 3' });
    } else {
      const soft = o.plan || o.now !== undefined;
      s += R(X(a), y, X(b) - X(a), h, { fill: soft ? ACC_L : ACC, stroke: ACC, w: 0.8 });
      if (o.now !== undefined && o.now > a) s += R(X(a), y, X(Math.min(b, o.now)) - X(a), h, { fill: ACC, stroke: ACC, w: 0.8 });
      if (lim > 0) s += R(X(b), y, X(b + lim) - X(b), h, { fill: o.plan ? SOFT : GREY, stroke: GREY, w: 0.8 });
    }
    if (o.grip) {
      const mx = (X(a) + X(b)) / 2;
      [-4, 0, 4].forEach((d) => (s += L(mx + d, y + h * 0.3, mx + d, y + h * 0.7, { stroke: '#fff', w: 1.3 })));
    }
    if (o.handles !== false) {
      const r = h > 30 ? 7 : 5.5;
      s += C(X(a), y + h / 2, r, { fill: '#fff', stroke: ACC, w: 1.5 }) + C(X(b), y + h / 2, r, { fill: '#fff', stroke: ACC, w: 1.5 });
      s += C(X(b + lim), y + h / 2, r - 1.5, { fill: '#fff', stroke: MUTE, w: 1.3 });
    }
    if (o.now !== undefined) s += L(X(o.now), y - 5, X(o.now), y + h + 5, { stroke: INK, w: 1.4 });
    return { svg: s, X };
  };
  /** 一个圆点上面的左右箭头：这里能拖 */
  const drag = (x, y, acc, half = 10) => `<path d="M${n(x - half)} ${n(y)}H${n(x + half)}" fill="none" stroke="${acc ? ACC : INK}" stroke-width="1.1" marker-start="url(#${acc ? 'arrA' : 'arr'})" marker-end="url(#${acc ? 'arrA' : 'arr'})"/>`;
  /** 手指点或按住的地方：一个虚线圈 */
  const touch = (x, y, r = 13) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="none" stroke="${INK}" stroke-width="1.1" stroke-dasharray="2.5 2.5"/>`;
  /** 一行右头的小尖角：朝下 = 能展开，朝上 = 已展开 */
  const chev = (x, y, open, col = MUTE) => `<path d="M${n(x - 4)} ${n(y + (open ? 2 : -2))}l4 ${open ? -4 : 4}l4 ${open ? 4 : -4}" fill="none" stroke="${col}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>`;
  /** 屏上的小记号：set 设置 · lock 锁 */
  const glyph = (kind, cx, cy, col = INK) => {
    const P = (d) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (kind === 'set') return P(`M${n(cx - 7)} ${n(cy - 3.5)}h14M${n(cx - 7)} ${n(cy + 3.5)}h14`) + C(cx - 2.5, cy - 3.5, 2.4, { fill: '#fff', stroke: col, w: 1.2 }) + C(cx + 3, cy + 3.5, 2.4, { fill: '#fff', stroke: col, w: 1.2 });
    return R(cx - 5.5, cy - 1.5, 11, 8.5, { rx: 1.5, stroke: col, w: 1.2 }) + P(`M${n(cx - 3.2)} ${n(cy - 1.5)}v-2.6a3.2 3.2 0 0 1 6.4 0v2.6`);
  };

  // ── 第二路的那一屏（第 4 屏；第 5 屏并进来）。分成几段画，每一段有收起和展开的样子，总览里的第 4 屏和 app-daily 的十格都用这几段拼 ──
  /** 举例的一天：在 7:00–7:30 之间唤醒，最晚推迟到 7:40；今晚 23:30 床头灯变暗、背板放平 */
  const DAY = { a: -WAKE.lead, b: 0, lim: WAKE.limit, night: 23 * 60 + 30 - WAKE.getUp - 1440 };
  const ALL = CH.map((c) => c.key);
  /** 右上角的圆圈和朝上的尖角：这一屏是主页上的一块展开成的，点它收回主页 */
  const fold = (x, y) => C(x, y, 9, { fill: '#fff', stroke: MUTE, w: 0.9 }) + chev(x, y, true, INK);
  /** 屏头：左边是哪一天，右上角收回主页（lock = 现在改不了，换成一把锁） */
  const dHead = (f, o = {}) => {
    g += T(f.x, f.y + 6, o.title ?? '明早', { size: 15, bold: true }) + T(f.x, f.y + 24, o.sub ?? '沿用 12 月 12 日定的', { size: 10, fill: MUTE });
    g += o.lock ? glyph('lock', f.x + f.w - 7, f.y + 1, MUTE) : fold(f.x + f.w - 9, f.y + 2);
    return f.y + 38;
  };
  /** 「今晚」一行：床头灯变暗、背板放平的时刻。open = 点开以后下面多一根小的时间条，拖那一个点改时刻；from = 改之前在哪 */
  const dNight = (f, y, o = {}) => {
    const t = o.at ?? DAY.night;
    g += T(f.x, y + 16, '今晚', { size: 10, fill: MUTE }) + T(f.x + 28, y + 16, clock(t), { size: 12, bold: true });
    g += T(f.x + 68, y + 16, '床头灯变暗，背板放平', { size: 10.5 }) + chev(f.x + f.w - 5, y + 12, !!o.open);
    let yy = y + 26;
    if (o.open) {
      const t0 = DAY.night - 90, t1 = DAY.night + 90, X = (m) => f.x + ((m - t0) / (t1 - t0)) * f.w, by = yy + 16, bh = 18;
      // 这一刻之前灯亮着（白），之后变暗（灰）
      g += R(f.x, by, X(t) - f.x, bh, { fill: '#fff', stroke: HAIR, w: 0.8 }) + R(X(t), by, f.x + f.w - X(t), bh, { fill: SOFT, stroke: HAIR, w: 0.8 });
      for (let m = t0; m <= t1; m += 30) {
        const major = (m - t0) % 60 === 0;
        g += L(X(m), by + bh + 2, X(m), by + bh + (major ? 7 : 4), { stroke: major ? INK : HAIR, w: 0.8 });
        if (major) g += T(X(m), by + bh + 19, clock(m), { size: 9.5, fill: MUTE, anchor: m === t0 ? 'start' : m === t1 ? 'end' : 'middle' });
      }
      if (o.from !== undefined) {
        g += `<circle cx="${n(X(o.from))}" cy="${n(by + bh / 2)}" r="5.5" fill="#fff" stroke="${MUTE}" stroke-width="1" stroke-dasharray="2 2"/>`;
        g += L(X(o.from), by - 7, X(t) - 2, by - 7, { stroke: ACC, w: 1.2 }).replace('/>', ' marker-end="url(#arrA)"/>');
      }
      g += C(X(t), by + bh / 2, 6.5, { fill: '#fff', stroke: ACC, w: 1.5 });
      yy = by + bh + 28;
    }
    g += L(f.x, yy, f.x + f.w, yy, { stroke: HAIR, w: 0.8 });
    return yy + 2;
  };
  /** 在哪段时间里唤醒：大字，右边是明早叫不叫的开关。skip = 明早不叫 · lock = 现在改不了 · unsaved = 这一项改了还没存到床上 */
  const dWake = (f, y, o = {}) => {
    const a = o.a ?? DAY.a, b = o.b ?? DAY.b;
    g += T(f.x, y + 32, o.big ?? `${clock(a)} – ${clock(b)}`, { size: 26, bold: true, fill: o.skip ? HAIR : INK });
    if (o.skip) g += L(f.x - 2, y + 23, f.x + 136, y + 23, { stroke: MUTE, w: 1.2 });
    g += T(f.x, y + 50, o.note ?? (o.skip ? '明早不叫' : '在这段时间里唤醒'), { size: 10.5, fill: o.skip ? INK : MUTE, bold: !!o.skip });
    if (o.lock) g += glyph('lock', f.x + f.w - 8, y + 22, MUTE);
    else if (o.sw !== false) g += toggle(f.x + f.w - 30, y + 14, !o.skip);
    if (o.unsaved) g += L(f.x, y + 36, f.x + 136, y + 36, { stroke: ACC, w: 1.4, dash: '4 3' });
    return y + 60;
  };
  /** 时间条这一段。inset = 左边让出多宽（给四条细轨前面的小图标）。返回下一段从哪开始、分钟到横坐标的换算、条的左右两头 */
  const dBar = (f, y, o = {}) => {
    const inset = o.inset ?? 0, h = o.h ?? 32;
    const bar = timeBar(f.x + inset, y, f.w - inset, h, o.a ?? DAY.a, o.b ?? DAY.b, o.lim ?? DAY.lim, o);
    g += bar.svg;
    return { y: y + h + (o.labels === false ? 12 : 28), X: bar.X, x0: f.x + inset, x1: f.x + f.w, top: y, h };
  };
  /**
   * 时间条点开以后的四条细轨：四样各在这一段的什么时候动，和时间条共用一根时间轴。
   * 灯从这一段的左头起渐亮，醒后保持亮；振动同一时刻起间隔着弱振动；声音和床体动作等到有动静才来（举例在右头前 4 分钟）；
   * 石板蓝的小块 = 到点还没醒才加上的保底（保底铃声、强振动），推迟结束那一次再来一遍，床体也再动作一次。
   */
  const dTracks = (f, y, bar, o = {}) => {
    const a = o.a ?? DAY.a, b = o.b ?? DAY.b, lim = o.lim ?? DAY.lim, on = o.on ?? ALL, X = bar.X;
    const stir = b + WAKE.stirAt, end = b + lim, th = 12, step = 19, top = y + 14, bot = top + step * 3 + th;
    g += L(X(stir), y + 10, X(stir), bot + 2, { stroke: MUTE, w: 0.8, dash: '2 3' }) + T(X(stir) - 3, y + 8, '有动静', { size: 9, fill: MUTE, anchor: 'end' });
    CH.forEach((c, i) => {
      const ty = top + step * i, sel = on.includes(c.key);
      g += icon(c.key, f.x + 7, ty + th / 2, 13, sel ? INK : HAIR, 1) + L(bar.x0, ty + th, bar.x1, ty + th, { stroke: HAIR, w: 0.6 });
      const floor = (m) => R(X(m), ty, 7, th, { fill: ACC, stroke: ACC });
      if (c.key === 'light' && sel) g += `<path d="M${n(X(a))} ${n(ty + th)}L${n(X(b))} ${n(ty)}H${n(Math.min(bar.x1, X(end) + 16))}V${n(ty + th)}Z" fill="${SOFT}" stroke="${INK}" stroke-width="0.9" stroke-linejoin="round"/>`;
      if (c.key === 'vibe') {
        if (sel) for (let m = a; m < b; m += WAKE.pulseEvery) g += R(X(m), ty + 2, 2.2, th - 2, { fill: INK, stroke: 'none', w: 0 });
        g += floor(b) + floor(end);
      }
      if (c.key === 'sound') g += (sel ? R(X(stir), ty + 1.5, X(b) - X(stir), th - 1.5, { fill: '#fff', stroke: INK, w: 0.9 }) : '') + floor(b) + floor(end);
      if (c.key === 'move' && sel) g += R(X(stir), ty, 4, th, { fill: INK }) + R(X(end), ty, 4, th, { fill: INK });
    });
    if (o.now !== undefined) g += L(X(o.now), top - 4, X(o.now), bot + 2, { stroke: INK, w: 1.4 });
    return bot;
  };
  /** 四块。默认两行两列的大块；strip = 一行小块（别处展开时缩成这样让出地方）。on 选上的 · no 初始设置里没同意的 · dim 明早不叫 · skip 不画的（它正展开着） */
  const dTiles = (f, y, o = {}) => {
    const st = (c) => (o.dim ? 'dim' : (o.no ?? []).includes(c.key) ? 'no' : (o.on ?? ALL).includes(c.key) ? 'on' : 'off');
    const list = CH.filter((c) => !(o.skip ?? []).includes(c.key));
    if (o.strip) {
      const tw = (f.w - 8 * (list.length - 1)) / list.length, th = o.h ?? 54;
      list.forEach((c, i) => (g += tile(f.x + (tw + 8) * i, y, tw, th, c, st(c))));
      return y + th;
    }
    const tw = (f.w - 8) / 2, th = o.h ?? 80;
    list.forEach((c, i) => (g += tile(f.x + (tw + 8) * (i % 2), y + (th + 8) * Math.floor(i / 2), tw, th, c, st(c))));
    return y + th * 2 + 8;
  };
  /** 屏底的一句状态 */
  const dFoot = (f, s) => (g += T(f.x + f.w / 2, f.bottom - 4, s, { size: 10, fill: MUTE, anchor: 'middle' }));
  /** 屏底浮起来的一块（改过以后的一问、没连上床、唤醒进行中的说明） */
  const dPanel = (f, h) => {
    const y = f.bottom + 6 - h;
    g += R(f.x - 8, y, f.w + 16, h, { rx: 10, fill: SOFT, stroke: HAIR, w: 0.8 });
    return y;
  };
  /** 平常的样子：睡前打开看到的。总览里的第 4 屏和 app-daily 的第一格是同一个 */
  const dailyBase = (f) => {
    let y = dNight(f, dHead(f));
    y = dBar(f, dWake(f, y) + 4, { grip: true }).y;
    y = dTiles(f, y + 4);
    g += T(f.x, y + 22, `到 ${clock(DAY.b)} 还没醒：保底铃声，强振动`, { size: 10, fill: MUTE });
    dFoot(f, '已存到床上');
  };

  // ── 昨晚的记录（第 7 屏）。一条一条的，点开哪一条，哪一条就地展开，里面是具体怎么改 ──
  /**
   * 举例的一晚，和站上 APP_COPY 的记录是同一晚。open = 这一条能点开，里面是哪一种：
   *   'here' 要改的东西就在这一条里（做得多大、多亮、多响）· 'there' 要改的东西在别的屏，这一条只写现在是什么、指过去
   * 没有 open 的点不开：人自己按键做的，和床的判断（已睡着、已离开床；判断不对时怎么办没有定）
   */
  const LOG = [
    { t: '22:40', a: '背板抬起', why: '按键调整' },
    { t: '23:28', a: '灯变暗，背板放平', why: '按键，准备入睡' },
    { t: '23:51', a: '灯熄灭', why: '已睡着' },
    { t: '03:12', a: '起夜灯亮起', why: '离开床', open: 'here', id: 'night' },
    { t: clock(-WAKE.lead), a: '灯开始变亮，弱振动', why: '唤醒的时间段开始', open: 'here', id: 'pre' },
    { t: clock(WAKE.stirAt), a: '旋律，床体动作一次', why: '检测到体动', open: 'here', id: 'stir' },
    { t: clock(WAKE.keyAt), a: '声音和振动停止', why: '按下「推迟」键' },
    { t: clock(END), a: '声音，强振动，床体再动作', why: '推迟结束', open: 'there', id: 'again' },
    { t: clock(WAKE.leaveAt), a: '唤醒停止', why: '已离开床' },
  ];
  const NIGHT_SPAN = '12 月 13 日夜里到 14 日早上';
  const USED = WAKE.leaveAt - WAKE.stirAt, EV = [WAKE.stirAt, WAKE.keyAt, END, WAKE.leaveAt];
  /** 叠在时间条上的一条黑线：实际发生的（有动静、按推迟、再叫、离开床） */
  const actual = (X, my, r = 3.2) => {
    let s = L(X(EV[0]), my, X(EV[3]), my, { w: 2 });
    EV.forEach((m, i) => (s += C(X(m), my, r, { fill: i === 3 ? '#fff' : INK, w: 1.4 })));
    return s;
  };
  /** 屏头下面：起床用时的大字，和明早的计划同一根时间条（定下的画浅，黑线是实际发生的） */
  const rTop = (f, y) => {
    g += T(f.x, y + 30, `${USED} 分钟`, { size: 26, bold: true }) + T(f.x, y + 48, '从声音开始到离开床', { size: 10.5, fill: MUTE });
    g += T(f.x + f.w, y + 20, '近两周平均 21 分钟', { size: 9.5, fill: MUTE, anchor: 'end' }) + T(f.x + f.w + 4, y + 33, '（举例）', { size: 9.5, fill: MUTE, anchor: 'end' });
    const bar = dBar(f, y + 60, { plan: true, handles: false, labels: false, h: 20 });
    g += actual(bar.X, bar.top + 10);
    g += T(bar.X(EV[0]) + 3, bar.top + 40, clock(EV[0]), { size: 9.5, anchor: 'end' }) + T(bar.X(EV[3]) - 3, bar.top + 40, clock(EV[3]), { size: 9.5 });
    g += L(f.x, bar.top + 49.5, f.x + f.w, bar.top + 49.5, { stroke: HAIR, w: 0.6 });
    return bar.top + 50;
  };
  /** 记录里的一条。full: false = 缩成一行（别的条目点开时）。右头有尖角的能点开。mark = 这一条被改过，下面多一行，能改回 */
  const rRow = (f, y, e, o = {}) => {
    const full = o.full !== false;
    g += T(f.x, y + 12, e.t, { size: 9.5, fill: MUTE }) + T(f.x + 40, y + 12, e.a, { size: full ? 10.5 : 10 });
    if (e.open) g += chev(f.x + f.w - 5, y + 9, false);
    let h = 18;
    if (full) {
      g += T(f.x + 40, y + 25, e.why, { size: 9.5, fill: MUTE });
      h = 30;
      if (o.mark) {
        g += T(f.x + 40, y + 39, o.mark, { size: 9.5, bold: true, fill: ACC }) + T(f.x + f.w, y + 39, '改回', { size: 9.5, bold: true, fill: ACC, anchor: 'end' });
        h = 45;
      }
    }
    g += L(f.x, y + h - 0.5, f.x + f.w, y + h - 0.5, { stroke: HAIR, w: 0.6 });
    return y + h;
  };
  /** 点开的一条：底和头两行（做了什么、为什么）。返回里面第一行从哪开始 */
  const rOpened = (f, y, h, e, why) => {
    g += R(f.x - 6, y, f.w + 12, h, { rx: 6, fill: ACC_L, stroke: ACC, w: 1.1 });
    g += T(f.x, y + 16, e.t, { size: 9.5, fill: MUTE }) + T(f.x + 40, y + 16, e.a, { size: 11, bold: true }) + chev(f.x + f.w - 5, y + 13, true, ACC);
    g += T(f.x + 40, y + 30, why, { size: 9.5, fill: MUTE });
    g += L(f.x, y + 39, f.x + f.w, y + 39, { stroke: ACC, w: 0.5 });
    return y + 39;
  };
  /** 一行能改的：左边名字，右边三档里选一档 */
  const rLevel = (f, y, label, opts, sel) => {
    const x = f.x + f.w - 114, sw = 114 / opts.length;
    g += T(f.x, y + 13, label, { size: 10.5 });
    opts.forEach((t, i) => {
      g += R(x + sw * i, y, sw, 18, { fill: i === sel ? ACC : '#fff', stroke: i === sel ? ACC : INK, w: 0.8 });
      g += T(x + sw * i + sw / 2, y + 12.8, t, { size: 9.5, anchor: 'middle', fill: i === sel ? '#fff' : INK });
    });
    return y + 24;
  };
  /** 一行指到别处的：左边名字和现在的值，右边去哪一屏改 */
  const rLink = (f, y, label, now, to) => {
    g += T(f.x, y + 13, label, { size: 10.5 }) + T(f.x, y + 27, now, { size: 9.5, fill: MUTE });
    if (to) g += T(f.x + f.w, y + 13, `${to} ›`, { size: 10, bold: true, fill: ACC, anchor: 'end' });
    return y + 36;
  };
  /** 点开以后里面是什么。三档的分法和音量、亮度两样是模型举的例子；床体动作三步的角度取 backrest.ts 的 GETUP */
  const OPEN = {
    // 有动静时的那一条：床体动作三步各自三档（原来「这个不对」的减半、停用，摆出来让人自己选），旋律的音量三档
    stir: (f, y, e, o = {}) => {
      const h = 218;
      let yy = rOpened(f, y, h, e, '因为检测到体动');
      g += icon('move', f.x + 9, yy + 15, 16, INK, 1.1) + T(f.x + 24, yy + 19, '床体动作', { size: 10.5, bold: true });
      g += R(f.x + f.w - 48, yy + 7, 48, 17, { rx: 8.5, fill: '#fff', stroke: INK, w: 0.8 }) + T(f.x + f.w - 24, yy + 19, '试一次', { size: 9.5, anchor: 'middle' });
      yy += 30;
      [[`抬腿 ${GETUP.knee}°`, 2], [`抬上身 ${GETUP.back}°`, 2], [`向右侧翻 ${GETUP.tip}°`, 1]].forEach(([label, sel]) => (yy = rLevel(f, yy, label, ['不做', '一半', '照常'], sel)));
      if (o.touch) g += touch(f.x + f.w - 57, yy - 15, 13);
      g += L(f.x, yy + 3, f.x + f.w, yy + 3, { stroke: ACC, w: 0.5 });
      g += icon('sound', f.x + 9, yy + 18, 15, INK, 1.1) + T(f.x + 24, yy + 22, '声音', { size: 10.5, bold: true });
      rLevel(f, yy + 32, '旋律的音量', ['小', '中', '大'], 1);
      g += T(f.x, y + h - 9, '改过以后，从明早起照新的做', { size: 9.5, fill: MUTE });
      return y + h;
    },
    // 起夜灯那一条：亮度在这一条里改，要不要它在设置里
    night: (f, y, e) => {
      const h = 118;
      let yy = rOpened(f, y, h, e, '离开床时亮起，回到床上后熄灭');
      yy = rLevel(f, yy + 8, '亮度', ['暗', '中', '亮'], 1);
      g += L(f.x, yy + 3, f.x + f.w, yy + 3, { stroke: ACC, w: 0.5 });
      rLink(f, yy + 8, '要不要起夜灯', '现在开着', '设置');
      return y + h;
    },
    // 推迟结束的那一条：要改的东西都在别的屏，这里只写现在是什么，指过去
    again: (f, y, e) => {
      const h = 156;
      let yy = rOpened(f, y, h, e, `因为推迟的 ${WAKE.limit} 分钟用完了`);
      yy = rLink(f, yy + 6, '推迟多久', `现在 ${WAKE.limit} 分钟`, '明早的计划');
      yy = rLink(f, yy, '到点还没醒时用什么', '现在是保底铃声和强振动', '设置');
      rLink(f, yy, '床体再动作', `做法同 ${clock(WAKE.stirAt)} 那一条，在那一条里改`);
      return y + h;
    },
  };
  /** 第 7 屏平常的样子。mark = 有一条被改过，那一条下面写改成了什么；foot = 屏底的一句状态 */
  const recordBase = (f, o = {}) => {
    let y = rTop(f, dHead(f, { title: '昨晚', sub: NIGHT_SPAN }));
    LOG.forEach((e) => (y = rRow(f, y, e, { mark: e.id === 'stir' ? o.mark : undefined })));
    if (o.foot) dFoot(f, o.foot);
  };
  /** 第 7 屏点开一条：这一条展开，别的条目缩成一行，起床用时和时间条让出地方 */
  const recordOpen = (f, id, o) => {
    let y = dHead(f, { title: '昨晚', sub: NIGHT_SPAN }) + 2;
    LOG.forEach((e) => (y = e.id === id ? OPEN[id](f, y + 3, e, o) + 4 : rRow(f, y, e, { full: false })));
  };

  // ── 主页：打开 App 先到这里。从上到下是时间的先后：昨晚、今晚、明早。
  //    昨晚那一块 = 第 7 屏收起来的样子，今晚和明早那一块 = 第 4 屏收起来的样子；点哪一块，哪一块展开成整屏 ──
  /** 一张小的床的侧面：写连没连上床的地方用 */
  const bedMark = (x, y, col = INK) => R(x, y - 5, 22, 9, { rx: 2, fill: '#fff', stroke: col, w: 1 }) + L(x + 3, y + 4, x + 3, y + 8, { stroke: col, w: 1 }) + L(x + 19, y + 4, x + 19, y + 8, { stroke: col, w: 1 });
  const homeBase = (f) => {
    const bx = f.x - 6, bw = f.w + 12, x = f.x + 2, w = f.w - 4;
    g += bedMark(f.x, f.y + 2) + T(f.x + 29, f.y + 6, '已连上床', { size: 10, fill: MUTE }) + glyph('set', f.x + f.w - 8, f.y + 2);
    // 昨晚。石板蓝的小点 = 有一晚新的记录还没看
    let y = f.y + 22;
    g += R(bx, y, bw, 128, { rx: 10, fill: '#fff', stroke: INK, w: 0.9 });
    g += T(x, y + 19, '昨晚', { size: 10.5, fill: MUTE }) + C(x + 29, y + 15, 3, { fill: ACC, stroke: ACC }) + chev(f.x + f.w - 4, y + 14, false);
    g += T(x, y + 50, `${USED} 分钟`, { size: 22, bold: true }) + T(x, y + 67, '从声音开始到离开床', { size: 10, fill: MUTE });
    const b1 = timeBar(x, y + 80, w, 12, DAY.a, DAY.b, DAY.lim, { plan: true, handles: false, labels: false });
    g += b1.svg + actual(b1.X, y + 86, 2.6);
    g += T(x, y + 116, `${LOG.length} 条记录`, { size: 10, fill: MUTE });
    // 今晚和明早。明早叫不叫的开关在这里就能点，别的点开再改
    y += 138;
    g += R(bx, y, bw, 238, { rx: 10, fill: '#fff', stroke: INK, w: 0.9 });
    g += T(x, y + 19, '今晚', { size: 10.5, fill: MUTE }) + T(x + 30, y + 19, clock(DAY.night), { size: 12, bold: true }) + T(x + 68, y + 19, '床头灯变暗，背板放平', { size: 10 }) + chev(f.x + f.w - 4, y + 15, false);
    g += L(bx, y + 30, bx + bw, y + 30, { stroke: HAIR, w: 0.8 });
    g += T(x, y + 49, '明早', { size: 10.5, fill: MUTE });
    g += T(x, y + 79, `${clock(DAY.a)} – ${clock(DAY.b)}`, { size: 24, bold: true }) + toggle(f.x + f.w - 32, y + 62, true);
    g += T(x, y + 96, '在这段时间里唤醒', { size: 10, fill: MUTE });
    g += timeBar(x, y + 108, w, 14, DAY.a, DAY.b, DAY.lim, { handles: false }).svg;
    const tw = (w - 18) / 4;
    CH.forEach((c, i) => (g += tile(x + (tw + 6) * i, y + 154, tw, 50, c, 'on')));
    g += T(x, y + 224, `到 ${clock(DAY.b)} 还没醒：保底铃声，强振动`, { size: 9.5, fill: MUTE });
    dFoot(f, '规则存在床上，断网照常');
  };
  /** 夜里打开：床判定入睡以后改不了，屏幕是暗的（k = 画在第几个位置） */
  const homeNight = (k, no, name, sub) => {
    const [x, y] = at(k), cx = x + PW / 2, LT = '#ece8de', DK = '#8f897c';
    g += R(x, y, PW, PH, { rx: 22, fill: '#24221e', stroke: INK, w: 1.1 }) + L(cx - 22, y + 12, cx + 22, y + 12, { stroke: '#5a554c', w: 2.2 });
    g += T(x, y + PH + 22, no, { size: 11, bold: true, fill: MUTE }) + T(x + 36, y + PH + 22, name, { size: 11, bold: true });
    g += T(x, y + PH + 37, sub, { size: 9.5, fill: MUTE });
    g += T(cx, y + 196, `${clock(DAY.a)} – ${clock(DAY.b)}`, { size: 30, bold: true, fill: LT, anchor: 'middle' });
    g += T(cx, y + 218, '明早在这段时间里唤醒', { size: 10.5, fill: DK, anchor: 'middle' });
    const bx = x + 34, bw = PW - 68, X = (t) => bx + ((t + 60) / 100) * bw;
    g += R(bx, y + 244, bw, 6, { rx: 3, fill: '#3b3832', stroke: 'none', w: 0 }) + R(X(DAY.a), y + 244, X(DAY.b) - X(DAY.a), 6, { fill: ACC_L, stroke: 'none', w: 0 });
    g += R(X(DAY.b), y + 244, X(DAY.b + DAY.lim) - X(DAY.b), 6, { fill: '#77726a', stroke: 'none', w: 0 });
    CH.forEach((c, i) => (g += icon(c.key, cx - 63 + 42 * i, y + 290, 20, LT, 1.2)));
    g += glyph('lock', cx - 52, y + PH - 66, DK) + T(cx - 38, y + PH - 61, '已睡下，现在改不了', { size: 10.5, fill: DK });
  };
  /** 唤醒进行中打开：明早那一块自己展开，时间条和四条细轨上多一根「现在」的竖线。这里停不了，也改不了 */
  const homeWaking = (f) => {
    const now = -1;
    let y = dWake(f, dHead(f, { title: '今早', sub: `现在 ${clock(now)}，正在唤醒`, lock: true }) + 4, { sw: false });
    const bar = dBar(f, y + 6, { inset: 18, h: 26, now, handles: false });
    g += T(bar.X(now), bar.top - 9, '现在', { size: 9, bold: true, anchor: 'middle' });
    y = dTracks(f, bar.y + 2, bar, { now });
    dTiles(f, y + 16, { strip: true });
    const py = dPanel(f, 72);
    g += C(f.x + 9, py + 25, 8, { fill: '#fff', w: 1.1 }) + C(f.x + 9, py + 25, 3, { fill: INK });
    g += T(f.x + 26, py + 22, '推迟，或者让背板停下', { size: 10.5, bold: true }) + T(f.x + 26, py + 37, '按床边的键', { size: 10.5 });
    g += T(f.x, py + 58, '手机上停不了唤醒，离开床才结束', { size: 9.5, fill: MUTE });
  };

  // ════════ app-wireframes：主页和六屏排一排 ════════
  sheet(7, 1);
  g += T(MX, 34, 'App 的线框：主页和六屏', { size: 14, bold: true });
  g += T(MX, 52, '第 5 屏并进第 4 屏，第 6 屏撤掉，两个号空着，其余屏号没有变。主页、第 4 屏、第 7 屏点开能展开什么、在不同时候是什么样子，另画在 app-home、app-daily、app-record。第一路是一次性的设置，每屏只画一格（作者 12-14）', { size: 10, fill: MUTE });
  g += T(MX, 67, `时刻为举例：在 ${clock(DAY.a)}–${clock(DAY.b)} 之间唤醒，最晚推迟到 ${clock(DAY.b + DAY.lim)}。到点的保底放在第 3、8 屏是模型的建议，作者还没定。线框由模型画，界面稿由作者出`, { size: 10, fill: MUTE });
  heading(0, 0, '', '主页', '打开 App 先到这里');
  heading(1, 4, '第一路', '初始设置', '设一次，之后不变。想改的时候从主页角上的记号进「设置」（第 8 屏）');
  heading(5, 5, '第二路', '每天睡前的闹钟设置', '一屏', true);
  heading(6, 6, '', '昨晚的记录', '逐条点开改');

  // 主页
  homeBase(phone(0, '', '主页'));

  // 1 初始设置：连上床，各试一次
  {
    const f = phone(1, '1', '初始设置：连上床');
    let y = title(f, '连上床', '每样试一次，你在旁边时才动');
    y = row(f, y, '床头灯', { value: '试过了', fill: MUTE });
    y = row(f, y, '振动', { value: '试过了', fill: MUTE });
    y = row(f, y, '声音', { value: '试过了', fill: MUTE });
    y = row(f, y, '背板和腿板', { value: '试一下', bold: true, fill: ACC, sub: '腿、上身、侧翻各动一次，随时能停' });
    y = row(f, y, '起夜灯', { value: '还没试', fill: MUTE });
    g += T(f.x, y + 22, '规则存在床上。以后断网，床照常工作。', { size: 9.5, fill: MUTE });
    button(f, '下一步');
  }
  // 2 初始设置：下床在哪一侧
  {
    const f = phone(2, '2', '初始设置：下床的一侧');
    const y = title(f, '你从哪一侧下床', '唤醒时期的床体动作往这一侧翻');
    const cy = y + 54;
    g += bedPlan(f.x + f.w * 0.25, cy, -1, false) + bedPlan(f.x + f.w * 0.75, cy, 1, true);
    g += T(f.x + f.w * 0.25, cy + 60, '左侧', { size: 11, anchor: 'middle' }) + T(f.x + f.w * 0.75, cy + 60, '右侧', { size: 11, anchor: 'middle', bold: true, fill: ACC });
    rule(f, cy + 76);
    button(f, '下一步');
  }
  // 3 初始设置：床自动做的事。按时期分三组，从上到下就是一晚的先后；每一项的名字是功能，小字是它做什么
  {
    const f = phone(3, '3', '初始设置：床自动做的事');
    let y = title(f, '床自动做的事', '分三个时期。逐项点，点了才算同意');
    const lx = f.x + 3, gx = f.x + 14, gw = f.w - 14 + 6;
    const y0 = y + 6;
    /** 一个时期：左边时间线上的一个点，右边一组 */
    const group = (yy, name, hint, items) => {
      const h = 26 + items.length * 40 + 2;
      g += C(lx, yy + 13, 3.5, { fill: INK });
      g += R(gx, yy, gw, h, { rx: 6, fill: '#fff', stroke: INK, w: 0.8 });
      g += T(gx + 8, yy + 17, name, { size: 11.5, bold: true }) + T(gx + gw - 8, yy + 17, hint, { size: 9.5, fill: MUTE, anchor: 'end' });
      items.forEach(([label, sub, ctl], i) => {
        const iy = yy + 26 + 40 * i;
        g += L(gx, iy, gx + gw, iy, { stroke: HAIR, w: 0.7 });
        g += T(gx + 8, iy + 17, label, { size: 11.5 }) + T(gx + 8, iy + 31, sub, { size: 9.5, fill: MUTE });
        if (ctl === true || ctl === false) g += toggle(gx + gw - 38, iy + 12, ctl);
        else {
          let xr = gx + gw - 8;
          ctl.slice().reverse().forEach((s) => {
            const [svg, nx] = chip(xr, iy + 11, s, true);
            g += svg;
            xr = nx;
          });
        }
      });
      return yy + h + 10;
    };
    y = group(y, '睡前', '时刻每天另定', [['床头灯变暗，背板放平', '提醒该睡了。可按撤销键退回', true]]);
    y = group(y, '夜里', '入睡以后', [
      ['睡着后放平背板', '还半躺着就睡着时，慢慢放平', true],
      ['起夜灯', '下床时床下亮起，回床熄灭', true],
    ]);
    const yMove = y + 26 + 20;
    y = group(y, '唤醒时期', '时间段每天另定', [
      ['床体动作', '抬腿、抬上身、向下床一侧翻', false],
      ['到点还没醒', '至少留一样', ['保底铃声', '强振动']],
    ]);
    g += touch(gx + gw - 23, yMove, 14); // 逐项点了才算同意：这一项正要点
    g += L(lx, y0 + 7, lx, y - 10 - 20, { stroke: INK, w: 0.9 }).replace('/>', ' marker-end="url(#arr)"/>');
    button(f, '完成');
  }
  // 4 明早的计划：第二路只有这一屏（第 5 屏并进来）。它点开能展开什么、在不同时候的样子，画在 app-daily
  dailyBase(phone(5, '4', '明早的计划'));
  // 7 昨晚的记录：一条一条的，右头有尖角的能点开。点开以后里面是什么，画在 app-record
  recordBase(phone(6, '7', '昨晚的记录'));
  // 8 设置：和第 3 屏同一种分法（睡前 / 夜里 / 唤醒时期）
  {
    const f = phone(4, '8', '设置');
    let y = title(f, '设置');
    y = section(f, y - 8, '睡前');
    y = row(f, y, '床头灯变暗，背板放平', { toggle: true, sub: '时刻在「明早的计划」里定' });
    y = section(f, y + 2, '夜里');
    y = row(f, y, '睡着后放平背板', { toggle: true });
    y = row(f, y, '起夜灯', { toggle: true });
    y = section(f, y + 2, '唤醒时期');
    y = row(f, y, '下床的一侧', { value: '右侧' });
    y = row(f, y, '床体动作', { toggle: true });
    y = row(f, y, '到点还没醒', { value: '保底铃声，强振动  ›' });
    y = section(f, y + 2, '整张床');
    y = row(f, y, '自动做的事全部关掉', { toggle: false, sub: '床变回一张普通的床，记录照常' });
    y = row(f, y, '记录', { toggle: true });
    y = row(f, y, '导出或删除记录', { value: '›' });
    g += T(f.x + f.w / 2, f.bottom - 4, '规则存在床上，断网照常', { size: 10, fill: MUTE, anchor: 'middle' });
  }
  g += touch(W - MX - 110, 30, 8) + T(W - MX - 96, 34, '手指正要点的地方', { size: 10, fill: MUTE });
  files.push(['app-wireframes', { W, H, svg: g + '</svg>' }]);

  // ════════ app-home：主页，六格 ════════
  // 前三格（扩展）：主页是两屏收起来的样子，点哪一块，哪一块展开成整屏。
  // 后三格（差分）：打开 App 时是什么时候，主页就是哪一种样子。夜里、唤醒进行中原来画在第 4 屏（4·8、4·9），有了主页以后挪到这里。
  // 主页放什么、怎么排、分哪几种时候，都是模型画的一版；夜里改不了、唤醒进行中停不了是模型按 v1.2 推的（规划稿第 7 节第 9、16 条）。
  sheet(6, 1);
  g += T(MX, 34, '主页：打开 App 先到这里', { size: 14, bold: true });
  g += T(MX, 52, '作者 12-14：「是不是应该设计一个主页」。模型画的一版：从上到下是时间的先后，昨晚、今晚、明早。主页不另设菜单，两块就是第 7 屏和第 4 屏收起来的样子', { size: 10, fill: MUTE });
  g += T(MX, 67, '时刻为举例。放什么、怎么排、分哪几种时候，是模型画的一版，作者 12-14 看过。格号主·1 到主·6 只为方便指给对方看', { size: 10, fill: MUTE });
  g += touch(W - MX - 110, 30, 8) + T(W - MX - 96, 34, '手指点的地方', { size: 10, fill: MUTE });
  heading(0, 2, '扩展', '点哪一块，哪一块展开成整屏', '右上角的尖角收回主页', true);
  heading(3, 5, '差分', '主页在不同时候的样子', '打开 App 时是什么时候，看到的就是哪一种');
  // 主·1 平常的样子
  homeBase(phone(0, '主·1', '平常的样子', '「昨晚」旁边的点 = 有新的记录。明早叫不叫在这里就能关'));
  // 主·2 点「昨晚」那一块：长大成整屏，就是第 7 屏
  {
    const f = phone(1, '主·2', '点「昨晚」那一块', '这一块长大成整屏，就是第 7 屏。点右上角收回主页');
    recordBase(f);
    g += touch(f.x + f.w - 9, f.y + 2, 14);
  }
  // 主·3 点「今晚」或「明早」：长大成整屏，就是第 4 屏
  {
    const f = phone(2, '主·3', '点「今晚」或「明早」', '这一块长大成整屏，就是第 4 屏。点右上角收回主页');
    dailyBase(f);
    g += touch(f.x + f.w - 9, f.y + 2, 14);
  }
  // 主·4 夜里打开
  homeNight(3, '主·4', '夜里打开', '床判定入睡以后改不了，屏幕是暗的。离开床以后再改');
  // 主·5 唤醒进行中打开
  homeWaking(phone(4, '主·5', '唤醒进行中打开', '明早那一块自己展开，看得到做到哪了。停不了，也改不了'));
  // 主·6 第一次打开：还没连过床。只有一块「连上床」，走完初始设置以后别的两块才有内容
  {
    const f = phone(5, '主·6', '第一次打开', '还没连过床。连上以后走一遍初始设置（第 1、2、3 屏）');
    const bx = f.x - 6, bw = f.w + 12, x = f.x + 2;
    g += bedMark(f.x, f.y + 2, MUTE) + T(f.x + 29, f.y + 6, '还没有连上床', { size: 10, fill: MUTE });
    let y = f.y + 22;
    g += R(bx, y, bw, 176, { rx: 10, fill: ACC_L, stroke: ACC, w: 1.2 });
    // 手机 - - - 床
    g += R(x + 2, y + 16, 11, 18, { rx: 2.5, fill: '#fff', w: 1 }) + L(x + 19, y + 25, x + 53, y + 25, { stroke: INK, w: 1, dash: '3 3' }) + bedMark(x + 59, y + 25);
    g += T(x, y + 62, '连上床', { size: 15, bold: true }) + T(x, y + 80, '连上以后定三件事，定一次', { size: 10 });
    ['每样试一次', '从哪一侧下床', '床自动做哪些事'].forEach((t, i) => {
      g += T(x, y + 104 + 18 * i, `${i + 1}`, { size: 10.5, bold: true }) + T(x + 16, y + 104 + 18 * i, t, { size: 10.5 });
    });
    g += R(f.x + f.w - 62, y + 138, 60, 24, { rx: 12, fill: INK, stroke: INK }) + T(f.x + f.w - 32, y + 154, '开始', { size: 11, anchor: 'middle', fill: '#fff' });
    y += 186;
    g += R(bx, y, bw, 64, { rx: 10, stroke: HAIR, w: 0.9, dash: '4 3' }) + T(x, y + 19, '昨晚', { size: 10.5, fill: MUTE }) + T(x, y + 44, '睡过一晚以后才有', { size: 10, fill: MUTE });
    y += 74;
    g += R(bx, y, bw, 82, { rx: 10, stroke: HAIR, w: 0.9, dash: '4 3' }) + T(x, y + 19, '今晚 · 明早', { size: 10.5, fill: MUTE });
    g += T(x, y + 44, '初始设置走完以后，', { size: 10, fill: MUTE }) + T(x, y + 59, '在这里定第一个闹钟', { size: 10, fill: MUTE });
  }
  files.push(['app-home', { W, H, svg: g + '</svg>' }]);

  // ════════ app-daily：第二路的那一屏，七格 ════════
  // 前五格（扩展）：同一屏，点哪里展开什么。展开的地方变大，别的地方缩小让位。
  // 后两格（差分）：同一屏的另两种样子，明早不叫、没连上床时改了。
  // 原来的 4·8 夜里、4·9 唤醒进行中挪到主页（app-home 的主·4、主·5），4·10 离开床以后并进第 7 屏（app-record），三个格号空着。
  sheet(7, 1);
  g += T(MX, 34, '第二路只有一屏：明早的计划（第 4 屏）', { size: 14, bold: true });
  g += T(MX, 52, '作者 12-14：第 4、5 屏并成一屏，加「明早不叫」，今晚的时刻放到这一屏。屏内做扩展和差分，不做成固定的页面。这一屏是主页上「今晚」「明早」那一块展开成的，右上角收回主页', { size: 10, fill: MUTE });
  g += T(MX, 67, '时刻为举例。点哪里、怎么展开，是模型画的一版。有了主页以后，原来的 4·8 夜里、4·9 唤醒进行中挪到主页，4·10 离开床以后并进第 7 屏，三个格号空着', { size: 10, fill: MUTE });
  g += touch(W - MX - 110, 30, 8) + T(W - MX - 96, 34, '手指点或按住的地方', { size: 10, fill: MUTE });
  heading(0, 4, '扩展', '同一屏，点哪里展开什么', '展开的地方变大，别的地方缩小让位', true);
  heading(5, 6, '差分', '同一屏的另两种样子', '');

  // 4·1 平常的样子
  dailyBase(phone(0, '4·1', '平常的样子', '在主页上点「今晚」或「明早」到这里。不改就不用点'));
  // 4·2 拖时间条：整段挪（时间轴跟着走），两头改长短，灰条的头改推迟时间
  {
    const f = phone(1, '4·2', '拖时间条', '拖中间整段挪，拖两头改长短，拖灰条的头改推迟时间');
    const a = DAY.a + 30, b = DAY.b + 30;
    let y = dWake(f, dNight(f, dHead(f)), { a, b });
    const bar = dBar(f, y + 30, { a, b, t0: -30, t1: 70, ghost: [DAY.a, DAY.b], grip: true });
    const m0 = bar.X((DAY.a + DAY.b) / 2), m1 = bar.X((a + b) / 2);
    g += L(m0, bar.top - 21, m1 - 2, bar.top - 21, { stroke: ACC, w: 1.3 }).replace('/>', ' marker-end="url(#arrA)"/>');
    g += drag(bar.X(a), bar.top - 8, true, 7) + drag(bar.X(b), bar.top - 8, true, 7) + drag(bar.X(b + DAY.lim), bar.top - 8, false, 7);
    g += touch(m1, bar.top + bar.h / 2);
    y = dTiles(f, bar.y + 4);
    g += T(f.x, y + 22, `到 ${clock(b)} 还没醒：保底铃声，强振动`, { size: 10, fill: MUTE });
  }
  // 4·3 点一下时间条：展开四条细轨。四块缩成一行
  {
    const f = phone(2, '4·3', '点一下时间条', '展开四条细轨：四样各在这一段的什么时候动');
    let y = dWake(f, dNight(f, dHead(f)));
    const bar = dBar(f, y + 4, { inset: 18, h: 26 });
    g += touch(bar.X(27), bar.top + bar.h / 2, 11);
    y = dTracks(f, bar.y + 2, bar);
    g += R(bar.x0, y + 10, 7, 8, { fill: ACC, stroke: ACC }) + T(bar.x0 + 12, y + 18, '到点还没醒才加上', { size: 9.5, fill: MUTE });
    g += L(f.x, y + 28, f.x + f.w, y + 28, { stroke: HAIR, w: 0.8 });
    y = dTiles(f, y + 36, { strip: true });
    g += T(f.x, y + 22, '这样组合没有做过叫醒的试验', { size: 10, fill: MUTE }) + chev(f.x + f.w - 5, y + 18, false);
    dFoot(f, '已存到床上');
  }
  // 4·4 按住一块：这一块展开，别的三块缩成一行。里面是它做什么、什么时候动、试一次，和在昨晚的记录里改过它什么
  {
    const f = phone(3, '4·4', '按住一块', '它做什么，什么时候动，试一次。在记录里改过的写在这里');
    let y = dWake(f, dNight(f, dHead(f)));
    const bar = dBar(f, y + 4, { grip: true });
    y = bar.y + 2;
    const x = f.x, w = f.w, h = 172, stir = DAY.b + WAKE.stirAt, end = DAY.b + DAY.lim;
    g += R(x, y, w, h, { rx: 8, fill: ACC_L, stroke: ACC, w: 1.2 });
    g += icon('move', x + 28, y + 28, 30, ACC, 1.6) + T(x + 54, y + 25, CH[3].zh, { size: 13, bold: true }) + T(x + 54, y + 41, '抬腿、抬上身、向右侧翻', { size: 10 });
    g += check(x + w - 15, y + 15, 6.5, ACC) + touch(x + 28, y + 28, 21);
    const ty = y + 62;
    g += L(x + 10, ty + 12, x + w - 10, ty + 12, { stroke: ACC, w: 0.7 }) + R(bar.X(stir), ty, 4, 12, { fill: INK }) + R(bar.X(end), ty, 4, 12, { fill: INK });
    g += T(bar.X(stir) + 3, ty + 26, '有动静时', { size: 9, fill: MUTE, anchor: 'end' }) + T(bar.X(end) + 1, ty + 26, '推迟结束时', { size: 9, fill: MUTE });
    g += L(x + 10, y + 100, x + w - 10, y + 100, { stroke: ACC, w: 0.5 });
    g += T(x + 12, y + 119, '侧翻只做一半', { size: 11, bold: true }) + T(x + w - 12, y + 119, '改回', { size: 11, bold: true, fill: ACC, anchor: 'end' });
    g += T(x + 12, y + 134, '12 月 14 日在昨晚的记录里改的', { size: 9.5, fill: MUTE });
    g += R(x + 12, y + h - 30, 62, 22, { rx: 11, fill: '#fff', stroke: INK, w: 0.9 }) + T(x + 43, y + h - 15, '试一次', { size: 10.5, anchor: 'middle' });
    dTiles(f, y + h + 8, { strip: true, skip: ['move'], h: 50 });
    dFoot(f, '已存到床上');
  }
  // 4·5 点「今晚」那一行：展开一根小的时间条。改过任何一项，底下问一次
  {
    const f = phone(4, '4·5', '点「今晚」那一行', '展开一根小的时间条。改过任何一项，底下问一次');
    const y0 = dHead(f, { sub: '改了一处' });
    let y = dNight(f, y0, { open: true, at: DAY.night + 30, from: DAY.night });
    g += touch(f.x + 10, y0 + 12, 12);
    y = dBar(f, dWake(f, y) + 4, { grip: true, h: 28 }).y;
    dTiles(f, y, { h: 65 });
    const py = dPanel(f, 70);
    g += T(f.x, py + 20, `今晚改到 ${clock(DAY.night + 30)}`, { size: 10.5 });
    seg(f, py + 30, ['只改这一次', '以后都这样'], 0);
  }
  // 4·6 明早不叫：关掉右边的开关。时间条和四块变灰，选了什么还留着；今晚那一行照常
  {
    const f = phone(5, '4·6', '明早不叫', '关掉右边的开关。只这一次，今晚和夜里的照常');
    const y0 = dNight(f, dHead(f));
    let y = dWake(f, y0, { skip: true });
    g += touch(f.x + f.w - 15, y0 + 22, 14);
    y = dBar(f, y + 4, { hollow: true, handles: false }).y;
    dTiles(f, y + 4, { dim: true });
    dFoot(f, '已存到床上');
  }
  // 4·7 没连上床时改了：改动留在手机上（改过的那一项下面一道虚线），底下写明床上现在是哪一版
  {
    const f = phone(6, '4·7', '没连上床时改了', '改动留在手机上。写明床上现在是哪一版');
    const a = DAY.a + 15, b = DAY.b + 15;
    let y = dWake(f, dNight(f, dHead(f, { sub: '有一处改动还没存到床上' })), { a, b, unsaved: true });
    y = dBar(f, y + 4, { a, b, grip: true, h: 28 }).y;
    dTiles(f, y, { h: 65 });
    const py = dPanel(f, 70), lx = f.x + 2, ly = py + 22;
    // 手机 - - × - - 床
    g += R(lx, ly - 9, 9, 15, { rx: 2, fill: '#fff', w: 1 }) + L(lx + 13, ly - 1, lx + 43, ly - 1, { stroke: MUTE, w: 1, dash: '3 3' });
    g += R(lx + 23, ly - 6, 10, 10, { fill: SOFT, stroke: 'none', w: 0 }) + L(lx + 25, ly - 4, lx + 31, ly + 2, { w: 1.2 }) + L(lx + 31, ly - 4, lx + 25, ly + 2, { w: 1.2 });
    g += R(lx + 47, ly - 5, 22, 9, { rx: 2, fill: '#fff', w: 1 }) + L(lx + 50, ly + 4, lx + 50, ly + 8, { w: 1 }) + L(lx + 66, ly + 4, lx + 66, ly + 8, { w: 1 });
    g += T(lx + 78, ly + 3, '没连上床', { size: 11, bold: true }) + T(f.x + f.w, ly + 3, '再连一次', { size: 10.5, bold: true, fill: ACC, anchor: 'end' });
    g += T(f.x, py + 54, `床上现在还是 ${clock(DAY.a)} – ${clock(DAY.b)}`, { size: 10.5 });
  }
  files.push(['app-daily', { W, H, svg: g + '</svg>' }]);

  // ════════ app-record：昨晚的记录（第 7 屏），五格 ════════
  // 作者 12-14：记录一条一条的，点开哪一条，里面有具体怎么改。
  // 哪几条能点开、里面放哪几样、分几档，是模型画的一版。三种条目：要改的就在这一条里 · 要改的在别的屏，这一条指过去 · 点不开。
  sheet(5, 1);
  g += T(MX, 34, '昨晚的记录（第 7 屏）：一条一条的，点开哪一条，在里面改', { size: 14, bold: true });
  g += T(MX, 52, '作者 12-14：记录里逐条点开，里面有具体怎么改。原来的「这个不对」（点一下，床替你减半）去掉，减半和停用摆成三档让人自己选。这一屏是主页上「昨晚」那一块展开成的', { size: 10, fill: MUTE });
  g += T(MX, 67, '时刻为举例。哪几条能点开、里面放哪几样、分几档，是模型画的一版，作者 12-14 看过。音量、亮度两样的三档是举例。格号 7·1 到 7·5 只为方便指给对方看', { size: 10, fill: MUTE });
  g += touch(W - MX - 110, 30, 8) + T(W - MX - 96, 34, '手指点的地方', { size: 10, fill: MUTE });
  heading(0, 4, '扩展', '同一屏，点开哪一条，哪一条展开', '别的条目缩成一行。人自己按键做的、床判断出来的那几条点不开', true);
  // 7·1 平常的样子
  {
    const f = phone(0, '7·1', '平常的样子', '右头有尖角的几条能点开，是床自动做的事');
    recordBase(f);
    const k = LOG.findIndex((e) => e.id === 'stir');
    g += touch(f.x + f.w - 5, f.y + 38 + 110 + 30 * k + 10, 12);
  }
  // 7·2 点开一条：床做了什么、为什么，下面是能改的
  recordOpen(phone(1, '7·2', '点开一条', '床做了什么、为什么，下面是这一条里能改的'), 'stir', { touch: true });
  // 7·3 改过以后收起：那一条下面多一行，写改成了什么，能改回
  recordBase(phone(2, '7·3', '改过以后收起', '那一条下面多一行，能改回。第 4 屏按住那一块也看得到'), { mark: '明早起：侧翻只做一半', foot: '已存到床上' });
  // 7·4 点开夜里的一条
  recordOpen(phone(3, '7·4', '点开夜里的一条', '亮度在这一条里改。要不要起夜灯在设置里，这里指过去'), 'night');
  // 7·5 要改的东西在别的屏
  recordOpen(phone(4, '7·5', '要改的东西在别的屏', '这一条只写现在是什么，指到明早的计划或者设置'), 'again');
  files.push(['app-record', { W, H, svg: g + '</svg>' }]);
}

// ───────────────────────── 3. 十五种组合 ─────────────────────────
{
  const W = 900, rowH = 24, top = 214;
  const H = top + rowH * 15 + 78;
  const xName = 40, xDot = 236, dotW = 56, xFloor = 506, xData = 668;
  let g = head(W, H);
  g += T(40, 34, '四样任选的十五种组合', { size: 14, bold: true });
  g += T(40, 52, '每一样在什么时候动是固定的，变的只是选不选。到起床时间仍未醒时用的那一样叫保底', { size: 10, fill: MUTE });
  // 上半：四样各在什么时候动（一条时间轴）
  {
    const ax = xDot, aw = W - 40 - ax, ay = 86;
    const tx = (m) => ax + ((m + WAKE.lead) / (WAKE.lead + WAKE.limit + 6)) * aw;
    const names = ['灯光', '振动', '声音', '床体动作'];
    names.forEach((n, i) => (g += T(xName, ay + 22 * i + 4, n, { size: 10.5 })));
    [[-WAKE.lead, clock(-WAKE.lead)], [0, clock(0)], [END, `最晚 ${clock(WAKE.limit)}`]].forEach(([m, s], i) => {
      g += L(tx(m), ay - 14, tx(m), ay + 22 * 3 + 12, { stroke: HAIR, w: 0.8, dash: '2 3' }) + T(tx(m), ay - 18, s, { size: 9.5, fill: MUTE, anchor: i === 2 ? 'end' : 'middle' });
    });
    g += T(tx(WAKE.stirAt), ay - 18, '有动静', { size: 9.5, fill: MUTE, anchor: 'end' });
    const bar = (i, m0, m1, o = {}) => R(tx(m0), ay + 22 * i - 5, tx(m1) - tx(m0), 10, { fill: o.fill ?? '#fff', stroke: o.stroke ?? INK, w: 0.9, dash: o.dash });
    g += bar(0, -WAKE.lead, END + 4, { fill: SOFT });
    for (let m = -WAKE.lead; m < 0; m += WAKE.pulseEvery) g += R(tx(m), ay + 22 - 5, 3, 10, { fill: INK, stroke: 'none', w: 0 });
    g += bar(1, 0, WAKE.keyAt, { fill: ACC, stroke: ACC }) + bar(1, END, END + 4, { fill: ACC, stroke: ACC });
    g += bar(2, WAKE.stirAt, 0, {}) + bar(2, 0, WAKE.keyAt, { fill: ACC, stroke: ACC }) + bar(2, END, END + 4, { fill: ACC, stroke: ACC });
    g += bar(3, WAKE.stirAt, WAKE.stirAt + 1.2, { fill: INK }) + bar(3, END, END + 1.2, { fill: INK });
    g += R(ax, ay + 80, 12, 9, { fill: ACC, stroke: ACC }) + T(ax + 18, ay + 88, '保底：保底铃声、强振动，只在到点仍未醒时加上', { size: 9.5, fill: MUTE });
  }
  // 下半：十五行
  const hy = top - 16;
  g += L(40, top - 6, W - 40, top - 6, { stroke: INK, w: 1 });
  g += T(xName, hy, '选了哪几样', { size: 10, fill: MUTE });
  CH.forEach((c, i) => (g += T(xDot + dotW * i + dotW / 2, hy, c.zh, { size: 10, fill: MUTE, anchor: 'middle' })));
  g += T(xFloor, hy, '到点的保底', { size: 10, fill: MUTE }) + T(xData, hy, '叫醒有没有数据', { size: 10, fill: MUTE });
  PLANS.forEach((p, r) => {
    const y = top + rowH * r;
    if (p.forced) g += R(36, y, W - 72, rowH - 2, { fill: ACC_L, stroke: 'none', w: 0 });
    g += T(xName, y + 15, p.name, { size: 10.5 });
    CH.forEach((c, i) => {
      const cx = xDot + dotW * i + dotW / 2;
      g += p.on.includes(c.key) ? C(cx, y + 11, 4.6, { fill: INK }) : C(cx, y + 11, 1.3, { fill: HAIR, stroke: HAIR });
    });
    g += T(xFloor, y + 15, p.at.join('，'), { size: 10.5, fill: p.forced ? ACC : INK, bold: p.forced });
    const mark = p.data[0] === 'yes' ? R(xData, y + 6, 10, 10, { fill: INK }) : p.data[0] === 'weak' ? R(xData, y + 6, 10, 10, {}) + R(xData, y + 6, 5, 10, { fill: INK }) : R(xData, y + 6, 10, 10, { stroke: MUTE });
    g += mark + T(xData + 18, y + 15, p.data[1], { size: 10.5, fill: p.data[0] === 'none' ? MUTE : INK });
    g += L(40, y + rowH - 1, W - 40, y + rowH - 1, { stroke: HAIR, w: 0.5 });
  });
  const ly = top + rowH * 15 + 26;
  g += R(40, ly - 9, 14, 10, { fill: ACC_L, stroke: 'none', w: 0 }) + T(60, ly, '声音和振动都没选：没有叫醒数据，床补上保底铃声（模型的建议，待作者定）', { size: 10, fill: MUTE });
  g += R(40, ly + 13, 10, 10, { fill: INK }) + T(60, ly + 22, '有试验把这一格用来叫醒并测了结果；半格是只有一项小试验。出处见 reports/唤醒方式组合研究.md', { size: 10, fill: MUTE });
  files.push(['wake-combos', { W, H, svg: g + '</svg>' }]);
}

// ───────────────────────── 写出 SVG 与 PNG ─────────────────────────
for (const [name, p] of files) writeFileSync(join(OUT, `${name}.svg`), p.svg);
const browsers = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/opt/pw-browsers/chromium'];
const exe = browsers.find((b) => existsSync(b));
if (!exe) console.log('（没有找到 Chrome / Edge，只出 SVG）');
else {
  for (const [name, p] of files) {
    const html = join(OUT, `.${name}.html`);
    writeFileSync(html, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:${PAPER}}svg{display:block}</style>${p.svg}`);
    const r = spawnSync(exe, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2', `--window-size=${Math.ceil(p.W)},${Math.ceil(p.H)}`, `--screenshot=${join(OUT, `${name}.png`)}`, pathToFileURL(html).href], { stdio: 'pipe' });
    if (r.status !== 0) console.log(name, 'PNG 失败', String(r.stderr).slice(0, 300));
    spawnSync(process.platform === 'win32' ? 'cmd' : 'rm', process.platform === 'win32' ? ['/c', 'del', html] : ['-f', html]);
  }
}
console.log('已出', files.map(([n]) => n).join(', '), '→', OUT);
