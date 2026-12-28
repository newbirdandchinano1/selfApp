import { foldFonts } from '@/components/review/fold-ui';
import { Spacing } from '@/constants/design-tokens';
import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    width: '100%',
  },
  headerInner: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: Spacing.md,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  brandLeft: {
    flex: 1,
    minWidth: 0,
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  brandMark: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: 1.2,
    fontFamily: foldFonts.serif,
  },
  brandEn: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 2.6,
  },
  brandDateRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  brandDate: {
    fontSize: 12,
    fontWeight: '600',
  },
  brandTools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  weeklyHeadTrailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  brandSecondRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 22,
  },
  segment: {
    marginTop: 12,
  },
  body: {
    flex: 1,
    width: '100%',
    alignSelf: 'center',
    position: 'relative',
  },
  /** Hub 常驻三栏叠层：隐藏栏不卸挂载，便于 home 后并行预热 */
  scopePane: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  scopePaneHidden: {
    opacity: 0,
    zIndex: 0,
  },
  scopePaneActive: {
    opacity: 1,
    zIndex: 1,
  },
  dailyBody: {
    flex: 1,
  },
  dayStripWrap: {
    paddingHorizontal: Spacing.md,
    paddingTop: 10,
    paddingBottom: 4,
  },
  dailyJournal: {
    flex: 1,
  },
  emptyWrap: {
    paddingHorizontal: Spacing.md,
    paddingTop: 16,
  },
  emptyCard: {
    gap: 6,
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#1B241F',
    zIndex: 40,
  },
  popover: {
    position: 'absolute',
    width: 228,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    zIndex: 42,
    transformOrigin: 'top right',
    shadowColor: '#1B241F',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.18,
    shadowRadius: 28,
    elevation: 12,
  },
  popoverCaret: {
    position: 'absolute',
    top: -6,
    right: 20,
    width: 12,
    height: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: StyleSheet.hairlineWidth,
    transform: [{ rotate: '45deg' }],
  },
  popoverHead: {
    paddingHorizontal: 12,
    paddingTop: 11,
    paddingBottom: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  popoverHeadTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  popoverHeadSub: {
    marginTop: 3,
    fontSize: 10.5,
  },
  popoverItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  popoverIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  popoverTextWrap: { flex: 1, minWidth: 0 },
  popoverTitle: { fontSize: 13, fontWeight: '800' },
  popoverSub: { marginTop: 2, fontSize: 10.5 },
});
