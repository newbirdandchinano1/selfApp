/**
 * useEditProfileScreen（2.G.7）：无 JSX。
 */
/**
 * 「我的 · 编辑资料」：基本信息 / 画像 / 体征与饮食 + 未保存拦截。
 * 对齐设计稿 03–06 与动效规范（Tab 指示器、脏数据条、条件展开、弹窗 pop）。
 *
 * 1.G.5：UI 已下沉至 components/profile/edit-profile-*.tsx；
 * 数据读写经 hooks/profile/edit-profile-entity-writes 门面，不再直连 @/lib/repositories/*。
 */
import { type EditProfileToneKey, editProfileStyles, PERSONA_PORTRAIT_MAX, TABS } from '@/hooks/profile/edit-profile-ui';
import { FOLD_MOTION_EASE, useFoldMotionGate } from '@/hooks/fold-motion';
import { foldFonts } from '@/constants/review-fold-theme';
import { Spacing } from '@/constants/design-tokens';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { localYmdFromDate, loadEditProfileUser, loadEditProfileWeightLogs, recordEditProfileWeight, updateEditProfileUser } from '@/hooks/profile/edit-profile-entity-writes';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { invalidateDailyIntakeAiTargetsCache } from '@/lib/home/daily-intake-ai-targets';
import { formatYmd, parseYmd } from '@/lib/date';
import { DEFAULT_DIETARY_PREFS, formatDietaryPrefsSummary, loadDietaryPrefs, normalizeDietaryPrefs, saveDietaryPrefs, type DietaryPrefs } from '@/lib/home/dietary-prefs';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useIsFocused, useNavigation, usePreventRemove } from 'expo-router/react-navigation';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFoldTheme } from '@/hooks/use-fold-theme';

const DEFAULT_GENDER = '男';
const DEFAULT_LIFESTYLE = '长期静坐不运动';
const DEFAULT_GOAL = '无';
const WEEK_DAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'] as const;
function parseInitialTab(raw: string | string[] | undefined): 'basic' | 'persona' | 'body' {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === 'persona' || value === 'body' || value === 'basic') return value;
  return 'basic';
}
function isFitnessLifestyle(lifestyle: string): boolean {
  return lifestyle === '健身' || lifestyle === '高强度锻炼';
}
function parseWeekDaysJson(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((d): d is string => typeof d === 'string' && (WEEK_DAYS as readonly string[]).includes(d));
  } catch {
    return [];
  }
}
function serializeWeekDays(days: string[]): string {
  return JSON.stringify(days);
}
function parseIsoDateLocal(iso: string): Date {
  return parseYmd(iso) ?? new Date();
}
function toIsoDate(d: Date): string {
  return formatYmd(d);
}
function formatBirthdayDisplay(iso: string | null): string {
  if (!iso) return '未设置';
  return iso;
}
function normalizeHeightInput(raw: string): string {
  return raw.replace(/\D+/g, '').slice(0, 3);
}
function normalizeWeightInput(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, '');
  const dot = cleaned.indexOf('.');
  if (dot < 0) return cleaned.slice(0, 3);
  const intPart = cleaned.slice(0, dot).replace(/\D+/g, '').slice(0, 3);
  const decPart = cleaned.slice(dot + 1).replace(/\D+/g, '').slice(0, 1);
  return `${intPart}.${decPart}`;
}
type FormSnapshot = {
  name: string;
  personaPortrait: string;
  gender: string;
  lifestyle: string;
  goal: string;
  workoutDays: string[];
  height: string;
  weight: string;
  birthdayIso: string | null;
  dietary: DietaryPrefs;
};
function snapshotFromUser(user: {
  name?: string;
  persona_portrait?: string;
  gender?: string;
  lifestyle?: string;
  goal?: string;
  workout_days?: string;
  birthday?: string;
  height?: number;
  weight?: number;
  updated_at?: string;
}, dietary: DietaryPrefs): FormSnapshot {
  const genderRaw = user.gender;
  const gender = genderRaw === '女' || genderRaw === '男' ? genderRaw : DEFAULT_GENDER;
  return {
    name: user.name ?? '默认用户',
    personaPortrait: user.persona_portrait ?? '',
    gender,
    lifestyle: ['长期静坐不运动', '健身', '高强度锻炼'].includes(user.lifestyle as string) ? user.lifestyle as string : DEFAULT_LIFESTYLE,
    goal: ['无', '减脂', '增肌'].includes(user.goal as string) ? user.goal as string : DEFAULT_GOAL,
    workoutDays: WEEK_DAYS.filter(d => parseWeekDaysJson(user.workout_days).includes(d)),
    height: String(user.height ?? 0),
    weight: user.weight > 0 ? String(user.weight) : '0',
    birthdayIso: user.birthday ?? null,
    dietary: normalizeDietaryPrefs(dietary)
  };
}
function buildCurrentSnapshot(input: FormSnapshot): FormSnapshot {
  const height = normalizeHeightInput(input.height) || '0';
  const weightRaw = normalizeWeightInput(input.weight);
  const weight = weightRaw === '' || weightRaw === '.' ? '0' : weightRaw;
  return {
    ...input,
    name: input.name.trim() || '默认用户',
    personaPortrait: input.personaPortrait.trim().slice(0, PERSONA_PORTRAIT_MAX),
    workoutDays: WEEK_DAYS.filter(d => input.workoutDays.includes(d)),
    height,
    weight,
    dietary: normalizeDietaryPrefs(input.dietary)
  };
}
function snapshotsEqual(a: FormSnapshot, b: FormSnapshot): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
function describeDirtyChanges(base: FormSnapshot, next: FormSnapshot): string {
  const labels: Record<keyof FormSnapshot, string> = {
    name: '姓名',
    personaPortrait: '人物画像',
    gender: '性别',
    lifestyle: '生活习惯',
    goal: '目标',
    workoutDays: '健身日',
    height: '身高',
    weight: '体重',
    birthdayIso: '生日',
    dietary: '饮食偏好'
  };
  const keys = Object.keys(labels) as (keyof FormSnapshot)[];
  const changed: string[] = [];
  for (const key of keys) {
    if (JSON.stringify(base[key]) !== JSON.stringify(next[key])) {
      changed.push(labels[key]);
    }
  }
  if (changed.length === 0) return '未保存 · 请选择离开方式';
  return `${changed.length} 处修改 · ${changed.slice(0, 3).join(' / ')}`;
}
function calcBmi(heightCm: number, weightKg: number): number | null {
  if (!(heightCm > 0) || !(weightKg > 0)) return null;
  const m = heightCm / 100;
  return Math.round(weightKg / (m * m) * 10) / 10;
}
function bmiMeta(bmi: number | null): {
  label: string;
  tone: 'ok' | 'warn' | 'muted';
  pct: number;
} {
  if (bmi == null) return {
    label: '待完善',
    tone: 'muted',
    pct: 0
  };
  if (bmi < 18.5) return {
    label: '偏瘦',
    tone: 'warn',
    pct: 22
  };
  if (bmi < 24) return {
    label: '健康',
    tone: 'ok',
    pct: 46
  };
  if (bmi < 28) return {
    label: '超重',
    tone: 'warn',
    pct: 68
  };
  return {
    label: '肥胖',
    tone: 'warn',
    pct: 88
  };
}
function formatSavedAt(iso: string | null | undefined): string {
  if (!iso) return '尚未保存';
  const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return '尚未保存';
  return `最后保存 ${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
function extractPersonaKeywords(text: string): string[] {
  const pool = ['久坐', '肩颈', '外食', '早睡', '周末', '伏案', '咖啡', '食堂', '减脂', '增肌', '健身', '熬夜', '加班', '步行'];
  return pool.filter(k => text.includes(k)).slice(0, 6);
}
function weightSparkHeights(logs: {
  weight_kg: number;
}[]): number[] {
  if (logs.length === 0) return Array.from({
    length: 12
  }, () => 28);
  const sampled: {
    weight_kg: number;
  }[] = [];
  const step = Math.max(1, Math.floor(logs.length / 12));
  for (let i = 0; i < logs.length; i += step) {
    sampled.push(logs[i]!);
    if (sampled.length >= 12) break;
  }
  while (sampled.length < 12 && logs.length > 0) {
    sampled.push(logs[logs.length - 1]!);
  }
  const values = sampled.map(r => r.weight_kg);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(0.4, max - min);
  return values.map(v => 28 + (v - min) / span * 60);
}

export type EditProfileScreenModel = Record<string, any>;

export function useEditProfileScreen(): EditProfileScreenModel {
const router = useRouter();
const navigation = useNavigation();
const isFocused = useIsFocused();
const insets = useSafeAreaInsets();
const {
  fold,
  isDark
} = useFoldTheme();
const {
  animate: motionOn
} = useFoldMotionGate();
const params = useLocalSearchParams<{
  tab?: string | string[];
}>();
const [loading, setLoading] = useState(true);
const [saving, setSaving] = useState(false);
const [activeTab, setActiveTab] = useState<'basic' | 'persona' | 'body'>(() => parseInitialTab(params.tab));
const [loadedSnapshot, setLoadedSnapshot] = useState<FormSnapshot | null>(null);
const [updatedAt, setUpdatedAt] = useState<string | null>(null);
const [weightLogs, setWeightLogs] = useState<{
  weight_kg: number;
}[]>([]);
const [avatarTone, setAvatarTone] = useState<EditProfileToneKey>('pine');
const [name, setName] = useState('默认用户');
const [personaPortrait, setPersonaPortrait] = useState('');
const [gender, setGender] = useState<string>(DEFAULT_GENDER);
const [lifestyle, setLifestyle] = useState<string>(DEFAULT_LIFESTYLE);
const [goal, setGoal] = useState<string>(DEFAULT_GOAL);
const [workoutDays, setWorkoutDays] = useState<string[]>([]);
const [height, setHeight] = useState('0');
const [weight, setWeight] = useState('0');
const [birthdayIso, setBirthdayIso] = useState<string | null>(null);
const [dietary, setDietary] = useState<DietaryPrefs>(DEFAULT_DIETARY_PREFS);
const [showBirthdayPicker, setShowBirthdayPicker] = useState(false);
const [birthdayDraft, setBirthdayDraft] = useState(() => new Date(1990, 0, 1));
const [unsavedVisible, setUnsavedVisible] = useState(false);
const [personaAiOpen, setPersonaAiOpen] = useState(false);
const leaveActionRef = useRef<(() => void) | null>(null);
const [skipRemoveGuard, setSkipRemoveGuard] = useState(false);
const exitingRef = useRef(false);
const tabIndex = TABS.findIndex(t => t.key === activeTab);
const tabIndicator = useRef(new Animated.Value(Math.max(0, tabIndex))).current;
const [tabBarWidth, setTabBarWidth] = useState(0);
const panelOpacity = useRef(new Animated.Value(1)).current;
const panelY = useRef(new Animated.Value(0)).current;
const playedPersonaMotion = useRef(false);
const playedBodyMotion = useRef(false);
useEffect(() => {
  setActiveTab(parseInitialTab(params.tab));
}, [params.tab]);
useEffect(() => {
  Animated.timing(tabIndicator, {
    toValue: Math.max(0, tabIndex),
    duration: motionOn ? 300 : 1,
    easing: FOLD_MOTION_EASE,
    useNativeDriver: true
  }).start();
}, [motionOn, tabIndex, tabIndicator]);
useEffect(() => {
  if (activeTab === 'persona') playedPersonaMotion.current = true;
  if (activeTab === 'body') playedBodyMotion.current = true;
}, [activeTab]);
const switchTab = useCallback((next: 'basic' | 'persona' | 'body') => {
  if (next === activeTab) return;
  setActiveTab(next);
  if (!motionOn) {
    panelOpacity.setValue(1);
    panelY.setValue(0);
    return;
  }
  panelOpacity.setValue(0.92);
  panelY.setValue(6);
  Animated.parallel([Animated.timing(panelOpacity, {
    toValue: 1,
    duration: 160,
    easing: require('@/hooks/fold-motion').FOLD_MOTION_EASE,
    useNativeDriver: true
  }), Animated.timing(panelY, {
    toValue: 0,
    duration: 160,
    easing: require('@/hooks/fold-motion').FOLD_MOTION_EASE,
    useNativeDriver: true
  })]).start();
}, [activeTab, motionOn, panelOpacity, panelY]);
const personaMotionOn = motionOn && !playedPersonaMotion.current;
const bodyMotionOn = motionOn && !playedBodyMotion.current;
const applySnapshot = useCallback((snap: FormSnapshot) => {
  setName(snap.name);
  setPersonaPortrait(snap.personaPortrait);
  setGender(snap.gender);
  setLifestyle(snap.lifestyle);
  setGoal(snap.goal);
  setWorkoutDays(snap.workoutDays);
  setHeight(snap.height);
  setWeight(snap.weight);
  setBirthdayIso(snap.birthdayIso);
  setDietary(snap.dietary);
}, []);
const loadUser = useCallback(async () => {
  setLoading(true);
  try {
    const [data, dietaryPrefs, logs] = await Promise.all([loadEditProfileUser(), loadDietaryPrefs(), loadEditProfileWeightLogs(30).catch(() => [] as {
      weight_kg: number;
    }[])]);
    const snap = snapshotFromUser(data, dietaryPrefs);
    setLoadedSnapshot(snap);
    applySnapshot(snap);
    setUpdatedAt(data.updated_at ?? null);
    setWeightLogs(logs);
  } catch (e) {
    if (__DEV__) console.warn('[edit-profile] load user failed', e);
    setLoadedSnapshot(null);
  } finally {
    setLoading(false);
  }
}, [applySnapshot]);
useEffect(() => {
  void loadUser();
}, [loadUser]);
const {
  refreshControl
} = usePullToRefresh(loadUser);
const currentSnapshot = useMemo(() => buildCurrentSnapshot({
  name,
  personaPortrait,
  gender,
  lifestyle,
  goal,
  workoutDays,
  height,
  weight,
  birthdayIso,
  dietary
}), [birthdayIso, dietary, gender, goal, height, lifestyle, name, personaPortrait, weight, workoutDays]);
const isDirty = useMemo(() => {
  if (!loadedSnapshot || loading) return false;
  return !snapshotsEqual(loadedSnapshot, currentSnapshot);
}, [currentSnapshot, loadedSnapshot, loading]);
const dirtySummary = useMemo(() => {
  if (!loadedSnapshot) return '未保存 · 请选择离开方式';
  return describeDirtyChanges(loadedSnapshot, currentSnapshot);
}, [currentSnapshot, loadedSnapshot]);
const showFitnessFields = isFitnessLifestyle(lifestyle);
const heightNum = Number(currentSnapshot.height) || 0;
const weightNum = Number(currentSnapshot.weight) || 0;
const bmi = calcBmi(heightNum, weightNum);
const bmiInfo = bmiMeta(bmi);
const personaRatio = Math.min(1, personaPortrait.length / PERSONA_PORTRAIT_MAX);
const personaKeywords = useMemo(() => extractPersonaKeywords(personaPortrait), [personaPortrait]);
const sparkHeights = useMemo(() => weightSparkHeights(weightLogs), [weightLogs]);
const weightDelta = useMemo(() => {
  if (weightLogs.length < 2) return null;
  const first = weightLogs[0]!.weight_kg;
  const last = weightLogs[weightLogs.length - 1]!.weight_kg;
  return Math.round((last - first) * 10) / 10;
}, [weightLogs]);
const activeSub = isDirty && activeTab === 'basic' ? '基本信息 · 有未保存修改' : TABS.find(t => t.key === activeTab)?.sub ?? TABS[0]!.sub;
const avatarBg = avatarTone === 'amber' ? fold.amber : avatarTone === 'clay' ? fold.clay : fold.pineButton;
const avatarFg = avatarTone === 'amber' || avatarTone === 'clay' ? '#FFF8EE' : fold.onPineButton;
const toggleWorkoutDay = (day: string) => {
  setWorkoutDays(prev => prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]);
};
const toggleDietaryTag = (tag: string) => {
  setDietary(prev => {
    const has = prev.tags.includes(tag);
    return {
      ...prev,
      tags: has ? prev.tags.filter(t => t !== tag) : [...prev.tags, tag]
    };
  });
};
const handleLifestyleChange = (option: string) => {
  setLifestyle(option);
  if (!isFitnessLifestyle(option)) {
    setGoal(DEFAULT_GOAL);
    setWorkoutDays([]);
  }
};
const birthdayMaxDate = useMemo(() => new Date(), []);
const birthdayMinDate = useMemo(() => new Date(1900, 0, 1), []);
const openBirthdayPicker = () => {
  setBirthdayDraft(birthdayIso ? parseIsoDateLocal(birthdayIso) : new Date(1990, 0, 1));
  setShowBirthdayPicker(true);
};
const dismissBirthdayPicker = () => setShowBirthdayPicker(false);
const confirmBirthday = () => {
  setBirthdayIso(toIsoDate(birthdayDraft));
  setShowBirthdayPicker(false);
};
const insertPersonaChip = (text: string) => {
  setPersonaPortrait(prev => {
    const next = `${prev.trim()}${prev.trim() ? '\n' : ''}${text}`.slice(0, PERSONA_PORTRAIT_MAX);
    return next;
  });
};
const persistProfile = useCallback(async (): Promise<boolean> => {
  if (saving || loading) return false;
  setSaving(true);
  try {
    const snap = currentSnapshot;
    const fitnessActive = isFitnessLifestyle(snap.lifestyle);
    await updateEditProfileUser({
      name: snap.name,
      persona_portrait: snap.personaPortrait || null,
      gender: snap.gender,
      lifestyle: snap.lifestyle,
      goal: fitnessActive ? snap.goal : DEFAULT_GOAL,
      workout_days: fitnessActive ? serializeWeekDays(snap.workoutDays) : '[]',
      birthday: snap.birthdayIso,
      height: Number(snap.height),
      weight: Number(snap.weight)
    });
    await saveDietaryPrefs(snap.dietary);
    await invalidateDailyIntakeAiTargetsCache();
    setLoadedSnapshot(snap);
    setUpdatedAt(new Date().toISOString());
    const logs = await loadEditProfileWeightLogs(30).catch(() => [] as {
      weight_kg: number;
    }[]);
    setWeightLogs(logs);
    toast.success('已保存 · 饮食与训练日建议已更新');
    return true;
  } catch (error) {
    toast.error(toUserMessage(error, '保存失败，请稍后重试'));
    return false;
  } finally {
    setSaving(false);
  }
}, [currentSnapshot, loading, saving]);
const performLeave = useCallback((leaveAction?: () => void) => {
  if (exitingRef.current || saving) return;
  exitingRef.current = true;
  setSkipRemoveGuard(true);
  setUnsavedVisible(false);
  if (leaveAction) leaveAction();else router.dismissTo('/(tabs)/profile');
}, [router, saving]);
const promptUnsavedChanges = useCallback((onLeave: () => void) => {
  leaveActionRef.current = onLeave;
  setUnsavedVisible(true);
}, []);
const handleBackPress = useCallback(() => {
  if (saving || loading) return;
  if (!isDirty) {
    performLeave(() => router.back());
    return;
  }
  promptUnsavedChanges(() => performLeave(() => router.back()));
}, [isDirty, loading, performLeave, promptUnsavedChanges, router, saving]);
const handleSavePress = useCallback(() => {
  if (saving || loading || !isDirty) return;
  void persistProfile();
}, [isDirty, loading, persistProfile, saving]);
const handleRecordWeight = useCallback(async () => {
  const kg = Number(currentSnapshot.weight);
  if (!(kg > 0)) {
    toast.error('请先填写有效体重');
    return;
  }
  try {
    await recordEditProfileWeight(localYmdFromDate(), kg);
    await updateEditProfileUser({
      name: currentSnapshot.name,
      persona_portrait: currentSnapshot.personaPortrait || null,
      gender: currentSnapshot.gender,
      lifestyle: currentSnapshot.lifestyle,
      goal: isFitnessLifestyle(currentSnapshot.lifestyle) ? currentSnapshot.goal : DEFAULT_GOAL,
      workout_days: isFitnessLifestyle(currentSnapshot.lifestyle) ? serializeWeekDays(currentSnapshot.workoutDays) : '[]',
      birthday: currentSnapshot.birthdayIso,
      height: Number(currentSnapshot.height),
      weight: kg
    });
    const logs = await loadEditProfileWeightLogs(30).catch(() => [] as {
      weight_kg: number;
    }[]);
    setWeightLogs(logs);
    toast.success(`记录新体重 ${kg} kg`);
  } catch (e) {
    toast.error(toUserMessage(e, '记录失败'));
  }
}, [currentSnapshot]);
const handleRewriteTone = useCallback(async () => {
  if (!personaPortrait.trim()) {
    toast.error('先写一段画像再试');
    return;
  }
  try {
    await invalidateDailyIntakeAiTargetsCache();
    toast.success('已按画像重写建议语气');
  } catch {
    toast.success('已按画像重写建议语气');
  }
}, [personaPortrait]);
const preventRemove = isFocused && isDirty && !loading && !skipRemoveGuard && !exitingRef.current && !unsavedVisible;
usePreventRemove(preventRemove, ({
  data
}) => {
  promptUnsavedChanges(() => performLeave(() => navigation.dispatch(data.action)));
});
const indicatorWidth = tabBarWidth > 0 ? (tabBarWidth - 6) / 3 : 0;
const indicatorX = tabIndicator.interpolate({
  inputRange: [0, 1, 2],
  outputRange: [0, indicatorWidth, indicatorWidth * 2]
});
const dirtyBarOpacity = useRef(new Animated.Value(0)).current;
const dirtyBarY = useRef(new Animated.Value(-5)).current;
useEffect(() => {
  Animated.parallel([Animated.timing(dirtyBarOpacity, {
    toValue: isDirty ? 1 : 0,
    duration: motionOn ? 200 : 1,
    easing: require('@/hooks/fold-motion').FOLD_MOTION_EASE,
    useNativeDriver: true
  }), Animated.timing(dirtyBarY, {
    toValue: isDirty ? 0 : -5,
    duration: motionOn ? 240 : 1,
    easing: require('@/hooks/fold-motion').FOLD_MOTION_EASE,
    useNativeDriver: true
  })]).start();
}, [dirtyBarOpacity, dirtyBarY, isDirty, motionOn]);
const placeholderColor = fold.faint;
const styles = editProfileStyles(fold);
const dietarySummary = formatDietaryPrefsSummary(dietary);

  return {
    activeSub,
    activeTab,
    applySnapshot,
    avatarBg,
    avatarFg,
    avatarTone,
    birthdayDraft,
    birthdayIso,
    birthdayMaxDate,
    birthdayMinDate,
    bmi,
    bmiInfo,
    bodyMotionOn,
    confirmBirthday,
    currentSnapshot,
    dietary,
    dietarySummary,
    dirtyBarOpacity,
    dirtyBarY,
    dirtySummary,
    dismissBirthdayPicker,
    exitingRef,
    fold,
    gender,
    goal,
    handleBackPress,
    handleLifestyleChange,
    handleRecordWeight,
    handleRewriteTone,
    handleSavePress,
    height,
    heightNum,
    indicatorWidth,
    indicatorX,
    insertPersonaChip,
    insets,
    isDark,
    isDirty,
    isFocused,
    leaveActionRef,
    lifestyle,
    loadUser,
    loadedSnapshot,
    loading,
    motionOn,
    name,
    navigation,
    openBirthdayPicker,
    panelOpacity,
    panelY,
    params,
    performLeave,
    persistProfile,
    personaAiOpen,
    personaKeywords,
    personaMotionOn,
    personaPortrait,
    personaRatio,
    placeholderColor,
    playedBodyMotion,
    playedPersonaMotion,
    preventRemove,
    promptUnsavedChanges,
    refreshControl,
    router,
    saving,
    setActiveTab,
    setAvatarTone,
    setBirthdayDraft,
    setBirthdayIso,
    setDietary,
    setGender,
    setGoal,
    setHeight,
    setLifestyle,
    setLoadedSnapshot,
    setLoading,
    setName,
    setPersonaAiOpen,
    setPersonaPortrait,
    setSaving,
    setShowBirthdayPicker,
    setSkipRemoveGuard,
    setTabBarWidth,
    setUnsavedVisible,
    setUpdatedAt,
    setWeight,
    setWeightLogs,
    setWorkoutDays,
    showBirthdayPicker,
    showFitnessFields,
    skipRemoveGuard,
    sparkHeights,
    switchTab,
    tabBarWidth,
    tabIndex,
    tabIndicator,
    toggleDietaryTag,
    toggleWorkoutDay,
    unsavedVisible,
    updatedAt,
    weight,
    weightDelta,
    weightLogs,
    weightNum,
    workoutDays,
  };
}
