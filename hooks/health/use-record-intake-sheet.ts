/**
 * 记录摄入 Sheet：AI/拍照/手动态与解析编排。RecordIntakeSheet 壳只组装。
 */
import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import type { HealthMetricPointsSettings } from '@/hooks/bridges/health-metric-points-settings';
import {
  analyzeFoodNutritionFromImage,
  analyzeFoodNutritionFromImageSplit,
  analyzeFoodNutritionFromLabelImage,
  parseFoodIntakeFromText,
  scaleFoodNutritionLabel,
  type FoodNutritionLabelJson,
  type FoodTextIntakeJson,
} from '@/hooks/bridges/zhipu-image-parse';
import { toast } from '@/lib/app-feedback';
import * as ImagePicker from 'expo-image-picker';
import React from 'react';
import { Animated, Easing, Keyboard, Platform, type View } from 'react-native';
import { useHealthHomeTheme } from '@/hooks/use-health-home-theme';
import {
  AI_EVAL_STREAM_MS,
  AI_TEXT_MAX,
  BIGNUM_BUMP_MS,
  CARET_BLINK_MS,
  HEALTH_MOTION_EASE,
  HEALTH_MOTION_SPRING,
  MANUAL_DEFAULTS,
  MANUAL_TYPE_INDICATOR_MS,
  MANUAL_TYPE_ORDER,
  PHOTO_ERR_SHAKE_MS,
  PHOTO_NOT_FOOD_CODE,
  PHOTO_SCAN_LOOP_MS,
  SAVE_BURST_COUNT,
  TABS,
  WAND_BUSY_SPIN_MS,
  WAND_IDLE_SPIN_MS,
  WAND_SPARK_COUNT,
  screenHeight,
} from '@/hooks/health/record-intake-sheet-constants';
import {
  aiIntakeFieldTextsFromData,
  buildRadialSparks,
  editableMetricCount,
  foodTextIntakeFromFieldTexts,
  formatMetricNumber,
  getManualMeta,
  getUnitByType,
  parseNonNegMetricInput,
  photoIntakeFromFieldTexts,
  previewPointsImpact,
} from '@/hooks/health/record-intake-sheet-helpers';
import type {
  AiIntakeFieldTexts,
  ManualType,
  PhotoIntakeFieldTexts,
  PhotoScanMode,
  RecordIntakeConfirmPayload,
  RecordIntakeDayTotals,
  RecordIntakeRecentManual,
  RecordIntakeRecentPhoto,
  RecordIntakeTargets,
  SparkSpec,
  TabKey,
} from '@/components/health/record-intake-sheet/types';

export type RecordIntakeSheetProps = {
  visible: boolean;
  onClose: () => void;
  onConfirm?: (payload: RecordIntakeConfirmPayload) => void | Promise<void>;
  /** 如「5月3日 周六」 */
  dateLabel?: string;
  todayRecordCount?: number;
  dayTotals?: RecordIntakeDayTotals | null;
  /** 当日四项目标，用于写入后预览 */
  intakeTargets?: RecordIntakeTargets | null;
  metricPointsSettings?: HealthMetricPointsSettings | null;
  /** 快捷卡「一杯水」容量，用于换算文案 */
  waterCupMl?: number | null;
  recentPhrases?: string[];
  recentPhotos?: RecordIntakeRecentPhoto[];
  recentManuals?: RecordIntakeRecentManual[];
  /** 打开时预填 AI 文字草稿（如「补一餐」建议） */
  seedAiDraft?: FoodTextIntakeJson | null;
};

export function useRecordIntakeSheet({
  visible,
  onClose,
  onConfirm,
  dateLabel,
  todayRecordCount = 0,
  dayTotals,
  intakeTargets,
  metricPointsSettings,
  waterCupMl,
  recentPhrases = [],
  recentPhotos = [],
  recentManuals = [],
  seedAiDraft = null,
}: RecordIntakeSheetProps) {
  const { hh, isDark, nutrients, fonts } = useHealthHomeTheme();
  const { enabled: reduceMotion, ready: motionReady } = useReducedMotionState();
  const motionReduced = !motionReady || reduceMotion;

  const [shouldRender, setShouldRender] = React.useState(visible);
  const [tab, setTab] = React.useState<TabKey>('ai');
  const [text, setText] = React.useState('');
  const [manualType, setManualType] = React.useState<ManualType>('hydration');
  const [amountText, setAmountText] = React.useState(MANUAL_DEFAULTS.hydration);
  /** 进入手动 Tab 时递增，驱动键盘/类型错峰入场 */
  const [manualEnterKey, setManualEnterKey] = React.useState(0);
  const [manualTypeRowWidth, setManualTypeRowWidth] = React.useState(0);
  const [photoUri, setPhotoUri] = React.useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = React.useState<string | null>(null);
  const [photoMime, setPhotoMime] = React.useState('image/jpeg');
  const [photoNote, setPhotoNote] = React.useState('');
  const [photoError, setPhotoError] = React.useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = React.useState(false);
  const [photoNotFood, setPhotoNotFood] = React.useState(false);
  const [photoFieldTexts, setPhotoFieldTexts] = React.useState<PhotoIntakeFieldTexts | null>(null);
  const [photoSplitItems, setPhotoSplitItems] = React.useState<PhotoIntakeFieldTexts[] | null>(null);
  const [photoSplitBusy, setPhotoSplitBusy] = React.useState(false);
  const [photoRevealKey, setPhotoRevealKey] = React.useState(0);
  const [photoScanMode, setPhotoScanMode] = React.useState<PhotoScanMode>('food');
  const [photoLabelRaw, setPhotoLabelRaw] = React.useState<FoodNutritionLabelJson | null>(null);
  const [photoLabelServings, setPhotoLabelServings] = React.useState(1);
  const [photoLabelGrams, setPhotoLabelGrams] = React.useState('100');
  const [aiBusy, setAiBusy] = React.useState(false);
  const [aiError, setAiError] = React.useState<string | null>(null);
  const [aiResolved, setAiResolved] = React.useState<{ text: string; data: FoodTextIntakeJson } | null>(null);
  const [aiFieldTexts, setAiFieldTexts] = React.useState<AiIntakeFieldTexts | null>(null);
  const [aiParseSeconds, setAiParseSeconds] = React.useState<number | null>(null);
  /** 解析成功后触发四项错峰弹入 */
  const [aiRevealKey, setAiRevealKey] = React.useState(0);
  /** AI 评价逐字流式展示（流式期间不可编辑） */
  const [aiEvalStream, setAiEvalStream] = React.useState<{ full: string; shown: string } | null>(null);
  const [wandSparks, setWandSparks] = React.useState<SparkSpec[]>([]);
  const [wandSparkOrigin, setWandSparkOrigin] = React.useState({ x: 0, y: 0 });
  const [saveBurst, setSaveBurst] = React.useState<{
    sparks: SparkSpec[];
    origin: { x: number; y: number };
  } | null>(null);
  const [confirmSaving, setConfirmSaving] = React.useState(false);
  /** Modal 底栏：键盘高度；用于收紧 maxHeight，避免整页被顶飞 */
  const [keyboardInset, setKeyboardInset] = React.useState(0);

  const translateY = React.useRef(new Animated.Value(screenHeight)).current;
  const backdropOpacity = React.useRef(new Animated.Value(0)).current;
  const scanAnim = React.useRef(new Animated.Value(0)).current;
  const photoShakeX = React.useRef(new Animated.Value(0)).current;
  const photoErrCodeOpacity = React.useRef(new Animated.Value(1)).current;
  const wandSpin = React.useRef(new Animated.Value(0)).current;
  const resultDim = React.useRef(new Animated.Value(0)).current;
  const confirmScale = React.useRef(new Animated.Value(1)).current;
  const amountBumpScale = React.useRef(new Animated.Value(1)).current;
  const caretOpacity = React.useRef(new Animated.Value(1)).current;
  const convertSweep = React.useRef(new Animated.Value(0)).current;
  const manualTypeIndicatorX = React.useRef(new Animated.Value(0)).current;
  const sheetOverlayRef = React.useRef<any>(null);
  const wandBtnRef = React.useRef<any>(null);
  const confirmBtnRef = React.useRef<any>(null);
  const aiEvalStreamTimerRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const aiParseGenRef = React.useRef(0);
  const photoParseGenRef = React.useRef(0);

  const clearAiEvalStream = React.useCallback(() => {
    if (aiEvalStreamTimerRef.current) {
      clearInterval(aiEvalStreamTimerRef.current);
      aiEvalStreamTimerRef.current = null;
    }
    setAiEvalStream(null);
  }, []);

  const startAiEvalStream = React.useCallback(
    (fullRaw: string) => {
      clearAiEvalStream();
      const full = fullRaw.trim();
      if (!full) return;
      if (motionReduced) {
        setAiEvalStream(null);
        return;
      }
      setAiEvalStream({ full, shown: '' });
      let i = 0;
      aiEvalStreamTimerRef.current = setInterval(() => {
        i += 1;
        const shown = full.slice(0, i);
        setAiEvalStream({ full, shown });
        if (i >= full.length) {
          clearAiEvalStream();
        }
      }, AI_EVAL_STREAM_MS);
    },
    [clearAiEvalStream, motionReduced],
  );

  const open = React.useCallback(() => {
    translateY.setValue(screenHeight);
    backdropOpacity.setValue(0);
    // 设计稿：遮罩 250ms；面板 spring 450ms
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: motionReduced ? 120 : 250,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: motionReduced ? 120 : 450,
        easing: motionReduced ? Easing.out(Easing.quad) : HEALTH_MOTION_SPRING,
        useNativeDriver: true,
      }),
    ]).start();
  }, [backdropOpacity, motionReduced, translateY]);

  const close = React.useCallback(
    (after?: () => void) => {
      // 设计稿：关闭 200ms 下移 + 淡出
      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: motionReduced ? 120 : 200,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: screenHeight,
          duration: motionReduced ? 120 : 200,
          easing: HEALTH_MOTION_EASE,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) after?.();
      });
    },
    [backdropOpacity, motionReduced, translateY],
  );

  React.useEffect(() => {
    if (visible) {
      setShouldRender(true);
      requestAnimationFrame(open);
      return;
    }

    if (!shouldRender) return;
    close(() => setShouldRender(false));
  }, [close, open, shouldRender, visible]);

  // Modal 内 KeyboardAvoidingView 易与 Android resize 叠加重抬；改用键盘高度收紧 Sheet
  React.useEffect(() => {
    if (!visible) {
      setKeyboardInset(0);
      return;
    }
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const onShow = (e: { endCoordinates?: { height?: number } }) => {
      setKeyboardInset(Math.max(0, Math.round(e.endCoordinates?.height ?? 0)));
    };
    const onHide = () => setKeyboardInset(0);
    const subShow = Keyboard.addListener(showEvent, onShow);
    const subHide = Keyboard.addListener(hideEvent, onHide);
    return () => {
      subShow.remove();
      subHide.remove();
    };
  }, [visible]);

  React.useEffect(() => {
    if (!visible) return;
    setManualType('hydration');
    setAmountText(MANUAL_DEFAULTS.hydration);
    setManualEnterKey(0);
    setPhotoUri(null);
    setPhotoBase64(null);
    setPhotoMime('image/jpeg');
    setPhotoNote('');
    setPhotoError(null);
    setPhotoBusy(false);
    setPhotoNotFood(false);
    setPhotoFieldTexts(null);
    setPhotoSplitItems(null);
    setPhotoSplitBusy(false);
    setPhotoRevealKey(0);
    setPhotoScanMode('food');
    setPhotoLabelRaw(null);
    setPhotoLabelServings(1);
    setPhotoLabelGrams('100');
    photoParseGenRef.current += 1;
    photoShakeX.setValue(0);
    photoErrCodeOpacity.setValue(1);
    setAiBusy(false);
    setAiError(null);
    setAiParseSeconds(null);
    clearAiEvalStream();
    setWandSparks([]);
    setSaveBurst(null);
    setConfirmSaving(false);
    confirmScale.setValue(1);
    resultDim.setValue(0);
    setTab('ai');
    if (seedAiDraft) {
      const summary = seedAiDraft.food_summary?.trim() || '建议加餐';
      const draft: FoodTextIntakeJson = {
        food_summary: summary,
        hydration_ml: Math.max(0, Number(seedAiDraft.hydration_ml) || 0),
        protein_g: Math.max(0, Number(seedAiDraft.protein_g) || 0),
        carbohydrate_g: Math.max(0, Number(seedAiDraft.carbohydrate_g) || 0),
        calories_kcal: Math.max(0, Number(seedAiDraft.calories_kcal) || 0),
        ai_evaluation: seedAiDraft.ai_evaluation?.trim() || '',
      };
      setText(summary);
      setAiResolved({ text: summary, data: draft });
      setAiFieldTexts(aiIntakeFieldTextsFromData(draft));
      setAiRevealKey((k) => k + 1);
    } else {
      setText('');
      setAiResolved(null);
      setAiFieldTexts(null);
      setAiRevealKey(0);
    }
  }, [
    clearAiEvalStream,
    confirmScale,
    photoErrCodeOpacity,
    photoShakeX,
    resultDim,
    seedAiDraft,
    visible,
  ]);

  React.useEffect(() => {
    if (!visible) return;
    if (aiResolved && text.trim() !== aiResolved.text) {
      setAiResolved(null);
      setAiFieldTexts(null);
      setAiError(null);
      setAiParseSeconds(null);
      clearAiEvalStream();
    }
  }, [text, visible, aiResolved, clearAiEvalStream]);

  React.useEffect(() => {
    return () => clearAiEvalStream();
  }, [clearAiEvalStream]);

  const bumpAmountBlock = React.useCallback(() => {
    if (motionReduced) {
      amountBumpScale.setValue(1);
      return;
    }
    amountBumpScale.stopAnimation();
    amountBumpScale.setValue(1);
    Animated.sequence([
      Animated.timing(amountBumpScale, {
        toValue: 1.03,
        duration: Math.round(BIGNUM_BUMP_MS * 0.4),
        easing: HEALTH_MOTION_SPRING,
        useNativeDriver: true,
      }),
      Animated.timing(amountBumpScale, {
        toValue: 1,
        duration: Math.round(BIGNUM_BUMP_MS * 0.6),
        easing: HEALTH_MOTION_SPRING,
        useNativeDriver: true,
      }),
    ]).start();
  }, [amountBumpScale, motionReduced]);

  const playConvertSweep = React.useCallback(() => {
    if (motionReduced) {
      convertSweep.setValue(0);
      return;
    }
    convertSweep.stopAnimation();
    convertSweep.setValue(0);
    Animated.timing(convertSweep, {
      toValue: 1,
      duration: 180,
      easing: HEALTH_MOTION_EASE,
      useNativeDriver: true,
    }).start(() => convertSweep.setValue(0));
  }, [convertSweep, motionReduced]);

  const selectManualType = React.useCallback(
    (next: ManualType) => {
      if (next === manualType) return;
      setManualType(next);
      setAmountText(MANUAL_DEFAULTS[next]);
      bumpAmountBlock();
      playConvertSweep();
    },
    [bumpAmountBlock, manualType, playConvertSweep],
  );

  // 进入手动 Tab：重播键盘/类型错峰入场（设计稿 prepMotion numkeys / mtype）
  React.useEffect(() => {
    if (!visible || tab !== 'manual') return;
    setManualEnterKey((k) => k + 1);
    amountBumpScale.setValue(1);
    convertSweep.setValue(0);
  }, [amountBumpScale, convertSweep, tab, visible]);

  // 光标 1.1s 闪烁（设计稿 05 caret）
  React.useEffect(() => {
    if (motionReduced || !visible || tab !== 'manual') {
      caretOpacity.stopAnimation();
      caretOpacity.setValue(1);
      return;
    }
    caretOpacity.setValue(1);
    const half = Math.round(CARET_BLINK_MS / 2);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(half),
        Animated.timing(caretOpacity, { toValue: 0, duration: 0, useNativeDriver: true }),
        Animated.delay(half),
        Animated.timing(caretOpacity, { toValue: 1, duration: 0, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      caretOpacity.setValue(1);
    };
  }, [caretOpacity, motionReduced, tab, visible]);

  // 营养类型指示器弹簧位移（设计稿 05 / N10）
  React.useEffect(() => {
    if (manualTypeRowWidth <= 0) return;
    const gap = 8;
    const count = MANUAL_TYPE_ORDER.length;
    const slot = (manualTypeRowWidth - gap * (count - 1)) / count;
    const index = Math.max(0, MANUAL_TYPE_ORDER.indexOf(manualType));
    const x = index * (slot + gap);
    if (motionReduced) {
      manualTypeIndicatorX.setValue(x);
      return;
    }
    Animated.timing(manualTypeIndicatorX, {
      toValue: x,
      duration: MANUAL_TYPE_INDICATOR_MS,
      easing: HEALTH_MOTION_SPRING,
      useNativeDriver: true,
    }).start();
  }, [manualType, manualTypeIndicatorX, manualTypeRowWidth, motionReduced]);

  // 魔法棒：静置 2.4s 常转；解析中 1s 加速（设计稿 8.1 / N08）
  React.useEffect(() => {
    if (motionReduced || !visible || tab !== 'ai') {
      wandSpin.stopAnimation();
      wandSpin.setValue(0);
      return;
    }
    wandSpin.setValue(0);
    const duration = aiBusy ? WAND_BUSY_SPIN_MS : WAND_IDLE_SPIN_MS;
    const loop = Animated.loop(
      Animated.timing(wandSpin, {
        toValue: 1,
        duration,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => {
      loop.stop();
      wandSpin.setValue(0);
    };
  }, [aiBusy, motionReduced, tab, visible, wandSpin]);

  // 解析中：结果区模糊降透明（设计稿 N08）
  React.useEffect(() => {
    Animated.timing(resultDim, {
      toValue: aiBusy ? 1 : 0,
      duration: motionReduced ? 0 : 200,
      easing: HEALTH_MOTION_EASE,
      useNativeDriver: true,
    }).start();
  }, [aiBusy, motionReduced, resultDim]);

  // 设计稿 04：识别中扫描线 2.4s 上下往返 + 辉光；成功/失败后停止
  React.useEffect(() => {
    const scanning = Boolean(visible && tab === 'photo' && photoUri && photoBusy);
    if (!scanning || motionReduced) {
      scanAnim.stopAnimation();
      scanAnim.setValue(0);
      return;
    }
    const half = PHOTO_SCAN_LOOP_MS / 2;
    scanAnim.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanAnim, {
          toValue: 1,
          duration: half,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scanAnim, {
          toValue: 0,
          duration: half,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [motionReduced, photoBusy, photoUri, scanAnim, tab, visible]);

  const playPhotoErrMotion = React.useCallback(() => {
    if (motionReduced) {
      photoShakeX.setValue(0);
      photoErrCodeOpacity.setValue(1);
      return;
    }
    photoShakeX.setValue(0);
    photoErrCodeOpacity.setValue(0);
    const step = Math.round(PHOTO_ERR_SHAKE_MS / 5);
    Animated.parallel([
      Animated.sequence([
        Animated.timing(photoShakeX, { toValue: -6, duration: step, easing: HEALTH_MOTION_EASE, useNativeDriver: true }),
        Animated.timing(photoShakeX, { toValue: 5, duration: step, easing: HEALTH_MOTION_EASE, useNativeDriver: true }),
        Animated.timing(photoShakeX, { toValue: -3, duration: step, easing: HEALTH_MOTION_EASE, useNativeDriver: true }),
        Animated.timing(photoShakeX, { toValue: 2, duration: step, easing: HEALTH_MOTION_EASE, useNativeDriver: true }),
        Animated.timing(photoShakeX, { toValue: 0, duration: step, easing: HEALTH_MOTION_EASE, useNativeDriver: true }),
      ]),
      Animated.timing(photoErrCodeOpacity, {
        toValue: 1,
        duration: PHOTO_ERR_SHAKE_MS,
        easing: HEALTH_MOTION_EASE,
        useNativeDriver: true,
      }),
    ]).start();
  }, [motionReduced, photoErrCodeOpacity, photoShakeX]);

  const measureInOverlay = React.useCallback((node: View | null, cb: (origin: { x: number; y: number }) => void) => {
    const overlay: any = sheetOverlayRef.current;
    const target: any = node;
    if (!target?.measureInWindow || !overlay?.measureInWindow) {
      cb({ x: 40, y: 120 });
      return;
    }
    target.measureInWindow((nx: number, ny: number, nw: number, nh: number) => {
      overlay.measureInWindow((ox: number, oy: number) => {
        cb({ x: nx - ox + nw / 2, y: ny - oy + nh / 2 });
      });
    });
  }, []);

  const runAiIntakeParse = React.useCallback(async () => {
    const t = text.trim();
    if (!t || aiBusy) return;
    const gen = ++aiParseGenRef.current;
    setAiBusy(true);
    setAiError(null);
    clearAiEvalStream();

    if (!motionReduced) {
      measureInOverlay(wandBtnRef.current, (origin) => {
        setWandSparkOrigin(origin);
        setWandSparks(buildRadialSparks(WAND_SPARK_COUNT, '#F1C17D'));
      });
    }

    const started = Date.now();
    try {
      const r = await parseFoodIntakeFromText({ text: t });
      if (gen !== aiParseGenRef.current) return;
      if (!r.ok) {
        setAiError(r.error);
        setAiResolved(null);
        setAiFieldTexts(null);
        setAiParseSeconds(null);
        return;
      }
      const fields = aiIntakeFieldTextsFromData(r.data);
      setAiResolved({ text: t, data: r.data });
      setAiFieldTexts(fields);
      setAiParseSeconds(Math.max(0.1, (Date.now() - started) / 1000));
      setAiRevealKey((k) => k + 1);
      startAiEvalStream(fields.ai_evaluation);
    } catch (e) {
      if (gen !== aiParseGenRef.current) return;
      setAiError(e instanceof Error ? e.message : String(e));
      setAiResolved(null);
      setAiFieldTexts(null);
      setAiParseSeconds(null);
    } finally {
      if (gen === aiParseGenRef.current) setAiBusy(false);
    }
  }, [aiBusy, clearAiEvalStream, measureInOverlay, motionReduced, startAiEvalStream, text]);

  const clearAiInput = React.useCallback(() => {
    aiParseGenRef.current += 1;
    setText('');
    setAiResolved(null);
    setAiFieldTexts(null);
    setAiError(null);
    setAiParseSeconds(null);
    setAiBusy(false);
    clearAiEvalStream();
  }, [clearAiEvalStream]);

  const applyLabelScaleToFields = React.useCallback(
    (label: FoodNutritionLabelJson, servings: number, gramsText: string) => {
      const grams = parseNonNegMetricInput(gramsText);
      const scaled = scaleFoodNutritionLabel(label, {
        servings: Math.max(0.1, servings),
        grams: label.basis === 'per_100g' ? Math.max(0, grams) : 0,
      });
      setPhotoFieldTexts({
        food_name: scaled.food_name,
        hydration_ml: String(Math.round(scaled.hydration_ml)),
        protein_g: String(scaled.protein_g),
        carbohydrate_g: String(scaled.carbohydrate_g),
        calories_kcal: String(scaled.calories_kcal),
        ai_evaluation: scaled.ai_evaluation ?? '',
      });
    },
    [],
  );

  const runPhotoParse = React.useCallback(
    async (base64: string, mime: string, note: string, mode: PhotoScanMode = 'food') => {
      const gen = ++photoParseGenRef.current;
      setPhotoBusy(true);
      setPhotoError(null);
      setPhotoNotFood(false);
      setPhotoFieldTexts(null);
      setPhotoSplitItems(null);
      setPhotoLabelRaw(null);
      try {
        if (mode === 'label') {
          const r = await analyzeFoodNutritionFromLabelImage({
            imageBase64: base64,
            imageMimeType: mime,
            ...(note.trim() ? { supplementText: note.trim() } : {}),
          });
          if (gen !== photoParseGenRef.current) return;
          if (!r.ok) {
            setPhotoError(r.error || '标签识别失败，请稍后重试');
            playPhotoErrMotion();
            return;
          }
          const d = r.data;
          const sum = d.protein_g + d.carbohydrate_g + d.calories_kcal;
          if (d.is_label !== 1 || sum <= 0) {
            setPhotoNotFood(true);
            setPhotoError(
              d.is_label !== 1
                ? `未识别到营养成分表（${PHOTO_NOT_FOOD_CODE}），请拍清包装标签或改用食物拍照。`
                : '标签数值均为 0，请换一张更清晰的成分表照片。',
            );
            playPhotoErrMotion();
            return;
          }
          const servings = 1;
          const gramsDefault =
            d.basis === 'per_100g'
              ? String(Math.round(d.serving_size_g > 0 ? d.serving_size_g : 100))
              : '100';
          setPhotoLabelServings(servings);
          setPhotoLabelGrams(gramsDefault);
          setPhotoLabelRaw(d);
          applyLabelScaleToFields(d, servings, gramsDefault);
          setPhotoRevealKey((k) => k + 1);
          if (d.product_name?.trim() && !note.trim()) {
            setPhotoNote(d.product_name.trim());
          }
          return;
        }

        const r = await analyzeFoodNutritionFromImage({
          imageBase64: base64,
          imageMimeType: mime,
          ...(note.trim() ? { supplementText: note.trim() } : {}),
        });
        if (gen !== photoParseGenRef.current) return;
        if (!r.ok) {
          setPhotoError(r.error || '识别失败，请稍后重试');
          playPhotoErrMotion();
          return;
        }
        const d = r.data;
        const sum = d.protein_g + d.carbohydrate_g + d.calories_kcal;
        if (d.is_food !== 1 || sum <= 0) {
          setPhotoNotFood(true);
          setPhotoError(
            d.is_food !== 1
              ? `非食物图片无法识别（${PHOTO_NOT_FOOD_CODE}），请重新拍摄食物或改用手动记录。`
              : '估算营养均为 0，请换一张更清晰的食物照片。',
          );
          playPhotoErrMotion();
          return;
        }
        const confidenceLabel =
          d.confidence === 'high' ? '高' : d.confidence === 'low' ? '低' : d.confidence === 'medium' ? '中' : '';
        const scienceHint = [
          d.assumed_weight_g && d.assumed_weight_g > 0
            ? `假设份量约 ${Math.round(d.assumed_weight_g)}g${d.portion_source === 'table' ? '（克重表）' : ''}`
            : '',
          confidenceLabel ? `置信度${confidenceLabel}` : '',
          d.fat_g != null && d.fat_g > 0 ? `脂肪约 ${Math.round(d.fat_g)}g` : '',
          d.portion_note?.trim() || '',
        ]
          .filter(Boolean)
          .join(' · ');
        const evalBody = (d.ai_evaluation ?? '').trim();
        setPhotoFieldTexts({
          food_name: d.food_name?.trim() || '',
          hydration_ml: String(Math.round(d.hydration_ml ?? 0)),
          protein_g: String(d.protein_g ?? 0),
          carbohydrate_g: String(d.carbohydrate_g ?? 0),
          calories_kcal: String(d.calories_kcal ?? 0),
          ai_evaluation: [scienceHint, evalBody].filter(Boolean).join('\n'),
        });
        setPhotoRevealKey((k) => k + 1);
        if (d.food_name?.trim() && !note.trim()) {
          setPhotoNote(d.food_name.trim());
        }
      } catch (e) {
        if (gen !== photoParseGenRef.current) return;
        setPhotoError(e instanceof Error ? e.message : String(e));
        playPhotoErrMotion();
      } finally {
        if (gen === photoParseGenRef.current) setPhotoBusy(false);
      }
    },
    [applyLabelScaleToFields, playPhotoErrMotion],
  );

  const runPhotoSplit = React.useCallback(async () => {
    if (!photoBase64 || photoBusy || photoSplitBusy) return;
    const gen = photoParseGenRef.current;
    setPhotoSplitBusy(true);
    setPhotoError(null);
    try {
      const r = await analyzeFoodNutritionFromImageSplit({
        imageBase64: photoBase64,
        imageMimeType: photoMime,
        ...(photoNote.trim() ? { supplementText: photoNote.trim() } : {}),
      });
      if (gen !== photoParseGenRef.current) return;
      if (!r.ok) {
        toast.error(r.error || '拆分失败');
        return;
      }
      if (r.data.is_food !== 1 || r.data.items.length === 0) {
        toast.warn('未能拆出多道菜，可继续用单条结果写入');
        return;
      }
      const next = r.data.items.map((item) => ({
        food_name: item.food_name?.trim() || '',
        hydration_ml: String(Math.round(item.hydration_ml ?? 0)),
        protein_g: String(item.protein_g ?? 0),
        carbohydrate_g: String(item.carbohydrate_g ?? 0),
        calories_kcal: String(item.calories_kcal ?? 0),
        ai_evaluation: item.ai_evaluation ?? '',
      }));
      setPhotoSplitItems(next);
      setPhotoRevealKey((k) => k + 1);
      toast.success(`已拆成 ${next.length} 道`);
    } catch (e) {
      if (gen !== photoParseGenRef.current) return;
      toast.error(e instanceof Error ? e.message : '拆分失败');
    } finally {
      if (gen === photoParseGenRef.current) setPhotoSplitBusy(false);
    }
  }, [photoBase64, photoBusy, photoMime, photoNote, photoSplitBusy]);

  const applyPhotoAsset = React.useCallback(
    (uri: string, base64: string | null | undefined, mime: string) => {
      if (!base64) {
        setPhotoUri(uri);
        setPhotoBase64(null);
        setPhotoFieldTexts(null);
        setPhotoLabelRaw(null);
        setPhotoNotFood(false);
        setPhotoBusy(false);
        setPhotoError('无法读取图片数据，请重试或压缩后重选');
        playPhotoErrMotion();
        return;
      }
      const nextMime = mime.trim() || 'image/jpeg';
      setPhotoUri(uri);
      setPhotoBase64(base64);
      setPhotoMime(nextMime);
      setPhotoError(null);
      setPhotoNotFood(false);
      setPhotoFieldTexts(null);
      setPhotoSplitItems(null);
      setPhotoLabelRaw(null);
      void runPhotoParse(base64, nextMime, photoNote, photoScanMode);
    },
    [photoNote, photoScanMode, playPhotoErrMotion, runPhotoParse],
  );

  const switchPhotoScanMode = React.useCallback(
    (next: PhotoScanMode) => {
      if (next === photoScanMode || photoBusy || photoSplitBusy) return;
      setPhotoScanMode(next);
      setPhotoFieldTexts(null);
      setPhotoSplitItems(null);
      setPhotoLabelRaw(null);
      setPhotoError(null);
      setPhotoNotFood(false);
      if (photoBase64) {
        void runPhotoParse(photoBase64, photoMime, photoNote, next);
      }
    },
    [photoBase64, photoBusy, photoMime, photoNote, photoScanMode, photoSplitBusy, runPhotoParse],
  );

  const pickFromLibrary = React.useCallback(async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setPhotoError('需要相册权限才能选图');
      playPhotoErrMotion();
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.85,
      base64: true,
    });
    const asset = picked.assets?.[0];
    if (picked.canceled || !asset?.uri) return;
    applyPhotoAsset(asset.uri, asset.base64, asset.mimeType?.trim() || 'image/jpeg');
  }, [applyPhotoAsset, playPhotoErrMotion]);

  const takePhoto = React.useCallback(async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setPhotoError('需要相机权限才能拍照');
      playPhotoErrMotion();
      return;
    }
    const shot = await ImagePicker.launchCameraAsync({
      allowsEditing: false,
      quality: 0.85,
      base64: true,
    });
    const asset = shot.assets?.[0];
    if (shot.canceled || !asset?.uri) return;
    applyPhotoAsset(asset.uri, asset.base64, asset.mimeType?.trim() || 'image/jpeg');
  }, [applyPhotoAsset, playPhotoErrMotion]);

  const playConfirmBurstThen = React.useCallback(
    async (action: () => void | Promise<void>) => {
      if (confirmSaving) return;
      setConfirmSaving(true);
      if (!motionReduced) {
        confirmScale.setValue(1);
        Animated.sequence([
          Animated.timing(confirmScale, {
            toValue: 0.97,
            duration: 80,
            easing: HEALTH_MOTION_EASE,
            useNativeDriver: true,
          }),
          Animated.timing(confirmScale, {
            toValue: 1,
            duration: 180,
            easing: HEALTH_MOTION_SPRING,
            useNativeDriver: true,
          }),
        ]).start();
        measureInOverlay(confirmBtnRef.current, (origin) => {
          setSaveBurst({
            sparks: buildRadialSparks(SAVE_BURST_COUNT, '#F1C17D'),
            origin,
          });
        });
      }
      try {
        await Promise.resolve(action());
      } finally {
        const wait = motionReduced ? 120 : 700;
        setTimeout(() => {
          setConfirmSaving(false);
          setSaveBurst(null);
          onClose();
        }, wait);
      }
    },
    [confirmSaving, confirmScale, measureInOverlay, motionReduced, onClose],
  );

  if (!shouldRender) {
    return { shouldRender: false as const };
  }

  const amount = Number.isFinite(Number(amountText)) ? Number(amountText) : 0;
  const amountDisplay = amountText === '' ? '0' : amountText;
  const manualMeta = getManualMeta(manualType, waterCupMl);
  const manualAccent =
    manualType === 'hydration'
      ? nutrients.hydration
      : manualType === 'protein'
        ? nutrients.protein
        : manualType === 'carbohydrate'
          ? nutrients.carbohydrate
          : nutrients.calories;
  const clampedAmount = Math.min(Math.max(0, amount), manualMeta.limit);
  const photoSplitReady = Boolean(photoSplitItems && photoSplitItems.length > 0 && !photoBusy && !photoSplitBusy);
  const photoReady = Boolean(
    (photoFieldTexts || photoSplitReady) && !photoBusy && !photoSplitBusy && !photoNotFood,
  );
  const photoConfirmDisabled =
    tab === 'photo' && (!photoBase64 || photoBusy || photoSplitBusy || photoNotFood);
  const aiConfirmDisabled = tab === 'ai' && !text.trim();
  const confirmDisabled = (tab === 'manual' && amount <= 0) || photoConfirmDisabled || aiConfirmDisabled;
  const aiReady = Boolean(aiResolved && aiResolved.text === text.trim() && aiFieldTexts && !aiBusy);

  const currentMetricTotal =
    manualType === 'hydration'
      ? dayTotals?.hydration ?? 0
      : manualType === 'protein'
        ? dayTotals?.protein ?? 0
        : manualType === 'carbohydrate'
          ? dayTotals?.carbohydrate ?? 0
          : dayTotals?.calories ?? 0;
  const targetForManual =
    manualType === 'hydration'
      ? intakeTargets?.hydration ?? 0
      : manualType === 'protein'
        ? intakeTargets?.protein ?? 0
        : manualType === 'carbohydrate'
          ? intakeTargets?.carbohydrate ?? 0
          : intakeTargets?.calories ?? 0;
  const afterMetricTotal = currentMetricTotal + clampedAmount;
  const pointsImpactLabel = previewPointsImpact({
    type: manualType,
    before: currentMetricTotal,
    after: afterMetricTotal,
    target: targetForManual,
    settings: metricPointsSettings,
  });

  const projectedDayTotals: RecordIntakeDayTotals = {
    hydration: (dayTotals?.hydration ?? 0) + (manualType === 'hydration' ? clampedAmount : 0),
    protein: (dayTotals?.protein ?? 0) + (manualType === 'protein' ? clampedAmount : 0),
    carbohydrate: (dayTotals?.carbohydrate ?? 0) + (manualType === 'carbohydrate' ? clampedAmount : 0),
    calories: (dayTotals?.calories ?? 0) + (manualType === 'calories' ? clampedAmount : 0),
  };

  const headerTitle =
    tab === 'photo' ? '拍照记录' : tab === 'manual' ? '手动记录' : '记录新摄入';
  const headerSubtitle =
    tab === 'photo'
      ? '识别结果同样可编辑'
      : tab === 'manual'
        ? '只填一项，四种营养独立结算'
        : `${dateLabel?.trim() || '今日'} · 今日已有 ${todayRecordCount} 条`;

  const confirmLabel =
    tab === 'ai'
      ? '确认写入并结算积分'
      : tab === 'photo'
        ? photoSplitReady
          ? `写入 ${photoSplitItems!.length} 条记录`
          : '写入这条记录'
        : '写入记录';

  const softHydration = isDark ? 'rgba(79,143,168,0.18)' : 'rgba(79,143,168,0.14)';
  const softProtein = isDark ? 'rgba(196,120,82,0.18)' : 'rgba(196,120,82,0.14)';
  const softCarb = isDark ? 'rgba(196,160,74,0.18)' : 'rgba(196,160,74,0.14)';
  const softCal = isDark ? 'rgba(95,138,110,0.18)' : 'rgba(95,138,110,0.14)';

  const dayTotalTiles = [
    {
      key: 'hydration',
      label: '水分',
      unit: 'ml',
      value: formatMetricNumber(dayTotals?.hydration ?? 0),
      accent: nutrients.hydration,
      soft: softHydration,
    },
    {
      key: 'protein',
      label: '蛋白',
      unit: 'g',
      value: formatMetricNumber(dayTotals?.protein ?? 0),
      accent: nutrients.protein,
      soft: softProtein,
    },
    {
      key: 'carbohydrate',
      label: '碳水',
      unit: 'g',
      value: formatMetricNumber(dayTotals?.carbohydrate ?? 0),
      accent: nutrients.carbohydrate,
      soft: softCarb,
    },
    {
      key: 'calories',
      label: '热量',
      unit: 'kcal',
      value: formatMetricNumber(dayTotals?.calories ?? 0),
      accent: nutrients.calories,
      soft: softCal,
    },
  ];

  const projectedDayTotalTiles = [
    {
      key: 'hydration',
      label: '水分',
      unit: 'ml',
      value: formatMetricNumber(projectedDayTotals.hydration),
      accent: nutrients.hydration,
      soft: softHydration,
    },
    {
      key: 'protein',
      label: '蛋白',
      unit: 'g',
      value: formatMetricNumber(projectedDayTotals.protein),
      accent: nutrients.protein,
      soft: softProtein,
    },
    {
      key: 'carbohydrate',
      label: '碳水',
      unit: 'g',
      value: formatMetricNumber(projectedDayTotals.carbohydrate),
      accent: nutrients.carbohydrate,
      soft: softCarb,
    },
    {
      key: 'calories',
      label: '热量',
      unit: 'kcal',
      value: formatMetricNumber(projectedDayTotals.calories),
      accent: nutrients.calories,
      soft: softCal,
    },
  ];

  const reuseManual = (item: RecordIntakeRecentManual) => {
    setManualType(item.type);
    const raw = Number.isFinite(item.amount) ? String(item.amount) : '0';
    setAmountText(raw.includes('.') ? raw : String(Math.round(item.amount)));
    bumpAmountBlock();
    playConvertSweep();
  };

  const handleConfirm = async () => {
    if (confirmSaving) return;
    if (tab === 'manual' && clampedAmount <= 0) return;
    if (tab === 'photo' && photoConfirmDisabled) return;
    if (tab === 'ai') {
      const t = text.trim();
      if (!t) return;
      const hasParsedPreview = aiResolved?.text === t && aiFieldTexts != null;
      // 设计稿 03 / N13：按钮压 .97 → 已保存 ✓ + 粒子光环 → 再收起
      await playConfirmBurstThen(() =>
        onConfirm?.({
          mode: 'ai',
          text: t,
          ...(hasParsedPreview ? { parsed: foodTextIntakeFromFieldTexts(aiFieldTexts) } : {}),
        }),
      );
      return;
    }
    if (tab === 'photo' && photoBase64) {
      const note = photoNote.trim();
      const hasSplit =
        photoSplitReady && photoSplitItems != null && photoSplitItems.length > 0;
      const hasParsedPreview = !hasSplit && photoReady && photoFieldTexts != null;
      await playConfirmBurstThen(() =>
        onConfirm?.({
          mode: 'photo',
          imageBase64: photoBase64,
          imageMimeType: photoMime,
          sourceImageUri: photoUri,
          ...(note ? { photoNote: note } : {}),
          ...(hasSplit
            ? { parsedItems: photoSplitItems.map((f) => photoIntakeFromFieldTexts(f)) }
            : hasParsedPreview
              ? { parsed: photoIntakeFromFieldTexts(photoFieldTexts) }
              : {}),
        }),
      );
      return;
    }
    // 手动 Tab 无底部确认条粒子锚点，直接写入关闭
    await Promise.resolve(
      onConfirm?.({
        mode: 'manual',
        amount: clampedAmount,
        unit: getUnitByType(manualType),
        type: manualType,
      }),
    );
    onClose();
  };

  const onPressDigit = (digit: string) => {
    setAmountText((prev) => {
      const nextPrev = prev === '' ? '0' : prev;
      if (nextPrev.includes('.')) {
        const [, decimals = ''] = nextPrev.split('.');
        if (decimals.length >= 2) return nextPrev;
        if (nextPrev.length >= 7) return nextPrev;
        return `${nextPrev}${digit}`;
      }
      if (nextPrev === '0') return digit;
      if (nextPrev.length >= 5) return nextPrev;
      return `${nextPrev}${digit}`;
    });
    bumpAmountBlock();
    playConvertSweep();
  };

  const onPressDot = () => {
    setAmountText((prev) => {
      const nextPrev = prev === '' ? '0' : prev;
      if (nextPrev.includes('.')) return nextPrev;
      if (nextPrev.length >= 6) return nextPrev;
      return `${nextPrev}.`;
    });
    bumpAmountBlock();
  };

  const onPressBackspace = () => {
    setAmountText((prev) => {
      const nextPrev = prev === '' ? '0' : prev;
      if (nextPrev.length <= 1) return '0';
      const next = nextPrev.slice(0, -1);
      if (next === '' || next === '-') return '0';
      return next;
    });
    bumpAmountBlock();
    playConvertSweep();
  };

  const appendPhrase = (phrase: string) => {
    const p = phrase.trim();
    if (!p) return;
    setText((prev) => {
      const cur = prev.trim();
      if (!cur) return p.slice(0, AI_TEXT_MAX);
      const next = `${cur}，${p}`;
      return next.slice(0, AI_TEXT_MAX);
    });
  };

  const scanTranslateY = scanAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [18, 152],
  });
  const scanLineOpacity = scanAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.3, 1, 0.3],
  });
  const wandSpinRotate = wandSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const resultDimOpacity = resultDim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.18],
  });
  const aiEvalStreaming = Boolean(aiEvalStream);
  const aiEvalShownText = aiEvalStream?.shown ?? aiFieldTexts?.ai_evaluation ?? '';
  const wandLabel = aiReady ? '重新预解析' : '魔法棒预解析';
  const photoCaptionTitle = photoBusy || photoSplitBusy
    ? `${photoNote.trim() || '食物照片'} · ${photoSplitBusy ? '拆分中' : '识别中'}`
    : photoNotFood
      ? '无法识别 · 非食物'
      : photoSplitReady
        ? `${photoSplitItems!.length} 道菜 · 待确认`
        : photoReady
          ? `${photoFieldTexts?.food_name?.trim() || photoNote.trim() || '食物照片'} · 待确认`
          : `${photoNote.trim() || '食物照片'} · 待写入识别`;
  const photoCaptionSub = photoBusy || photoSplitBusy
    ? `已上传 1 张 · ${photoSplitBusy ? '正在拆成多道' : '正在估算营养'}`
    : photoNotFood
      ? `错误码 ${PHOTO_NOT_FOOD_CODE}`
      : photoSplitReady
        ? `将写入 ${photoSplitItems!.length} 条 · 可编辑后确认`
        : photoReady && photoFieldTexts
          ? `识别到 ${editableMetricCount(photoFieldTexts)} 项 · 可编辑后写入`
          : '已上传 1 张 · 写入后后台解析';

  return {
    shouldRender: true as const,
    hh,
    isDark,
    nutrients,
    fonts,
    motionReduced,
    tab,
    setTab,
    text,
    setText,
    manualType,
    amountText,
    manualEnterKey,
    manualTypeRowWidth,
    setManualTypeRowWidth,
    photoUri,
    photoBase64,
    photoMime,
    photoNote,
    setPhotoNote,
    photoError,
    photoBusy,
    photoSplitBusy,
    photoNotFood,
    photoFieldTexts,
    setPhotoFieldTexts,
    photoSplitItems,
    setPhotoSplitItems,
    photoRevealKey,
    photoScanMode,
    photoLabelRaw,
    photoLabelServings,
    setPhotoLabelServings,
    photoLabelGrams,
    setPhotoLabelGrams,
    aiBusy,
    aiError,
    aiResolved,
    aiFieldTexts,
    setAiFieldTexts,
    aiParseSeconds,
    aiRevealKey,
    aiEvalStream,
    wandSparks,
    setWandSparks,
    wandSparkOrigin,
    saveBurst,
    setSaveBurst,
    confirmSaving,
    keyboardInset,
    translateY,
    backdropOpacity,
    scanAnim,
    photoShakeX,
    photoErrCodeOpacity,
    wandSpin,
    resultDim,
    confirmScale,
    amountBumpScale,
    caretOpacity,
    convertSweep,
    manualTypeIndicatorX,
    sheetOverlayRef,
    wandBtnRef,
    confirmBtnRef,
    selectManualType,
    runAiIntakeParse,
    clearAiInput,
    applyLabelScaleToFields,
    runPhotoSplit,
    switchPhotoScanMode,
    pickFromLibrary,
    takePhoto,
    onClose,
    visible,
    dateLabel,
    todayRecordCount,
    dayTotals,
    intakeTargets,
    metricPointsSettings,
    waterCupMl,
    recentPhrases,
    recentPhotos,
    recentManuals,
    amount,
    amountDisplay,
    manualMeta,
    manualAccent,
    clampedAmount,
    photoSplitReady,
    photoReady,
    photoConfirmDisabled,
    aiConfirmDisabled,
    confirmDisabled,
    aiReady,
    currentMetricTotal,
    targetForManual,
    afterMetricTotal,
    pointsImpactLabel,
    projectedDayTotals,
    headerTitle,
    headerSubtitle,
    confirmLabel,
    softHydration,
    softProtein,
    softCarb,
    softCal,
    dayTotalTiles,
    projectedDayTotalTiles,
    reuseManual,
    handleConfirm,
    onPressDigit,
    onPressDot,
    onPressBackspace,
    appendPhrase,
    scanTranslateY,
    scanLineOpacity,
    wandSpinRotate,
    resultDimOpacity,
    aiEvalStreaming,
    aiEvalShownText,
    wandLabel,
    photoCaptionTitle,
    photoCaptionSub,
  };
}
