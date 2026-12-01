import type { FoldSemanticPalette } from '@/constants/review-fold-theme';
import type { CloudSyncProgress } from '@/hooks/bridges/cloud-sql-sync';

import type { IconTone } from '@/components/settings-drawer/global-settings-panel/types';

export function formatZhFullBackupTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('zh-CN', { dateStyle: 'medium', timeStyle: 'short' });
}

export const CLOUD_BACKUP_PRESS_DEBOUNCE_MS = 1200;

export function formatCloudBackupProgressLine(p: CloudSyncProgress | null): string | null {
  if (!p) return null;
  if (p.phase === 'preparing') return '正在准备…';
  if (p.phase === 'collecting') {
    const idx = p.tableIndex ?? 0;
    const total = p.tableCount ?? 0;
    const label = p.tableLabel ?? '表';
    if (label === '分析表依赖') return '正在分析本地表依赖…';
    return total > 0
      ? `正在读取本地数据 ${Math.min(idx, total)}/${total}：${label}`
      : '正在读取本地 SQLite…';
  }
  if (p.phase === 'cloud_schema') {
    const idx = p.tableIndex ?? 0;
    const total = p.tableCount ?? 0;
    const label = p.tableLabel ?? '云端表结构';
    return total > 0 ? `正在同步云端结构 ${Math.min(idx, total)}/${total}：${label}` : label;
  }
  if (p.phase === 'uploading' || p.phase === 'downloading') {
    const idx = p.tableIndex ?? 0;
    const total = p.tableCount ?? 0;
    const label = p.tableLabel ?? '表';
    const verb = p.phase === 'downloading' ? '拉取' : '上传';
    return total > 0 ? `正在${verb} ${Math.min(idx, total)}/${total}：${label}` : `正在${verb}…`;
  }
  if (p.phase === 'applying') {
    const idx = p.tableIndex ?? 0;
    const total = p.tableCount ?? 0;
    const label = p.tableLabel ?? '表';
    if (label === '准备事务') return '正在准备写入本地数据库…';
    return total > 0
      ? `正在写入本地 ${Math.min(idx, total)}/${total}：${label}`
      : '正在写入本地数据库…';
  }
  return null;
}

export function toneColors(palette: FoldSemanticPalette, tone: IconTone): { bg: string; fg: string } {
  switch (tone) {
    case 'amber':
      return { bg: palette.amberSoft, fg: palette.amber };
    case 'clay':
      return { bg: palette.claySoft, fg: palette.clay };
    case 'sage':
      return { bg: palette.sageSoft, fg: palette.sageInk };
    case 'pine':
    default:
      return { bg: palette.sageSoft, fg: palette.pine };
  }
}
