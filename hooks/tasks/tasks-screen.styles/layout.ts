import {
  Spacing,
} from '@/constants/design-tokens';
import { StyleSheet } from 'react-native';

export const layoutStyles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flex: 1 },
  content: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing['4xl'],
    gap: Spacing['4xl'],
  },
  tasksBodyStack: {
    position: 'relative',
    gap: Spacing['4xl'],
  },
  wideLeftPane: { width: 400, flexGrow: 0, flexShrink: 0 },
  wideLeftPaneContent: {
    gap: Spacing.xl,
    paddingTop: Spacing.xl,
    paddingRight: Spacing.xl,
    paddingBottom: 48,
  },
  projectList: {
    paddingRight: Spacing.xl,
    gap: 4,
  },
});
