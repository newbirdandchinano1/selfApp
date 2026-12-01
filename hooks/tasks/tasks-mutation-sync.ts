/**
 * 兼容再导出：实现已下沉 lib/services/page-dirty-push（2.H.2）。
 * 新代码请直接 import '@/lib/services/page-dirty-push'。
 */
export {
  flushPendingTables,
  requestQuietPush,
} from '@/lib/services/page-dirty-push';
