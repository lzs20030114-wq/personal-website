// 项目三 App 界面精细稿：按 项目三_App规划.md 第 4 节的八屏，出 Claude Design 画布用的文件。
//
// 用法：node scripts/sleep-app/ui/build.mjs <输出目录>
//   写出 <输出目录>/project/canvas.json 与十一个 .dc.html：
//     八屏浅色（Main 明早的计划 · Change 改一项时问一次 · Wake 唤醒用哪几样 · Log 昨晚的记录 ·
//     Setup1–3 首次设置 · Settings 设置）、两屏深色（MainDark · WakeDark）、一张视觉规则（Rules）。
//   时刻取站上 src/lib/site/case-sleep.ts 的 WAKE，与线框（draft.mjs）和案例页是同一个早上。
//   「唤醒用哪几样」那一屏能点：四样的开关一变，下面床会做什么跟着变，规则是 src/lib/sleep/wake-plan.ts 的 planOf 放进去的（经打包器去掉类型标注，写法不变）。
//   画法（颜色、圆角、材质、字号）是这一份新定的。屏上的字 12-15 按界面文案的写法重写过，和线框不同：
//   标题和设置项用名词，按钮用动词，不称呼「你」，不写过程。旧字和新字的对照见 项目三_App规划.md 第 10 节。
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
if (!process.argv[2]) throw new Error('用法：node scripts/sleep-app/ui/build.mjs <输出目录>');
const OUT = resolve(process.argv[2]);
const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const CS = await server.ssrLoadModule('/src/lib/site/case-sleep.ts');
const { CH, DATA, planOf } = await server.ssrLoadModule('/src/lib/sleep/wake-plan.ts');
await server.close();
const { WAKE, clock, snoozeEnd } = CS;
const END = snoozeEnd(WAKE.keyAt, WAKE.limit);
const T0 = clock(-WAKE.lead), T1 = clock(0), T2 = clock(WAKE.limit);

// ───────────────────────── 画法 ─────────────────────────
// 两层：内容层是实色的卡片，导航和按钮那一层是半透明的玻璃。颜色只有一个石板蓝（项目三的颜色），只给主按钮和「开」的状态。
// 圆角一层套一层：内圆角 = 外圆角 − 间距（屏 44 → 浮层 36 → 卡片 26 → 卡片里的块 18）；按钮和开关一律胶囊形。
// 字号照 iOS 的文字样式：34 大标题 · 22 · 17 正文 · 15 · 13 · 11。次要的字对底色都在 4.5:1 以上。
const FONT = `-apple-system, 'SF Pro Text', 'Inter', 'PingFang SC', 'Noto Sans SC', sans-serif`;
const LIGHT = {
  name: 'light', bg: '#EEF0F3', card: '#FFFFFF', ink: '#0F1317', ink2: '#4B525C', ink3: '#626973',
  tint: '#2F5F86', tintFill: '#2F5F86', onTint: '#FFFFFF', tintSoft: 'rgba(47,95,134,0.12)', tintFaint: 'rgba(47,95,134,0.10)',
  sep: 'rgba(15,19,23,0.09)', line: 'rgba(15,19,23,0.18)', fill: 'rgba(15,19,23,0.06)', track: 'rgba(15,19,23,0.18)',
  glass: 'rgba(255,255,255,0.64)', glassLine: 'rgba(255,255,255,0.8)', glassShadow: '0 10px 30px rgba(15,19,23,0.14)', glassTop: 'inset 0 1px 0 rgba(255,255,255,0.9)',
  dim: 'rgba(15,19,23,0.36)', sheet: 'rgba(255,255,255,0.86)', fade: '238,240,243', seg: '#FFFFFF', segShadow: '0 1px 3px rgba(15,19,23,0.18)',
  cta: '0 8px 22px rgba(47,95,134,0.28), inset 0 1px 0 rgba(255,255,255,0.25)',
  onChip: 'rgba(255,255,255,0.2)', onSub: 'rgba(255,255,255,0.84)',
};
const DARK = {
  name: 'dark', bg: '#07090B', card: '#161A1F', ink: '#F1F3F5', ink2: '#B6BDC6', ink3: '#98A0AB',
  tint: '#8FBEDD', tintFill: '#3A6F99', onTint: '#FFFFFF', tintSoft: 'rgba(143,190,221,0.16)', tintFaint: 'rgba(143,190,221,0.14)',
  sep: 'rgba(255,255,255,0.10)', line: 'rgba(255,255,255,0.22)', fill: 'rgba(255,255,255,0.08)', track: 'rgba(255,255,255,0.24)',
  glass: 'rgba(44,50,58,0.62)', glassLine: 'rgba(255,255,255,0.14)', glassShadow: '0 10px 30px rgba(0,0,0,0.55)', glassTop: 'inset 0 1px 0 rgba(255,255,255,0.12)',
  dim: 'rgba(0,0,0,0.5)', sheet: 'rgba(30,35,42,0.9)', fade: '7,9,11', seg: 'rgba(255,255,255,0.18)', segShadow: 'none',
  cta: '0 8px 22px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.2)',
  onChip: 'rgba(255,255,255,0.18)', onSub: 'rgba(255,255,255,0.84)',
};

// 图标：24 格，一笔画完（圆也写成弧），线宽 1.8，圆头
const IC = {
  light: 'M12 8.3a3.7 3.7 0 1 0 0 7.4a3.7 3.7 0 1 0 0-7.4zM12 3.2v2M12 18.8v2M3.2 12h2M18.8 12h2M5.8 5.8l1.4 1.4M16.8 16.8l1.4 1.4M5.8 18.2l1.4-1.4M16.8 7.2l1.4-1.4',
  vibe: 'M12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2zM8.4 8.5a5 5 0 0 0 0 7M15.6 8.5a5 5 0 0 1 0 7M5.4 6a9 9 0 0 0 0 12M18.6 6a9 9 0 0 1 0 12',
  sound: 'M9.5 17.5V6.5l9-2v11M9.5 17.5a2.3 2.3 0 1 1-4.6 0a2.3 2.3 0 1 1 4.6 0zM18.5 15.5a2.3 2.3 0 1 1-4.6 0a2.3 2.3 0 1 1 4.6 0z',
  move: 'M3 18.5h18M5 18.5v2M19 18.5v2M4 14.5h7.5l7.5-6.5',
  floor: 'M3.5 9.5h17v4.5h-17zM7 17.5v2M12 17.5v2.5M17 17.5v2',
  right: 'M9.5 6l6 6l-6 6',
  left: 'M14.5 6l-6 6l6 6',
  check: 'M5.5 12.5l4.2 4.2L18.5 7.5',
  close: 'M7 7l10 10M17 7L7 17',
  sunrise: 'M3.5 18.5h17M7 18.5a5 5 0 0 1 10 0M12 6.5v2.5M5.4 10.4l1.6 1.6M18.6 10.4l-1.6 1.6',
  list: 'M9 7h10.5M9 12h10.5M9 17h10.5M4.6 7h.01M4.6 12h.01M4.6 17h.01',
  sliders: 'M4 8h8.5M17.5 8H20M4 16h2.5M11.5 16H20M15 5.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5zM9 13.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z',
};
const svg = (d, { size = 24, w = 1.8, color = 'currentColor', label } = {}) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'} style="flex: none; display: block"><path d="${d}"></path></svg>`;

const glass = (t) =>
  `background: ${t.glass}; -webkit-backdrop-filter: blur(22px) saturate(1.7); backdrop-filter: blur(22px) saturate(1.7); border: 1px solid ${t.glassLine}; box-shadow: ${t.glassShadow}, ${t.glassTop}`;

const scriptStatic = (w = 390, h = 844) => `<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${w},"height":${h}}}'>
class Component extends DCLogic {
renderVals() {
return {};
}
}
</script>`;

const page = ({ title, t, body, script, w = 390, h = 844, rootStyle = '' }) => `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>${title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+SC:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
body{margin:0}
a{color:inherit;text-decoration:none}a:hover{color:inherit}
button{font:inherit;color:inherit}
</style>
</helmet>
<div style="width: ${w}px; height: ${h}px; box-sizing: border-box; position: relative; overflow: hidden; background: ${t.bg}; color: ${t.ink}; font-family: ${FONT}; -webkit-font-smoothing: antialiased; ${rootStyle}">
${body}
</div>
</x-dc>
${script ?? scriptStatic(w, h)}
</body>
</html>
`;

// ───────────────────────── 共用的件 ─────────────────────────
const safeTop = `<div style="height: 58px; flex: none"></div>`;
const column = (inner) => `<div style="height: 100%; display: flex; flex-direction: column">${inner}</div>`;
const bigTitle = (t, h, sub, right = '') => `<div style="padding: 0 20px 16px; display: flex; flex-direction: column; gap: 4px">
<h1 style="margin: 0; font-size: 34px; line-height: 41px; font-weight: 700">${h}</h1>
${sub ? `<div style="display: flex; align-items: center; justify-content: space-between; gap: 12px"><p style="margin: 0; font-size: 15px; line-height: 20px; color: ${t.ink2}">${sub}</p>${right}</div>` : ''}
</div>`;
const card = (t, inner, extra = '') => `<div style="margin: 0 16px; background: ${t.card}; border-radius: 26px; padding: 0 16px; display: flex; flex-direction: column; ${extra}">
${inner}
</div>`;
const sepLine = (t) => `<div style="height: 1px; background: ${t.sep}"></div>`;
const rows = (t, list) => list.join(`\n${sepLine(t)}\n`);
const row = (t, label, { sub, right = '', h } = {}) => `<div style="min-height: ${h ?? (sub ? 68 : 52)}px; display: flex; align-items: center; justify-content: space-between; gap: 12px">
<div style="display: flex; flex-direction: column; gap: 2px; min-width: 0"><span style="font-size: 17px; line-height: 22px">${label}</span>${sub ? `<span style="font-size: 13px; line-height: 18px; color: ${t.ink2}">${sub}</span>` : ''}</div>
${right}
</div>`;
const value = (t, v, chev = false) =>
  `<div style="display: flex; align-items: center; gap: 4px; color: ${t.ink2}; flex: none"><span style="font-size: 17px; line-height: 22px; font-variant-numeric: tabular-nums">${v}</span>${chev ? svg(IC.right, { size: 18, w: 2, color: t.ink3 }) : ''}</div>`;
const toggle = (t, on, label) =>
  `<button type="button" role="switch" aria-checked="${on}" aria-label="${label}" style="flex: none; height: 44px; padding: 0; border: 0; background: transparent; display: flex; align-items: center; cursor: pointer"><span style="width: 58px; height: 30px; border-radius: 999px; background: ${on ? t.tintFill : t.track}; display: flex; align-items: center; justify-content: ${on ? 'flex-end' : 'flex-start'}; padding: 2px; box-sizing: border-box"><span style="width: 34px; height: 26px; border-radius: 999px; background: #FFFFFF; box-shadow: 0 2px 5px rgba(0,0,0,0.22)"></span></span></button>`;
const segmented = (t, opts, sel, label) =>
  `<div role="radiogroup" aria-label="${label}" style="flex: none; display: flex; border-radius: 999px; background: ${t.fill}">${opts
    .map(
      (o) =>
        `<button type="button" role="radio" aria-checked="${o === sel}" style="width: 46px; height: 44px; padding: 3px; border: 0; background: transparent; cursor: pointer"><span style="height: 100%; border-radius: 999px; display: flex; align-items: center; justify-content: center; font-size: 15px; font-weight: ${o === sel ? 600 : 500}; font-variant-numeric: tabular-nums; background: ${o === sel ? t.seg : 'transparent'}; box-shadow: ${o === sel ? t.segShadow : 'none'}; color: ${o === sel ? t.ink : t.ink2}">${o}</span></button>`,
    )
    .join('')}</div>`;
const primary = (t, label, href) =>
  `<a href="${href}" style="height: 54px; border-radius: 999px; background: ${t.tintFill}; color: ${t.onTint}; font-size: 17px; line-height: 22px; font-weight: 600; display: flex; align-items: center; justify-content: center; box-shadow: ${t.cta}">${label}</a>`;
const bottomAction = (t, label, href) =>
  `<div style="position: absolute; left: 0; right: 0; bottom: 0; padding: 28px 20px 34px; background: linear-gradient(to bottom, rgba(${t.fade},0), rgba(${t.fade},1) 40%)">${primary(t, label, href)}</div>`;
const circleLink = (t, icon, label, href) =>
  `<a href="${href}" aria-label="${label}" style="width: 44px; height: 44px; border-radius: 50%; box-sizing: border-box; display: flex; align-items: center; justify-content: center; color: ${t.ink}; ${glass(t)}">${svg(icon, { size: 22, w: 2 })}</a>`;
const sectionHead = (t, s) => `<h2 style="margin: 0; padding: 0 32px 8px; font-size: 13px; line-height: 18px; font-weight: 500; color: ${t.ink2}">${s}</h2>`;
const gap = (n) => `<div style="height: ${n}px; flex: none"></div>`;
const tabbar = (t, active, links) => {
  const tabs = [
    ['plan', '唤醒', IC.sunrise],
    ['log', '记录', IC.list],
    ['set', '设置', IC.sliders],
  ];
  return `<div aria-hidden="true" style="position: absolute; left: 0; right: 0; bottom: 0; height: 120px; pointer-events: none; background: linear-gradient(to bottom, rgba(${t.fade},0), rgba(${t.fade},0.94) 78%)"></div>
<nav aria-label="主导航" style="position: absolute; left: 52px; right: 52px; bottom: 22px; height: 64px; box-sizing: border-box; padding: 4px; border-radius: 999px; display: flex; ${glass(t)}">${tabs
    .map(
      ([k, l, ic]) =>
        `<a href="${links[k]}"${k === active ? ' aria-current="page"' : ''} style="flex: 1; border-radius: 999px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; background: ${k === active ? t.tintSoft : 'transparent'}; color: ${k === active ? t.tint : t.ink2}">${svg(ic, { size: 24, w: 1.9 })}<span style="font-size: 11px; line-height: 13px; font-weight: ${k === active ? 600 : 500}">${l}</span></a>`,
    )
    .join('')}</nav>`;
};
const LINKS = { plan: 'Main.dc.html', log: 'Log.dc.html', set: 'Settings.dc.html' };
const LINKS_DARK = { plan: 'MainDark.dc.html', log: '#', set: '#' };

/** 「唤醒顺序」里的一行：左边时刻，中间节点，右边这一刻做的事，tag 是什么条件下才做。color 可以是一个随开关变的孔。 */
const stepRow = (t, when, what, { first = false, last = false, solid = false, color, tag } = {}) => `<div style="display: flex; gap: 12px; min-height: 44px">
<div style="width: 64px; flex: none; padding-top: 12px; font-size: 13px; line-height: 20px; color: ${t.ink2}; font-variant-numeric: tabular-nums; text-align: right">${when}</div>
<div style="width: 9px; flex: none; display: flex; flex-direction: column; align-items: center">
<span style="width: 1px; height: 17px; background: ${first ? 'transparent' : t.line}"></span>
<span style="width: 9px; height: 9px; border-radius: 50%; box-sizing: border-box; border: 2px solid ${t.tint}; background: ${solid ? t.tint : t.card}"></span>
<span style="width: 1px; flex: 1; background: ${last ? 'transparent' : t.line}"></span>
</div>
<div style="flex: 1; min-width: 0; padding: 12px 0; display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 8px; font-size: 15px; line-height: 20px; color: ${color ?? t.ink}"><span>${what}</span>${tag ? `<span style="font-size: 13px; line-height: 20px; color: ${t.ink2}">${tag}</span>` : ''}</div>
</div>`;

// ───────────────────────── 4 唤醒（线框叫「明早的计划」；6 在它上面加一张浮层） ─────────────────────────
const planBody = (t, { limit = WAKE.limit, wakeHref, links, withTabs = true }) => {
  const share = Math.round((WAKE.lead / (WAKE.lead + limit || 1)) * 100);
  const status = `<span style="display: flex; align-items: center; gap: 4px; font-size: 13px; line-height: 18px; color: ${t.ink2}; flex: none">${svg(IC.check, { size: 15, w: 2.2, color: t.tint })}已同步</span>`;
  const hero = `<div style="margin: 0 16px; background: ${t.card}; border-radius: 26px; padding: 16px 20px 18px; display: flex; flex-direction: column; gap: 14px">
<div style="display: flex; align-items: flex-end; justify-content: space-between">
<div style="display: flex; flex-direction: column; gap: 2px"><span style="font-size: 13px; line-height: 18px; color: ${t.ink2}">起床时间</span><span style="font-size: 64px; line-height: 64px; font-weight: 600; letter-spacing: -2px; font-variant-numeric: tabular-nums">${T1}</span></div>
<button type="button" aria-label="编辑起床时间" style="width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: ${t.fill}; display: flex; align-items: center; justify-content: center; cursor: pointer; color: ${t.ink2}">${svg(IC.right, { size: 20, w: 2 })}</button>
</div>
<div style="display: flex; flex-direction: column; gap: 6px">
<div role="img" aria-label="${T0} 开始唤醒，${T1} 起床时间，最晚 ${clock(limit)}" style="height: 12px; border-radius: 999px; background: ${t.fill}; overflow: hidden; display: flex; gap: 2px">
<span style="width: ${share}%; background: linear-gradient(to right, ${t.tintFaint}, ${t.tint})"></span>
<span style="flex: 1; background: repeating-linear-gradient(135deg, ${t.tint} 0 2px, transparent 2px 6px); opacity: 0.6"></span>
</div>
<div style="position: relative; height: 16px; font-size: 12px; line-height: 16px; color: ${t.ink2}; font-variant-numeric: tabular-nums"><span style="position: absolute; left: 0">${T0}</span><span style="position: absolute; left: ${share}%; transform: translateX(-50%); color: ${t.ink}; font-weight: 600">${T1}</span><span style="position: absolute; right: 0">${limit ? clock(limit) : ''}</span></div>
</div>
</div>`;
  const settings = card(
    t,
    rows(t, [
      row(t, '提前唤醒', { right: value(t, `${WAKE.lead} 分钟`, true) }),
      row(t, '推迟时间', { sub: '分钟', h: 64, right: segmented(t, [0, 10, 20, 30], limit, '推迟时间，分钟') }),
      `<a href="${wakeHref}" style="min-height: 52px; display: flex; align-items: center; justify-content: space-between; gap: 12px"><span style="font-size: 17px; line-height: 22px">唤醒方式</span>${value(t, '全部', true)}</a>`,
    ]),
  );
  const steps = card(
    t,
    [
      stepRow(t, T0, '灯光渐亮、弱振动', { first: true }),
      stepRow(t, '体动时', '旋律、床体动作'),
      stepRow(t, T1, '保底铃声、强振动', { solid: true, tag: '未醒时' }),
      stepRow(t, `最晚 ${clock(limit)}`, '保底铃声、强振动、床体动作', { last: true, tag: '推迟结束' }),
    ].join('\n'),
    'padding: 6px 16px',
  );
  return `${column(`${safeTop}
${bigTitle(t, '唤醒', '12 月 12 日设定', status)}
${hero}
${gap(12)}
${settings}
${gap(20)}
${sectionHead(t, '唤醒顺序')}
${steps}`)}
${withTabs ? tabbar(t, 'plan', links) : ''}`;
};

const sheet = (t) => {
  const option = (label, on) =>
    `<button type="button" role="radio" aria-checked="${on}" style="min-height: 56px; padding: 0; border: 0; background: transparent; display: flex; align-items: center; justify-content: space-between; cursor: pointer; text-align: left"><span style="font-size: 17px; line-height: 22px; font-weight: ${on ? 600 : 400}">${label}</span><span style="width: 24px; height: 24px; border-radius: 50%; box-sizing: border-box; display: flex; align-items: center; justify-content: center; background: ${on ? t.tintFill : 'transparent'}; border: ${on ? '0' : `2px solid ${t.track}`}; color: ${t.onTint}">${on ? svg(IC.check, { size: 16, w: 2.6 }) : ''}</span></button>`;
  return `<div aria-hidden="true" style="position: absolute; inset: 0; background: ${t.dim}"></div>
<div role="dialog" aria-label="推迟时间 20 分钟" style="position: absolute; left: 8px; right: 8px; bottom: 8px; border-radius: 36px; padding: 8px 16px 16px; display: flex; flex-direction: column; background: ${t.sheet}; -webkit-backdrop-filter: blur(30px) saturate(1.7); backdrop-filter: blur(30px) saturate(1.7); border: 1px solid ${t.glassLine}; box-shadow: 0 -6px 40px rgba(15,19,23,0.22), ${t.glassTop}">
<div aria-hidden="true" style="align-self: center; width: 36px; height: 5px; border-radius: 999px; background: ${t.track}"></div>
<div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 4px 12px">
<h2 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 700">推迟时间 20 分钟</h2>
<a href="Main.dc.html" aria-label="取消" style="width: 44px; height: 44px; flex: none; display: flex; align-items: center; justify-content: center"><span style="width: 30px; height: 30px; border-radius: 50%; background: ${t.fill}; display: flex; align-items: center; justify-content: center; color: ${t.ink2}">${svg(IC.close, { size: 16, w: 2.2 })}</span></a>
</div>
<div role="radiogroup" aria-label="生效范围" style="background: ${t.card}; border-radius: 20px; padding: 0 16px; display: flex; flex-direction: column">
${option('仅下次唤醒', false)}
${sepLine(t)}
${option('以后每次', true)}
</div>
<p style="margin: 0; padding: 10px 16px 16px; font-size: 13px; line-height: 18px; color: ${t.ink2}">睡前同步到床</p>
${primary(t, '完成', 'Main.dc.html')}
</div>`;
};

// ───────────────────────── 5 唤醒方式（能点） ─────────────────────────
const wakeBody = (t, backHref) => {
  const tile = (key, name, sub, icon) => `<button type="button" aria-pressed="{{ ${key}On }}" onClick="{{ ${key}Flip }}" style="height: 110px; border: 0; border-radius: 26px; padding: 14px; text-align: left; cursor: pointer; display: flex; flex-direction: column; justify-content: space-between; background: {{ ${key}Bg }}; color: {{ ${key}Fg }}">
<span style="display: flex; align-items: center; justify-content: space-between"><span style="width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: {{ ${key}Chip }}">${svg(icon, { size: 22 })}</span><span style="font-size: 13px; line-height: 18px; font-weight: 600">{{ ${key}State }}</span></span>
<span style="display: flex; flex-direction: column; gap: 1px"><span style="font-size: 17px; line-height: 22px; font-weight: 600">${name}</span><span style="font-size: 13px; line-height: 18px; color: {{ ${key}Sub }}">${sub}</span></span>
</button>`;
  return column(`${safeTop}
<div style="height: 44px; padding: 0 16px 8px; display: flex; align-items: center">${circleLink(t, IC.left, '返回', backHref)}</div>
${bigTitle(t, '唤醒方式', '下次唤醒生效')}
<div style="margin: 0 16px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px">
${tile('light', '灯光', '渐亮', IC.light)}
${tile('vibe', '振动', '间隔', IC.vibe)}
${tile('sound', '声音', '旋律', IC.sound)}
${tile('move', '床体动作', '一次', IC.move)}
</div>
${gap(20)}
${sectionHead(t, '唤醒顺序')}
${card(
  t,
  [
    stepRow(t, T0, '{{ preText }}', { first: true, color: '{{ preColor }}' }),
    stepRow(t, '体动时', '{{ stirText }}', { color: '{{ stirColor }}' }),
    stepRow(t, T1, '{{ atText }}', { solid: true, tag: '{{ atTag }}' }),
    stepRow(t, `最晚 ${T2}`, '{{ againText }}', { last: true, tag: '推迟结束' }),
  ].join('\n'),
  'padding: 6px 16px',
)}
${gap(12)}
<div style="margin: 0 16px; border-radius: 22px; padding: 14px 16px; background: ${t.fill}; display: flex; flex-direction: column; gap: 2px">
<span style="font-size: 15px; line-height: 20px; font-weight: 600">{{ dataHead }}</span>
<sc-if value="{{ hasMore }}" hint-placeholder-val="{{ true }}"><span style="font-size: 13px; line-height: 18px; color: ${t.ink2}">{{ dataMore }}</span></sc-if>
<a href="#" style="margin-top: 4px; min-height: 24px; display: flex; align-items: center; gap: 2px; font-size: 13px; line-height: 18px; font-weight: 600; color: ${t.tint}">全部组合${svg(IC.right, { size: 14, w: 2.2 })}</a>
</div>`);
};
const wakeScript = (t) => `<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":390,"height":844}}'>
class Component extends DCLogic {
state = { light: true, vibe: true, sound: true, move: true };
plan(on) {
const CH = ${JSON.stringify(CH)};
const DATA = ${JSON.stringify(DATA)};
const planOf = ${planOf.toString()};
return planOf(on);
}
flip(k) {
const s = this.state;
const left = ['light', 'vibe', 'sound', 'move'].filter((x) => s[x]).length;
if (s[k] && left === 1) return;
this.setState({ [k]: !s[k] });
}
renderVals() {
const s = this.state;
const on = ['light', 'vibe', 'sound', 'move'].filter((k) => s[k]);
const p = this.plan(on);
const UI = { '灯渐亮': '灯光渐亮', '间隔弱振动': '弱振动', '旋律': '旋律', '床体动作一次': '床体动作', '保底铃声': '保底铃声', '强振动': '强振动', '保底铃声（床补上）': '保底铃声', '床体再动作一次': '床体动作' };
const say = (a) => (a.length ? a.map((x) => UI[x]).join('、') : '无');
const kind = p.data[0];
let more = '';
if (p.forced) more = '声音、振动均未选，保底铃声自动启用';
else if (kind === 'none' && s.sound) more = '声音单独使用有实验数据';
else if (kind === 'weak') more = '仅 1 项小型实验';
else if (p.key === 'vibe') more = '效果因人而异';
else if (kind === 'yes' && on.length > 1) more = '与声音单独使用对比';
const vals = {
preText: say(p.pre), preColor: p.pre.length ? '${t.ink}' : '${t.ink3}',
stirText: say(p.stir), stirColor: p.stir.length ? '${t.ink}' : '${t.ink3}',
atText: say(p.at), atTag: p.forced ? '未醒时 · 自动启用' : '未醒时', againText: say(p.again),
dataHead: kind === 'yes' ? '有实验数据' : kind === 'weak' ? '实验数据有限' : '暂无实验数据',
dataMore: more, hasMore: more !== '',
};
['light', 'vibe', 'sound', 'move'].forEach((k) => {
const y = s[k];
vals[k + 'On'] = y;
vals[k + 'Flip'] = () => this.flip(k);
vals[k + 'State'] = y ? '开' : '关';
vals[k + 'Bg'] = y ? '${t.tintFill}' : '${t.card}';
vals[k + 'Fg'] = y ? '${t.onTint}' : '${t.ink}';
vals[k + 'Chip'] = y ? '${t.onChip}' : '${t.fill}';
vals[k + 'Sub'] = y ? '${t.onSub}' : '${t.ink2}';
});
return vals;
}
}
</script>`;

// ───────────────────────── 7 记录（线框叫「昨晚的记录」） ─────────────────────────
const logBody = (t) => {
  const used = WAKE.leaveAt - WAKE.stirAt;
  const list = [
    ['22:40', '背板抬起', '按键'],
    ['23:28', '灯光调暗、背板放平', '按键（准备入睡）'],
    ['23:51', '灯光关闭', '入睡'],
    ['03:12', '起夜灯亮起', '离床'],
    [T0, '灯光渐亮、弱振动', `提前唤醒 ${WAKE.lead} 分钟`],
    [clock(WAKE.stirAt), '旋律、床体动作', '体动', true],
    [clock(WAKE.keyAt), '声音、振动停止', '推迟键'],
    [clock(END), '声音、强振动、床体动作', '推迟结束'],
    [clock(WAKE.leaveAt), '唤醒结束', '离床'],
  ];
  const item = ([time, act, why, open], i) => {
    const line = `<div style="display: flex; gap: 12px; min-height: 46px">
<div style="width: 40px; flex: none; padding-top: 5px; font-size: 13px; line-height: 20px; color: ${t.ink2}; font-variant-numeric: tabular-nums; text-align: right">${time}</div>
<div style="width: 9px; flex: none; display: flex; flex-direction: column; align-items: center">
<span style="width: 1px; height: 10px; background: ${i === 0 ? 'transparent' : t.line}"></span>
<span style="width: 9px; height: 9px; border-radius: 50%; box-sizing: border-box; border: 2px solid ${t.tint}; background: ${open ? t.tint : t.card}"></span>
<span style="width: 1px; flex: 1; background: ${i === list.length - 1 || open ? 'transparent' : t.line}"></span>
</div>
<div style="flex: 1; min-width: 0; padding: 4px 0; display: flex; flex-direction: column"><span style="font-size: 15px; line-height: 20px${open ? '; font-weight: 600' : ''}">${act}</span><span style="font-size: 13px; line-height: 18px; color: ${t.ink2}">${why}</span></div>
</div>`;
    if (!open) return line;
    return `<div style="margin: 4px -8px; padding: 0 8px 8px; border-radius: 18px; background: ${t.tintSoft}; display: flex; flex-direction: column">
${line}
<div style="padding-left: 61px; display: flex; align-items: center; justify-content: space-between; gap: 8px">
<button type="button" style="height: 44px; padding: 0; border: 0; background: transparent; display: flex; align-items: center; cursor: pointer"><span style="height: 34px; padding: 0 14px; border-radius: 999px; background: ${t.card}; color: ${t.tint}; font-size: 15px; line-height: 20px; font-weight: 600; display: flex; align-items: center">纠错</span></button>
<span style="font-size: 13px; line-height: 18px; color: ${t.ink2}">下次幅度减半</span>
</div>
</div>`;
  };
  return `${column(`${safeTop}
${bigTitle(t, '记录', '昨晚')}
<div style="margin: 0 16px; background: ${t.card}; border-radius: 26px; padding: 14px 20px 16px; display: flex; align-items: flex-end; justify-content: space-between; gap: 12px">
<div style="display: flex; flex-direction: column; gap: 2px"><span style="font-size: 13px; line-height: 18px; color: ${t.ink2}">起床用时</span><span style="display: flex; align-items: baseline; gap: 6px"><span style="font-size: 44px; line-height: 46px; font-weight: 600; letter-spacing: -1px; font-variant-numeric: tabular-nums">${used}</span><span style="font-size: 17px; line-height: 22px; font-weight: 600">分钟</span></span></div>
<span style="font-size: 13px; line-height: 18px; color: ${t.ink2}; text-align: right; padding-bottom: 4px">近两周平均<br>21 分钟</span>
</div>
${gap(12)}
${card(t, list.map(item).join('\n'), 'padding: 8px 16px')}`)}
${tabbar(t, 'log', LINKS)}`;
};

// ───────────────────────── 1–3 首次设置 ─────────────────────────
const stepsDots = (t, n) =>
  `<div role="img" aria-label="第 ${n} 步，共 3 步" style="display: flex; gap: 6px">${[1, 2, 3].map((i) => `<span style="width: ${i === n ? 22 : 8}px; height: 8px; border-radius: 999px; background: ${i <= n ? t.tint : t.track}"></span>`).join('')}</div>`;
const setupNav = (t, n, backHref) =>
  `<div style="height: 44px; padding: 0 16px 8px; display: flex; align-items: center; justify-content: space-between">${backHref ? circleLink(t, IC.left, '上一步', backHref) : '<span style="width: 44px"></span>'}${stepsDots(t, n)}<span style="width: 44px"></span></div>`;

const setup1 = (t) => {
  const done = `<span style="display: flex; align-items: center; gap: 4px; font-size: 15px; line-height: 20px; color: ${t.ink2}; flex: none">${svg(IC.check, { size: 16, w: 2.2, color: t.tint })}已测试</span>`;
  const tryIt = `<button type="button" style="flex: none; height: 44px; padding: 0; border: 0; background: transparent; display: flex; align-items: center; cursor: pointer"><span style="height: 34px; padding: 0 16px; border-radius: 999px; background: ${t.tintFill}; color: ${t.onTint}; font-size: 15px; line-height: 20px; font-weight: 600; display: flex; align-items: center">测试</span></button>`;
  const todo = `<span style="font-size: 15px; line-height: 20px; color: ${t.ink3}; flex: none">未测试</span>`;
  const bed = `<div style="margin: 0 16px; height: 164px; background: ${t.card}; border-radius: 26px; display: flex; align-items: center; justify-content: center">
<svg width="322" height="116" viewBox="0 0 300 108" fill="none" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="床体侧视图，背板与腿板抬起" style="display: block">
<path d="M8 100h284" stroke="${t.line}" stroke-width="1.5"></path>
<path d="M52 86v14M262 86v14" stroke="${t.ink2}" stroke-width="2"></path>
<rect x="36" y="78" width="242" height="8" rx="4" stroke="${t.ink2}" stroke-width="2"></rect>
<rect x="28" y="20" width="8" height="66" rx="4" stroke="${t.ink2}" stroke-width="2"></rect>
<path d="M40 22h18" stroke="${t.ink2}" stroke-width="4"></path>
<path d="M58 72h212" stroke="${t.line}" stroke-width="2" stroke-dasharray="1 7"></path>
<path d="M58 42l84 28l54-12l74 14" stroke="${t.tint}" stroke-width="10"></path>

</svg>
</div>`;
  return `${column(`${safeTop}
${setupNav(t, 1)}
${bigTitle(t, '设备检测', '逐项测试，需在床边')}
${bed}
${gap(12)}
${card(
  t,
  rows(t, [
    row(t, '床头灯', { right: done }),
    row(t, '振动', { right: done }),
    row(t, '声音', { right: done }),
    row(t, '背板与腿板', { sub: '抬腿、抬背、侧翻各一次，可随时停止', right: tryIt }),
    row(t, '起夜灯', { right: todo }),
  ]),
)}
<p style="margin: 0; padding: 10px 32px 0; font-size: 13px; line-height: 18px; color: ${t.ink2}">设置存储在床体，断网可用</p>`)}
${bottomAction(t, '下一步', 'Setup2.dc.html')}`;
};

const setup2 = (t) => {
  const side = (label, on, arrow) => `<button type="button" aria-pressed="${on}" style="height: 204px; padding: 16px 0 14px; border-radius: 26px; box-sizing: border-box; border: 2px solid ${on ? t.tint : 'transparent'}; background: ${on ? t.tintSoft : t.card}; display: flex; flex-direction: column; align-items: center; justify-content: space-between; cursor: pointer; color: ${on ? t.tint : t.ink2}">
<svg width="124" height="124" viewBox="0 0 124 124" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display: block"><rect x="30" y="8" width="64" height="108" rx="12" fill="${t.card}"></rect><rect x="40" y="18" width="44" height="18" rx="7"></rect><path d="${arrow}"></path></svg>
<span style="display: flex; align-items: center; gap: 6px; font-size: 17px; line-height: 22px; font-weight: ${on ? 600 : 400}; color: ${on ? t.tint : t.ink}">${on ? svg(IC.check, { size: 18, w: 2.4 }) : ''}${label}</span>
</button>`;
  return `${column(`${safeTop}
${setupNav(t, 2, 'Setup1.dc.html')}
${bigTitle(t, '下床侧', '床体动作向此侧翻转')}
<div role="group" aria-label="下床侧" style="margin: 0 16px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px">
${side('左侧', false, 'M30 70H6M14 62l-8 8l8 8')}
${side('右侧', true, 'M94 70h24M110 62l8 8l-8 8')}
</div>
${gap(12)}
${card(t, rows(t, [row(t, '起床时间', { right: value(t, T1, true) }), row(t, '提前唤醒', { right: value(t, `${WAKE.lead} 分钟`, true) })]))}`)}
${bottomAction(t, '下一步', 'Setup3.dc.html')}`;
};

const setup3 = (t) => `${column(`${safeTop}
${setupNav(t, 3, 'Setup2.dc.html')}
${bigTitle(t, '自动动作', '逐项授权，可随时更改')}
${card(
  t,
  rows(t, [
    row(t, '床体动作', { sub: '唤醒时抬腿、抬背、侧翻，随后放平', right: toggle(t, true, '床体动作') }),
    row(t, '定时放平', { sub: '23:30 背板放平、灯光调暗', right: toggle(t, true, '定时放平') }),
    row(t, '入睡后放平', { sub: '半躺入睡时缓慢放平，仅一次', right: toggle(t, true, '入睡后放平') }),
    row(t, '起夜灯', { sub: '离床亮起，回床熄灭', right: toggle(t, true, '起夜灯') }),
  ]),
)}
<p style="margin: 0; padding: 10px 32px 0; font-size: 13px; line-height: 18px; color: ${t.ink2}">自动动作后可按床边撤销键恢复，仅睡前有效</p>`)}
${bottomAction(t, '完成', 'Main.dc.html')}`;

// ───────────────────────── 8 设置 ─────────────────────────
const settingsBody = (t) => `${column(`${safeTop}
${bigTitle(t, '设置')}
${sectionHead(t, '睡前')}
${card(t, rows(t, [row(t, '定时放平', { sub: '23:30', right: toggle(t, true, '定时放平') }), row(t, '起夜灯', { right: toggle(t, true, '起夜灯') })]))}
${gap(20)}
${sectionHead(t, '唤醒')}
${card(t, rows(t, [row(t, '下床侧', { right: value(t, '右侧', true) }), row(t, '床体动作', { right: toggle(t, true, '床体动作') })]))}
${gap(20)}
${sectionHead(t, '通用')}
${card(
  t,
  rows(t, [
    row(t, '自动动作', { sub: '按已授权项目自动执行', right: toggle(t, true, '自动动作') }),
    row(t, '记录', { right: toggle(t, true, '记录') }),
    row(t, '数据管理', { right: svg(IC.right, { size: 18, w: 2, color: t.ink3 }) }),
  ]),
)}
<p style="margin: 0; padding: 14px 32px 0; font-size: 13px; line-height: 18px; color: ${t.ink2}; text-align: center">设置存储在床体，断网可用</p>`)}
${tabbar(t, 'set', LINKS)}`;

// ───────────────────────── 视觉规则 ─────────────────────────
const rulesBody = () => {
  const t = LIGHT;
  const block = (title, inner, extra = '') => `<section style="background: ${t.card}; border-radius: 26px; padding: 18px 20px 20px; display: flex; flex-direction: column; gap: 14px; ${extra}">
<h2 style="margin: 0; font-size: 15px; line-height: 20px; font-weight: 600">${title}</h2>
${inner}
</section>`;
  const note = (s) => `<p style="margin: 0; font-size: 13px; line-height: 18px; color: ${t.ink2}">${s}</p>`;
  const sw = (c, name, code, border = false) =>
    `<div style="display: flex; flex-direction: column; gap: 6px; flex: 1; min-width: 0"><span style="height: 44px; border-radius: 14px; background: ${c}; ${border ? `box-shadow: inset 0 0 0 1px ${t.sep}` : ''}"></span><span style="font-size: 13px; line-height: 18px">${name}</span><span style="font-size: 11px; line-height: 13px; color: ${t.ink2}; font-variant-numeric: tabular-nums">${code}</span></div>`;
  const nest = `<div style="width: 232px; height: 150px; border-radius: 44px; background: ${t.bg}; padding: 8px; box-sizing: border-box; display: flex">
<div style="flex: 1; border-radius: 36px; background: ${t.card}; padding: 10px; display: flex; box-shadow: 0 2px 10px rgba(15,19,23,0.08)">
<div style="flex: 1; border-radius: 26px; background: ${t.bg}; padding: 8px; display: flex">
<div style="flex: 1; border-radius: 18px; background: ${t.tint}"></div>
</div>
</div>
</div>`;
  const type = (size, lh, w, s) => `<div style="display: flex; align-items: baseline; gap: 12px"><span style="width: 52px; flex: none; font-size: 11px; line-height: 13px; color: ${t.ink2}; font-variant-numeric: tabular-nums">${size} / ${lh}</span><span style="font-size: ${size}px; line-height: ${lh}px; font-weight: ${w}">${s}</span></div>`;
  const layers = `<div style="position: relative; height: 150px; border-radius: 22px; overflow: hidden; background: ${t.bg}; display: flex; flex-direction: column; gap: 8px; padding: 12px; box-sizing: border-box">
<div style="height: 40px; border-radius: 14px; background: ${t.card}; display: flex; align-items: center; padding: 0 14px; font-size: 13px; color: ${t.ink2}">内容层：实色的卡片</div>
<div style="height: 40px; border-radius: 14px; background: ${t.card}; display: flex; align-items: center; gap: 8px; padding: 0 14px"><span style="width: 96px; height: 8px; border-radius: 999px; background: ${t.tint}"></span><span style="width: 60px; height: 8px; border-radius: 999px; background: ${t.line}"></span></div>
<div style="height: 40px; border-radius: 14px; background: ${t.card}; display: flex; align-items: center; gap: 8px; padding: 0 14px"><span style="width: 140px; height: 8px; border-radius: 999px; background: ${t.ink}"></span><span style="width: 44px; height: 8px; border-radius: 999px; background: ${t.tint}"></span></div>
<div style="position: absolute; left: 40px; right: 40px; bottom: 14px; height: 48px; border-radius: 999px; display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 600; ${glass(t)}">控件层：半透明的玻璃</div>
</div>`;
  const icons = ['light', 'vibe', 'sound', 'move', 'floor', 'sunrise', 'list', 'sliders', 'check', 'right']
    .map((k) => `<span style="width: 44px; height: 44px; border-radius: 14px; background: ${t.bg}; display: flex; align-items: center; justify-content: center">${svg(IC[k])}</span>`)
    .join('');
  const tileDemo = (on, label) =>
    `<span style="width: 96px; height: 64px; border-radius: 18px; padding: 10px 12px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; background: ${on ? t.tint : t.bg}; color: ${on ? t.onTint : t.ink}"><span style="font-size: 11px; line-height: 13px; font-weight: 600; align-self: flex-end">${on ? '开' : '关'}</span><span style="font-size: 15px; line-height: 20px; font-weight: 600">${label}</span></span>`;
  return `<div style="height: 100%; box-sizing: border-box; padding: 28px; display: flex; flex-direction: column; gap: 16px">
<div style="display: flex; flex-direction: column; gap: 4px; padding: 0 4px">
<h1 style="margin: 0; font-size: 28px; line-height: 34px; font-weight: 700">视觉规则</h1>
<p style="margin: 0; font-size: 15px; line-height: 20px; color: ${t.ink2}">两层 · 一个颜色 · 圆角一层套一层 · 字号照系统的文字样式 · 文案用名词</p>
</div>
<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px">
${block('两层', `${layers}${note('卡片不用玻璃。玻璃只给浮在内容上面的导航、按钮和浮层，玻璃上不再叠玻璃。')}`)}
${block('圆角', `<div style="display: flex; gap: 16px; align-items: center">${nest}<div style="display: flex; flex-direction: column; gap: 4px; font-size: 13px; line-height: 18px; font-variant-numeric: tabular-nums"><span>屏 44</span><span>浮层 36</span><span>卡片 26</span><span>卡片里的块 18</span></div></div>${note('内圆角 = 外圆角 − 间距。按钮、开关、分段、标签栏一律胶囊形。')}`)}
${block(
  '颜色',
  `<div style="display: flex; gap: 10px">${sw(t.bg, '底', '#EEF0F3', true)}${sw(t.card, '卡片', '#FFFFFF', true)}${sw(t.ink, '字', '#0F1317')}${sw(t.ink2, '次要的字', '#4B525C')}${sw(t.tint, '石板蓝', '#2F5F86')}</div>
<div style="display: flex; gap: 10px">${sw(DARK.bg, '深色底', '#07090B')}${sw(DARK.card, '深色卡片', '#161A1F')}${sw(DARK.ink, '深色字', '#F1F3F5', true)}${sw(DARK.tintFill, '蓝色面', '#3A6F99')}${sw(DARK.tint, '蓝色字', '#8FBEDD')}</div>
${note('石板蓝只给主按钮和「开」的状态。次要的字对底色都在 4.5:1 以上。')}`,
)}
${block('字号', `<div style="display: flex; flex-direction: column; gap: 6px">${type(34, 41, 700, '唤醒方式')}${type(22, 28, 700, '推迟时间 20 分钟')}${type(17, 22, 400, '提前唤醒')}${type(15, 20, 400, '灯光渐亮、弱振动')}${type(13, 18, 400, '12 月 12 日设定')}${type(11, 13, 500, '唤醒 · 记录 · 设置')}</div>${note('数字用等宽数字。一屏里最多三级字号。')}`)}
${block(
  '控件',
  `<div style="display: flex; align-items: center; gap: 14px; flex-wrap: wrap">${toggle(t, true, '开')}${toggle(t, false, '关')}${segmented(t, [0, 10, 20, 30], 10, '分段')}</div>
<div style="display: flex; align-items: center; gap: 14px"><span style="width: 150px; display: flex; flex-direction: column">${primary(t, '下一步', '#')}</span>${tileDemo(true, '灯光')}${tileDemo(false, '振动')}</div>
${note('能点的地方高度不小于 44。一屏只有一个主按钮。')}`,
)}
${block('图标', `<div style="display: flex; gap: 8px; flex-wrap: wrap">${icons}</div>${note('24 格，线宽 1.8，圆头。只画线，不填色。')}`)}
${block('文案', `<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px"><ul style="margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 8px; font-size: 15px; line-height: 20px">${['标题和设置项用名词，说这一项是什么', '按钮用动词，两三个字', '开关的名字是功能名，说明只写开着时的效果', '不称呼「你」，不写过程和场景', '一样东西只有一个叫法', '并列用顿号，单独一行不加句号'].map((x) => `<li style="display: flex; gap: 10px"><span aria-hidden="true" style="flex: none; width: 5px; height: 5px; margin-top: 8px; border-radius: 50%; background: ${t.tint}"></span><span>${x}</span></li>`).join('')}</ul><div style="display: flex; flex-direction: column">${[['唤醒用哪几样', '唤醒方式'], ['你从哪一侧下床', '下床侧'], ['这些动作床会自己做', '自动动作'], ['还没醒：保底铃声，强振动', '保底铃声、强振动 · 未醒时'], ['这个不对', '纠错'], ['下一次睡前存到床上', '睡前同步到床']].map(([a, b], i) => `<div style="display: flex; align-items: baseline; gap: 10px; padding: 7px 0; ${i ? `border-top: 1px solid ${t.sep}` : ''}"><span style="flex: 1; min-width: 0; font-size: 13px; line-height: 18px; color: ${t.ink3}; text-decoration: line-through">${a}</span><span style="flex: 1; min-width: 0; font-size: 15px; line-height: 20px; font-weight: 600">${b}</span></div>`).join('')}</div></div>`, 'grid-column: 1 / -1')}
</div>
</div>`;
};

// ───────────────────────── 写文件 ─────────────────────────
const RULES_H = 1290;
const boards = [
  ['Main.dc.html', '04 唤醒', page({ title: '唤醒', t: LIGHT, body: planBody(LIGHT, { wakeHref: 'Wake.dc.html', links: LINKS }) }), { link: true }],
  ['Change.dc.html', '06 生效范围', page({ title: '更改的生效范围', t: LIGHT, body: `${planBody(LIGHT, { limit: 20, wakeHref: 'Wake.dc.html', links: LINKS, withTabs: false })}\n${sheet(LIGHT)}` }), { link: true }],
  ['Wake.dc.html', '05 唤醒方式', page({ title: '唤醒方式', t: LIGHT, body: wakeBody(LIGHT, 'Main.dc.html'), script: wakeScript(LIGHT) }), { link: true }],
  ['Log.dc.html', '07 记录', page({ title: '记录', t: LIGHT, body: logBody(LIGHT) }), { link: true }],
  ['Setup1.dc.html', '01 设备检测', page({ title: '首次设置，设备检测', t: LIGHT, body: setup1(LIGHT) }), { link: true }],
  ['Setup2.dc.html', '02 下床侧', page({ title: '首次设置，下床侧', t: LIGHT, body: setup2(LIGHT) }), { link: true }],
  ['Setup3.dc.html', '03 自动动作', page({ title: '首次设置，自动动作', t: LIGHT, body: setup3(LIGHT) }), { link: true }],
  ['Settings.dc.html', '08 设置', page({ title: '设置', t: LIGHT, body: settingsBody(LIGHT) }), { link: true }],
  ['MainDark.dc.html', '04 唤醒 · 深色', page({ title: '唤醒，深色', t: DARK, body: planBody(DARK, { wakeHref: 'WakeDark.dc.html', links: LINKS_DARK }) }), { link: true }],
  ['WakeDark.dc.html', '05 唤醒方式 · 深色', page({ title: '唤醒方式，深色', t: DARK, body: wakeBody(DARK, 'MainDark.dc.html'), script: wakeScript(DARK) }), { link: true }],
  ['Rules.dc.html', '视觉规则', page({ title: '视觉规则', t: LIGHT, body: rulesBody(), w: 860, h: RULES_H }), { w: 860, h: RULES_H, radius: 28 }],
];
const place = [
  [0, 0], [470, 0], [940, 0], [1410, 0],
  [0, 964], [470, 964], [940, 964], [1410, 964],
  [0, 1928], [470, 1928], [940, 1928],
];
const canvas = {
  v: 3,
  createdOnFiles: { v: 1, at: '2026-12-14T19:10:17Z' },
  title: '项目三 App 界面精细设计',
  launch: { view: 'canvas' },
  pages: [],
  boards: Object.fromEntries(
    boards.map(([file, title, , o], i) => [file, { x: place[i][0], y: place[i][1], w: o.w ?? 390, h: o.h ?? 844, title, radius: o.radius ?? 44, ...(o.link ? { is_interactive: true } : {}) }]),
  ),
  order: boards.map(([file]) => file),
  notes: { head: { x: 0, y: -320, text: '项目三 App · 界面精细稿 第一版', kind: 'title1', maxW: 1800 } },
  designSystems: [],
};
mkdirSync(join(OUT, 'project'), { recursive: true });
writeFileSync(join(OUT, 'project', 'canvas.json'), JSON.stringify(canvas, null, 1));
for (const [file, , html] of boards) writeFileSync(join(OUT, 'project', file), html);
console.log(`写出 ${boards.length} 屏与 canvas.json → ${join(OUT, 'project')}`);
for (const [file, title, html] of boards) console.log(`  ${file.padEnd(20)} ${String(html.length).padStart(6)} 字  ${title}`);
