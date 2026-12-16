// 项目三 App 界面精细稿：按 项目三_App规划.md 第 4 节的八屏，出 Claude Design 画布用的文件。
//
// 用法：node scripts/sleep-app/ui/build.mjs <输出目录>
//   写出 <输出目录>/project/canvas.json 与各块画板的 .dc.html：
//     Map 信息层级 · Home 00 主页 · Main 04 唤醒 · Change 06 生效范围 · Wake 05 唤醒方式 · Log、LogNight 07 记录 ·
//     Setup1–3 01–03 首次设置 · Settings 08 设置 · Check 01 设备检测（从设置进）· MainDark 与 WakeDark 04、05 深色 · Rules 视觉规则 ·
//     HomeOff、MainOff 00、04 取消下次唤醒以后 · GetUp、GetUpWork、GetUpRest 09 唤醒时间 · Side、Auto 从设置进 · Data、DataDelete 11 数据管理。
//   三层怎么分、哪一屏从哪里进，见 项目三_App规划.md 第 12 节。屏底没有标签栏：04、07、08 从主页进，左上角返回。
//   时刻取站上 src/lib/site/case-sleep.ts 的 WAKE，与线框（draft.mjs）和案例页是同一个早上。
//   05 唤醒方式能点：四样的开关一变，下面床会做什么跟着变，规则是 src/lib/sleep/wake-plan.ts 的 planOf 放进去的（经打包器去掉类型标注，写法不变）。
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
// 字体、两套颜色、图标：与站上 Lab 3-2 的手机屏共用一份（src/lib/sleep/app-ui.ts）
const { APP_FONT: FONT, APP_LIGHT: LIGHT, APP_DARK: DARK, APP_ICONS: IC } = await server.ssrLoadModule('/src/lib/sleep/app-ui.ts');
// 唤醒时间段的尺子：几何与站上共用一份（src/lib/sleep/wake-window.ts）
const { RULER, marks, share, viewOf } = await server.ssrLoadModule('/src/lib/sleep/wake-window.ts');
// 07 记录：一晚怎么分段、哪几样能调下次，与站上共用
const LV = await server.ssrLoadModule('/src/lib/sleep/log-view.ts');
const { DEFAULT_APP, LAST_NIGHT } = await server.ssrLoadModule('/src/lib/sleep/app-plan.ts');
await server.close();
const { WAKE, clock, snoozeEnd } = CS;
const END = snoozeEnd(WAKE.keyAt, WAKE.limit);
const T0 = clock(-WAKE.lead), T1 = clock(0), T2 = clock(WAKE.limit);
// 举例的这一天是 12 月 14 日周一：昨晚那一次和下次唤醒（周二）都按工作日的时间。休息日的 9:00 是为画板举的例，没有来源
const REST = 90, RANGE = `${T0}–${T1}`, REST_RANGE = `${clock(REST - WAKE.lead)}–${clock(REST)}`, NEXT_DAY = '周二', AFTER_DAY = '周三';

// ───────────────────────── 画法 ─────────────────────────
// 两层：内容层是实色的卡片，浮在上面的返回键和浮层是半透明的玻璃。颜色是一个石板蓝（项目三的颜色），只给主按钮和「开」的状态；红只给不能恢复的「删除」两个字。
// 圆角一层套一层：内圆角 = 外圆角 − 间距（屏 44 → 浮层 36 → 卡片 26 → 卡片里的块 18）；按钮和开关一律胶囊形。
// 字号照 iOS 的文字样式：34 大标题 · 22 · 17 正文 · 15 · 13。次要的字对底色都在 4.5:1 以上。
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
const bigTitle = (t, h, sub, right = '') => `<div style="position: relative; padding: 0 20px 16px; display: flex; flex-direction: column; gap: 4px">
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
const segmented = (t, opts, sel, label, { fill = false, unit = '' } = {}) =>
  `<div role="radiogroup" aria-label="${label}" style="flex: none; display: flex; border-radius: 999px; background: ${t.fill}">${opts
    .map(
      (o) =>
        `<button type="button" role="radio" aria-checked="${o === sel}" style="${fill ? 'flex: 1' : 'width: 46px'}; height: 44px; padding: 3px; border: 0; background: transparent; cursor: pointer"><span style="height: 100%; border-radius: 999px; display: flex; align-items: center; justify-content: center; font-size: 15px; font-weight: ${o === sel ? 600 : 500}; font-variant-numeric: tabular-nums; background: ${o === sel ? t.seg : 'transparent'}; box-shadow: ${o === sel ? t.segShadow : 'none'}; color: ${o === sel ? t.ink : t.ink2}">${o}${unit}</span></button>`,
    )
    .join('')}</div>`;
const primary = (t, label, href) =>
  `<a href="${href}" style="height: 54px; border-radius: 999px; background: ${t.tintFill}; color: ${t.onTint}; font-size: 17px; line-height: 22px; font-weight: 600; display: flex; align-items: center; justify-content: center; box-shadow: ${t.cta}">${label}</a>`;
const bottomAction = (t, label, href) =>
  `<div style="position: absolute; left: 0; right: 0; bottom: 0; padding: 28px 20px 34px; background: linear-gradient(to bottom, rgba(${t.fade},0), rgba(${t.fade},1) 40%)">${primary(t, label, href)}</div>`;
const circleLink = (t, icon, label, href) =>
  `<a href="${href}" aria-label="${label}" style="width: 44px; height: 44px; border-radius: 50%; box-sizing: border-box; display: flex; align-items: center; justify-content: center; color: ${t.ink}; ${glass(t)}">${svg(icon, { size: 22, w: 2 })}</a>`;
/** 左上角的返回：单独一行，大标题在它下面。除主页和首次设置外都用这一个 */
const backNav = (t, href) => `<div style="height: 44px; padding: 0 16px 8px; display: flex; align-items: center">${circleLink(t, IC.left, '返回', href)}</div>`;
const sectionHead = (t, s) => `<h2 style="margin: 0; padding: 0 32px 8px; font-size: 13px; line-height: 18px; font-weight: 500; color: ${t.ink2}">${s}</h2>`;
const gap = (n) => `<div style="height: ${n}px; flex: none"></div>`;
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

/** 唤醒时间段的尺子：下面一条轨，上面一段是唤醒时间段，两头有把手；斜线的一小段是推迟时间，不能拖。at = 起床时间比 7:30 晚多少分钟 */
const ruler = (t, { at = 0, limit = WAKE.limit, off = false, h = 52 } = {}) => {
  const w = { getUp: WAKE.getUp + at, lead: WAKE.lead };
  const view = viewOf(w);
  const x = (m) => `${share(m - view).toFixed(3)}%`;
  const seen = marks(view - RULER.tick, view + RULER.span + RULER.tick);
  const shift = `position: absolute; inset: 0; transform: translateX(${(-share(view - RULER.origin)).toFixed(3)}%)`;
  const left = (m) => `${share(m - RULER.origin).toFixed(3)}%`;
  const grip = (side) => `<span style="position: absolute; ${side}: 9px; top: 50%; width: 4px; height: 20px; margin-top: -10px; border-radius: 999px; background: ${t.onTint}"></span>`;
  const fade = '-webkit-mask-image: linear-gradient(to right, transparent, #000 24px, #000 calc(100% - 24px), transparent); mask-image: linear-gradient(to right, transparent, #000 24px, #000 calc(100% - 24px), transparent)';
  return `<div role="img" aria-label="唤醒时间段，${clock(at - WAKE.lead)} 至 ${clock(at)}" style="display: flex; flex-direction: column; gap: 6px">
<div style="position: relative; height: ${h}px; border-radius: 18px; background: ${t.fill}; overflow: hidden">
<div style="${shift}">${seen.map((m) => `<span style="position: absolute; left: ${left(m.at)}; bottom: 0; width: 1px; height: ${m.label ? 14 : 8}px; background: ${t.line}"></span>`).join('')}</div>
${limit && !off ? `<span style="position: absolute; left: ${x(w.getUp)}; width: ${share(limit).toFixed(3)}%; top: 0; bottom: 0; background: repeating-linear-gradient(135deg, ${t.tint} 0 2px, transparent 2px 6px); opacity: 0.5"></span>` : ''}
<span style="position: absolute; left: ${x(w.getUp - w.lead)}; width: ${share(w.lead).toFixed(3)}%; top: 0; bottom: 0; box-sizing: border-box; border-radius: 18px; background: ${off ? t.track : `linear-gradient(to right, rgba(255,255,255,0.26), rgba(255,255,255,0)), ${t.tintFill}`}">${off ? '' : `${grip('left')}${grip('right')}`}</span>
</div>
<div style="position: relative; height: 16px; overflow: hidden; font-size: 12px; line-height: 16px; color: ${t.ink2}; font-variant-numeric: tabular-nums; ${fade}"><div style="${shift}">${seen.filter((m) => m.label).map((m) => `<span style="position: absolute; left: ${left(m.at)}; transform: translateX(-50%)">${clock(m.at - WAKE.getUp)}</span>`).join('')}</div></div>
</div>`;
};

// ───────────────────────── 4 唤醒（线框叫「明早的计划」；06、09 在它上面加一张浮层） ─────────────────────────
// 上面一张卡只管下一次：直接拖这一次的唤醒时间段，或点大数字只定起床时间；取消这一次。下面一张卡：工作日、休息日各自的唤醒时间段，和两种日子共用的两项。
// off = 下次唤醒已取消：只换上面那张卡里的字，卡的高度和按钮的位置不变。
const planBody = (t, { limit = WAKE.limit, off = false, wakeHref, backHref, getUpHref = '#', workHref = '#', restHref = '#', offHref = '#' }) => {
  const status = `<span style="display: flex; align-items: center; gap: 4px; font-size: 13px; line-height: 18px; color: ${t.ink2}; flex: none">${svg(IC.check, { size: 15, w: 2.2, color: t.tint })}已同步</span>`;
  const heroCard = (inner) => `<div style="margin: 0 16px; background: ${t.card}; border-radius: 26px; padding: 16px 20px 18px; display: flex; flex-direction: column; gap: 14px">
${inner}
</div>`;
  const heroTop = (label, big) => `<div style="display: flex; flex-direction: column; gap: 2px"><span style="font-size: 13px; line-height: 18px; color: ${t.ink2}; font-variant-numeric: tabular-nums">${label}</span>${big}</div>`;
  const heroKey = (label, bg, color) => `<a href="${offHref}" style="height: 44px; border-radius: 999px; background: ${bg}; color: ${color}; font-size: 15px; line-height: 20px; font-weight: 600; display: flex; align-items: center; justify-content: center">${label}</a>`;
  const info = (text) => `<div style="height: 20px; font-size: 15px; line-height: 20px; color: ${t.ink2}; font-variant-numeric: tabular-nums">${text}</div>`;
  const big = (text) => `<span style="font-size: 44px; line-height: 52px; font-weight: 600; letter-spacing: -1px; font-variant-numeric: tabular-nums">${text}</span>`;
  const hero = off
    ? heroCard(`<div style="display: flex; flex-direction: column; gap: 4px">${heroTop(`下次唤醒 · ${NEXT_DAY} ${RANGE}`, big('已取消'))}
${info(`${AFTER_DAY} ${RANGE} 照常`)}</div>
${ruler(t, { limit, off })}
${heroKey('恢复下次唤醒', t.tintFill, t.onTint)}`)
    : heroCard(`<div style="display: flex; flex-direction: column; gap: 4px"><a href="${getUpHref}" aria-label="下次唤醒时间，${NEXT_DAY} ${RANGE}" style="display: flex; align-items: flex-end; justify-content: space-between">
${heroTop(`下次唤醒 · ${NEXT_DAY}`, big(RANGE))}
<span aria-hidden="true" style="width: 44px; height: 44px; margin-bottom: 4px; border-radius: 50%; background: ${t.fill}; display: flex; align-items: center; justify-content: center; color: ${t.ink2}">${svg(IC.right, { size: 20, w: 2 })}</span>
</a>
${info(`将在这段时间内唤醒${limit ? `，推迟后最晚 ${clock(limit)}` : ''}`)}</div>
${ruler(t, { limit })}
${heroKey('取消下次唤醒', t.fill, t.ink)}`);
  const settings = card(
    t,
    rows(t, [
      `<a href="${workHref}" style="display: block">${row(t, '工作日唤醒时间', { right: value(t, RANGE, true) })}</a>`,
      `<a href="${restHref}" style="display: block">${row(t, '休息日唤醒时间', { right: value(t, REST_RANGE, true) })}</a>`,
      row(t, '推迟时间', { sub: '分钟', h: 64, right: segmented(t, [0, 10, 20, 30], limit, '推迟时间，分钟') }),
      `<a href="${wakeHref}" style="min-height: 52px; display: flex; align-items: center; justify-content: space-between; gap: 12px"><span style="font-size: 17px; line-height: 22px">唤醒方式</span>${value(t, '全部', true)}</a>`,
    ]),
  );
  return column(`${safeTop}
${backNav(t, backHref)}
${bigTitle(t, '唤醒', '12 月 12 日设定', status)}
${hero}
${gap(12)}
${settings}`);
};

/** 浮层的外壳，各张共用：把手、标题行、主体、屏底的键。sub 是标题下的一行；close 为假时没有右上角的关闭；foot 不给就是「完成」。
 *  底内边距 25 = 34 的安全区 − 浮层离屏边 8 − 边线 1，屏底的键一律在 756–810。 */
const sheet = (t, { title, sub, body, back, close = true, role = 'dialog', foot }) => `<div aria-hidden="true" style="position: absolute; inset: 0; background: ${t.dim}"></div>
<div role="${role}" aria-label="${title}" style="position: absolute; left: 8px; right: 8px; bottom: 8px; border-radius: 36px; padding: 8px 16px 25px; display: flex; flex-direction: column; background: ${t.sheet}; -webkit-backdrop-filter: blur(30px) saturate(1.7); backdrop-filter: blur(30px) saturate(1.7); border: 1px solid ${t.glassLine}; box-shadow: 0 -6px 40px rgba(15,19,23,0.22), ${t.glassTop}">
<div aria-hidden="true" style="align-self: center; width: 36px; height: 5px; border-radius: 999px; background: ${t.track}"></div>
<div style="min-height: 44px; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 4px 12px">
<div style="display: flex; flex-direction: column; gap: 2px"><h2 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 700">${title}</h2>${sub ? `<p style="margin: 0; font-size: 15px; line-height: 20px; color: ${t.ink2}">${sub}</p>` : ''}</div>
${close ? `<a href="${back}" aria-label="关闭" style="width: 44px; height: 44px; flex: none; display: flex; align-items: center; justify-content: center"><span style="width: 30px; height: 30px; border-radius: 50%; background: ${t.fill}; display: flex; align-items: center; justify-content: center; color: ${t.ink2}">${svg(IC.close, { size: 16, w: 2.2 })}</span></a>` : ''}
</div>
${body}
${foot ?? primary(t, '完成', back)}
</div>`;
const option = (t, label, on) =>
  `<button type="button" role="radio" aria-checked="${on}" style="min-height: 56px; padding: 0; border: 0; background: transparent; display: flex; align-items: center; justify-content: space-between; cursor: pointer; text-align: left"><span style="font-size: 17px; line-height: 22px; font-weight: ${on ? 600 : 400}">${label}</span><span style="width: 24px; height: 24px; border-radius: 50%; box-sizing: border-box; display: flex; align-items: center; justify-content: center; background: ${on ? t.tintFill : 'transparent'}; border: ${on ? '0' : `2px solid ${t.track}`}; color: ${t.onTint}">${on ? svg(IC.check, { size: 16, w: 2.6 }) : ''}</span></button>`;
/** 生效范围：06 用，默认「以后每次」。唤醒时间（09）不问：从哪里进就改哪一个 */
const scopeGroup = (t) => `<div role="radiogroup" aria-label="生效范围" style="background: ${t.card}; border-radius: 20px; padding: 0 16px; display: flex; flex-direction: column">
${option(t, '仅下次唤醒', false)}
${sepLine(t)}
${option(t, '以后每次', true)}
</div>`;
/** 06：改推迟时间时问 */
const limitSheet = (t) => sheet(t, {
  title: '推迟时间 20 分钟',
  back: 'Main.dc.html',
  body: `${scopeGroup(t)}
${gap(16)}`,
});
/** 09 的滚轮：一列时刻，每行 44，5 分钟一行，中间一行是选中的 */
const wheel = (t, list, sel, label) => `<div role="listbox" aria-label="${label}" style="background: ${t.card}; border-radius: 20px; padding: 18px 12px; display: flex; flex-direction: column; font-variant-numeric: tabular-nums">${list
  .map((v) => `<button type="button" role="option" aria-selected="${v === sel}" style="height: 44px; padding: 0; border: 0; border-radius: 999px; background: ${v === sel ? t.fill : 'transparent'}; cursor: pointer; ${v === sel ? `font-size: 28px; line-height: 34px; font-weight: 600; letter-spacing: -0.5px; color: ${t.ink}` : `font-size: 22px; line-height: 28px; font-weight: 400; color: ${t.ink3}`}">${v}</button>`)
  .join('')}</div>`;
/** 09 唤醒时间：两种改法。时间段 = 在尺子上拖，起床时间 = 只定一个时刻，时间段由它往前推。上面的大数字两种改法都写着时间段。
 *  next 只改下一次（点 04 的大数字，尺子 04 上已经有了，所以先开「起床时间」），work、rest 改以后每个工作日、休息日（点 04 的那一行，先开「时间段」） */
const GET_UP = { next: ['唤醒时间', '仅下次唤醒', 0, 'time'], work: ['工作日唤醒时间', '周一至周五', 0, 'range'], rest: ['休息日唤醒时间', '周六、周日', REST, 'range'] };
const getUpSheet = (t, kind) => {
  const [title, sub, at, by] = GET_UP[kind];
  const body = by === 'time'
    ? wheel(t, [clock(at - 5), clock(at), clock(at + 5)], clock(at), '起床时间')
    : `<div style="height: 168px; box-sizing: border-box; padding: 12px 16px 0; display: flex; flex-direction: column; gap: 14px">${ruler(t, { at, h: 64 })}<p style="margin: 0; font-size: 13px; line-height: 18px; text-align: center; color: ${t.ink2}; font-variant-numeric: tabular-nums">时长 ${WAKE.lead} 分钟</p></div>`;
  return sheet(t, { title, sub, back: 'Main.dc.html', body: `${segmented(t, ['时间段', '起床时间'], by === 'time' ? '起床时间' : '时间段', '设定方式', { fill: true })}
${gap(12)}
<div style="background: ${t.card}; border-radius: 20px; padding-top: 16px; display: flex; flex-direction: column">
<div style="display: flex; flex-direction: column; align-items: center; gap: 2px"><span style="font-size: 34px; line-height: 41px; font-weight: 600; letter-spacing: -0.5px; font-variant-numeric: tabular-nums">${clock(at - WAKE.lead)}–${clock(at)}</span><span style="font-size: 15px; line-height: 20px; color: ${t.ink2}">将在这段时间内唤醒</span></div>
${body}
</div>
${gap(16)}` });
};
/** 下床侧的一块：02 和从设置进的浮层共用。枕头画在下面，图的左右就是平躺的人自己的左右（night-sim.ts：+1 = 躺着的人的右手边） */
const sideTile = (t, side, on, { h = 204, r = 26 } = {}) => {
  const [label, arrow] = side === 'left' ? ['左侧', 'M30 54H6M14 46l-8 8l8 8'] : ['右侧', 'M94 54h24M110 46l8 8l-8 8'];
  return `<button type="button" aria-pressed="${on}" style="height: ${h}px; padding: 16px 0 14px; border-radius: ${r}px; box-sizing: border-box; border: 2px solid ${on ? t.tint : 'transparent'}; background: ${on ? t.tintSoft : t.card}; display: flex; flex-direction: column; align-items: center; justify-content: space-between; cursor: pointer; color: ${on ? t.tint : t.ink2}">
<svg width="124" height="124" viewBox="0 0 124 124" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display: block"><rect x="30" y="8" width="64" height="108" rx="12" fill="${t.card}"></rect><rect x="40" y="88" width="44" height="18" rx="7"></rect><path d="M30 78h64M30 70h64"></path><path d="${arrow}"></path></svg>
<span style="display: flex; align-items: center; gap: 6px; font-size: 17px; line-height: 22px; font-weight: ${on ? 600 : 400}; color: ${on ? t.tint : t.ink}">${on ? svg(IC.check, { size: 18, w: 2.4 }) : ''}${label}</span>
</button>`;
};
const sideSheet = (t) => sheet(t, { title: '下床侧', sub: '床体动作向此侧翻转', back: 'Settings.dc.html', body: `<div role="group" aria-label="下床侧" style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px">
${sideTile(t, 'left', false, { h: 180, r: 20 })}
${sideTile(t, 'right', true, { h: 180, r: 20 })}
</div>
${gap(16)}` });
/** 删除的确认：「删除」在上，「取消」占别的浮层里「完成」的位置。红只给这两个字 */
const plainPill = (t, label, href, bg, color) => `<a href="${href}" style="height: 54px; border-radius: 999px; background: ${bg}; color: ${color}; font-size: 17px; line-height: 22px; font-weight: 600; display: flex; align-items: center; justify-content: center">${label}</a>`;
const deleteSheet = (t) => sheet(t, { title: '删除全部记录', sub: '删除后无法恢复', back: 'Data.dc.html', close: false, role: 'alertdialog', body: `${plainPill(t, '删除', 'Data.dc.html', t.card, t.danger)}
${gap(12)}`, foot: plainPill(t, '取消', 'Data.dc.html', t.fill, t.ink) });

// ───────────────────────── 5 唤醒方式（能点） ─────────────────────────
const wakeBody = (t, backHref) => {
  const tile = (key, name, sub, icon) => `<button type="button" aria-pressed="{{ ${key}On }}" onClick="{{ ${key}Flip }}" style="height: 110px; border: 0; border-radius: 26px; padding: 14px; text-align: left; cursor: pointer; display: flex; flex-direction: column; justify-content: space-between; background: {{ ${key}Bg }}; color: {{ ${key}Fg }}">
<span style="display: flex; align-items: center; justify-content: space-between"><span style="width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: {{ ${key}Chip }}">${svg(icon, { size: 22 })}</span><span style="font-size: 13px; line-height: 18px; font-weight: 600">{{ ${key}State }}</span></span>
<span style="display: flex; flex-direction: column; gap: 1px"><span style="font-size: 17px; line-height: 22px; font-weight: 600">${name}</span><span style="font-size: 13px; line-height: 18px; color: {{ ${key}Sub }}">${sub}</span></span>
</button>`;
  return column(`${safeTop}
${backNav(t, backHref)}
${bigTitle(t, '唤醒方式', '下次唤醒起生效')}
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
// 上面三个数各和近两周平均比；中间一条是整晚（深 = 睡着，浅 = 清醒，断开 = 离床，圆点 = 床做的动作），游标能拖；
// 下面是这一段里的每一件事，床自己做的动作展开后选下次正常、减半、停用。算法与站上共用 src/lib/sleep/log-view.ts，那一晚是 app-plan.ts 的 LAST_NIGHT。
// zone = 停在哪一段；app = 调过以后的设定（不给就是没调过）
const LOG = LV.viewOfLog(LAST_NIGHT);
const ACT = { ramp: '灯光渐亮', weak: '弱振动', melody: '旋律', move: '床体动作', tone: '保底铃声', strong: '强振动', backUp: '背板抬起', lampDim: '灯光调暗', backFlat: '背板放平', lampOff: '灯光关闭', floorOn: '起夜灯亮起', floorOff: '起夜灯熄灭', stop: '声音、振动停止', end: '唤醒结束' };
const WHY = { lead: '唤醒时间开始', key: '按键', ready: '按键（准备入睡）', asleep: '入睡', leave: '离床', return: '回床', stir: '体动', notAwake: '未醒', snoozeKey: '推迟键', snoozeEnd: '推迟结束' };
const WAYS = { light: '灯光', vibe: '振动', sound: '声音', move: '床体动作', floor: '起夜灯' };
const LEVEL = { full: '正常', half: '减半', off: '停用' };
const ZONE = { evening: '睡前', night: '夜里', morning: '早上' };
const ZONE_HREF = { evening: '#', night: 'LogNight.dc.html', morning: 'Log.dc.html' };
const logBody = (t, zone = 'morning', app = DEFAULT_APP) => {
  const v = LOG;
  const sel = LV.firstOf(v, zone);
  const at = LV.flat(sel.at);
  const min = (x) => clock(x - (8 * 60 + 30));
  const diff = (d, more, less) => (d === 0 ? '持平' : `${d > 0 ? more : less} ${Math.abs(d)} 分钟`);
  const stat = (label, parts, note, grow = 1) => `<div style="flex: ${grow}; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="font-size: 13px; line-height: 18px; color: ${t.ink2}">${label}</span><span style="display: flex; align-items: baseline; gap: 3px; white-space: nowrap">${parts.map(([n, u]) => `<span style="font-size: 28px; line-height: 34px; font-weight: 600; letter-spacing: -0.5px; font-variant-numeric: tabular-nums">${n}</span>${u ? `<span style="font-size: 13px; line-height: 18px; font-weight: 600">${u}</span>` : ''}`).join('')}</span><span style="height: 18px; font-size: 13px; line-height: 18px; color: ${t.ink2}; white-space: nowrap; font-variant-numeric: tabular-nums">${note}</span></div>`;
  const stats = `<div style="margin: 0 16px; background: ${t.card}; border-radius: 26px; padding: 14px 16px 14px 20px; display: flex; gap: 12px">
${stat('睡眠', [[Math.floor(v.sleep / 60), '小时'], [v.sleep % 60, '分']], diff(v.sleep - LV.AVERAGE.sleep, '多', '少'), 1.5)}
${stat('入睡', [[min(v.cuts[1])]], diff(v.cuts[1] - LV.AVERAGE.asleep, '晚', '早'))}
${stat('起床用时', [[LAST_NIGHT.riseMin, '分钟']], diff(LAST_NIGHT.riseMin - LV.AVERAGE.rise, '多', '少'))}
</div>`;
  const left = (x) => `calc(10px + (100% - 20px) * ${LV.shareOf(v, x).toFixed(5)})`;
  const all = LV.ZONES.flatMap((z) => v.entries[z]);
  const bands = ['asleep', 'out'].flatMap((s) => LV.ZONES.flatMap((z) => v.bands[z].filter((b) => b.body === s)))
    .map((b) => `<span style="position: absolute; top: 0; bottom: 0; left: ${left(b.from)}; width: max(3px, calc((100% - 20px) * ${(LV.shareOf(v, b.to) - LV.shareOf(v, b.from)).toFixed(5)})); background: ${b.body === 'asleep' ? t.tint : t.card}"></span>`).join('');
  const dots = all.filter((e) => LV.waysOf(e).length && LV.bodyAt(v, LV.flat(e.at)) !== 'out')
    .map((e) => `<span style="position: absolute; top: 50%; left: ${left(LV.flat(e.at))}; width: 6px; height: 6px; margin: -3px 0 0 -3px; border-radius: 50%; background: ${LV.bodyAt(v, LV.flat(e.at)) === 'asleep' ? t.card : t.tint}"></span>`).join('');
  const body = { awake: '清醒', asleep: '睡着', out: '离床' };
  const time = `<div style="margin: 0 16px; background: ${t.card}; border-radius: 26px; padding: 12px 16px 14px; display: flex; flex-direction: column; gap: 6px">
<div style="padding: 0 4px; display: flex; align-items: baseline; justify-content: space-between"><span style="font-size: 17px; line-height: 22px; font-weight: 600; font-variant-numeric: tabular-nums">${min(at)}</span><span style="font-size: 15px; line-height: 20px; color: ${t.ink2}">${body[LV.bodyAt(v, at)]}</span></div>
<div role="img" aria-label="昨晚的时间，${min(at)}" style="position: relative; height: 44px">
<div style="position: absolute; left: 0; right: 0; top: 4px; bottom: 4px; border-radius: 14px; overflow: hidden; background: ${t.tintFaint}">${bands}${dots}</div>
<span style="position: absolute; top: 0; bottom: 0; left: ${left(at)}; width: 14px; margin-left: -7px; border-radius: 7px; background: #FFFFFF; box-shadow: 0 1px 5px rgba(0,0,0,0.32); display: flex; align-items: center; justify-content: center"><span style="width: 2px; height: 16px; border-radius: 999px; background: #2F5F86"></span></span>
</div>
<div role="radiogroup" aria-label="时段" style="flex: none; display: flex; border-radius: 999px; background: ${t.fill}">${LV.ZONES.map((z) => `<a href="${ZONE_HREF[z]}" role="radio" aria-checked="${z === zone}" style="flex: 1; height: 44px; padding: 3px; box-sizing: border-box"><span style="height: 100%; border-radius: 999px; display: flex; align-items: center; justify-content: center; font-size: 15px; font-weight: ${z === zone ? 600 : 500}; background: ${z === zone ? t.seg : 'transparent'}; box-shadow: ${z === zone ? t.segShadow : 'none'}; color: ${z === zone ? t.ink : t.ink2}">${ZONE[z]}</span></a>`).join('')}</div>
</div>`;
  const list = v.entries[zone];
  const item = (e, i) => {
    const on = e === sel;
    const ways = LV.waysOf(e);
    const shown = on && ways.length > 0;
    const same = LV.sameLevel(e, LV.changedIn(app, e));
    const tag = same ? `<span style="color: ${t.tint}; font-weight: 600"> · 下次${same.ways.map((k) => WAYS[k]).join('、')}${LEVEL[same.level]}</span>` : '';
    return `<div style="margin: 0 -8px; padding: 0 8px; border-radius: 18px; background: ${on ? t.tintSoft : 'transparent'}">
<div style="display: flex; gap: 12px; min-height: 44px">
<span style="width: 40px; flex: none; padding-top: 3px; font-size: 13px; line-height: 20px; color: ${t.ink2}; font-variant-numeric: tabular-nums; text-align: right">${min(LV.flat(e.at))}</span>
<span style="width: 9px; flex: none; display: flex; flex-direction: column; align-items: center"><span style="width: 1px; height: 8px; background: ${i === 0 ? 'transparent' : t.line}"></span><span style="width: 9px; height: 9px; border-radius: 50%; box-sizing: border-box; border: 2px solid ${t.tint}; background: ${on ? t.tint : t.card}"></span><span style="width: 1px; flex: 1; background: ${i === list.length - 1 || shown ? 'transparent' : t.line}"></span></span>
<span style="flex: 1; min-width: 0; padding: 3px 0; display: flex; flex-direction: column"><span style="font-size: 15px; line-height: 20px; font-weight: ${on ? 600 : 400}">${e.what.map((w) => ACT[w]).join('、')}</span><span style="font-size: 13px; line-height: 18px; color: ${t.ink2}">${WHY[e.why]}${tag}</span></span>
${ways.length ? `<span style="flex: none; align-self: center; transform: rotate(${shown ? -90 : 90}deg)">${svg(IC.right, { size: 18, w: 2, color: on ? t.tint : t.ink3 })}</span>` : ''}
</div>
${shown ? `<div style="padding-left: 73px">${ways.map(({ way }) => `<div style="height: 48px; display: flex; align-items: flex-start; justify-content: space-between; gap: 8px"><span style="font-size: 13px; line-height: 44px; white-space: nowrap">下次${WAYS[way]}</span>${segmented(t, Object.values(LEVEL), LEVEL[LV.levelOf(app, way)], `下次${WAYS[way]}`)}</div>`).join('')}</div>` : ''}
</div>`;
  };
  return column(`${safeTop}
${backNav(t, 'Home.dc.html')}
${bigTitle(t, '记录', '昨晚 · 对比近两周平均')}
${stats}
${gap(12)}
${time}
${gap(12)}
${card(t, list.map(item).join('\n'), 'padding: 6px 16px')}`);
};

// ───────────────────────── 1–3 首次设置 ─────────────────────────
const stepsDots = (t, n) =>
  `<div role="img" aria-label="第 ${n} 步，共 3 步" style="display: flex; gap: 6px">${[1, 2, 3].map((i) => `<span style="width: ${i === n ? 22 : 8}px; height: 8px; border-radius: 999px; background: ${i <= n ? t.tint : t.track}"></span>`).join('')}</div>`;
const setupNav = (t, n, backHref) =>
  `<div style="height: 44px; padding: 0 16px 8px; display: flex; align-items: center; justify-content: space-between">${backHref ? circleLink(t, IC.left, '上一步', backHref) : '<span style="width: 44px"></span>'}${stepsDots(t, n)}<span style="width: 44px"></span></div>`;

/** 给了 backHref 就是从 08 设置进的那一版：左上角返回，没有步骤点和「下一步」，其余相同 */
const setup1 = (t, backHref) => {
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
${backHref ? backNav(t, backHref) : setupNav(t, 1)}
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
<p style="margin: 0; padding: 10px 32px 0; font-size: 13px; line-height: 18px; color: ${t.ink2}">设置存储在床体，断网可用</p>`)}${backHref ? '' : `\n${bottomAction(t, '下一步', 'Setup2.dc.html')}`}`;
};

const setup2 = (t) => {
  return `${column(`${safeTop}
${setupNav(t, 2, 'Setup1.dc.html')}
${bigTitle(t, '下床侧', '床体动作向此侧翻转')}
<div role="group" aria-label="下床侧" style="margin: 0 16px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px">
${sideTile(t, 'left', false)}
${sideTile(t, 'right', true)}
</div>
${gap(12)}
${card(t, rows(t, [row(t, '工作日唤醒时间', { right: value(t, RANGE, true) }), row(t, '休息日唤醒时间', { right: value(t, REST_RANGE, true) })]))}`)}
${bottomAction(t, '下一步', 'Setup3.dc.html')}`;
};

/** 四项逐项授权：03 和「从设置进」共用。与 08 的同名开关、05 的「床体动作」是同一个开关 */
const autoCard = (t) => card(
  t,
  rows(t, [
    row(t, '床体动作', { sub: '唤醒时抬腿、抬背、侧翻，随后放平', right: toggle(t, true, '床体动作') }),
    row(t, '定时放平', { sub: '23:30 背板放平、灯光调暗', right: toggle(t, true, '定时放平') }),
    row(t, '入睡后放平', { sub: '半躺入睡时缓慢放平，仅一次', right: toggle(t, true, '入睡后放平') }),
    row(t, '起夜灯', { sub: '离床亮起，回床熄灭', right: toggle(t, true, '起夜灯') }),
  ]),
);
const autoBody = (t) => column(`${safeTop}
${backNav(t, 'Settings.dc.html')}
${bigTitle(t, '自动动作', '逐项授权，可随时更改')}
${card(t, row(t, '自动动作', { sub: '唤醒与以下各项自动执行', right: toggle(t, true, '自动动作') }))}
${gap(12)}
${autoCard(t)}
<p style="margin: 0; padding: 10px 32px 0; font-size: 13px; line-height: 18px; color: ${t.ink2}">自动动作后可按床边撤销键恢复，仅睡前有效</p>`);

const setup3 = (t) => `${column(`${safeTop}
${setupNav(t, 3, 'Setup2.dc.html')}
${bigTitle(t, '自动动作', '逐项授权，可随时更改')}
${autoCard(t)}
<p style="margin: 0; padding: 10px 32px 0; font-size: 13px; line-height: 18px; color: ${t.ink2}">自动动作后可按床边撤销键恢复，仅睡前有效</p>`)}
${bottomAction(t, '完成', 'Home.dc.html')}`;

// ───────────────────────── 8 设置 ─────────────────────────
const settingsBody = (t) => column(`${safeTop}
${backNav(t, 'Home.dc.html')}
${bigTitle(t, '设置')}
${sectionHead(t, '睡前')}
${card(t, rows(t, [row(t, '定时放平', { sub: '23:30', right: toggle(t, true, '定时放平') }), row(t, '起夜灯', { right: toggle(t, true, '起夜灯') })]))}
${gap(20)}
${sectionHead(t, '唤醒')}
${card(t, rows(t, [`<a href="Side.dc.html" style="display: block">${row(t, '下床侧', { right: value(t, '右侧', true) })}</a>`, row(t, '床体动作', { right: toggle(t, true, '床体动作') })]))}
${gap(20)}
${sectionHead(t, '通用')}
${card(
  t,
  rows(t, [
    `<a href="Auto.dc.html" style="display: block">${row(t, '自动动作', { right: value(t, '全部', true) })}</a>`,
    `<a href="Check.dc.html" style="display: block">${row(t, '设备检测', { right: svg(IC.right, { size: 18, w: 2, color: t.ink3 }) })}</a>`,
    row(t, '记录', { right: toggle(t, true, '记录') }),
    `<a href="Data.dc.html" style="display: block">${row(t, '数据管理', { right: svg(IC.right, { size: 18, w: 2, color: t.ink3 }) })}</a>`,
  ]),
)}
<p style="margin: 0; padding: 14px 32px 0; font-size: 13px; line-height: 18px; color: ${t.ink2}; text-align: center">设置存储在床体，断网可用</p>`);

// ───────────────────────── 11 数据管理 ─────────────────────────
const dataBody = (t) => {
  const chev = svg(IC.right, { size: 18, w: 2, color: t.ink3 });
  return column(`${safeTop}
${backNav(t, 'Settings.dc.html')}
${bigTitle(t, '数据管理')}
${card(t, rows(t, [`<a href="#" style="display: block">${row(t, '导出全部记录', { right: chev })}</a>`, `<a href="DataDelete.dc.html" style="display: block">${row(t, '删除全部记录', { right: chev })}</a>`]))}
<p style="margin: 0; padding: 10px 32px 0; font-size: 13px; line-height: 18px; color: ${t.ink2}">原始信号存储在床体</p>`);
};

// ───────────────────────── 0 主页（12-15 第二轮：先定信息层级，再画主页） ─────────────────────────
// 主页只放进主要功能的入口，每个区整块可点：区一 唤醒（明早的唤醒时间段、推迟后最晚几点、用哪几样）· 区二 记录（昨晚的三个数和一条时间）· 区三 床（进设置）。
// 屏上的时刻取 07 记录那一屏举例的同一晚。off = 下次唤醒已取消：主页只显示，取消和恢复都在 04。
const homeBody = (t, off = false) => {
  const status = `<span style="display: flex; align-items: center; gap: 4px; font-size: 13px; line-height: 18px; color: ${t.ink2}; flex: none">${svg(IC.check, { size: 15, w: 2.2, color: t.tint })}已同步</span>`;
  const chip = (icon) => `<span style="width: 36px; height: 36px; flex: none; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: ${t.tintSoft}; color: ${t.tint}">${svg(icon, { size: 22 })}</span>`;
  const head = (icon, name, when) => `<div style="min-height: 44px; display: flex; align-items: center; justify-content: space-between; gap: 12px"><span style="display: flex; align-items: center; gap: 10px">${chip(icon)}<span style="font-size: 17px; line-height: 22px; font-weight: 600">${name}</span></span>${value(t, when, true)}</div>`;
  const zone = (href, inner) => `<a href="${href}" style="margin: 0 16px; background: ${t.card}; border-radius: 26px; padding: 10px 16px 20px 20px; display: flex; flex-direction: column; gap: 10px">
${inner}
</a>`;
  const methods = [['light', '灯光'], ['vibe', '振动'], ['sound', '声音'], ['move', '床体动作']]
    .map(([k, l]) => `<span role="img" aria-label="${l}，开" style="width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: ${t.fill}; color: ${t.ink2}">${svg(IC[k], { size: 17, w: 1.7 })}</span>`)
    .join('');
  const wake = off
    ? zone('MainOff.dc.html', `${head(IC.sunrise, '唤醒', '明早')}
<div style="font-size: 44px; line-height: 72px; font-weight: 600">已取消</div>
<div style="min-height: 28px; display: flex; align-items: center; font-size: 15px; line-height: 20px; color: ${t.ink2}; font-variant-numeric: tabular-nums">${AFTER_DAY} ${RANGE} 照常</div>`)
    : zone('Main.dc.html', `${head(IC.sunrise, '唤醒', '明早')}
<div style="font-size: 52px; line-height: 72px; font-weight: 600; letter-spacing: -1.5px; font-variant-numeric: tabular-nums">${RANGE}</div>
<div style="padding-right: 4px; display: flex; align-items: center; justify-content: space-between; gap: 12px"><span style="font-size: 15px; line-height: 20px; color: ${t.ink2}; font-variant-numeric: tabular-nums">推迟后最晚 ${T2}</span><span style="display: flex; gap: 6px">${methods}</span></div>`);
  // 昨晚：入睡 23:51 → 起夜 03:12 → 体动 → 离床，都是 07 记录那一屏里列着的时刻
  const min = (s) => { const [h, m] = s.split(':').map(Number); return (((h * 60 + m - 12 * 60) % 1440) + 1440) % 1440; };
  const ASLEEP = '23:51', TRIP = '3:12', STIR = clock(WAKE.stirAt), LEAVE = clock(WAKE.leaveAt);
  const span = min(LEAVE) - min(ASLEEP);
  const pct = (s) => (((min(s) - min(ASLEEP)) / span) * 100).toFixed(1);
  const stat = (label, v, unit) => `<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="font-size: 13px; line-height: 18px; color: ${t.ink2}">${label}</span><span style="display: flex; align-items: baseline; gap: 3px"><span style="font-size: 28px; line-height: 34px; font-weight: 600; letter-spacing: -0.5px; font-variant-numeric: tabular-nums">${v}</span>${unit ? `<span style="font-size: 13px; line-height: 18px; font-weight: 600">${unit}</span>` : ''}</span></div>`;
  const log = zone(off ? '#' : 'Log.dc.html', `${head(IC.moon, '记录', '昨晚')}
<div style="display: flex; gap: 12px">${stat('入睡', ASLEEP)}${stat('起夜', 1, '次')}${stat('起床用时', WAKE.leaveAt - WAKE.stirAt, '分钟')}</div>
<div style="padding: 4px 4px 0 0; display: flex; flex-direction: column; gap: 6px">
<div role="img" aria-label="${ASLEEP} 入睡，${TRIP} 起夜，${STIR} 体动，${LEAVE} 离床" style="position: relative; height: 12px; border-radius: 999px; overflow: hidden; display: flex; gap: 2px">
<span style="flex: 1; background: ${t.tint}"></span>
<span style="width: ${(100 - pct(STIR)).toFixed(1)}%; background: ${t.tintFaint}"></span>
<span style="position: absolute; top: 0; bottom: 0; left: ${pct(TRIP)}%; width: 3px; background: ${t.card}"></span>
</div>
<div style="position: relative; height: 16px; font-size: 12px; line-height: 16px; color: ${t.ink2}; font-variant-numeric: tabular-nums"><span style="position: absolute; left: 0">${ASLEEP}</span><span style="position: absolute; left: ${pct(TRIP)}%; transform: translateX(-50%)">${TRIP}</span><span style="position: absolute; right: 0">${LEAVE}</span></div>
</div>`);
  const bed = `<a href="${off ? '#' : 'Settings.dc.html'}" style="margin: 0 16px; min-height: 68px; background: ${t.card}; border-radius: 26px; padding: 0 16px 0 20px; display: flex; align-items: center; justify-content: space-between; gap: 12px">
<div style="display: flex; align-items: center; gap: 10px">${chip(IC.bed)}<div style="display: flex; flex-direction: column; gap: 2px"><span style="font-size: 17px; line-height: 22px; font-weight: 600">床</span><span style="font-size: 13px; line-height: 18px; color: ${t.ink2}">已连接</span></div></div>
${value(t, '设置', true)}
</a>`;
  return column(`${safeTop}
${bigTitle(t, '主页', '12 月 14 日 周一', status)}
${wake}
${gap(12)}
${log}
${gap(12)}
${bed}`);
};

// ───────────────────────── 信息层级 ─────────────────────────
// 三层：主页上一眼看到的三个区 → 点进去的第二层 → 再点进去的第三层。右上角的小标是画板编号。
const MAP_W = 1280;
const MAP_H = 1012;
const mapBody = () => {
  const t = LIGHT;
  const tag = (s, kind) => `<span style="flex: none; height: 20px; padding: 0 8px; border-radius: 999px; font-size: 11px; line-height: 20px; font-weight: 600; white-space: nowrap; ${kind === 'new' ? `background: ${t.tintFill}; color: ${t.onTint}` : `background: ${t.tintSoft}; color: ${t.tint}`}">${s}</span>`;
  const C1 = { x: 28, w: 300 }, C2 = { x: 404, w: 360 }, C3 = { x: 840, w: 412 };
  const N = (col, y, h, title, tagText, tagKind, lines, strong = false) => ({ ...col, y, h, title, tagText, tagKind, lines, strong });
  const L1 = {
    wake: N(C1, 233, 116, '唤醒', '区一', 'new', ['明早的唤醒时间段', '推迟后最晚几点、用哪几样'], true),
    log: N(C1, 462, 110, '记录', '区二', 'new', ['昨晚：入睡、起夜、起床用时'], true),
    bed: N(C1, 695, 96, '床', '区三', 'new', ['连接状态，进设置'], true),
  };
  const L2 = {
    wake: N(C2, 232, 118, '唤醒', '04', 'has', ['下次唤醒：拖时间段、取消', '工作日唤醒时间 · 休息日唤醒时间', '推迟时间 · 唤醒方式']),
    log: N(C2, 458, 118, '记录', '07', 'has', ['睡眠、入睡、起床用时，和近两周平均比', '昨晚的时间：睡着、清醒、离床', '床的每次动作和原因']),
    set: N(C2, 684, 118, '设置', '08', 'has', ['睡前：定时放平、起夜灯', '唤醒：下床侧、床体动作', '通用：自动动作、设备检测、记录、数据管理']),
  };
  const L3 = [
    [L2.wake, N(C3, 144, 66, '唤醒方式', '05', 'has', ['灯光、振动、声音、床体动作四个开关 · 唤醒顺序'])],
    [L2.wake, N(C3, 220, 66, '生效范围', '06 浮层', 'has', ['改推迟时间时问：仅下次唤醒 / 以后每次'])],
    [L2.wake, N(C3, 296, 66, '唤醒时间', '09 浮层', 'has', ['拖时间段，或只定起床时间 · 下次、工作日、休息日各一张'])],
    [L2.log, N(C3, 484, 66, '调整下次', '07 里展开', 'has', ['床自己做的动作：正常、减半、停用'])],
    [L2.set, N(C3, 596, 66, '下床侧', '02 浮层', 'has', ['左侧 / 右侧'])],
    [L2.set, N(C3, 672, 66, '自动动作', '03 从设置进', 'has', ['总开关 · 床体动作、定时放平、入睡后放平、起夜灯，逐项授权'])],
    [L2.set, N(C3, 748, 66, '设备检测', '01 从设置进', 'has', ['床头灯、振动、声音、背板与腿板、起夜灯，逐项测试'])],
    [L2.set, N(C3, 824, 66, '数据管理', '11', 'has', ['导出、删除，删除前确认一次'])],
  ];
  const node = (n) => `<div style="position: absolute; left: ${n.x}px; top: ${n.y}px; width: ${n.w}px; height: ${n.h}px; box-sizing: border-box; background: ${t.card}; border-radius: 18px; padding: 0 16px; display: flex; flex-direction: column; justify-content: center; gap: 3px; ${n.strong ? `box-shadow: inset 0 0 0 2px ${t.tint}` : ''}">
<div style="display: flex; align-items: center; justify-content: space-between; gap: 8px"><span style="font-size: 15px; line-height: 20px; font-weight: 600">${n.title}</span>${tag(n.tagText, n.tagKind)}</div>
${n.lines.map((l) => `<span style="font-size: 13px; line-height: 18px; color: ${t.ink2}">${l}</span>`).join('')}
</div>`;
  const wire = (a, b) => { const x1 = a.x + a.w, y1 = a.y + a.h / 2, x2 = b.x, y2 = b.y + b.h / 2, mx = Math.round((x1 + x2) / 2); return `M${x1} ${y1}H${mx}V${y2}H${x2}`; };
  const wires = [[L1.wake, L2.wake], [L1.log, L2.log], [L1.bed, L2.set], ...L3].map(([a, b]) => wire(a, b)).join('');
  const colHead = (c, a, b) => `<div style="position: absolute; left: ${c.x}px; top: 104px; width: ${c.w}px; display: flex; align-items: baseline; gap: 8px"><span style="font-size: 15px; line-height: 20px; font-weight: 600">${a}</span><span style="font-size: 13px; line-height: 18px; color: ${t.ink2}">${b}</span></div>`;
  return `<div style="position: relative; height: 100%">
<div style="position: absolute; left: 32px; top: 28px; right: 32px; display: flex; align-items: flex-end; justify-content: space-between; gap: 24px">
<div style="display: flex; flex-direction: column; gap: 4px"><h1 style="margin: 0; font-size: 28px; line-height: 34px; font-weight: 700">信息层级</h1><p style="margin: 0; font-size: 15px; line-height: 20px; color: ${t.ink2}">主页上一眼看到的三个区 → 点进去 → 再点进去</p></div>
<div style="display: flex; align-items: center; gap: 8px; font-size: 13px; line-height: 18px; color: ${t.ink2}">${tag('区一', 'new')}主页上的区${tag('04', 'has')}画板编号</div>
</div>
${colHead(C1, '第一层', '主页 00 · 顶上一行：日期、已同步')}
${colHead(C2, '第二层', '点进去')}
${colHead(C3, '第三层', '再点进去')}
<svg width="${MAP_W}" height="${MAP_H}" viewBox="0 0 ${MAP_W} ${MAP_H}" fill="none" aria-hidden="true" style="position: absolute; left: 0; top: 0; display: block"><path d="${wires}" stroke="${t.line}" stroke-width="1.5"></path></svg>
${[...Object.values(L1), ...Object.values(L2), ...L3.map((x) => x[1])].map(node).join('\n')}
<div style="position: absolute; left: 28px; right: 28px; top: 918px; height: 66px; box-sizing: border-box; border-radius: 18px; padding: 0 16px; background: ${t.fill}; display: flex; flex-direction: column; justify-content: center; gap: 3px">
<span style="font-size: 13px; line-height: 18px"><b style="font-weight: 600">层级之外</b>　首次设置，床装好那天一次：01 设备检测 → 02 下床侧 → 03 自动动作 → 主页</span>
<span style="font-size: 13px; line-height: 18px; color: ${t.ink2}">04、07、08 从主页点进去，左上角返回主页。屏底没有标签栏</span>
</div>
</div>`;
};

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
<div style="height: 40px; border-radius: 14px; background: ${t.card}; display: flex; align-items: center; gap: 14px; padding: 0 14px; font-size: 13px; font-weight: 600"><span style="width: 62px; height: 8px; border-radius: 999px; background: ${t.ink}"></span>控件层：半透明的玻璃</div>
<div style="position: absolute; left: 34px; top: 80px; width: 44px; height: 44px; box-sizing: border-box; border-radius: 50%; display: flex; align-items: center; justify-content: center; ${glass(t)}">${svg(IC.left, { size: 22, w: 2 })}</div>
</div>`;
  const icons = ['light', 'vibe', 'sound', 'move', 'floor', 'sunrise', 'moon', 'bed', 'check', 'right']
    .map((k) => `<span style="width: 44px; height: 44px; border-radius: 14px; background: ${t.bg}; display: flex; align-items: center; justify-content: center">${svg(IC[k])}</span>`)
    .join('');
  const tileDemo = (on, label) =>
    `<span style="width: 96px; height: 64px; border-radius: 18px; padding: 10px 12px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; background: ${on ? t.tint : t.bg}; color: ${on ? t.onTint : t.ink}"><span style="font-size: 11px; line-height: 13px; font-weight: 600; align-self: flex-end">${on ? '开' : '关'}</span><span style="font-size: 15px; line-height: 20px; font-weight: 600">${label}</span></span>`;
  return `<div style="height: 100%; box-sizing: border-box; padding: 28px; display: flex; flex-direction: column; gap: 16px">
<div style="display: flex; flex-direction: column; gap: 4px; padding: 0 4px">
<h1 style="margin: 0; font-size: 28px; line-height: 34px; font-weight: 700">视觉规则</h1>
<p style="margin: 0; font-size: 15px; line-height: 20px; color: ${t.ink2}">两层 · 一个主色 · 圆角一层套一层 · 字号照系统的文字样式 · 文案用名词</p>
</div>
<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px">
${block('两层', `${layers}${note('卡片不用玻璃。玻璃只给左上角的返回键和浮层，玻璃上不再叠玻璃。')}`)}
${block('圆角', `<div style="display: flex; gap: 16px; align-items: center">${nest}<div style="display: flex; flex-direction: column; gap: 4px; font-size: 13px; line-height: 18px; font-variant-numeric: tabular-nums"><span>屏 44</span><span>浮层 36</span><span>卡片 26</span><span>浮层里的卡片 20</span><span>卡片里的块 18</span></div></div>${note('内圆角 = 外圆角 − 间距。按钮、开关、分段一律胶囊形。')}`)}
${block(
  '颜色',
  `<div style="display: flex; gap: 8px">${sw(t.bg, '底', '#EEF0F3', true)}${sw(t.card, '卡片', '#FFFFFF', true)}${sw(t.ink, '字', '#0F1317')}${sw(t.ink2, '次要的字', '#4B525C')}${sw(t.tint, '石板蓝', '#2F5F86')}${sw(t.danger, '删除', '#B3261E')}</div>
<div style="display: flex; gap: 8px">${sw(DARK.bg, '深色底', '#07090B')}${sw(DARK.card, '深色卡片', '#161A1F')}${sw(DARK.ink, '深色字', '#F1F3F5', true)}${sw(DARK.tintFill, '蓝色面', '#3A6F99')}${sw(DARK.tint, '蓝色字', '#8FBEDD')}<span style="flex: 1"></span></div>
${note('石板蓝只给主按钮和「开」的状态，红只给不能恢复的删除。次要的字对底色都在 4.5:1 以上。')}`,
)}
${block('字号', `<div style="display: flex; flex-direction: column; gap: 6px">${type(34, 41, 700, '唤醒方式')}${type(22, 28, 700, '推迟时间 20 分钟')}${type(17, 22, 400, '推迟时间')}${type(15, 20, 400, '灯光渐亮、弱振动')}${type(13, 18, 400, '12 月 12 日设定')}</div>${note('数字用等宽数字。一屏里最多三级字号。')}`)}
${block(
  '控件',
  `<div style="display: flex; align-items: center; gap: 14px; flex-wrap: wrap">${toggle(t, true, '开')}${toggle(t, false, '关')}${segmented(t, [0, 10, 20, 30], 10, '分段')}</div>
<div style="display: flex; align-items: center; gap: 14px"><span style="width: 150px; display: flex; flex-direction: column">${primary(t, '下一步', '#')}</span>${tileDemo(true, '灯光')}${tileDemo(false, '振动')}</div>
${note('能点的地方高度不小于 44。一屏只有一个主按钮。')}`,
)}
${block('图标', `<div style="display: flex; gap: 8px; flex-wrap: wrap">${icons}</div>${note('24 格，线宽 1.8，圆头。只画线，不填色。')}`)}
${block('文案', `<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px"><ul style="margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 8px; font-size: 15px; line-height: 20px">${['标题和设置项用名词，说这一项是什么', '按钮用动词，尽量短', '开关的名字是功能名，说明只写开着时的效果', '不称呼「你」，不写过程和场景', '一样东西只有一个叫法', '并列用顿号，单独一行不加句号'].map((x) => `<li style="display: flex; gap: 10px"><span aria-hidden="true" style="flex: none; width: 5px; height: 5px; margin-top: 8px; border-radius: 50%; background: ${t.tint}"></span><span>${x}</span></li>`).join('')}</ul><div style="display: flex; flex-direction: column">${[['唤醒用哪几样', '唤醒方式'], ['你从哪一侧下床', '下床侧'], ['这些动作床会自己做', '自动动作'], ['还没醒：保底铃声，强振动', '保底铃声、强振动 · 未醒时'], ['这个不对', '调整下次：正常、减半、停用'], ['明早不叫', '取消下次唤醒']].map(([a, b], i) => `<div style="display: flex; align-items: baseline; gap: 10px; padding: 7px 0; ${i ? `border-top: 1px solid ${t.sep}` : ''}"><span style="flex: 1; min-width: 0; font-size: 13px; line-height: 18px; color: ${t.ink3}; text-decoration: line-through">${a}</span><span style="flex: 1; min-width: 0; font-size: 15px; line-height: 20px; font-weight: 600">${b}</span></div>`).join('')}</div></div>`, 'grid-column: 1 / -1')}
</div>
</div>`;
};

// ───────────────────────── 写文件 ─────────────────────────
const RULES_H = 1290;
const TO = { wakeHref: 'Wake.dc.html', backHref: 'Home.dc.html', getUpHref: 'GetUp.dc.html', workHref: 'GetUpWork.dc.html', restHref: 'GetUpRest.dc.html', offHref: 'MainOff.dc.html' };
const boards = [
  ['Map.dc.html', '信息层级', page({ title: '信息层级', t: LIGHT, body: mapBody(), w: MAP_W, h: MAP_H }), { w: MAP_W, h: MAP_H, radius: 28 }],
  ['Home.dc.html', '00 主页', page({ title: '主页', t: LIGHT, body: homeBody(LIGHT) }), { link: true }],
  ['Main.dc.html', '04 唤醒', page({ title: '唤醒', t: LIGHT, body: planBody(LIGHT, TO) }), { link: true }],
  ['Change.dc.html', '06 生效范围', page({ title: '更改的生效范围', t: LIGHT, body: `${planBody(LIGHT, { limit: 20, wakeHref: 'Wake.dc.html', backHref: 'Home.dc.html' })}\n${limitSheet(LIGHT)}` }), { link: true }],
  ['Wake.dc.html', '05 唤醒方式', page({ title: '唤醒方式', t: LIGHT, body: wakeBody(LIGHT, 'Main.dc.html'), script: wakeScript(LIGHT) }), { link: true }],
  ['Log.dc.html', '07 记录', page({ title: '记录', t: LIGHT, body: logBody(LIGHT) }), { link: true }],
  ['LogNight.dc.html', '07 记录 · 夜里，起夜灯减半', page({ title: '记录，夜里', t: LIGHT, body: logBody(LIGHT, 'night', LV.withLevel(DEFAULT_APP, 'floor', 'half')) }), { link: true }],
  ['Setup1.dc.html', '01 设备检测', page({ title: '首次设置，设备检测', t: LIGHT, body: setup1(LIGHT) }), { link: true }],
  ['Setup2.dc.html', '02 下床侧', page({ title: '首次设置，下床侧', t: LIGHT, body: setup2(LIGHT) }), { link: true }],
  ['Setup3.dc.html', '03 自动动作', page({ title: '首次设置，自动动作', t: LIGHT, body: setup3(LIGHT) }), { link: true }],
  ['Settings.dc.html', '08 设置', page({ title: '设置', t: LIGHT, body: settingsBody(LIGHT) }), { link: true }],
  ['Check.dc.html', '01 设备检测 · 从设置进', page({ title: '设备检测', t: LIGHT, body: setup1(LIGHT, 'Settings.dc.html') }), { link: true }],
  ['MainDark.dc.html', '04 唤醒 · 深色', page({ title: '唤醒，深色', t: DARK, body: planBody(DARK, { wakeHref: 'WakeDark.dc.html', backHref: '#' }) }), { link: true }],
  ['WakeDark.dc.html', '05 唤醒方式 · 深色', page({ title: '唤醒方式，深色', t: DARK, body: wakeBody(DARK, 'MainDark.dc.html'), script: wakeScript(DARK) }), { link: true }],
  ['HomeOff.dc.html', '00 主页 · 已取消', page({ title: '主页，下次唤醒已取消', t: LIGHT, body: homeBody(LIGHT, true) }), { link: true }],
  ['MainOff.dc.html', '04 唤醒 · 已取消', page({ title: '唤醒，下次唤醒已取消', t: LIGHT, body: planBody(LIGHT, { off: true, wakeHref: '#', backHref: 'HomeOff.dc.html', offHref: 'Main.dc.html' }) }), { link: true }],
  ['GetUp.dc.html', '09 唤醒时间 · 仅下次唤醒', page({ title: '唤醒时间，仅下次唤醒', t: LIGHT, body: `${planBody(LIGHT, TO)}\n${getUpSheet(LIGHT, 'next')}` }), { link: true }],
  ['GetUpWork.dc.html', '09 唤醒时间 · 工作日', page({ title: '工作日唤醒时间', t: LIGHT, body: `${planBody(LIGHT, TO)}\n${getUpSheet(LIGHT, 'work')}` }), { link: true }],
  ['GetUpRest.dc.html', '09 唤醒时间 · 休息日', page({ title: '休息日唤醒时间', t: LIGHT, body: `${planBody(LIGHT, TO)}\n${getUpSheet(LIGHT, 'rest')}` }), { link: true }],
  ['Side.dc.html', '02 下床侧 · 从设置进', page({ title: '下床侧', t: LIGHT, body: `${settingsBody(LIGHT)}\n${sideSheet(LIGHT)}` }), { link: true }],
  ['Auto.dc.html', '03 自动动作 · 从设置进', page({ title: '自动动作', t: LIGHT, body: autoBody(LIGHT) }), { link: true }],
  ['Data.dc.html', '11 数据管理', page({ title: '数据管理', t: LIGHT, body: dataBody(LIGHT) }), { link: true }],
  ['DataDelete.dc.html', '11 数据管理 · 删除', page({ title: '删除全部记录', t: LIGHT, body: `${dataBody(LIGHT)}\n${deleteSheet(LIGHT)}` }), { link: true }],
  ['Rules.dc.html', '视觉规则', page({ title: '视觉规则', t: LIGHT, body: rulesBody(), w: 860, h: RULES_H }), { w: 860, h: RULES_H, radius: 28 }],
];
const place = [
  [0, -1416], [1350, -1416],
  [0, 0], [470, 0], [940, 0], [1410, 0], [2350, 0],
  [0, 964], [470, 964], [940, 964], [1410, 964], [1880, 964],
  [0, 1928], [470, 1928],
  [1820, -1416], [1880, 0],
  [0, 3658], [470, 3658], [940, 3658], [1410, 3658], [1880, 3658], [2350, 3658], [2820, 3658],
  [940, 1928],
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
  notes: {
    head2: { x: 0, y: -1736, text: '第二轮 · 先定信息层级，再画主页（12-15）', kind: 'title1', maxW: 1800 },
    head: { x: 0, y: -320, text: '项目三 App · 界面精细稿', kind: 'title1', maxW: 1800 },
    head3: { x: 0, y: 3338, text: '第三层 · 从 04、08 再点进去', kind: 'title1', maxW: 1800 },
  },
  designSystems: [],
};
mkdirSync(join(OUT, 'project'), { recursive: true });
writeFileSync(join(OUT, 'project', 'canvas.json'), JSON.stringify(canvas, null, 1));
for (const [file, , html] of boards) writeFileSync(join(OUT, 'project', file), html);
console.log(`写出 ${boards.length} 屏与 canvas.json → ${join(OUT, 'project')}`);
for (const [file, title, html] of boards) console.log(`  ${file.padEnd(20)} ${String(html.length).padStart(6)} 字  ${title}`);
