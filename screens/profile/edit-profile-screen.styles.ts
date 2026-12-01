/**
 * editProfileScreenStyles（2.G.7）。
 */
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
import { useFoldTheme } from '@/hooks/use-fold-theme';

const editProfileScreenStyles = StyleSheet.create({});

export { editProfileScreenStyles };
