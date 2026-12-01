import {
  Spacing,
} from '@/constants/design-tokens';
import { StyleSheet } from 'react-native';

export const quickRowStyles = StyleSheet.create({
  quickRowPanel: {
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 6,
  },
  quickBtn: {
    flex: 1,
    minHeight: 52,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 8,
  },
  quickIcon: {
    position: 'relative',
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  quickTitle: {
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 14,
  },
  quickSub: {
    fontSize: 9,
    fontWeight: '500',
    marginTop: 1,
  },
});
