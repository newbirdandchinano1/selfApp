/**
 * edit-project 页样式（2.G.2）。
 */
import { StyleSheet } from 'react-native';

export const editProjectScreenStyles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  foldContent: {
    paddingHorizontal: 14,
    paddingTop: 10,
    gap: 8,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  editLoading: { paddingVertical: 48, alignItems: 'center', gap: 12 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.38)',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  modalCard: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 6 },
  modalTitle: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  modalItem: {
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalItemText: { fontSize: 14, fontWeight: '600' },
  savingOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 300,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
});

