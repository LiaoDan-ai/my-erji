/* ============================================================
   utils/theme.js —— 设计令牌（JS 侧）

   与 002 的 css/tokens.css 一一对应。
   002 用 CSS 变量，跨端（尤其 nvue / 小程序）对 CSS 变量支持有限，
   所以这里导出普通常量，SCSS 侧放在 uni.scss。

   颜色、字号、间距全部按 002 原值，不做视觉改动 ——
   要求是「三端与 Web 版一模一样」。
   ============================================================ */

/* —— 纸 —— */
export const PAPER = '#FBF4EA';
export const PAPER_DEEP = '#E7DED0';
export const SURFACE = '#FFFFFF';
export const SURFACE_2 = '#FAEDE4';

/* —— 便签底色 —— */
export const FIELD = '#F8F0E5';
export const FIELD_2 = '#F4EBDC';
export const FIELD_3 = '#F6DDB4';
export const FIELD_4 = '#F1E9F2';
export const FIELD_5 = '#F1E8DC';
export const FIELD_6 = '#F8EAD3';
export const FIELD_7 = '#EFE4D4';
export const FIELD_8 = '#E4E8EF';
export const FIELD_9 = '#FBF6EE';
export const FIELD_10 = '#F0E6D6';

/* —— 墨 —— */
export const INK = '#1D2129';
export const INK_2 = '#4E5969';
export const INK_3 = '#A3907B';
export const INK_4 = '#C3B2A0';
export const RULE = '#EFE4D4';
export const RULE_2 = '#F1E8DC';
export const RULE_STRONG = '#CBBBA7';

/* —— 陶土红：品牌色 —— */
export const BRAND = '#B65C3C';
export const BRAND_DEEP = '#9E4E33';
export const BRAND_SOFT = '#FAEDE4';
export const BRAND_LINE = '#F3D2BF';

/* —— 分区身份色 —— */
export const PURPLE = '#8F5FA8';
export const PURPLE_DEEP = '#7E5E9C';
export const PURPLE_SOFT = '#F1E9F2';
export const AMBER = '#9E6624';
export const AMBER_DOT = '#D9A05A';
export const AMBER_DEEP = '#B0641E';
export const ROSE = '#B2506B';
export const PINE = '#4A8069';
export const GREEN = '#5A7F53';
export const SLATE = '#4E5969';

/* —— 图表 —— */
export const CHART = '#C0803C';
export const CHART_GRID = '#EFE4D4';
export const CHART_AXIS = '#CBBBA7';
export const CHART_INK = '#A3907B';

/* —— 情绪色阶（数据色，勿与界面身份色混用） —— */
export const MOOD_SCALE = { 5: '#B25E05', 4: '#DE9C3C', 3: '#7C8695', 2: '#6FA6DF', 1: '#24569E' };

/* —— 状态色与容器底 —— */
export const CHIP_ON_FG = '#FFFFFF';
export const COL_TODO_BG = '#F5EDE1';
export const COL_DOING_BG = '#FBF4EA';
export const COL_DONE_BG = '#EDF3E9';
export const BANNER_BG = '#F7E9F1';
export const BANNER_INK = '#9E2F63';
export const GOOD = '#5A7F53';
export const CRITICAL = '#B2506B';

/* —— 暗色 —— */
export const DARK = {
  paper: '#17130F', paperDeep: '#0F0C0A', surface: '#221E1A', surface2: '#2E2420',
  field: '#2A2521', field2: '#322B26', field3: '#6A4E2C', field4: '#3A2E42',
  field5: '#262019', field6: '#4A3A22', field7: '#37302A', field8: '#2A2E38',
  field9: '#1E1A16', field10: '#322B25',
  ink: '#F0EAE1', ink2: '#B5A99A', ink3: '#8B8073', ink4: '#6E6459',
  rule: '#332D27', rule2: '#2A2521', ruleStrong: '#4A4239',
  brand: '#D9805A', brandDeep: '#E59272', brandSoft: '#33241D', brandLine: '#4A2E1C',
  purple: '#B08FC4', purpleDeep: '#C0A2D2', purpleSoft: '#322941',
  amber: '#D19A4F', amberDot: '#D9A05A', amberDeep: '#E0AA63',
  rose: '#D07E96', pine: '#6FA893', green: '#7FA777', slate: '#A0A8B2',
  chart: '#D89A54', chartGrid: '#332D27', chartAxis: '#4A4239', chartInk: '#8B8073',
  mood: { 5: '#CB9230', 4: '#A6752A', 3: '#6E7784', 2: '#4A86D4', 1: '#5E9AE0' },
  chipOnFg: '#16181D',
  colTodoBg: '#2B241C', colDoingBg: '#241F1A', colDoneBg: '#1D2620',
  bannerBg: '#2E1D26', bannerInk: '#E694B8',
  good: '#7FA777', critical: '#D07E96',
};

/* —— 字号（002 是 px，这里给 rpx；小程序 750rpx = 375px 基准） —— */
export const FS = {
  xs: 22, sm: 24, base: 26, md: 28, lg: 32, xl: 40, '2xl': 48, hero: 52,
};

/* —— 间距 —— */
export const SP = { 1: 8, 2: 16, 3: 24, 4: 32, 5: 48, 6: 64, 7: 96 };

/* —— 圆角 —— */
export const RADIUS = {
  xs: 6, sm: 12, base: 16, md: 18, lg: 24, xl: 28, pill: 999,
};

/**
 * 取当前主题的某个色值。
 * @param {'light'|'dark'} theme
 * @param {string} key   亮色常量的名字，如 'paper' / 'brand'
 */
export function tone(theme, key) {
  if (theme === 'dark') {
    const map = {
      paper: 'paper', paperDeep: 'paperDeep', surface: 'surface', surface2: 'surface2',
      field: 'field', field2: 'field2', field3: 'field3', field4: 'field4',
      field5: 'field5', field6: 'field6', field7: 'field7', field8: 'field8',
      field9: 'field9', field10: 'field10',
      ink: 'ink', ink2: 'ink2', ink3: 'ink3', ink4: 'ink4',
      rule: 'rule', rule2: 'rule2', ruleStrong: 'ruleStrong',
      brand: 'brand', brandDeep: 'brandDeep', brandSoft: 'brandSoft', brandLine: 'brandLine',
      purple: 'purple', purpleDeep: 'purpleDeep', purpleSoft: 'purpleSoft',
      amber: 'amber', amberDot: 'amberDot', amberDeep: 'amberDeep',
      rose: 'rose', pine: 'pine', green: 'green', slate: 'slate',
      chart: 'chart', chartGrid: 'chartGrid', chartAxis: 'chartAxis', chartInk: 'chartInk',
      chipOnFg: 'chipOnFg',
      colTodoBg: 'colTodoBg', colDoingBg: 'colDoingBg', colDoneBg: 'colDoneBg',
      bannerBg: 'bannerBg', bannerInk: 'bannerInk',
      good: 'good', critical: 'critical',
    };
    return DARK[map[key] || key] ?? key;
  }
  return {
    paper: PAPER, paperDeep: PAPER_DEEP, surface: SURFACE, surface2: SURFACE_2,
    field: FIELD, field2: FIELD_2, field3: FIELD_3, field4: FIELD_4,
    field5: FIELD_5, field6: FIELD_6, field7: FIELD_7, field8: FIELD_8,
    field9: FIELD_9, field10: FIELD_10,
    ink: INK, ink2: INK_2, ink3: INK_3, ink4: INK_4,
    rule: RULE, rule2: RULE_2, ruleStrong: RULE_STRONG,
    brand: BRAND, brandDeep: BRAND_DEEP, brandSoft: BRAND_SOFT, brandLine: BRAND_LINE,
    purple: PURPLE, purpleDeep: PURPLE_DEEP, purpleSoft: PURPLE_SOFT,
    amber: AMBER, amberDot: AMBER_DOT, amberDeep: AMBER_DEEP,
    rose: ROSE, pine: PINE, green: GREEN, slate: SLATE,
    chart: CHART, chartGrid: CHART_GRID, chartAxis: CHART_AXIS, chartInk: CHART_INK,
    chipOnFg: CHIP_ON_FG,
    colTodoBg: COL_TODO_BG, colDoingBg: COL_DOING_BG, colDoneBg: COL_DONE_BG,
    bannerBg: BANNER_BG, bannerInk: BANNER_INK,
    good: GOOD, critical: CRITICAL,
  }[key] ?? key;
}
