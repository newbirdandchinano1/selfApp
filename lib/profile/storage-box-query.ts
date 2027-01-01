/**
 * 收纳箱纯查询 / 本地司库答复（无 React、无 IO）。
 */
import { STORAGE_BOX_ALL_ID } from './storage-box-defaults';
import type { StorageBoxCategory, StorageBoxItem } from './storage-box-types';

export function filterStorageBoxItems(
  items: StorageBoxItem[],
  opts: { categoryId: string; query: string },
): StorageBoxItem[] {
  const q = opts.query.trim().toLowerCase();
  return items.filter(item => {
    const matchCat = opts.categoryId === STORAGE_BOX_ALL_ID || item.category === opts.categoryId;
    if (!matchCat) return false;
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.location.toLowerCase().includes(q) ||
      item.notes.toLowerCase().includes(q)
    );
  });
}

export function getStorageBoxCategoryMeta(
  categories: StorageBoxCategory[],
  categoryId: string,
): StorageBoxCategory {
  return (
    categories.find(c => c.id === categoryId) ??
    categories.find(c => c.id !== STORAGE_BOX_ALL_ID) ?? {
      id: categoryId,
      name: categoryId,
      icon: 'local-offer' as const,
    }
  );
}

/** 本地关键词翻阅台账（Agent 不可用时的离线兜底）。 */
export function answerStorageBoxQuestion(question: string, items: StorageBoxItem[]): string {
  const q = question.trim().toLowerCase();
  if (!q) return '请先描述你想找的器物或分类。';
  if (items.length === 0) {
    return '架上还没有器物记录。可以点右下角「+」先录入几件，再来问我。';
  }

  const hits = items.filter(item => {
    const hay = `${item.name} ${item.category} ${item.location} ${item.notes}`.toLowerCase();
    if (hay.includes(q)) return true;
    return q.split(/[\s，,、？?]+/).filter(Boolean).some(token => token.length >= 2 && hay.includes(token));
  });

  if (hits.length === 0) {
    return '台账里没有匹配到相关器物。可以换个关键词，或先在首页补录后再问。';
  }

  const lines = hits.slice(0, 5).map((item, i) => {
    const note = item.notes ? `；手记：${item.notes}` : '';
    return `${i + 1}. 「${item.name}」· ${item.category}\n   存放：${item.location}${note}`;
  });
  const more = hits.length > 5 ? `\n……另有 ${hits.length - 5} 件相关记录未展开。` : '';
  return `在台账中找到 ${hits.length} 件相关器物：\n\n${lines.join('\n\n')}${more}`;
}
