/** 编辑资料页：纯展示的常量、文案与基础样式（不含业务状态）。 */
import { Layout } from '@/constants/design-tokens';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const PERSONA_PORTRAIT_MAX = 500;

export const GENDER_OPTIONS = ['女', '男'] as const;
export const LIFESTYLE_OPTIONS = ['长期静坐不运动', '健身', '高强度锻炼'] as const;
export const LIFESTYLE_LABELS: Record<(typeof LIFESTYLE_OPTIONS)[number], string> = {
  长期静坐不运动: '久坐少动',
  健身: '规律健身',
  高强度锻炼: '高强度',
};
export const GOAL_OPTIONS = ['无', '减脂', '增肌'] as const;
export const GOAL_LABELS: Record<(typeof GOAL_OPTIONS)[number], string> = {
  无: '维持',
  减脂: '减脂',
  增肌: '增肌',
};
export const WEEK_DAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'] as const;
export const WEEK_DAY_SHORT = ['一', '二', '三', '四', '五', '六', '日'] as const;

export const AVATAR_TONES = [
  { key: 'pine', label: '松绿' },
  { key: 'amber', label: '琥珀' },
  { key: 'clay', label: '陶土' },
] as const;

export const PERSONA_INSERTS = [
  { label: '我正在努力成为', text: '我正在努力成为：' },
  { label: '身体限制', text: '我的身体限制是：' },
  { label: '饮食偏好', text: '我喜欢的饮食是：' },
  { label: '易放弃时刻', text: '最容易放弃的时刻是：' },
] as const;

export const TABS: { key: 'basic' | 'persona' | 'body'; label: string; sub: string }[] = [
  { key: 'basic', label: '基本信息', sub: '基本信息 · 影响饮食与训练日' },
  { key: 'persona', label: '画像', sub: '人物画像 · 让建议更像你' },
  { key: 'body', label: '体征与饮食', sub: '体征与饮食 · 决定摄入目标' },
];

export const FIELD_LABELS = {
  name: '姓名',
  personaPortrait: '人物画像',
  gender: '性别',
  lifestyle: '生活习惯',
  goal: '目标',
  workoutDays: '健身日',
  height: '身高',
  weight: '体重',
  birthdayIso: '生日',
  dietary: '饮食偏好',
} as const;

export type EditProfileToneKey = (typeof AVATAR_TONES)[number]['key'];

export function useEditProfileInsets() {
  return useSafeAreaInsets();
}

/** 由 Screen 传入折叠主题后生成最终样式。 */
export function editProfileStyles(fold: {
  paper: string;
  card: string;
  ink: string;
  ink2: string;
  muted: string;
  faint: string;
  line: string;
  sage: string;
  sage2: string;
  pine: string;
  pineButton: string;
  onPineButton: string;
  amber: string;
  amber2: string;
  clay: string;
  line2?: string;
  paper2?: string;
}) {
  return StyleSheet.create({
    container: { flex: 1 },
    flex: { flex: 1 },
    appBar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 15,
      paddingBottom: 10,
      gap: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    iconBtn: {
      width: 36,
      height: 36,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      alignItems: 'center',
      justifyContent: 'center',
    },
    appBarTitleWrap: { flex: 1, minWidth: 0 },
    appTitle: { fontSize: 17, fontWeight: '800' },
    appSub: { marginTop: 1, fontSize: 11, fontWeight: '600' },
    pillBtn: {
      minHeight: 32,
      paddingHorizontal: 14,
      borderRadius: 999,
      borderWidth: StyleSheet.hairlineWidth,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pillBtnLabel: { fontSize: 13, fontWeight: '800' },
    scrollContent: {
      paddingTop: 12,
      paddingHorizontal: 15,
      maxWidth: Layout.contentMaxWidthWide,
      width: '100%',
      alignSelf: 'center',
    },
    ftabs: {
      height: 38,
      borderRadius: 12,
      padding: 3,
      flexDirection: 'row',
      position: 'relative',
      marginBottom: 8,
    },
    ftabInd: {
      position: 'absolute',
      left: 3,
      top: 3,
      height: 32,
      borderRadius: 9,
    },
    ftabItem: {
      flex: 1,
      zIndex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 40,
    },
    ftabLabel: { fontSize: 12 },
    dirtyBar: {
      borderRadius: 8,
      borderWidth: StyleSheet.hairlineWidth,
      overflow: 'hidden',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    dirtyDot: { width: 6, height: 6, borderRadius: 3 },
    dirtyText: { fontSize: 12, fontWeight: '700', color: '#8B5A1E' },
    tabPanel: { gap: 10, paddingBottom: 8 },
    avatarRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 4,
      marginBottom: 4,
    },
    avatar: {
      width: 46,
      height: 46,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarGlyph: { fontSize: 20, fontWeight: '700' },
    avatarMeta: { flex: 1, minWidth: 0 },
    avatarTitle: { fontSize: 12, fontWeight: '800' },
    avatarSub: { fontSize: 11, fontWeight: '500', marginTop: 1 },
    tonePill: {
      height: 26,
      paddingHorizontal: 9,
      borderRadius: 8,
      borderWidth: StyleSheet.hairlineWidth,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tonePillLabel: { fontSize: 11 },
    field: { marginBottom: 2 },
    fieldLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 5,
    },
    fieldLabel: { fontSize: 12, fontWeight: '800' },
    fieldHint: { fontSize: 11, fontWeight: '500' },
    inputRow: {
      minHeight: 44,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      paddingHorizontal: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    inputText: {
      flex: 1,
      fontSize: 15,
      fontWeight: '600',
      paddingVertical: 10,
    },
    pillRow: { flexDirection: 'row', gap: 6 },
    pillRowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    pill2: {
      minHeight: 34,
      paddingHorizontal: 10,
      borderRadius: 10,
      borderWidth: StyleSheet.hairlineWidth,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pill2Label: { fontSize: 12 },
    pill2Wrap: {
      flexGrow: 1,
      flexBasis: '30%',
      minWidth: 96,
    },
    noteCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
      padding: 10,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      marginTop: 4,
    },
    noteText: { flex: 1, fontSize: 12, lineHeight: 18, fontWeight: '500' },
    primaryBtn: {
      minHeight: 46,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 4,
    },
    primaryBtnLabel: { fontSize: 15, fontWeight: '800' },
    formFoot: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      marginTop: 6,
      marginBottom: 4,
    },
    formFootText: { fontSize: 11, fontWeight: '600' },
    personaCard: {
      borderRadius: 14,
      borderWidth: StyleSheet.hairlineWidth,
      padding: 12,
      gap: 8,
    },
    personaHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    personaHeadTitle: { flex: 1, fontSize: 12, fontWeight: '800' },
    charRing: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
    charRingPct: {
      position: 'absolute',
      fontSize: 8,
      fontWeight: '700',
    },
    personaInput: {
      minHeight: 140,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingTop: 10,
      paddingBottom: 10,
      fontSize: 14,
      lineHeight: 22,
      fontWeight: '600',
    },
    personaMeta: { flexDirection: 'row', justifyContent: 'flex-end' },
    personaCounter: { fontSize: 11, fontWeight: '600' },
    chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    tpill: {
      height: 28,
      paddingHorizontal: 10,
      borderRadius: 8,
      borderWidth: StyleSheet.hairlineWidth,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tpillLabel: { fontSize: 12 },
    keywordCard: {
      borderRadius: 14,
      borderWidth: StyleSheet.hairlineWidth,
      padding: 12,
      gap: 8,
    },
    keywordHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    keywordTitle: { fontSize: 12, fontWeight: '800' },
    tagAmber: {
      paddingHorizontal: 8,
      height: 22,
      borderRadius: 7,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tagAmberText: { fontSize: 10, fontWeight: '800' },
    miniNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 2 },
    miniNoteText: { flex: 1, fontSize: 11, lineHeight: 16, fontWeight: '500' },
    bodyGrid: { flexDirection: 'row', gap: 7, marginBottom: 2 },
    bodyCell: {
      flex: 1,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      paddingVertical: 10,
      paddingHorizontal: 6,
      alignItems: 'center',
      gap: 4,
    },
    bodyCellInput: {
      width: '100%',
      textAlign: 'center',
      fontSize: 20,
      fontWeight: '800',
      padding: 0,
    },
    bodyCellValue: { fontSize: 20, fontWeight: '800' },
    bodyCellLabel: { fontSize: 11, fontWeight: '600' },
    bmiCard: {
      borderRadius: 14,
      borderWidth: StyleSheet.hairlineWidth,
      padding: 10,
      gap: 8,
    },
    bmiHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    bmiHeadText: { fontSize: 12, fontWeight: '600', flex: 1 },
    bmiTag: {
      height: 22,
      paddingHorizontal: 8,
      borderRadius: 7,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bmiTagText: { fontSize: 10, fontWeight: '800' },
    bmiTrack: { height: 4, borderRadius: 2, overflow: 'hidden' },
    bmiFill: { height: '100%', borderRadius: 2 },
    sparkRow: {
      height: 44,
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 4,
      paddingTop: 4,
    },
    sparkBar: { flex: 1, borderRadius: 3, minHeight: 4 },
    sparkMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    sparkMetaLeft: { fontSize: 11, fontWeight: '600' },
    sparkMetaRight: { fontSize: 12, fontWeight: '800' },
    textarea: {
      minHeight: 72,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      paddingHorizontal: 12,
      paddingTop: 10,
      paddingBottom: 10,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: '600',
    },
    ghostBtn: {
      minHeight: 42,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      marginTop: 2,
    },
    ghostBtnLabel: { fontSize: 13, fontWeight: '800' },
    birthdayModalRoot: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 24,
    },
    birthdayModalBackdrop: {
      ...StyleSheet.absoluteFillObject,
    },
    birthdayModalCard: {
      width: '100%',
      maxWidth: 360,
      borderRadius: 18,
      paddingTop: 18,
      paddingHorizontal: 14,
      paddingBottom: 14,
      borderWidth: StyleSheet.hairlineWidth,
    },
    birthdayModalTitle: { textAlign: 'center', fontSize: 17, fontWeight: '600', marginBottom: 4 },
    birthdayModalActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
    birthdayModalBtnGhost: {
      flex: 1,
      minHeight: 46,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      alignItems: 'center',
      justifyContent: 'center',
    },
    birthdayModalBtnPrimary: {
      flex: 1,
      minHeight: 46,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    birthdayModalBtnLabel: { fontSize: 15, fontWeight: '800' },
  });
}
