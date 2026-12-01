import { StyleSheet } from 'react-native';

/** edit-project 表单卡共享样式（1.G.2a/2b 各 Pane 复用） */
export const editProjectFormStyles = StyleSheet.create({
  fcard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  fcardTight: { paddingVertical: 8 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  foldTitleInput: {
    padding: 0,
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 26,
    minHeight: 28,
  },
  heroMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    flexWrap: 'wrap',
  },
  dot: { fontSize: 11, color: '#98A197' },
  foldChipRow: { flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' },
  fchip: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(124,137,126,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,252,245,0.72)',
  },
  fchipText: { fontSize: 12, fontWeight: '600' },
  frow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 40,
  },
  frowLab: { width: 52, fontSize: 12, flexShrink: 0 },
  frowValBold: { fontSize: 13, fontWeight: '700' },
  frowInput: { fontSize: 13, paddingVertical: 4, paddingHorizontal: 0, fontWeight: '600' },
  treeHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  emptyTree: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderStyle: 'dashed',
  },
  treefoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(232,224,210,0.5)',
  },
  treeAdd: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  miniChip: {
    height: 22,
    paddingHorizontal: 8,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockBanner: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lockIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export const EDIT_PROJECT_FROW_BORDER = {
  borderTopWidth: StyleSheet.hairlineWidth,
  borderTopColor: 'rgba(232,224,210,0.52)',
} as const;

export const EDIT_PROJECT_TITLE_MAX_LENGTH = 80;
