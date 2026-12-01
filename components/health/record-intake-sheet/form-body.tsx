// 表单区由壳经 Context 注入；机械迁出保留原 JSX，回调参数类型由壳侧保证。
// @ts-nocheck
import { MotionPressable } from '@/components/ui/motion-pressable';
import { MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AI_TEXT_MAX, MANUAL_TYPE_ORDER, PHOTO_NOT_FOOD_CODE, PHOTO_SCAN_GLOW } from './constants';
import { editableMetricCount, formatPreviewNumber } from './helpers';
import { NutrientTiles, StaggerRiseItem } from './motion-parts';
import {
  RecordIntakeAiTips,
  RecordIntakePhotoTips,
  RecordIntakeRecentManuals,
  RecordIntakeRecentPhotos,
  RecordIntakeRecentPhrases,
  RecordIntakeUnitHints,
} from './suggestions';
import { styles } from './styles';

/** 表单区上下文：由壳注入全部 Tab 主体所需状态与回调 */
export type RecordIntakeFormCtx = Record<string, any>;

const FormCtx = React.createContext<RecordIntakeFormCtx | null>(null);

export function RecordIntakeFormProvider({
  value,
  children,
}: {
  value: RecordIntakeFormCtx;
  children: React.ReactNode;
}) {
  return <FormCtx.Provider value={value}>{children}</FormCtx.Provider>;
}

/** 表单区：AI / 拍照 / 手动三个 Tab 主体 */
export function RecordIntakeFormBody() {
  const p = React.useContext(FormCtx);
  if (!p) throw new Error('RecordIntakeFormBody requires RecordIntakeFormProvider');

  const {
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
  } = p;

  return (
    <>
              {tab === 'ai' ? (
                <View style={styles.sectionStack}>
                  <View style={styles.labelRow}>
                    <Text style={[styles.sectionLabel, { color: hh.ink }]}>吃了什么</Text>
                    <Text style={[styles.sectionHint, { color: hh.faint }]}>描述越具体，解析越准</Text>
                  </View>

                  <View style={[styles.textareaWrap, { backgroundColor: hh.card, borderColor: hh.line }]}>
                    <TextInput
                      value={text}
                      onChangeText={(v) => setText(v.slice(0, AI_TEXT_MAX))}
                      multiline
                      editable={!aiBusy}
                      placeholder="午饭吃了番茄牛腩一碗，米饭半碗，另外来一杯冰美式。"
                      placeholderTextColor={hh.faint}
                      style={[styles.textarea, { color: hh.ink }]}
                      textAlignVertical="top"
                    />
                    <Text style={[styles.charCount, { color: hh.faint }]}>
                      {text.length} / {AI_TEXT_MAX}
                    </Text>
                    {aiBusy ? (
                      <View
                        style={[
                          styles.aiBusyOverlay,
                          { backgroundColor: isDark ? 'rgba(18,26,22,0.55)' : 'rgba(245,243,232,0.72)' },
                        ]}
                      >
                        <Text style={[styles.aiBusyText, { color: hh.ink }]}>解析中 · 正在识别 4 项营养…</Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.aiActionRow}>
                    <View ref={wandBtnRef} collapsable={false} style={{ flex: 1 }}>
                      <Pressable
                        disabled={!text.trim() || aiBusy}
                        onPress={() => void runAiIntakeParse()}
                        style={({ pressed }) => [
                          styles.primaryActionBtn,
                          {
                            backgroundColor: hh.pine,
                            opacity: !text.trim() ? 0.45 : pressed || aiBusy ? 0.92 : 1,
                            transform: [{ scale: pressed && !aiBusy ? 0.97 : 1 }],
                          },
                        ]}
                      >
                        <Animated.View style={{ transform: [{ rotate: wandSpinRotate }] }}>
                          <MaterialIcons name="auto-awesome" size={18} color="#F1C17D" />
                        </Animated.View>
                        <Text style={[styles.primaryActionText, { color: hh.onPine }]}>
                          {aiBusy ? '解析中…' : wandLabel}
                        </Text>
                      </Pressable>
                    </View>
                    <Pressable
                      onPress={clearAiInput}
                      disabled={aiBusy}
                      style={({ pressed }) => [
                        styles.secondaryActionBtn,
                        {
                          backgroundColor: hh.card,
                          borderColor: hh.lineStrong,
                          opacity: aiBusy ? 0.5 : pressed ? 0.9 : 1,
                        },
                      ]}
                    >
                      <Text style={[styles.secondaryActionText, { color: hh.inkSoft }]}>清空</Text>
                    </Pressable>
                  </View>

                  {aiError ? <Text style={styles.errorText}>{aiError}</Text> : null}

                  {aiBusy && !aiFieldTexts ? (
                    <View style={styles.statusRow}>
                      <View style={[styles.statusDot, { backgroundColor: hh.amber }]} />
                      <Text style={[styles.statusText, { color: hh.amber }]}>解析中 · 正在识别 4 项营养…</Text>
                    </View>
                  ) : null}

                  {aiFieldTexts && (aiReady || aiBusy) ? (
                    <>
                      <View style={styles.statusRow}>
                        <View
                          style={[
                            styles.statusDot,
                            { backgroundColor: aiBusy ? hh.amber : nutrients.calories },
                          ]}
                        />
                        <Text
                          style={[styles.statusText, { color: aiBusy ? hh.amber : nutrients.calories }]}
                        >
                          {aiBusy
                            ? '解析中 · 正在识别 4 项营养…'
                            : `已预解析 · ${editableMetricCount(aiFieldTexts)} 项数值可编辑${
                                aiParseSeconds != null ? ` · 用时 ${aiParseSeconds.toFixed(1)}s` : ''
                              }`}
                        </Text>
                      </View>

                      <Animated.View
                        style={[
                          styles.resultCard,
                          {
                            backgroundColor: hh.card,
                            borderColor: hh.line,
                            opacity: resultDimOpacity,
                          },
                        ]}
                      >
                        <View style={styles.resultCardHeader}>
                          <Text style={[styles.resultCardTitle, { color: hh.ink }]}>识别结果</Text>
                          <View style={[styles.editableBadge, { backgroundColor: hh.aiTagBg }]}>
                            <Text style={[styles.editableBadgeText, { color: hh.aiTagText }]}>可编辑</Text>
                          </View>
                        </View>
                        <NutrientTiles
                          editable={!aiBusy && !aiEvalStreaming}
                          reduceMotion={motionReduced}
                          staggerIn={aiReady}
                          staggerKey={aiRevealKey}
                          onChange={(key, value) =>
                            setAiFieldTexts((prev) => (prev ? { ...prev, [key]: value } : prev))
                          }
                          items={[
                            {
                              key: 'hydration_ml',
                              label: '水分',
                              unit: 'ml',
                              value: aiFieldTexts.hydration_ml,
                              accent: nutrients.hydration,
                              soft: softHydration,
                            },
                            {
                              key: 'protein_g',
                              label: '蛋白',
                              unit: 'g',
                              value: aiFieldTexts.protein_g,
                              accent: nutrients.protein,
                              soft: softProtein,
                            },
                            {
                              key: 'carbohydrate_g',
                              label: '碳水',
                              unit: 'g',
                              value: aiFieldTexts.carbohydrate_g,
                              accent: nutrients.carbohydrate,
                              soft: softCarb,
                            },
                            {
                              key: 'calories_kcal',
                              label: '热量',
                              unit: 'kcal',
                              value: aiFieldTexts.calories_kcal,
                              accent: nutrients.calories,
                              soft: softCal,
                            },
                          ]}
                        />
                        <View style={[styles.aiEvalBox, { backgroundColor: hh.sageSoft }]}>
                          <Text style={[styles.aiEvalLabel, { color: hh.pineSoft }]}>AI 评价</Text>
                          {aiEvalStreaming ? (
                            <Text style={[styles.aiEvalInput, { color: hh.inkSoft }]}>
                              {aiEvalShownText}
                              <Text style={{ color: hh.pineSoft }}>▍</Text>
                            </Text>
                          ) : (
                            <TextInput
                              value={aiFieldTexts.ai_evaluation}
                              onChangeText={(v) =>
                                setAiFieldTexts((prev) => (prev ? { ...prev, ai_evaluation: v } : prev))
                              }
                              multiline
                              editable={!aiBusy}
                              placeholder="预解析后可编辑评价"
                              placeholderTextColor={hh.faint}
                              style={[styles.aiEvalInput, { color: hh.inkSoft }]}
                            />
                          )}
                        </View>
                      </Animated.View>
                    </>
                  ) : null}

                  {/* 搜索建议 */}
                  <RecordIntakeRecentPhrases phrases={recentPhrases} hh={hh} onAppend={appendPhrase} />
                  <RecordIntakeAiTips hh={hh} />

                  <View style={[styles.todayCard, { backgroundColor: hh.card, borderColor: hh.line }]}>
                    <View style={styles.todayHeader}>
                      <Text style={[styles.helperTitle, { color: hh.ink, marginBottom: 0 }]}>今日已记录</Text>
                      <Text style={[styles.todayHint, { color: hh.faint }]}>写入前的总量</Text>
                    </View>
                    <NutrientTiles items={dayTotalTiles} />
                  </View>
                </View>
              ) : tab === 'photo' ? (
                <View style={styles.sectionStack}>
                  <View style={styles.photoModeRow}>
                    {(
                      [
                        { key: 'food' as const, label: '食物拍照' },
                        { key: 'label' as const, label: '包装成分表' },
                      ] as const
                    ).map((item) => {
                      const active = photoScanMode === item.key;
                      return (
                        <Pressable
                          key={item.key}
                          onPress={() => switchPhotoScanMode(item.key)}
                          disabled={photoBusy || photoSplitBusy}
                          style={({ pressed }) => [
                            styles.photoModeChip,
                            {
                              backgroundColor: active ? hh.sageSoft : hh.card,
                              borderColor: active ? hh.pine : hh.line,
                              opacity: photoBusy || photoSplitBusy ? 0.55 : pressed ? 0.88 : 1,
                            },
                          ]}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          accessibilityLabel={item.label}>
                          <Text style={[styles.photoModeChipText, { color: active ? hh.pine : hh.muted }]}>
                            {item.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <View
                    style={[
                      styles.photoStage,
                      {
                        backgroundColor: isDark ? 'rgba(127,166,149,0.16)' : '#E4EEE7',
                        borderColor: isDark ? 'rgba(169,199,185,0.35)' : 'rgba(90,130,110,0.45)',
                      },
                    ]}
                  >
                    {photoUri ? (
                      <Image source={{ uri: photoUri }} style={styles.photoStageImage} contentFit="cover" />
                    ) : (
                      <View style={styles.photoStageEmpty}>
                        <View style={[styles.photoCamCircle, { backgroundColor: hh.card }]}>
                          <MaterialIcons
                            name={photoScanMode === 'label' ? 'qr-code-scanner' : 'photo-camera'}
                            size={28}
                            color={hh.pine}
                          />
                        </View>
                        <Text style={[styles.photoStageTitle, { color: hh.ink }]}>
                          {photoScanMode === 'label' ? '拍摄包装营养成分表' : '拍摄或选择食物照片'}
                        </Text>
                        <Text style={[styles.photoStageSub, { color: hh.muted }]}>
                          {photoScanMode === 'label'
                            ? '读表后按份数 / 克数换算四项'
                            : '识别后可在写入前核对数值'}
                        </Text>
                      </View>
                    )}
                    {photoUri ? (
                      <>
                        {photoBusy ? (
                          <>
                            <Animated.View
                              pointerEvents="none"
                              style={[
                                styles.scanGlow,
                                {
                                  backgroundColor: PHOTO_SCAN_GLOW,
                                  opacity: scanLineOpacity,
                                  transform: [{ translateY: scanTranslateY }],
                                },
                              ]}
                            />
                            <Animated.View
                              pointerEvents="none"
                              style={[
                                styles.scanLine,
                                {
                                  backgroundColor: PHOTO_SCAN_GLOW,
                                  opacity: scanLineOpacity,
                                  transform: [{ translateY: scanTranslateY }],
                                  shadowColor: PHOTO_SCAN_GLOW,
                                },
                              ]}
                            />
                          </>
                        ) : null}
                        <View style={styles.photoStageCaption}>
                          <Text style={[styles.photoStageTitle, { color: hh.onPine }]}>{photoCaptionTitle}</Text>
                          <Text style={[styles.photoStageSub, { color: 'rgba(247,245,236,0.82)' }]}>
                            {photoCaptionSub}
                          </Text>
                        </View>
                      </>
                    ) : null}
                  </View>

                  <View style={styles.photoActionRow}>
                    <View style={[styles.photoActionBtnWrap, photoBusy && { opacity: 0.55 }]}>
                      <MotionPressable
                        onPress={() => void pickFromLibrary()}
                        disabled={photoBusy}
                        pressScale={0.96}
                        pressOpacity={1}
                        style={[
                          styles.photoActionBtn,
                          { backgroundColor: hh.card, borderColor: hh.lineStrong },
                        ]}
                      >
                        <MaterialIcons name="photo-library" size={18} color={hh.pine} />
                        <Text style={[styles.photoActionText, { color: hh.ink }]}>相册选择</Text>
                      </MotionPressable>
                    </View>
                    <View style={[styles.photoActionBtnWrap, photoBusy && { opacity: 0.55 }]}>
                      <MotionPressable
                        onPress={() => void takePhoto()}
                        disabled={photoBusy}
                        pressScale={0.96}
                        pressOpacity={1}
                        style={[
                          styles.photoActionBtn,
                          { backgroundColor: hh.card, borderColor: hh.lineStrong },
                        ]}
                      >
                        <MaterialIcons name="photo-camera" size={18} color={hh.pine} />
                        <Text style={[styles.photoActionText, { color: hh.ink }]}>直接拍照</Text>
                      </MotionPressable>
                    </View>
                  </View>

                  <Animated.View
                    style={[
                      styles.warnBanner,
                      {
                        backgroundColor: isDark ? 'rgba(196,120,82,0.16)' : '#F8E8E4',
                        borderColor: isDark ? 'rgba(196,120,82,0.35)' : '#EBCBBB',
                        borderWidth: StyleSheet.hairlineWidth,
                        transform: [{ translateX: photoShakeX }],
                      },
                    ]}
                  >
                    <MaterialIcons name="warning-amber" size={18} color={nutrients.protein} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.warnTitle, { color: hh.ink }]}>
                        {photoNotFood ? '非食物图片无法识别' : '非食物图片将无法识别'}
                      </Text>
                      <Text style={[styles.warnBody, { color: hh.inkSoft }]}>
                        {photoError
                          ? photoError
                          : '若识别失败会返回错误码，请重新拍摄食物或改用手动记录。'}
                      </Text>
                      <Animated.Text
                        style={[
                          styles.warnCode,
                          { color: nutrients.protein, opacity: photoErrCodeOpacity },
                        ]}
                      >
                        {PHOTO_NOT_FOOD_CODE}
                      </Animated.Text>
                    </View>
                  </Animated.View>

                  {photoFieldTexts && !photoSplitItems ? (
                    <View style={[styles.resultCard, { backgroundColor: hh.card, borderColor: hh.line }]}>
                      <View style={styles.resultCardHeader}>
                        <Text style={[styles.resultCardTitle, { color: hh.ink }]}>
                          {photoLabelRaw
                            ? photoLabelRaw.basis === 'per_serving'
                              ? '标签 · 每份基准'
                              : '标签 · 每100g基准'
                            : `识别到 ${editableMetricCount(photoFieldTexts)} 项`}
                        </Text>
                        <View style={[styles.editableBadge, { backgroundColor: hh.aiTagBg }]}>
                          <Text style={[styles.editableBadgeText, { color: hh.aiTagText }]}>待确认</Text>
                        </View>
                      </View>
                      {photoFieldTexts.food_name.trim() ? (
                        <Text style={[styles.photoSplitName, { color: hh.ink }]} numberOfLines={2}>
                          {photoFieldTexts.food_name.trim()}
                        </Text>
                      ) : null}
                      {photoLabelRaw ? (
                        <View style={styles.labelScaleRow}>
                          {photoLabelRaw.basis === 'per_serving' ? (
                            <View style={styles.labelScaleBlock}>
                              <Text style={[styles.labelScaleLabel, { color: hh.muted }]}>实吃份数</Text>
                              <View style={styles.labelStepper}>
                                <Pressable
                                  onPress={() => {
                                    const next = Math.max(0.5, Math.round((photoLabelServings - 0.5) * 10) / 10);
                                    setPhotoLabelServings(next);
                                    applyLabelScaleToFields(photoLabelRaw, next, photoLabelGrams);
                                  }}
                                  style={[styles.labelStepBtn, { borderColor: hh.line }]}
                                  accessibilityLabel="减少份数">
                                  <MaterialIcons name="remove" size={16} color={hh.inkSoft} />
                                </Pressable>
                                <Text style={[styles.labelStepValue, { color: hh.ink }]}>
                                  {photoLabelServings}
                                </Text>
                                <Pressable
                                  onPress={() => {
                                    const next = Math.min(20, Math.round((photoLabelServings + 0.5) * 10) / 10);
                                    setPhotoLabelServings(next);
                                    applyLabelScaleToFields(photoLabelRaw, next, photoLabelGrams);
                                  }}
                                  style={[styles.labelStepBtn, { borderColor: hh.line }]}
                                  accessibilityLabel="增加份数">
                                  <MaterialIcons name="add" size={16} color={hh.inkSoft} />
                                </Pressable>
                              </View>
                            </View>
                          ) : (
                            <View style={[styles.labelScaleBlock, { flex: 1 }]}>
                              <Text style={[styles.labelScaleLabel, { color: hh.muted }]}>实吃克数</Text>
                              <TextInput
                                value={photoLabelGrams}
                                onChangeText={(v) => {
                                  setPhotoLabelGrams(v);
                                  applyLabelScaleToFields(photoLabelRaw, photoLabelServings, v);
                                }}
                                keyboardType="decimal-pad"
                                style={[
                                  styles.labelGramsInput,
                                  { color: hh.ink, borderColor: hh.line, backgroundColor: hh.cardMuted },
                                ]}
                                placeholder="100"
                                placeholderTextColor={hh.faint}
                              />
                            </View>
                          )}
                        </View>
                      ) : null}
                      <NutrientTiles
                        editable={photoReady}
                        reduceMotion={motionReduced}
                        staggerIn={photoReady}
                        staggerKey={photoRevealKey}
                        onChange={(key, value) =>
                          setPhotoFieldTexts((prev) => (prev ? { ...prev, [key]: value } : prev))
                        }
                        items={[
                          {
                            key: 'hydration_ml',
                            label: '水分',
                            unit: 'ml',
                            value: photoFieldTexts.hydration_ml,
                            accent: nutrients.hydration,
                            soft: softHydration,
                          },
                          {
                            key: 'protein_g',
                            label: '蛋白',
                            unit: 'g',
                            value: photoFieldTexts.protein_g,
                            accent: nutrients.protein,
                            soft: softProtein,
                          },
                          {
                            key: 'carbohydrate_g',
                            label: '碳水',
                            unit: 'g',
                            value: photoFieldTexts.carbohydrate_g,
                            accent: nutrients.carbohydrate,
                            soft: softCarb,
                          },
                          {
                            key: 'calories_kcal',
                            label: '热量',
                            unit: 'kcal',
                            value: photoFieldTexts.calories_kcal,
                            accent: nutrients.calories,
                            soft: softCal,
                          },
                        ]}
                      />
                      {photoFieldTexts.ai_evaluation.trim() ? (
                        <View style={[styles.aiEvalBox, { backgroundColor: hh.sageSoft }]}>
                          <Text style={[styles.aiEvalLabel, { color: hh.pineSoft }]}>AI 评价</Text>
                          <TextInput
                            value={photoFieldTexts.ai_evaluation}
                            onChangeText={(v) =>
                              setPhotoFieldTexts((prev) => (prev ? { ...prev, ai_evaluation: v } : prev))
                            }
                            multiline
                            editable={photoReady}
                            style={[styles.aiEvalInput, { color: hh.inkSoft }]}
                          />
                        </View>
                      ) : null}
                      {!photoLabelRaw ? (
                        <Pressable
                          onPress={() => void runPhotoSplit()}
                          disabled={photoSplitBusy || photoBusy}
                          style={({ pressed }) => [
                            styles.splitBtn,
                            {
                              borderColor: hh.pine,
                              opacity: photoSplitBusy || photoBusy ? 0.5 : pressed ? 0.85 : 1,
                            },
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel="拆成多道菜分别记录"
                        >
                          <MaterialIcons name="call-split" size={16} color={hh.pine} />
                          <Text style={[styles.splitBtnText, { color: hh.pine }]}>
                            {photoSplitBusy ? '拆分中…' : '拆成多道'}
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}

                  {photoSplitItems && photoSplitItems.length > 0 ? (
                    <View style={{ gap: 10 }}>
                      <View style={styles.resultCardHeader}>
                        <Text style={[styles.resultCardTitle, { color: hh.ink }]}>
                          已拆成 {photoSplitItems.length} 道
                        </Text>
                        <Pressable
                          onPress={() => {
                            setPhotoSplitItems(null);
                          }}
                          hitSlop={8}
                          accessibilityLabel="回到单条结果"
                        >
                          <Text style={[styles.splitBackText, { color: hh.pine }]}>回单条</Text>
                        </Pressable>
                      </View>
                      {photoSplitItems.map((item, index) => (
                        <View
                          key={`split-${index}-${item.food_name}`}
                          style={[styles.resultCard, { backgroundColor: hh.card, borderColor: hh.line }]}
                        >
                          <TextInput
                            value={item.food_name}
                            onChangeText={(v) =>
                              setPhotoSplitItems((prev) =>
                                prev
                                  ? prev.map((row, i) => (i === index ? { ...row, food_name: v } : row))
                                  : prev,
                              )
                            }
                            placeholder="菜名"
                            placeholderTextColor={hh.faint}
                            style={[styles.photoSplitNameInput, { color: hh.ink, borderColor: hh.line }]}
                          />
                          <NutrientTiles
                            editable
                            reduceMotion={motionReduced}
                            onChange={(key, value) =>
                              setPhotoSplitItems((prev) =>
                                prev
                                  ? prev.map((row, i) =>
                                      i === index ? { ...row, [key]: value } : row,
                                    )
                                  : prev,
                              )
                            }
                            items={[
                              {
                                key: 'hydration_ml',
                                label: '水分',
                                unit: 'ml',
                                value: item.hydration_ml,
                                accent: nutrients.hydration,
                                soft: softHydration,
                              },
                              {
                                key: 'protein_g',
                                label: '蛋白',
                                unit: 'g',
                                value: item.protein_g,
                                accent: nutrients.protein,
                                soft: softProtein,
                              },
                              {
                                key: 'carbohydrate_g',
                                label: '碳水',
                                unit: 'g',
                                value: item.carbohydrate_g,
                                accent: nutrients.carbohydrate,
                                soft: softCarb,
                              },
                              {
                                key: 'calories_kcal',
                                label: '热量',
                                unit: 'kcal',
                                value: item.calories_kcal,
                                accent: nutrients.calories,
                                soft: softCal,
                              },
                            ]}
                          />
                        </View>
                      ))}
                    </View>
                  ) : null}

                  <View style={[styles.photoNoteWrap, { backgroundColor: hh.card, borderColor: hh.line }]}>
                    <Text style={[styles.photoNoteLabel, { color: hh.muted }]}>文字说明（选填）</Text>
                    <TextInput
                      value={photoNote}
                      onChangeText={setPhotoNote}
                      multiline
                      editable={!photoBusy}
                      placeholder="例如：半份、两人分食、菜名补充…"
                      placeholderTextColor={hh.faint}
                      style={[styles.photoNoteInput, { color: hh.ink }]}
                      textAlignVertical="top"
                    />
                  </View>

                  <RecordIntakePhotoTips hh={hh} photoScanMode={photoScanMode} />
                  <RecordIntakeRecentPhotos
                    items={recentPhotos}
                    hh={hh}
                    onAgain={(item) => {
                      setPhotoNote(item.title);
                      void takePhoto();
                    }}
                  />
                </View>
              ) : (
                <View style={styles.sectionStack}>
                  <View style={styles.labelRow}>
                    <Text style={[styles.sectionLabel, { color: hh.ink }]}>营养类型</Text>
                    <Text style={[styles.sectionHint, { color: hh.faint }]}>一次只记录一种</Text>
                  </View>
                  <View
                    style={styles.manualTypeRow}
                    onLayout={(e) => {
                      const w = e.nativeEvent.layout.width;
                      if (w > 0 && Math.abs(w - manualTypeRowWidth) > 0.5) setManualTypeRowWidth(w);
                    }}
                  >
                    {manualTypeRowWidth > 0 ? (
                      <Animated.View
                        pointerEvents="none"
                        style={[
                          styles.manualTypeIndicator,
                          {
                            width: (manualTypeRowWidth - 8 * (MANUAL_TYPE_ORDER.length - 1)) / MANUAL_TYPE_ORDER.length,
                            backgroundColor: hh.pine,
                            transform: [{ translateX: manualTypeIndicatorX }],
                          },
                        ]}
                      />
                    ) : null}
                    {(
                      [
                        { key: 'hydration' as const, label: '水分', icon: 'water-drop' as const, accent: nutrients.hydration },
                        { key: 'protein' as const, label: '蛋白质', icon: 'egg' as const, accent: nutrients.protein },
                        { key: 'carbohydrate' as const, label: '碳水', icon: 'rice-bowl' as const, accent: nutrients.carbohydrate },
                        { key: 'calories' as const, label: '热量', icon: 'local-fire-department' as const, accent: nutrients.calories },
                      ] as const
                    ).map((item, index) => {
                      const selected = manualType === item.key;
                      return (
                        <StaggerRiseItem
                          key={item.key}
                          index={index}
                          animKey={manualEnterKey}
                          reduceMotion={motionReduced}
                          style={styles.manualTypeCardWrap}
                        >
                          <Pressable
                            onPress={() => selectManualType(item.key)}
                            style={({ pressed }) => [
                              styles.manualTypeCard,
                              selected
                                ? { backgroundColor: 'transparent', borderColor: 'transparent' }
                                : { backgroundColor: hh.card, borderColor: hh.line },
                              pressed && { transform: [{ scale: 0.94 }] },
                            ]}
                          >
                            <MaterialIcons
                              name={item.icon}
                              size={18}
                              color={selected ? hh.onPine : item.accent}
                            />
                            <Text style={[styles.manualTypeText, { color: selected ? hh.onPine : hh.inkSoft }]}>
                              {item.label}
                            </Text>
                          </Pressable>
                        </StaggerRiseItem>
                      );
                    })}
                  </View>

                  <View style={[styles.valuePanel, { backgroundColor: hh.card, borderColor: hh.line }]}>
                    <View style={styles.valuePanelTop}>
                      <Text style={[styles.valueLabel, { color: hh.muted }]}>数值</Text>
                      <Text style={[styles.valueLimit, { color: hh.faint }]}>
                        上限 {manualMeta.limit.toLocaleString('zh-CN')}
                      </Text>
                    </View>
                    <Animated.View style={[styles.valueMainRow, { transform: [{ scale: amountBumpScale }] }]}>
                      <Text style={[styles.valueNumber, { color: manualAccent }]}>{amountDisplay}</Text>
                      <Text style={[styles.valueUnit, { color: manualAccent }]}>{manualMeta.unitText}</Text>
                      <Animated.View
                        style={[styles.valueCursor, { backgroundColor: hh.amber, opacity: caretOpacity }]}
                      />
                    </Animated.View>
                    <View style={styles.convertHintWrap}>
                      <Text style={[styles.valueHintText, { color: hh.muted }]}>
                        {manualMeta.convertHint(clampedAmount)}
                      </Text>
                      <Animated.View
                        pointerEvents="none"
                        style={[
                          styles.convertUnderline,
                          {
                            backgroundColor: hh.amber,
                            opacity: convertSweep.interpolate({
                              inputRange: [0, 0.15, 0.85, 1],
                              outputRange: [0, 1, 1, 0],
                            }),
                            transform: [
                              {
                                scaleX: convertSweep.interpolate({
                                  inputRange: [0, 1],
                                  outputRange: [0.12, 1],
                                }),
                              },
                            ],
                          },
                        ]}
                      />
                    </View>

                    <View style={styles.keypadGrid}>
                      {(
                        [
                          { id: '1', kind: 'digit' as const, label: '1' },
                          { id: '2', kind: 'digit' as const, label: '2' },
                          { id: '3', kind: 'digit' as const, label: '3' },
                          { id: '4', kind: 'digit' as const, label: '4' },
                          { id: '5', kind: 'digit' as const, label: '5' },
                          { id: '6', kind: 'digit' as const, label: '6' },
                          { id: '7', kind: 'digit' as const, label: '7' },
                          { id: '8', kind: 'digit' as const, label: '8' },
                          { id: '9', kind: 'digit' as const, label: '9' },
                          { id: 'del', kind: 'del' as const, label: '' },
                          { id: '0', kind: 'digit' as const, label: '0' },
                          { id: 'dot', kind: 'dot' as const, label: '.' },
                        ] as const
                      ).map((key, index) => (
                        <StaggerRiseItem
                          key={`${key.id}-${manualEnterKey}`}
                          index={index}
                          animKey={manualEnterKey}
                          reduceMotion={motionReduced}
                          style={styles.keypadBtnWrap}
                        >
                          <Pressable
                            onPress={() => {
                              if (key.kind === 'digit') onPressDigit(key.label);
                              else if (key.kind === 'dot') onPressDot();
                              else onPressBackspace();
                            }}
                            style={({ pressed }) => [
                              styles.keypadBtn,
                              key.kind === 'del'
                                ? { backgroundColor: hh.paperAlt, borderColor: hh.lineStrong }
                                : { backgroundColor: hh.cardMuted, borderColor: hh.line },
                              pressed && { transform: [{ scale: 0.92 }] },
                            ]}
                          >
                            {key.kind === 'del' ? (
                              <MaterialIcons name="backspace" size={20} color={hh.inkSoft} />
                            ) : (
                              <Text style={[styles.keypadBtnText, { color: hh.ink }]}>{key.label}</Text>
                            )}
                          </Pressable>
                        </StaggerRiseItem>
                      ))}
                    </View>
                  </View>

                  <View style={[styles.impactCard, { backgroundColor: hh.card, borderColor: hh.line }]}>
                    <View style={styles.impactRow}>
                      <Text style={[styles.impactLabel, { color: hh.muted }]}>写入后今日{manualMeta.label}</Text>
                      <Text style={[styles.impactValue, { color: hh.ink }]}>
                        {formatPreviewNumber(currentMetricTotal)}
                        <Text style={{ color: hh.faint }}> → </Text>
                        <Text
                          style={{
                            color:
                              manualType === 'hydration'
                                ? nutrients.hydration
                                : manualType === 'protein'
                                  ? nutrients.protein
                                  : manualType === 'carbohydrate'
                                    ? nutrients.carbohydrate
                                    : nutrients.calories,
                          }}
                        >
                          {formatPreviewNumber(afterMetricTotal)}
                        </Text>
                        {targetForManual > 0 ? (
                          <Text style={{ color: hh.faint }}>
                            {' '}
                            / {formatPreviewNumber(targetForManual)} {manualMeta.unitText}
                          </Text>
                        ) : (
                          <Text style={{ color: hh.faint }}> {manualMeta.unitText}</Text>
                        )}
                      </Text>
                    </View>
                    {pointsImpactLabel ? (
                      <View style={[styles.impactRow, { borderTopColor: hh.line, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 }]}>
                        <Text style={[styles.impactLabel, { color: hh.muted }]}>积分影响</Text>
                        <Text style={[styles.impactValue, { color: hh.pine }]}>{pointsImpactLabel}</Text>
                      </View>
                    ) : null}
                  </View>

                  <Pressable
                    disabled={confirmDisabled}
                    onPress={() => {
                      void handleConfirm();
                    }}
                    style={({ pressed }) => [
                      styles.confirmBtn,
                      {
                        backgroundColor: hh.pine,
                        opacity: confirmDisabled ? 0.42 : pressed ? 0.94 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.confirmText, { color: hh.onPine }]}>{confirmLabel}</Text>
                  </Pressable>

                  <RecordIntakeUnitHints hh={hh} />
                  <RecordIntakeRecentManuals
                    items={recentManuals}
                    hh={hh}
                    nutrients={nutrients}
                    waterCupMl={waterCupMl}
                    onReuse={reuseManual}
                  />

                  <View style={[styles.todayCard, { backgroundColor: hh.card, borderColor: hh.line }]}>
                    <View style={styles.todayHeader}>
                      <Text style={[styles.helperTitle, { color: hh.ink, marginBottom: 0 }]}>今日四项总量</Text>
                      <Text style={[styles.todayHint, { color: hh.faint }]}>写入后测算</Text>
                    </View>
                    <NutrientTiles items={projectedDayTotalTiles} />
                    <Text style={[styles.manualFootnote, { color: hh.faint }]}>
                      手动、快捷卡、AI 文本与拍照记录写入同一健康流水，仅 source / quick_add_key 区分来源。
                    </Text>
                  </View>
                </View>
              )}
    </>
  );
}
