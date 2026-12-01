import {
  Radius,
  Spacing,
  TaskUiColors,
} from '@/constants/design-tokens';
import { StyleSheet } from 'react-native';

export const chromeStyles = StyleSheet.create({
  section: { gap: Spacing.xl },
  stackedSection: {
    marginTop: Spacing.lg,
    paddingTop: Spacing['2xl'],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: TaskUiColors.light.headerBorder,
  },
  sectionCard: {
    borderRadius: Radius['2xl'],
    padding: Spacing['4xl'],
    borderWidth: StyleSheet.hairlineWidth,
    gap: Spacing.xl,
  },
  panesCard: {
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 8,
    paddingTop: 7,
    paddingBottom: 8,
    shadowColor: 'transparent',
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
});
