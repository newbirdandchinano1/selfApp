import { MemoText } from '@/constants/memo-ui';
import { StyleSheet } from 'react-native';

export const memoEditScreenStyles = StyleSheet.create({
  wallHeader: {
    borderBottomWidth: 0,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  saveBtn: {
    minWidth: 64,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  saveText: MemoText.save,
  bodyShell: {
    flex: 1,
    minHeight: 0,
  },
  column: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  /** 标题/标签可压缩；工具栏固定；正文吃剩余 — 全部锁在纸内 */
  sheet: {
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  metaScroll: {
    flexGrow: 0,
    flexShrink: 1,
    maxHeight: 200,
  },
  metaContent: {
    gap: 8,
    paddingBottom: 4,
  },
  label: {
    ...MemoText.tag,
    marginBottom: 2,
  },
  modeCaption: { ...MemoText.caption },
  titleInput: {
    ...MemoText.editTitle,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  toolbarBlock: {
    flexGrow: 0,
    flexShrink: 0,
  },
  formatHint: { ...MemoText.time, paddingHorizontal: 2, marginBottom: 4 },
  editorFill: {
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
});
