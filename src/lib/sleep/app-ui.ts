/**
 * 项目三 App 界面精细稿的画法（项目三_App规划.md §10）：字体、浅色与深色两套颜色、图标。
 * 只有这一份：出稿脚本 scripts/sleep-app/ui/build.mjs（Claude Design 画布上的各块画板）和站上 Lab 3-2 的手机屏
 * （components/lab/SleepAppPhone.tsx）都从这里取，两边不会各改各的。
 *
 * 两层：内容层是实色的卡片，导航和按钮那一层是半透明的玻璃。颜色是一个石板蓝（项目三的颜色），只给主按钮和「开」的状态；danger 是红，只给不能恢复的「删除」两个字。
 * 圆角一层套一层：屏 44 → 浮层 36 → 卡片 26 → 卡片里的块 18；按钮和开关一律胶囊形。
 * 字号照 iOS 的文字样式：34 大标题 · 22 · 17 正文 · 15 · 13 · 11。次要的字对底色都在 4.5:1 以上。
 */
export const APP_FONT = `-apple-system, 'SF Pro Text', 'Inter', 'PingFang SC', 'Noto Sans SC', sans-serif`;

export const APP_LIGHT = {
  name: 'light', bg: '#EEF0F3', card: '#FFFFFF', ink: '#0F1317', ink2: '#4B525C', ink3: '#626973',
  tint: '#2F5F86', tintFill: '#2F5F86', danger: '#B3261E', onTint: '#FFFFFF', tintSoft: 'rgba(47,95,134,0.12)', tintFaint: 'rgba(47,95,134,0.10)',
  sep: 'rgba(15,19,23,0.09)', line: 'rgba(15,19,23,0.18)', fill: 'rgba(15,19,23,0.06)', track: 'rgba(15,19,23,0.18)',
  glass: 'rgba(255,255,255,0.64)', glassLine: 'rgba(255,255,255,0.8)', glassShadow: '0 10px 30px rgba(15,19,23,0.14)', glassTop: 'inset 0 1px 0 rgba(255,255,255,0.9)',
  dim: 'rgba(15,19,23,0.36)', sheet: 'rgba(255,255,255,0.86)', fade: '238,240,243', seg: '#FFFFFF', segShadow: '0 1px 3px rgba(15,19,23,0.18)',
  cta: '0 8px 22px rgba(47,95,134,0.28), inset 0 1px 0 rgba(255,255,255,0.25)',
  onChip: 'rgba(255,255,255,0.2)', onSub: 'rgba(255,255,255,0.84)',
};

export const APP_DARK: AppTheme = {
  name: 'dark', bg: '#07090B', card: '#161A1F', ink: '#F1F3F5', ink2: '#B6BDC6', ink3: '#98A0AB',
  tint: '#8FBEDD', tintFill: '#3A6F99', danger: '#F2867C', onTint: '#FFFFFF', tintSoft: 'rgba(143,190,221,0.16)', tintFaint: 'rgba(143,190,221,0.14)',
  sep: 'rgba(255,255,255,0.10)', line: 'rgba(255,255,255,0.22)', fill: 'rgba(255,255,255,0.08)', track: 'rgba(255,255,255,0.24)',
  glass: 'rgba(44,50,58,0.62)', glassLine: 'rgba(255,255,255,0.14)', glassShadow: '0 10px 30px rgba(0,0,0,0.55)', glassTop: 'inset 0 1px 0 rgba(255,255,255,0.12)',
  dim: 'rgba(0,0,0,0.5)', sheet: 'rgba(30,35,42,0.9)', fade: '7,9,11', seg: 'rgba(255,255,255,0.18)', segShadow: 'none',
  cta: '0 8px 22px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.2)',
  onChip: 'rgba(255,255,255,0.18)', onSub: 'rgba(255,255,255,0.84)',
};

export type AppTheme = typeof APP_LIGHT;

// 图标：24 格，一笔画完（圆也写成弧），线宽 1.8，圆头
export const APP_ICONS = {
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
  moon: 'M19.6 14.3A7.9 7.9 0 1 1 9.7 4.4a6.4 6.4 0 0 0 9.9 9.9z',
  bed: 'M3 18h18M4.5 18v2M19.5 18v2M3 18v-4.5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2V18M6.5 11.5V9a1.5 1.5 0 0 1 1.5-1.5h8A1.5 1.5 0 0 1 17.5 9v2.5',
} as const;

export type AppIcon = keyof typeof APP_ICONS;

/** 屏的尺寸（画板的尺寸）与屏角 */
export const APP_SCREEN = { w: 390, h: 844, radius: 44 } as const;
