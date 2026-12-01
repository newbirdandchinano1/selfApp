/**
 * 我的页纯派生（2.E.2）：身文/心愿行/周区间/菜单描述；无 React。
 * 主 Hook / actions 只消费本文件。
 */
import type { AppIconName } from '@/components/ui/app-icon';
import { formatWeekRangeLabel, type ProfileHubStats } from '@/lib/profile/profile-hub-stats';
import type { UserRow } from '@/lib/repositories/users/user.types';
import { formatPoints } from '@/lib/reward-points';

const EMPTY = '—';

export const PROFILE_QUICK_TOOL_KEYS = [
  'memo-list',
  'my-recipes',
  'blog',
  'project-completion-logs',
  'points-ledger',
] as const;

export type ProfileBodyDisplay = {
  displayName: string;
  hasRealName: boolean;
  heightText: string;
  weightText: string;
  ageText: string;
  bmiText: string;
};

/** 身份/身高体重/BMI 展示文案 */
export function buildProfileBodyDisplay(
  user: UserRow | null,
  hub: ProfileHubStats | null,
): ProfileBodyDisplay {
  const displayName = user?.name?.trim() || '给自己起个名字';
  const hasRealName = Boolean(user?.name?.trim());
  const weightRaw = hub?.weightTrend.latestKg ?? user?.weight;
  const weightText =
    weightRaw != null && weightRaw > 0
      ? Number.isInteger(weightRaw)
        ? String(weightRaw)
        : weightRaw.toFixed(1)
      : EMPTY;
  const ageText = user?.age != null && user.age > 0 ? String(user.age) : EMPTY;
  const weightKg = hub?.weightTrend.latestKg ?? (user && user.weight > 0 ? user.weight : null);
  const hasBmi = Boolean(user && user.height > 0 && weightKg != null && weightKg > 0);
  const bmiText = hasBmi
    ? (weightKg! / ((user!.height / 100) * (user!.height / 100))).toFixed(1)
    : EMPTY;
  const heightText = user?.height != null && user.height > 0 ? String(user.height) : EMPTY;
  return { displayName, hasRealName, heightText, weightText, ageText, bmiText };
}

/** 心愿激励一行 */
export function buildProfileWishLine(hub: ProfileHubStats | null): string {
  if (!hub?.wish.nearestWishTitle) return '去心愿板添加一个目标';
  if (hub.wish.canRedeemNearest) return `可兑换「${hub.wish.nearestWishTitle}」`;
  return `离「${hub.wish.nearestWishTitle}」还差 ${formatPoints(hub.wish.pointsNeeded)} 分 · 最近可兑换心愿`;
}

/** 本周区间标签 */
export function buildProfileWeekRange(hub: ProfileHubStats | null): string {
  if (hub?.week == null) return '';
  return formatWeekRangeLabel(hub.week.weekStartYmd, hub.week.weekEndYmd);
}

/** 体重趋势副文案 */
export function buildProfileWeightDeltaLabel(hub: ProfileHubStats | null): string {
  const weightDelta = hub?.weightTrend.deltaKg;
  if (weightDelta == null) return '近 30 天';
  return `${weightDelta > 0 ? '+' : ''}${weightDelta} kg`;
}

export type ProfileMoreMenuHref =
  | string
  | { pathname: string; params?: Record<string, string> };

export type ProfileMoreMenuDescriptor = {
  key: string;
  title: string;
  subtitle: string;
  meta: string;
  icon: AppIconName;
  href: ProfileMoreMenuHref;
};

/** 更多菜单行描述（不含 onPress） */
export function buildProfileMoreMenuDescriptors(
  hub: ProfileHubStats | null,
): ProfileMoreMenuDescriptor[] {
  const weekIn = formatPoints(hub?.wish.weekEarned ?? 0);
  const weekOut = formatPoints(hub?.wish.weekSpent ?? 0);
  const redeemable = hub?.wish.redeemableCount ?? 0;
  const logs = hub?.menuCounts.completionLogs ?? 0;
  const memos = hub?.menuCounts.memos ?? 0;
  const recipes = hub?.menuCounts.recipes ?? 0;
  return [
    {
      key: 'memo-list',
      title: '备忘录',
      subtitle: '随手记与 AI 摘要',
      meta: memos > 0 ? `${memos} 条 ›` : '›',
      icon: 'sticky-note-2',
      href: '/memo-list',
    },
    {
      key: 'my-recipes',
      title: '我的菜谱',
      subtitle: '常做的菜与营养估算',
      meta: recipes > 0 ? `${recipes} 道 ›` : '›',
      icon: 'restaurant-menu',
      href: '/my-recipes',
    },
    {
      key: 'blog',
      title: '博客',
      subtitle: '文章 · 说说 · 发布',
      meta: '›',
      icon: 'menu-book',
      href: '/blog',
    },
    {
      key: 'project-completion-logs',
      title: '完成履历',
      subtitle: '已完成项目的只读归档',
      meta: logs > 0 ? `${logs} 项 ›` : '›',
      icon: 'history',
      href: '/project-completion-logs',
    },
    {
      key: 'wish-board',
      title: '心愿板',
      subtitle: '用积分兑换想要的生活',
      meta: redeemable > 0 ? `${redeemable} 件可换 ›` : '›',
      icon: 'card-giftcard',
      href: '/wish-board',
    },
    {
      key: 'points-ledger',
      title: '积分记录',
      subtitle: `本周 +${weekIn} / -${weekOut}`,
      meta: '明细 ›',
      icon: 'receipt-long',
      href: '/points-ledger',
    },
    {
      key: 'notification-center',
      title: '提醒设置',
      subtitle: '通知权限、频道与免打扰',
      meta: '设置 ›',
      icon: 'notifications',
      href: { pathname: '/messages', params: { tab: 'settings' } },
    },
  ];
}

/** 常用工具 = 更多菜单子集 */
export function filterProfileQuickTools<T extends { key: string }>(items: T[]): T[] {
  const keys = new Set<string>(PROFILE_QUICK_TOOL_KEYS);
  return items.filter((item) => keys.has(item.key));
}
