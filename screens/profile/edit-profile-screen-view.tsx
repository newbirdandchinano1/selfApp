/**
 * EditProfileScreenView 纯展示（2.G.7）。
 */
// @ts-nocheck
/**
 * 「我的 · 编辑资料」：基本信息 / 画像 / 体征与饮食 + 未保存拦截。
 * 对齐设计稿 03–06 与动效规范（Tab 指示器、脏数据条、条件展开、弹窗 pop）。
 *
 * 1.G.5：UI 已下沉至 components/profile/edit-profile-*.tsx；
 * 数据读写经 hooks/profile/edit-profile-entity-writes 门面，不再直连 @/lib/repositories/*。
 */
import { AiPersonaDraftSheet } from '@/components/profile/ai-persona-draft-sheet';
import { EditProfileUnsavedDialog } from '@/components/profile/EditProfileUnsavedDialog';
import { EditProfileBasic, EditProfileBody, EditProfileChrome, EditProfilePersona, editProfileStyles, PERSONA_PORTRAIT_MAX, TABS, type EditProfileToneKey } from '@/components/profile/edit-profile';
import { FOLD_MOTION_EASE, useFoldMotionGate } from '@/hooks/fold-motion';
import { foldFonts } from '@/constants/review-fold-theme';
import { Spacing } from '@/constants/design-tokens';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { localYmdFromDate, loadEditProfileUser, loadEditProfileWeightLogs, recordEditProfileWeight, updateEditProfileUser } from '@/hooks/profile/edit-profile-entity-writes';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { invalidateDailyIntakeAiTargetsCache } from '@/hooks/bridges/daily-intake-ai-targets';
import { formatYmd, parseYmd } from '@/lib/date';
import { DEFAULT_DIETARY_PREFS, formatDietaryPrefsSummary, loadDietaryPrefs, normalizeDietaryPrefs, saveDietaryPrefs, type DietaryPrefs } from '@/hooks/bridges/dietary-prefs';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useIsFocused, useNavigation, usePreventRemove } from 'expo-router/react-navigation';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { EditProfileScreenModel } from '@/hooks/profile/use-edit-profile-screen';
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

export function EditProfileScreenView(model: EditProfileScreenModel) {
  const {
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
  } = model;

  const styles = editProfileStyles(fold);

  return (
<SafeAreaView style={[styles.container, {
  backgroundColor: fold.paper
}]} edges={['left', 'right']}>
      <Stack.Screen options={{
    headerShown: false,
    gestureEnabled: !isDirty
  }} />

      <EditProfileChrome activeTab={activeTab} activeSub={activeSub} isDirty={isDirty} onBackPress={handleBackPress} onSavePress={handleSavePress} onTabPress={switchTab} saving={saving} loading={loading} tabIndicator={tabIndicator as Animated.AnimatedInterpolation} indicatorWidth={indicatorWidth} indicatorX={indicatorX} tabBarWidth={tabBarWidth} onTabsLayout={setTabBarWidth} dirtyBarOpacity={dirtyBarOpacity} dirtyBarY={dirtyBarY} isDirtyBarVisible={isDirty} topInset={insets.top} />

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
        <ScrollView refreshControl={refreshControl} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scrollContent, {
      paddingBottom: Math.max(insets.bottom, Spacing.md) + Spacing['6xl']
    }]}>
          <Animated.View style={{
        opacity: panelOpacity,
        transform: [{
          translateY: panelY
        }]
      }}>
            {activeTab === 'basic' ? <EditProfileBasic name={name} setName={setName} gender={gender} setGender={setGender} lifestyle={lifestyle} goal={goal} setGoal={setGoal} workoutDays={workoutDays} toggleWorkoutDay={toggleWorkoutDay} birthdayIso={birthdayIso} openBirthdayPicker={openBirthdayPicker} saveDisabled={saving || loading || !isDirty} saving={saving} updatedAt={updatedAt} formatSavedAt={formatSavedAt} onSavePress={handleSavePress} avatarTone={avatarTone} setAvatarTone={setAvatarTone} handleLifestyleChange={handleLifestyleChange} formatBirthdayDisplay={formatBirthdayDisplay} placeholderColor={placeholderColor} isFitnessLifestyle={isFitnessLifestyle} /> : null}

            {activeTab === 'persona' ? <EditProfilePersona personaPortrait={personaPortrait} setPersonaPortrait={setPersonaPortrait} setPersonaAiOpen={setPersonaAiOpen} insertPersonaChip={insertPersonaChip} personaKeywords={personaKeywords} handleRewriteTone={handleRewriteTone} personaRatio={personaRatio} personaMotionOn={personaMotionOn} isDark={isDark} placeholderColor={placeholderColor} /> : null}

            {activeTab === 'body' ? <EditProfileBody height={height} setHeight={v => setHeight(normalizeHeightInput(v))} weight={weight} setWeight={v => setWeight(normalizeWeightInput(v))} heightNum={heightNum} weightNum={weightNum} bmi={bmi} bmiInfo={bmiInfo} bodyMotionOn={bodyMotionOn} sparkHeights={sparkHeights} weightDelta={weightDelta} dietary={dietary} toggleDietaryTag={toggleDietaryTag} onChangeDietary={patch => setDietary(prev => ({
          ...prev,
          ...patch
        }))} placeholderColor={placeholderColor} onRecordWeight={handleRecordWeight} saveDisabled={saving || loading || !isDirty} saving={saving} onSavePress={handleSavePress} /> : null}
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>

      <EditProfileUnsavedDialog visible={unsavedVisible} summary={dirtySummary} saving={saving} onCancel={() => {
    setUnsavedVisible(false);
    leaveActionRef.current = null;
  }} onDiscard={() => {
    const leave = leaveActionRef.current;
    leaveActionRef.current = null;
    setUnsavedVisible(false);
    if (leave) leave();else performLeave();
  }} onSaveAndLeave={() => {
    void (async () => {
      const ok = await persistProfile();
      if (!ok) return;
      const leave = leaveActionRef.current;
      leaveActionRef.current = null;
      if (leave) leave();else performLeave();
    })();
  }} />

      <AiPersonaDraftSheet visible={personaAiOpen} onClose={() => setPersonaAiOpen(false)} currentPersona={personaPortrait} gender={gender} lifestyle={lifestyle} goal={goal} dietarySummary={dietarySummary} onApply={portrait => {
    setPersonaPortrait(portrait.slice(0, PERSONA_PORTRAIT_MAX));
  }} />

      <Modal visible={showBirthdayPicker} transparent animationType="fade" onRequestClose={dismissBirthdayPicker}>
        <View style={[styles.birthdayModalRoot]}>
          <Pressable style={[styles.birthdayModalBackdrop, {
        backgroundColor: 'rgba(24,32,28,0.42)'
      }]} onPress={dismissBirthdayPicker} />
          <View style={[styles.birthdayModalCard, {
        backgroundColor: fold.card,
        borderColor: fold.line
      }]}>
            <Text style={[styles.birthdayModalTitle, {
          color: fold.pine,
          fontFamily: foldFonts.serif
        }]}>
              选择生日
            </Text>
            <DateTimePicker value={birthdayDraft} mode="date" display="spinner" themeVariant={isDark ? 'dark' : 'light'} locale={Platform.OS === 'ios' ? 'zh_CN' : undefined} maximumDate={birthdayMaxDate} minimumDate={birthdayMinDate} onChange={(_, date) => {
          if (date) setBirthdayDraft(date);
        }} />
            <View style={styles.birthdayModalActions}>
              <Pressable onPress={dismissBirthdayPicker} style={[styles.birthdayModalBtnGhost, {
            borderColor: fold.line
          }]}>
                <Text style={[styles.birthdayModalBtnLabel, {
              color: fold.muted
            }]}>取消</Text>
              </Pressable>
              <Pressable onPress={confirmBirthday} style={[styles.birthdayModalBtnPrimary, {
            backgroundColor: fold.pineButton
          }]}>
                <Text style={[styles.birthdayModalBtnLabel, {
              color: fold.onPineButton
            }]}>确定</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
