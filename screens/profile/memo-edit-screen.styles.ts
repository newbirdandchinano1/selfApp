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
  column: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  sheet: { flex: 1, minHeight: 0 },
  metaScroll: { flexGrow: 0, flexShrink: 1 },
  metaContent: { gap: 10, paddingBottom: 8 },
  label: {
    ...MemoText.tag,
    marginBottom: 2,
  },
  modeCaption: { ...MemoText.caption },
  titleInput: {
    ...MemoText.editTitle,
    marginTop: 4,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  formatHint: { ...MemoText.time, marginBottom: 4 },
  bodyInputWrap: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 2,
    overflow: 'hidden',
  },
  rewriteSheet: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    maxHeight: '80%',
  },
  bodyFill: {
    flex: 1,
    minHeight: 120,
  },
});


