import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  SparkBurstOverlay,
  SuccessRing,
} from '@/components/health/record-intake-sheet/motion-parts';
import { styles } from '@/components/health/record-intake-sheet/styles';
import { RecordIntakeSubmitBar } from '@/components/health/record-intake-sheet/submit-bar';
import {
  RecordIntakeFormBody,
  RecordIntakeFormProvider,
} from '@/components/health/record-intake-sheet/form-body';
import { TABS, screenHeight } from '@/components/health/record-intake-sheet/constants';
import {
  useRecordIntakeSheet,
  type RecordIntakeSheetProps,
} from '@/hooks/health/use-record-intake-sheet';

/** 键盘弹起时留给顶栏的空隙，避免「吃了什么」输入框被顶出可视区 */
const SHEET_TOP_GAP = 28;
const SHEET_CHROME_H = 200;

export type {
  ManualIntakeType,
  PhotoIntakeParsedPayload,
  RecordIntakeConfirmPayload,
  RecordIntakeDayTotals,
  RecordIntakeRecentManual,
  RecordIntakeRecentPhoto,
  RecordIntakeTargets,
} from '@/components/health/record-intake-sheet/types';

export type { RecordIntakeSheetProps };

export function RecordIntakeSheet(props: RecordIntakeSheetProps) {
  const m = useRecordIntakeSheet(props);
  const insets = useSafeAreaInsets();
  if (!m.shouldRender) return null;

  const {
    hh, isDark, nutrients, fonts, motionReduced,
    tab, setTab, text, setText,
    photoNote, setPhotoNote, photoError, photoBusy, photoSplitBusy, photoNotFood,
    photoFieldTexts, setPhotoFieldTexts, photoSplitItems, setPhotoSplitItems,
    photoRevealKey, photoScanMode, photoLabelRaw, photoLabelServings, setPhotoLabelServings,
    photoLabelGrams, setPhotoLabelGrams, photoUri, photoShakeX, photoErrCodeOpacity,
    scanAnim, aiBusy, aiError, aiFieldTexts, setAiFieldTexts, aiEvalStream,
    aiParseSeconds, aiRevealKey, wandSparks, setWandSparks, wandSparkOrigin,
    saveBurst, setSaveBurst, confirmSaving, keyboardInset, translateY, backdropOpacity,
    confirmScale, amountBumpScale, caretOpacity, convertSweep, manualTypeIndicatorX,
    sheetOverlayRef, wandBtnRef, confirmBtnRef, manualType, selectManualType,
    amountText, manualEnterKey, manualTypeRowWidth, setManualTypeRowWidth,
    runAiIntakeParse, clearAiInput, applyLabelScaleToFields, runPhotoSplit,
    switchPhotoScanMode, pickFromLibrary, takePhoto, onClose,
    recentPhrases, recentPhotos, recentManuals, waterCupMl,
    amountDisplay, manualMeta, manualAccent, clampedAmount, photoSplitReady, photoReady,
    confirmDisabled, aiReady, currentMetricTotal, targetForManual, afterMetricTotal,
    pointsImpactLabel, headerTitle, headerSubtitle, confirmLabel,
    softHydration, softProtein, softCarb, softCal, dayTotalTiles, projectedDayTotalTiles,
    reuseManual, handleConfirm, onPressDigit, onPressDot, onPressBackspace, appendPhrase,
    scanTranslateY, scanLineOpacity, wandSpinRotate, resultDimOpacity,
    aiEvalStreaming, aiEvalShownText, wandLabel, photoCaptionTitle, photoCaptionSub,
  } = m;

  // iOS Modal 不 resize：用 marginBottom 抬起；Android resize 已缩窗，只收紧 maxHeight 防顶飞
  const iosKeyboardLift =
    Platform.OS === 'ios' && keyboardInset > 0
      ? Math.max(0, keyboardInset - insets.bottom)
      : 0;
  const sheetMaxHeight = Math.min(
    880,
    screenHeight - SHEET_TOP_GAP - (keyboardInset > 0 ? keyboardInset : 0),
  );
  const contentScrollMaxHeight = Math.max(160, sheetMaxHeight - SHEET_CHROME_H);

  return (
    <Modal transparent visible onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay} ref={sheetOverlayRef} collapsable={false}>
        <Pressable style={styles.backdropPressable} onPress={onClose}>
          <Animated.View
            style={[
              styles.backdrop,
              { opacity: backdropOpacity, backgroundColor: isDark ? 'rgba(0,0,0,0.62)' : 'rgba(30,42,36,0.38)' },
            ]}
          />
        </Pressable>
        <SparkBurstOverlay
          sparks={wandSparks}
          origin={wandSparkOrigin}
          onDone={() => setWandSparks([])}
        />
        {saveBurst ? (
          <>
            <SparkBurstOverlay
              sparks={saveBurst.sparks}
              origin={saveBurst.origin}
              onDone={() => setSaveBurst(null)}
            />
            <SuccessRing origin={saveBurst.origin} color="#9FD3B4" />
          </>
        ) : null}

        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: hh.paper,
              maxHeight: sheetMaxHeight,
              marginBottom: iosKeyboardLift,
              transform: [{ translateY }],
            },
          ]}
        >
            <View style={styles.handleWrap}>
              <View style={[styles.handle, { backgroundColor: isDark ? 'rgba(230,221,206,0.22)' : 'rgba(30,57,50,0.16)' }]} />
            </View>

            <View style={styles.header}>
              <View style={styles.headerTextCol}>
                <Text style={[styles.title, { color: hh.ink, fontFamily: fonts.serif }]}>{headerTitle}</Text>
                <Text style={[styles.subtitle, { color: hh.muted }]} numberOfLines={1}>
                  {headerSubtitle}
                </Text>
              </View>
              <Pressable
                style={[styles.closeBtn, { backgroundColor: hh.card, borderColor: hh.line }]}
                onPress={onClose}
                accessibilityLabel="关闭"
              >
                <MaterialIcons name="close" size={20} color={hh.inkSoft} />
              </Pressable>
            </View>

            <ScrollView
              style={[styles.contentScroll, { maxHeight: contentScrollMaxHeight }]}
              contentContainerStyle={styles.content}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              <View style={[styles.tabBar, { backgroundColor: hh.cardMuted, borderColor: hh.line }]}>
                {TABS.map((item) => {
                  const active = tab === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => setTab(item.key)}
                      style={[
                        styles.tabBtn,
                        active && {
                          backgroundColor: hh.card,
                          shadowColor: hh.shadow,
                          shadowOpacity: isDark ? 0.25 : 0.08,
                          shadowRadius: 8,
                          shadowOffset: { width: 0, height: 2 },
                          elevation: 2,
                        },
                      ]}
                    >
                      <MaterialIcons name={item.icon} size={15} color={active ? hh.pine : hh.muted} />
                      <Text style={[styles.tabText, { color: active ? hh.pine : hh.muted }]}>{item.label}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <RecordIntakeFormProvider value={{
                tab,
                hh,
                isDark,
                nutrients,
                fonts,
                motionReduced,
                text,
                setText,
                aiBusy,
                aiError,
                aiFieldTexts,
                setAiFieldTexts,
                aiEvalStream,
                aiEvalStreaming,
                aiEvalShownText,
                aiRevealKey,
                aiParseSeconds,
                aiReady,
                wandBtnRef,
                wandSpinRotate,
                wandLabel,
                runAiIntakeParse,
                clearAiInput,
                recentPhrases,
                appendPhrase,
                dayTotalTiles,
                resultDimOpacity,
                softHydration,
                softProtein,
                softCarb,
                softCal,
                photoScanMode,
                switchPhotoScanMode,
                photoBusy,
                photoSplitBusy,
                photoUri,
                photoShakeX,
                photoErrCodeOpacity,
                scanAnim,
                scanTranslateY,
                scanLineOpacity,
                photoNotFood,
                photoError,
                photoFieldTexts,
                setPhotoFieldTexts,
                photoSplitItems,
                setPhotoSplitItems,
                photoRevealKey,
                photoLabelRaw,
                photoLabelServings,
                setPhotoLabelServings,
                photoLabelGrams,
                setPhotoLabelGrams,
                photoNote,
                setPhotoNote,
                photoReady,
                photoSplitReady,
                photoCaptionTitle,
                photoCaptionSub,
                takePhoto,
                pickFromLibrary,
                runPhotoSplit,
                applyLabelScaleToFields,
                recentPhotos,
                manualType,
                selectManualType,
                amountText,
                amountDisplay,
                manualEnterKey,
                manualTypeRowWidth,
                setManualTypeRowWidth,
                manualTypeIndicatorX,
                amountBumpScale,
                caretOpacity,
                convertSweep,
                manualMeta,
                manualAccent,
                clampedAmount,
                currentMetricTotal,
                afterMetricTotal,
                targetForManual,
                pointsImpactLabel,
                confirmDisabled,
                confirmLabel,
                handleConfirm,
                onPressDigit,
                onPressDot,
                onPressBackspace,
                recentManuals,
                waterCupMl,
                reuseManual,
                projectedDayTotalTiles,
              }}>
                <RecordIntakeFormBody />
              </RecordIntakeFormProvider>

            </ScrollView>

            <RecordIntakeSubmitBar
              tab={tab}
              hh={hh}
              confirmLabel={confirmLabel}
              confirmDisabled={confirmDisabled}
              confirmSaving={confirmSaving}
              confirmScale={confirmScale}
              confirmBtnRef={confirmBtnRef}
              photoBusy={photoBusy}
              photoReady={photoReady}
              onConfirm={() => {
                void handleConfirm();
              }}
            />
        </Animated.View>
      </View>
    </Modal>
  );
}
