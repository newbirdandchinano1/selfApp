# constants — 设计 token / 主题公共层（第 4.A 步）

## 职责

只放**无业务状态**的纯值与纯函数：色板、间距、圆角、字族、动效时长、阴影。

禁止：`import` hooks / screens / components / repositories / page-api。

主题订阅（`use*Theme`）在 `@/hooks/use-*-theme`（及既有 `use-wish-box-theme` / `use-app-theme`）。

## 文件地图

| 文件 | 用途 |
|------|------|
| `brand-shared.ts` | 跨域完全相同的品牌锚点色（纸底/墨/sage/营养素） |
| `design-tokens.ts` | 全局 Spacing / Radius / Typography / Palette / TaskUi |
| `theme.ts` | 兼容旧 `Colors` / `Fonts`；新代码用 `useAppTheme` |
| `app-fonts.ts` | 全局字族注册名 |
| `health-home-theme.ts` | 健康首页色板（品牌基准） |
| `finance-fold-theme.ts` | 财务折页色板 |
| `task-fold-theme.ts` | 任务折页色板 + TaskFoldMotion |
| `review-fold-theme.ts` | 复盘折页色板 + adaptFoldPalette |
| `wardrobe-theme.ts` | 衣橱 ATELIER 色板 + wardrobeType |
| `life-road-theme.ts` | 人生道路色板 + lifeRoadType |
| `wish-box-ui.ts` | 心愿匣色板/渐变/阴影（Hook 在 hooks） |
| `memo-ui.ts` | 备忘录半径/字号/标签对比度 |
| `recipe-theme.ts` | 菜谱色板（自 health-home 派生） |
| `task-timeline-tones.ts` | 日程时间线多色浅底色板 |
| `weather-atmosphere-ui.ts` | 天气氛围玻璃卡色（纯值） |
| `cash-flow-ui.ts` | 现金流标签/图标洗色 |
| `index.ts` | 归类再导出（新代码可按文件深引） |

## Hook 对照

| 色板文件 | Hook |
|----------|------|
| health-home-theme | `@/hooks/use-health-home-theme` |
| finance-fold-theme | `@/hooks/use-finance-fold-theme` |
| task-fold-theme | `@/hooks/use-task-fold-theme` |
| review-fold-theme | `@/hooks/use-fold-theme` |
| wardrobe-theme | `@/hooks/use-wardrobe-theme` |
| life-road-theme | `@/hooks/use-life-road-theme` |
| wish-box-ui | `@/hooks/use-wish-box-theme` |
| design-tokens / theme | `@/hooks/use-app-theme` |

## 点检

```bash
node scripts/check-constants-layer.mjs
```
