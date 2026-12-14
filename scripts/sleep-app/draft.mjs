// 项目三 · App 规划稿的配图与组合表（2026-12-13，方案稿，作者还没定；见 项目三_App规划.md）。
//
// 四张（出图原则：只画平面的图，黑白为主，石板蓝只给这张图要读者盯住的那一样，图上少写字；线框里的字是界面上的字）：
//   app-flow        一天里 App、床边按键、床三者各管什么，规则怎么存到床上、记录怎么回到 App
//   app-routes      页面分两路（作者 2026-12-14）：初始设置设一次不变，每天睡前的闹钟设置每天可能改；从哪里进、规则怎么到床上
//   app-wireframes  八屏线框，按两路排：初始设置 1、2、3、8 · 每天睡前的闹钟设置 4、5、6 · 昨晚的记录 7。屏号不变
//   wake-combos     灯光、振动、声音、床体动作四样任选的十五种组合：各自在什么时候动、到点的保底是什么、有没有叫醒数据
//
// 举例的那个早上（起床时间 7:30、提前 30 分钟、推迟时间 10 分钟、7:26 体动、7:33 按键、7:43 离开床）取站上同一份
// src/lib/site/case-sleep.ts 的 WAKE / clock / snoozeEnd。组合有没有数据照 reports/唤醒方式组合研究.md「十五种组合」一表。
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
await server.close();
const { WAKE, clock, snoozeEnd } = CS;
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
  const cols = ['白天', '睡前', '夜里', `早上，${clock(-WAKE.lead)} 起`, '离开床以后'];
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
  g += cell(0, 0, ['起床时间，提前多久', '推迟时间', '唤醒用哪几样'], { acc: true });
  g += cell(1, 0, ['看明早的计划', '改一项：只改明早', '还是以后都这样'], { acc: true });
  g += cell(2, 0, [], { none: true, note: '不发通知' });
  g += cell(3, 0, [], { none: true, note: '不能在这里停止唤醒' });
  g += cell(4, 0, ['昨晚的记录', '每次动作和原因', '「这个不对」'], { acc: true });
  // 床边按键
  g += cell(0, 1, [], { none: true });
  g += cell(1, 1, ['升降背板', '开始收束', '撤销'], {});
  g += cell(2, 1, ['夜里主动触发', '（给什么没有定）'], {});
  g += cell(3, 1, ['推迟', '停止或反向背板'], {});
  g += cell(4, 1, [], { none: true });
  // 床
  g += cell(0, 2, ['把规则存在本地', '断网照常'], {});
  g += cell(1, 2, ['灯变暗，背板放平', '判定入睡'], {});
  g += cell(2, 2, ['不动，不发声，不发光', '起夜时床下亮灯'], {});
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

// ───────────────────────── 1b. 页面分两路 ─────────────────────────
// 作者 2026-12-14：设一次就不变的设置归一路（从哪边下床、哪些灯亮），每天睡前可能改的闹钟设置归另一路（第 4、5、6 屏）。
// 屏号沿用八屏线框的。昨晚的记录只看不设，不在两路里。
// 实心圆点（从哪里进）和「第 3 屏没同意的，第 5 屏选不了」是模型按这句话推的，作者没有单独说过。
{
  const W = 1120, H = 668;
  const CX = 180, CR = 964, CW = 154, COL = [226, 408, 590, 796];
  const bedX = 1000, bedW = 80;
  const A = { y: 88, h: 152, top: 118, ch: 108 };
  const B = { y: 296, h: 182, top: 326, ch: 122 };
  const D = { y: 500, h: 112, top: 530, ch: 72 };
  let g = head(W, H);
  g += T(40, 34, 'App 的页面分两路', { size: 14, bold: true });
  g += T(40, 52, '设一次就不变的归一路，每天睡前可能改的闹钟设置归另一路。屏号同八屏线框', { size: 10, fill: MUTE });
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
    s += T(x + 10, o.top + 19, no, { size: 11.5, bold: true }) + T(x + 26, o.top + 19, name, { size: 11.5, bold: true });
    s += L(x, o.top + 28, x + CW, o.top + 28, { stroke: acc ? ACC : HAIR, w: 0.7 });
    lines.forEach((t, k) => {
      const mark = t.startsWith('◦');
      if (mark) s += C(x + 13.5, o.top + 41.5 + 16 * k, 2.8, { stroke: INK, w: 1.1 });
      s += T(x + (mark ? 21 : 10), o.top + 45 + 16 * k, mark ? t.slice(1) : t, { size: 10 });
    });
    return s;
  };
  const mid = (o) => o.top + o.ch / 2;
  const cap = (x, o, s) => T(x, o.top - 8, s, { size: 9.5, fill: MUTE });
  const entry = (x, cy) => C(x - 28, cy, 4, { fill: INK }) + L(x - 22, cy, x - 2, cy, { end: true, w: 1 });
  const next = (x, cy, acc) => (acc ? L(x + CW + 3, cy, x + CW + 25, cy, { stroke: ACC, w: 1 }).replace('/>', ' marker-end="url(#arrA)"/>') : L(x + CW + 3, cy, x + CW + 25, cy, { end: true, w: 1 }));
  const dashA = (d) => `<path d="${d}" fill="none" stroke="${ACC}" stroke-width="1.2" stroke-dasharray="4 3" marker-end="url(#arrA)"/>`;

  // 第一路：初始设置
  g += lane(A, '第一路', ['初始设置'], '设一次，之后不变');
  g += cap(COL[0], A, '第一次打开时走一遍') + entry(COL[0], mid(A));
  g += card(COL[0], A, '1', '连上床', ['床头灯、振动、声音、', '背板和腿板、起夜光', '各试一次']) + next(COL[0], mid(A));
  g += card(COL[1], A, '2', '下床的一侧', ['左侧或右侧']) + next(COL[1], mid(A));
  {
    // 两张小的床的平面：往左下床、往右下床
    const cy = A.top + 76;
    [[COL[1] + 50, -1], [COL[1] + 104, 1]].forEach(([cx, side]) => {
      g += R(cx - 10, cy - 15, 20, 30, { rx: 2, fill: '#fff', w: 0.9 }) + R(cx - 7, cy - 12, 14, 6, { rx: 1, stroke: MUTE, w: 0.7 });
      g += L(cx + side * 3, cy + 5, cx + side * 26, cy + 5, { end: true, w: 1 });
    });
  }
  g += card(COL[2], A, '3', '床自己做的动作', ['◦早上的床体动作', '到约定的时刻放平背板', '半躺着睡着时慢慢放平', '起夜时床下亮灯']);
  g += cap(COL[3], A, '想改的时候从「设置」进') + entry(COL[3], mid(A));
  g += card(COL[3], A, '8', '设置', ['第 2、3 屏的各项', '床自己做的动作全部关掉', '记录，导出或删除']);

  // 第二路：每天睡前的闹钟设置
  g += lane(B, '第二路', ['每天睡前的', '闹钟设置'], '每天都可能改', true);
  g += cap(COL[0], B, '睡前打开，先到这一屏') + entry(COL[0], mid(B));
  g += card(COL[0], B, '4', '明早的计划', ['起床时间', '提前多久开始唤醒', '推迟时间', '唤醒用哪几样  ›'], true) + next(COL[0], mid(B), true);
  g += card(COL[1], B, '5', '唤醒用哪几样', ['灯光渐亮', '间隔的弱振动', '旋律', '◦床体动作一次', '到点的保底'], true) + next(COL[1], mid(B), true);
  g += card(COL[2], B, '6', '改一项时问一次', ['只改明早', '以后都这样'], true);
  {
    // 在第 4 屏上改一项，也先到第 6 屏
    const ey = B.top + B.ch + 10;
    g += `<path d="M${COL[0] + CW / 2} ${B.top + B.ch}V${ey}H${COL[2] + CW / 2}V${B.top + B.ch + 2}" fill="none" stroke="${ACC}" stroke-width="1" marker-end="url(#arrA)"/>`;
    g += T(COL[1] + CW / 2, ey + 13, '改任何一项，都先到第 6 屏', { size: 9.5, fill: ACC, anchor: 'middle' });
  }
  {
    // 第 3 屏没同意的那一样，第 5 屏选不了
    const gy = (A.y + A.h + B.y) / 2, x3 = COL[2] + CW / 2, x5 = COL[1] + CW / 2;
    g += `<path d="M${x3} ${A.top + A.ch}V${gy}H${x5}V${B.top - 2}" fill="none" stroke="${INK}" stroke-width="0.9" stroke-dasharray="3 3" marker-end="url(#arr)"/>`;
    g += T((x3 + x5) / 2, gy - 6, '这里没同意的，那一样选不了', { size: 9.5, fill: MUTE, anchor: 'middle' });
  }

  // 昨晚的记录：只看不设
  g += lane(D, '', ['昨晚的记录'], '只看，不设');
  g += cap(COL[0], D, '离开床以后打开') + entry(COL[0], mid(D));
  g += card(COL[0], D, '7', '昨晚的记录', ['床的每次动作和原因', '「这个不对」，起床用时']);

  // 床：两路定下的规则都存在床上，记录从床回到 App
  g += R(bedX, A.y, bedW, B.y + B.h - A.y, { rx: 6, fill: '#fff', w: 1 });
  {
    const by = (A.y + B.y + B.h) / 2, bx = bedX + bedW / 2;
    g += T(bx, by - 8, '床', { size: 14, bold: true, anchor: 'middle' });
    g += T(bx, by + 12, '规则存在本地', { size: 9.5, fill: MUTE, anchor: 'middle' }) + T(bx, by + 26, '断网照常', { size: 9.5, fill: MUTE, anchor: 'middle' });
    g += dashA(`M${COL[3] + CW + 3} ${mid(A)}H${bedX - 2}`) + T((COL[3] + CW + bedX) / 2, mid(A) - 7, '规则', { size: 9.5, fill: ACC, anchor: 'middle' });
    g += dashA(`M${COL[2] + CW + 3} ${mid(B)}H${bedX - 2}`) + T((COL[3] + CW / 2), mid(B) - 7, '存到床上', { size: 9.5, fill: ACC, anchor: 'middle' });
    g += dashA(`M${bx} ${B.y + B.h}V${mid(D)}H${COL[0] + CW + 3}`) + T(bx - 6, (B.y + B.h + mid(D)) / 2 + 2, '记录', { size: 9.5, fill: ACC, anchor: 'end' });
  }

  const ly = H - 26;
  g += C(46, ly - 4, 4, { fill: INK }) + T(58, ly, '从哪里进', { size: 10, fill: MUTE });
  g += R(128, ly - 9, 14, 10, { rx: 2, fill: ACC_L, stroke: ACC, w: 1 }) + T(148, ly, '每天都可能改的那一路', { size: 10, fill: MUTE });
  g += L(276, ly - 4, 308, ly - 4, { stroke: ACC, w: 1.2, dash: '4 3' }) + T(314, ly, '规则与记录在 App 和床之间走', { size: 10, fill: MUTE });
  g += T(W - 40, ly, '分两路是作者 12-14 定的；从哪里进、「选不了」是模型推的', { size: 10, fill: MUTE, anchor: 'end' });
  files.push(['app-routes', { W, H, svg: g + '</svg>' }]);
}

// ───────────────────────── 2. 八屏线框 ─────────────────────────
// 按作者 2026-12-14 分的两路排：上排 = 初始设置（第 1、2、3、8 屏），下排 = 每天睡前的闹钟设置（第 4、5、6 屏）与昨晚的记录（第 7 屏）。屏号不变。
{
  const PW = 250, PH = 520, GAP = 34, MX = 44, TOP = 66, HEAD = 50, CAP = 42;
  const W = MX * 2 + PW * 4 + GAP * 3, H = TOP + (HEAD + PH + CAP) * 2 + 6;
  let g = head(W, H);
  g += T(MX, 34, 'App 的八屏线框，按两路排', { size: 14, bold: true });
  g += T(MX, 52, `屏号没有变。时刻为举例：起床时间 ${clock(0)}，提前 ${WAKE.lead} 分钟，推迟时间 ${WAKE.limit} 分钟。线框由模型画，界面稿由作者出`, { size: 10, fill: MUTE });
  /** 第 k 个位置（0–3 上排，4–7 下排）的左上角 */
  const at = (k) => [MX + (PW + GAP) * (k % 4), TOP + HEAD + (HEAD + PH + CAP) * Math.floor(k / 4)];
  /** 一排上面的名字：从第 k0 个位置到第 k1 个位置 */
  const heading = (k0, k1, tag, name, sub, acc) => {
    const [x0, y] = at(k0), x1 = at(k1)[0] + PW;
    g += L(x0, y - 36, x1, y - 36, { stroke: acc ? ACC : INK, w: 1.2 });
    if (tag) g += T(x0, y - 15, tag, { size: 10.5, fill: MUTE });
    g += T(x0 + (tag ? 44 : 0), y - 15, name, { size: 13, bold: true, fill: acc ? ACC : INK });
    g += T(x1, y - 15, sub, { size: 10, fill: MUTE, anchor: 'end' });
  };
  heading(0, 3, '第一路', '初始设置', '设一次，之后不变。想改的时候从「设置」（第 8 屏）进');
  heading(4, 6, '第二路', '每天睡前的闹钟设置', '每天都可能改', true);
  heading(7, 7, '', '昨晚的记录', '只看，不设');
  /** 一只手机的框，返回内容区左上角与宽 */
  const phone = (k, no, name) => {
    const [x, y] = at(k);
    g += R(x, y, PW, PH, { rx: 22, fill: '#fff', stroke: INK, w: 1.1 });
    g += L(x + PW / 2 - 22, y + 12, x + PW / 2 + 22, y + 12, { stroke: INK, w: 2.2 });
    g += T(x, y + PH + 22, no, { size: 11, bold: true }) + T(x + 22, y + PH + 22, name, { size: 11 });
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
  /** 床的平面小图：人往哪一侧下床（side = 1 右，−1 左） */
  const bedPlan = (cx, cy, side, sel) => {
    let s = R(cx - 26, cy - 40, 52, 80, { rx: 3, fill: sel ? ACC_L : '#fff', stroke: sel ? ACC : INK, w: sel ? 1.2 : 0.9 });
    s += R(cx - 20, cy - 34, 40, 14, { rx: 2, stroke: sel ? ACC : MUTE, w: 0.8 });
    const x1 = cx + side * 8, x2 = cx + side * 46;
    s += L(x1, cy + 8, x2, cy + 8, { stroke: sel ? ACC : INK, w: 1.2 }).replace('/>', ` marker-end="url(#${sel ? 'arrA' : 'arr'})"/>`);
    return s;
  };

  // 1 首次设置：连上床，各试一次
  {
    const f = phone(0, '1', '首次设置：连上床');
    let y = title(f, '连上床', '每样试一次，你在旁边时才动');
    y = row(f, y, '床头灯', { value: '试过了', fill: MUTE });
    y = row(f, y, '振动', { value: '试过了', fill: MUTE });
    y = row(f, y, '声音', { value: '试过了', fill: MUTE });
    y = row(f, y, '背板和腿板', { value: '试一下', bold: true, fill: ACC, sub: '腿、上身、侧翻各动一次，随时能停' });
    y = row(f, y, '床下的起夜光', { value: '还没试', fill: MUTE });
    g += T(f.x, y + 22, '规则存在床上。以后断网，床照常工作。', { size: 9.5, fill: MUTE });
    button(f, '下一步');
  }
  // 2 首次设置：下床在哪一侧。起床时间、提前多久每天可能改，归第二路（第 4 屏），这里不再问
  {
    const f = phone(1, '2', '首次设置：下床的一侧');
    const y = title(f, '你从哪一侧下床', '早上的床体动作往这一侧翻');
    const cy = y + 54;
    g += bedPlan(f.x + f.w * 0.25, cy, -1, false) + bedPlan(f.x + f.w * 0.75, cy, 1, true);
    g += T(f.x + f.w * 0.25, cy + 60, '左侧', { size: 11, anchor: 'middle' }) + T(f.x + f.w * 0.75, cy + 60, '右侧', { size: 11, anchor: 'middle', bold: true, fill: ACC });
    rule(f, cy + 76);
    button(f, '下一步');
  }
  // 3 首次设置：哪些动作床会自己做
  {
    const f = phone(2, '3', '首次设置：床自己做的动作');
    let y = title(f, '这些动作床会自己做', '每一项都要你事先同意');
    y = row(f, y, '早上的床体动作', { toggle: true, sub: '腿、上身、侧翻，做完放平' });
    y = row(f, y, '到约定的时刻放平背板', { toggle: true, sub: '23:30，灯同时变暗' });
    y = row(f, y, '半躺着睡着时慢慢放平', { toggle: true, sub: '只做一次' });
    y = row(f, y, '起夜时床下亮灯', { toggle: true, sub: '回到床上就灭' });
    g += T(f.x, y + 20, '床做完自动动作以后，按床边的撤销键', { size: 9.5, fill: MUTE });
    g += T(f.x, y + 34, '可以退回。撤销键只在睡前有效。', { size: 9.5, fill: MUTE });
    button(f, '完成');
  }
  // 4 明早的计划
  {
    const f = phone(4, '4', '明早的计划');
    let y = title(f, '明早的计划', '沿用 12 月 12 日定的');
    y = row(f, y, '起床时间', { value: clock(0), bold: true });
    y = row(f, y, '提前多久开始唤醒', { value: `${WAKE.lead} 分钟` });
    g += T(f.x, y + 14, '推迟时间（分钟）', { size: 11.5 });
    y = seg(f, y + 22, ['0', '10', '20', '30'], [0, 10, 20, 30].indexOf(WAKE.limit));
    rule(f, y);
    y = row(f, y + 2, '唤醒用哪几样', { value: '四样都用  ›', fill: ACC, bold: true });
    y = section(f, y + 2, '床会做什么');
    const list = [
      [clock(-WAKE.lead), '灯开始变亮，间隔弱振动'],
      ['有动静时', '旋律，床体动作一次'],
      [clock(0), '还没醒：保底铃声，强振动'],
      [`最晚 ${clock(WAKE.limit)}`, '推迟结束，再叫一次'],
    ];
    list.forEach(([t, s], i) => {
      g += T(f.x, y + 14 + 30 * i, t, { size: 10, fill: MUTE }) + T(f.x, y + 27 + 30 * i, s, { size: 10.5 });
    });
    g += T(f.x + f.w / 2, f.bottom - 4, '已存到床上', { size: 10, fill: MUTE, anchor: 'middle' });
  }
  // 5 唤醒用哪几样
  {
    const f = phone(5, '5', '唤醒用哪几样');
    const all = PLANS.find((p) => p.on.length === 4);
    let y = title(f, '唤醒用哪几样', '今晚定，明早照做');
    y = section(f, y - 8, `起床时间之前（${clock(-WAKE.lead)} 起）`);
    y = row(f, y, '灯光渐亮', { toggle: true });
    y = row(f, y, '间隔的弱振动', { toggle: true });
    y = section(f, y + 2, '你有动静以后');
    y = row(f, y, '旋律', { toggle: true });
    y = row(f, y, '床体动作一次', { toggle: true });
    y = section(f, y + 2, `到 ${clock(0)} 还没醒`);
    y = row(f, y, '保底铃声', { toggle: true });
    y = row(f, y, '强振动', { toggle: true });
    g += T(f.x, y + 14, '这两样至少留一样', { size: 9.5, fill: ACC, bold: true });
    g += R(f.x, f.bottom - 62, f.w, 54, { rx: 4, fill: SOFT, stroke: HAIR, w: 0.8 });
    g += T(f.x + 10, f.bottom - 43, all.data[0] === 'none' ? '这样组合没有做过叫醒的试验' : `这样组合的叫醒试验：${all.data[1]}`, { size: 10 });
    g += T(f.x + 10, f.bottom - 28, '其中声音单用，试验里几乎都能叫醒', { size: 10 });
    g += T(f.x + 10, f.bottom - 13, '看每一种组合知道什么  ›', { size: 10, fill: ACC });
  }
  // 6 改一项
  {
    const f = phone(6, '6', '改一项时问一次');
    let y = title(f, '明早的计划', '沿用 12 月 12 日定的');
    y = row(f, y, '起床时间', { value: clock(0), bold: true });
    y = row(f, y, '提前多久开始唤醒', { value: `${WAKE.lead} 分钟` });
    g += T(f.x, y + 14, '推迟时间（分钟）', { size: 11.5 });
    seg(f, y + 22, ['0', '10', '20', '30'], 2);
    const [px, py] = at(6);
    const sy = py + PH - 208;
    g += `<path d="M${px + 0.6} ${sy}h${PW - 1.2}v${208 - 22}a21.4 21.4 0 0 1 -21.4 21.4h${-(PW - 1.2 - 42.8)}a21.4 21.4 0 0 1 -21.4 -21.4Z" fill="#fff" stroke="none"/>`;
    g += L(px, sy, px + PW, sy, { stroke: INK, w: 1.1 });
    g += T(f.x, sy + 30, '推迟时间改成 20 分钟', { size: 12.5, bold: true });
    g += C(f.x + 7, sy + 58, 6, {}) + T(f.x + 22, sy + 62, '只改明早', { size: 11.5 });
    g += C(f.x + 7, sy + 86, 6, { stroke: ACC, w: 1.2 }) + C(f.x + 7, sy + 86, 3, { fill: ACC, stroke: ACC }) + T(f.x + 22, sy + 90, '以后都这样', { size: 11.5, bold: true });
    g += T(f.x, sy + 118, '改动在下一次睡前存到床上', { size: 9.5, fill: MUTE });
    button(f, '确定');
  }
  // 7 昨晚的记录
  {
    const f = phone(7, '7', '昨晚的记录');
    let y = title(f, '昨晚的记录', '床的每次动作和原因');
    const log = [
      ['22:40', '背板抬起', '按键调整'],
      ['23:28', '灯变暗，背板放平', '按键，准备入睡'],
      ['23:51', '灯熄灭', '已睡着'],
      ['03:12', '床下亮起琥珀色光', '起夜'],
      [clock(-WAKE.lead), '灯开始变亮，弱振动', `起床时间前 ${WAKE.lead} 分钟`],
      [clock(WAKE.stirAt), '旋律，床体动作一次', '检测到体动', true],
      [clock(WAKE.keyAt), '声音和振动停止', '按下「推迟」键'],
      [clock(END), '声音，强振动，床体再动作', '推迟结束'],
      [clock(WAKE.leaveAt), '唤醒停止', '已离开床'],
    ];
    log.forEach(([t, a, why, open]) => {
      if (open) g += R(f.x - 6, y - 2, f.w + 12, 50, { rx: 3, fill: ACC_L, stroke: ACC, w: 1 });
      g += T(f.x, y + 13, t, { size: 9.5, fill: MUTE }) + T(f.x + 40, y + 13, a, { size: 10.5 });
      g += T(f.x + 40, y + 27, why, { size: 9.5, fill: MUTE });
      if (open) g += T(f.x + 40, y + 42, '这个不对', { size: 10, fill: ACC, bold: true }) + T(f.x + f.w, y + 42, '下次幅度减半', { size: 9.5, fill: MUTE, anchor: 'end' });
      y += open ? 52 : 33;
      if (!open) g += L(f.x, y - 3, f.x + f.w, y - 3, { stroke: HAIR, w: 0.6 });
    });
    const used = WAKE.leaveAt - WAKE.stirAt;
    g += T(f.x, f.bottom - 20, `从声音开始到离开床 ${used} 分钟`, { size: 10.5, bold: true });
    g += T(f.x, f.bottom - 5, '近两周平均 21 分钟（举例）', { size: 9.5, fill: MUTE });
  }
  // 8 设置
  {
    const f = phone(3, '8', '设置');
    let y = title(f, '设置');
    y = section(f, y - 8, '睡前');
    y = row(f, y, '到约定的时刻放平背板', { toggle: true, sub: '23:30' });
    y = row(f, y, '起夜时床下亮灯', { toggle: true });
    y = section(f, y + 2, '早上');
    y = row(f, y, '下床的一侧', { value: '右侧' });
    y = row(f, y, '早上的床体动作', { toggle: true });
    y = section(f, y + 2, '整张床');
    y = row(f, y, '床自己做的动作全部关掉', { toggle: false, sub: '床变回一张普通的床，记录照常' });
    y = row(f, y, '记录', { toggle: true });
    y = row(f, y, '导出或删除记录', { value: '›' });
    g += T(f.x + f.w / 2, f.bottom - 4, '规则存在床上，断网照常', { size: 10, fill: MUTE, anchor: 'middle' });
  }
  files.push(['app-wireframes', { W, H, svg: g + '</svg>' }]);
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
