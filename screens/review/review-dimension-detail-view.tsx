/** 日 / 周 / 月维度详情屏纯展示（1.F.2c）：事实卡汇总 / 感想卡编辑。数据与回调来自 useReviewDimensionDetail。 */
import { ReviewActionFeedStrip, isReviewActionFeedDimension } from '@/components/review/review-action-feed';
import { ReviewAiAnalysisPanel } from '@/components/review/review-ai-analysis-panel';
import { ReviewRewriteSheet } from '@/components/review/review-ai-p1-sheets';
import { ReviewVoiceDraftSheet } from '@/components/review/review-ai-p2-sheets';
import { ReviewBuiltinReflectionAddon } from '@/components/review/review-builtin-reflection-addon';
import { ReviewFactSummaryPane } from '@/components/review/review-fact-summary-pane';
import { ReviewFieldEditor } from '@/components/review/review-field-editor';
import {
  countMyReviewFilledFactNotes,
  ReviewMyReviewCrossAiPanel,
  ReviewMyReviewDetailPane,
} from '@/components/review/review-my-review-detail-pane';
import { FoldIconButton, FoldPillButton, foldDimensionGlyph, foldFonts, useFoldTheme } from '@/components/review/fold-ui';
import { ReviewDimensionSkeleton } from '@/components/skeletons/review';
import { Spacing } from '@/constants/design-tokens';
import type { ReviewDimensionDetailModel } from '@/hooks/review/use-review-dimension-detail';
import { toast } from '@/lib/app-feedback';
import {
  isReviewFactModuleKey,
  resolveReviewBuiltinModuleKey,
  reviewFactModuleActionLabel,
  reviewFactModuleHref,
} from '@/hooks/review/review-dimension-card-preview';
import type { ReviewFactBuiltinKey } from '@/hooks/review/review-builtin-observation';
import { useReviewBuiltinObservation } from '@/hooks/review/use-review-builtin-observation';
import {
  emptyReviewFieldModel,
  reviewContentToPlainDisplay,
} from '@/lib/review/review-journal-format';
import { DEFAULT_EDITOR_STATE, fieldModelsToValues } from '@/hooks/review/review-dimension-detail-helpers';
import { styles } from '@/screens/review/review-dimension-detail.styles';
import { MaterialIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  type KeyboardEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

export function ReviewDimensionDetailView(model: ReviewDimensionDetailModel) {
  const insets = useSafeAreaInsets();
  const { fold, isDark } = useFoldTheme();
  const router = useRouter();
  const scrollRef = useRef<ScrollView>(null);
  const editorAnchorRef = useRef<View>(null);
  const scrollOffsetYRef = useRef(0);
  const keyboardInsetRef = useRef(0);
  /** 仅在「刚收起键盘」时恢复编辑区位置，避免首屏挂载误滚 */
  const hadKeyboardOpenRef = useRef(false);
  const [keyboardInset, setKeyboardInset] = useState(0);
  keyboardInsetRef.current = keyboardInset;

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const onShow = (e: KeyboardEvent) => {
      setKeyboardInset(Math.max(0, Math.round(e.endCoordinates.height)));
    };
    const onHide = () => setKeyboardInset(0);
    const subShow = Keyboard.addListener(showEvent, onShow);
    const subHide = Keyboard.addListener(hideEvent, onHide);
    return () => {
      subShow.remove();
      subHide.remove();
    };
  }, []);

  const {
    scope,
    periodYmd,
    showSkeleton,
    saving,
    savedFlash,
    canEdit,
    invalidParams,
    fallbackTitle,
    headerTitle,
    headerSubtitle,
    template,
    dimension,
    dimensionId,
    periodLabel,
    fieldModels,
    activeColumnId,
    editorStateByColumn,
    controlledSelectionByColumn,
    periodFacts,
    yesterdayRows,
    actionFeedOpenItems,
    factsTextByColumn,
    insertFactsLabel,
    draftBusyColumnId,
    wordCount,
    meta,
    aiBusy,
    rewriteOpen,
    rewriteBusy,
    rewriteError,
    rewriteMode,
    rewriteDraft,
    voiceOpen,
    voiceBusy,
    voiceError,
    voiceText,
    goBack,
    persist,
    openDimension,
    commitFieldModel,
    setActiveColumnId,
    onEditorStateChange,
    onClearControlledSelection,
    applyToolbarAction,
    insertTimeIntoColumn,
    insertFactsIntoColumn,
    appendPlainIntoColumn,
    runAiDraftForColumn,
    openRewriteSheet,
    runRewrite,
    setRewriteMode,
    acceptRewrite,
    closeRewrite,
    openVoiceDraft,
    runVoiceDraft,
    setVoiceText,
    closeVoice,
    runAi,
  } = model;

  const keyboardOpen = keyboardInset > 0;
  /**
   * 顶栏 / pill 在 KAV **之外**：offset 只能很小。
   * 偏大时 iOS 会少垫 padding，编辑区底部仍会被键盘盖住。
   */
  const keyboardVerticalOffset = Platform.OS === 'ios' ? 8 : 0;

  const onScrollOffset = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollOffsetYRef.current = e.nativeEvent.contentOffset.y;
  }, []);

  /** 按窗口坐标把编辑锚点抬到键盘上方（禁止 scrollToEnd） */
  const scrollEditorIntoView = useCallback(() => {
    const run = () => {
      const anchor = editorAnchorRef.current;
      const scroll = scrollRef.current;
      if (!anchor || !scroll) return;
      anchor.measureInWindow((_x, y, _w, height) => {
        const windowH = Dimensions.get('window').height;
        const kb = keyboardInsetRef.current;
        if (kb <= 0) return;
        const gap = 12;
        const kbTop = windowH - kb - gap;
        const editorBottom = y + height;
        if (editorBottom > kbTop) {
          scroll.scrollTo({
            y: Math.max(0, scrollOffsetYRef.current + (editorBottom - kbTop)),
            animated: true,
          });
        }
      });
    };
    requestAnimationFrame(run);
    setTimeout(run, 100);
    setTimeout(run, 280);
  }, []);

  /**
   * 键盘收起后：被 `!keyboardOpen` 藏起的汇总 / AI 面板回挂，内容变高且 scrollY 常仍为 0，
   * 用户会感觉「写完退出跳到页顶」。把编辑锚点拉回可视区偏上。
   */
  const restoreEditorAfterKeyboardHide = useCallback(() => {
    const run = () => {
      const anchor = editorAnchorRef.current;
      const scroll = scrollRef.current;
      if (!anchor || !scroll) return;
      anchor.measureInWindow((_x, y) => {
        const windowH = Dimensions.get('window').height;
        const desiredTop = Math.min(Math.max(insets.top + 120, 96), windowH * 0.28);
        const delta = y - desiredTop;
        if (Math.abs(delta) < 24) return;
        const nextY = Math.max(0, scrollOffsetYRef.current + delta);
        scroll.scrollTo({ y: nextY, animated: false });
        scrollOffsetYRef.current = nextY;
      });
    };
    requestAnimationFrame(run);
    setTimeout(run, 64);
    setTimeout(run, 220);
  }, [insets.top]);

  const fields = useMemo(() => fieldModelsToValues(fieldModels), [fieldModels]);

  const moduleKey = useMemo(
    () => resolveReviewBuiltinModuleKey(scope, dimensionId, dimension?.title),
    [scope, dimensionId, dimension?.title],
  );
  const isFactCard = isReviewFactModuleKey(moduleKey);
  const isMyReview = moduleKey === 'my_review';
  const businessHref = moduleKey ? reviewFactModuleHref(moduleKey) : null;
  const businessLabel = moduleKey ? reviewFactModuleActionLabel(moduleKey) : null;

  const handwrittenRoad = useMemo(() => {
    if (!dimension || moduleKey !== 'life_road') return '';
    return dimension.columns
      .map(c => reviewContentToPlainDisplay(fields[c.id] ?? '').trim())
      .filter(Boolean)
      .join('\n\n');
  }, [dimension, fields, moduleKey]);

  const summaryClipboardText = useMemo(() => {
    if (!periodFacts || !moduleKey) return '';
    const colId = dimension?.columns[0]?.id;
    if (colId && factsTextByColumn[colId]) return factsTextByColumn[colId];
    return '';
  }, [periodFacts, moduleKey, dimension, factsTextByColumn]);

  const factComposeColumn = isFactCard ? dimension?.columns[0] ?? null : null;
  const factComposeColumnId = factComposeColumn?.id ?? '';
  const factModuleKey = isFactCard ? (moduleKey as ReviewFactBuiltinKey) : null;
  const builtinObservation = useReviewBuiltinObservation({
    moduleKey: factModuleKey,
    scope,
    periodLabel,
    facts: periodFacts,
    columnFactsText: factComposeColumnId ? factsTextByColumn[factComposeColumnId] : null,
    enabled: Boolean(factModuleKey),
  });

  const activeColumn = dimension?.columns.find(c => c.id === activeColumnId) ?? dimension?.columns[0] ?? null;
  const activeEditorState = activeColumnId ? editorStateByColumn[activeColumnId] ?? DEFAULT_EDITOR_STATE : DEFAULT_EDITOR_STATE;
  const activeFieldModel = activeColumnId ? fieldModels[activeColumnId] ?? emptyReviewFieldModel() : emptyReviewFieldModel();
  const activeTextBlock = activeFieldModel.blocks[activeEditorState.blockIndex];
  const activeTextModel = activeTextBlock?.kind === 'text' ? activeTextBlock.model : null;

  const useObservationAsDraft = useCallback(
    (observation: string) => {
      if (!factComposeColumnId || !canEdit) return;
      setActiveColumnId(factComposeColumnId);
      const existing = reviewContentToPlainDisplay(fields[factComposeColumnId] ?? '').trim();
      const chunk = `AI 复盘参考：\n${observation.trim()}`;
      appendPlainIntoColumn(factComposeColumnId, chunk, existing ? 'append' : 'replace');
      toast.success(existing ? '已追加为复盘草稿' : '已填入复盘草稿');
    },
    [appendPlainIntoColumn, canEdit, factComposeColumnId, fields, setActiveColumnId],
  );

  const onFactComposeToolbar = useCallback(
    (kind: 'font' | 'todo' | 'heading') => {
      if (!factComposeColumnId || !canEdit) return;
      setActiveColumnId(factComposeColumnId);
      if (kind === 'heading') {
        appendPlainIntoColumn(factComposeColumnId, '【小标题】', 'append');
        return;
      }
      void applyToolbarAction(kind);
    },
    [appendPlainIntoColumn, applyToolbarAction, canEdit, factComposeColumnId, setActiveColumnId],
  );

  // 键盘弹起：事实卡已收起上方汇总，先置顶再按锚点微调；收起后恢复编辑区可视位置
  useEffect(() => {
    if (keyboardOpen) {
      hadKeyboardOpenRef.current = true;
      if (isFactCard || isMyReview) {
        scrollRef.current?.scrollTo({ y: 0, animated: false });
        scrollOffsetYRef.current = 0;
      }
      scrollEditorIntoView();
      return;
    }
    if (!hadKeyboardOpenRef.current) return;
    hadKeyboardOpenRef.current = false;
    restoreEditorAfterKeyboardHide();
  }, [keyboardOpen, isFactCard, isMyReview, scrollEditorIntoView, restoreEditorAfterKeyboardHide]);

  if (invalidParams) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: fold.paper }]}>
        <View style={styles.invalidBar}>
          <FoldIconButton icon="arrow-back" onPress={goBack} accessibilityLabel="返回" />
          <Text style={[styles.invalidTitle, { color: fold.ink, fontFamily: foldFonts.serif }]}>{fallbackTitle}</Text>
          <View style={{ width: 34 }} />
        </View>
        <View style={styles.centered}>
          <Text style={{ color: fold.muted }}>无效参数</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: fold.paper }]} edges={['left', 'right']}>
      <View style={[styles.appbar, { paddingTop: insets.top + 4, borderBottomColor: fold.line }]}>
        <View style={styles.appbarSide}>
          <FoldIconButton icon="arrow-back" onPress={goBack} accessibilityLabel="返回" />
        </View>
        <View style={styles.appbarCenter}>
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
            style={[styles.appbarTitle, { color: fold.ink, fontFamily: foldFonts.serif }]}>
            {headerTitle}
          </Text>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.appbarSub, { color: fold.muted }]}>
            {headerSubtitle}
          </Text>
        </View>
        <View style={[styles.appbarSide, styles.appbarSideRight]}>
          {isFactCard && businessLabel && businessHref ? (
            <FoldPillButton
              label={businessLabel}
              variant="solid"
              onPress={() => router.push(businessHref as never)}
            />
          ) : (
            <>
              {canEdit ? (
                <FoldIconButton icon="auto-awesome" onPress={openRewriteSheet} accessibilityLabel="AI 改写" />
              ) : null}
              <FoldPillButton
                label={saving ? '保存中' : '保存'}
                variant="solid"
                onPress={() => void persist({ force: true })}
                disabled={!canEdit || saving}
              />
            </>
          )}
        </View>
      </View>

      {template.length > 0 ? (
        <View style={styles.pillBar}>
          <ScrollView
            horizontal
            style={styles.pillScroll}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillRow}>
            {template.map(dimItem => {
              const active = dimItem.id === dimensionId;
              return (
                <Pressable
                  key={dimItem.id}
                  onPress={() => openDimension(dimItem.id)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.dimPill,
                    {
                      backgroundColor: active ? fold.pineButton : fold.cardSoft,
                      borderColor: active ? fold.pineButton : fold.line,
                    },
                  ]}>
                  <Text
                    style={[styles.dimPillText, { color: active ? fold.onPineButton : fold.muted }]}
                    maxFontSizeMultiplier={1.25}>
                    {foldDimensionGlyph(dimItem.id)} {dimItem.title}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {showSkeleton ? (
        <ReviewDimensionSkeleton />
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior="padding"
          keyboardVerticalOffset={keyboardVerticalOffset}>
          <View style={styles.screenBody}>
            <ScrollView
              ref={scrollRef}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              onScroll={onScrollOffset}
              scrollEventThrottle={16}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[
                styles.scroll,
                {
                  paddingBottom: keyboardOpen
                    ? Spacing['4xl']
                    : Spacing['6xl'] + (isFactCard ? 24 : 48) + Math.max(insets.bottom, Spacing.lg),
                },
              ]}>
              {!isFactCard && !keyboardOpen ? (
                <View style={styles.contextRow}>
                  <View style={styles.contextLeft}>
                    <View style={[styles.contextDot, { backgroundColor: canEdit ? fold.sage : fold.faint }]} />
                    <Text maxFontSizeMultiplier={1.3} style={[styles.contextText, { color: fold.muted }]}>
                      {canEdit
                        ? scope === 'weekly'
                          ? '可写 · 自动保存（复盘日解锁 AI 定稿）'
                          : '可编辑 · 自动保存已开启'
                        : scope === 'weekly'
                          ? '自动摘要 · 周日解锁手写'
                          : '只读 · 当前周期不可编辑'}
                    </Text>
                  </View>
                  <Text maxFontSizeMultiplier={1.3} style={[styles.contextText, { color: fold.faint }]}>
                    字数 {wordCount}
                  </Text>
                </View>
              ) : null}

              {isFactCard && moduleKey && !keyboardOpen ? (
                <ReviewFactSummaryPane
                  moduleKey={moduleKey}
                  scope={scope}
                  facts={periodFacts}
                  handwritten={handwrittenRoad}
                  periodYmd={periodYmd}
                  onCopySummary={
                    summaryClipboardText
                      ? () => {
                          void Clipboard.setStringAsync(summaryClipboardText).then(() => {
                            toast.success('已复制汇总');
                          });
                        }
                      : undefined
                  }
                />
              ) : null}

              {isMyReview && !keyboardOpen ? (
                <ReviewMyReviewDetailPane
                  scope={scope}
                  facts={periodFacts}
                  fields={fields}
                  template={template}
                  hideHero={scope === 'weekly'}
                  hideCrossAi
                />
              ) : null}

              {!isFactCard && dimension ? (
                <View ref={editorAnchorRef} collapsable={false} style={styles.fieldList}>
                  {isMyReview ? (
                    <View style={styles.myReviewSectionHead}>
                      <Text
                        style={[styles.myReviewSectionTitle, { color: fold.ink, fontFamily: foldFonts.serif }]}
                        maxFontSizeMultiplier={1.3}>
                        {scope === 'weekly'
                          ? '本周整体结论'
                          : scope === 'monthly'
                            ? '月度总结与下月计划'
                            : '我的今日复盘'}
                      </Text>
                      <Text style={[styles.myReviewSectionHint, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
                        先答引导题，再写其他想留下的内容
                      </Text>
                    </View>
                  ) : null}
                  {dimension.columns.map((col, index) => {
                    const colModel = fieldModels[col.id] ?? emptyReviewFieldModel();
                    const active = activeColumnId === col.id;
                    const editorState = editorStateByColumn[col.id] ?? DEFAULT_EDITOR_STATE;
                    return (
                      <View
                        key={col.id}
                        style={[
                          styles.fieldCard,
                          { backgroundColor: fold.card, borderColor: active ? fold.sage : fold.line },
                        ]}>
                        <View style={styles.fieldHead}>
                          <View style={[styles.fieldIndex, { backgroundColor: fold.paper2 }]}>
                            <Text style={[styles.fieldIndexText, { color: fold.muted }]}>
                              {String(index + 1).padStart(2, '0')}
                            </Text>
                          </View>
                          <Text style={[styles.fieldTitle, { color: fold.ink2 }]} maxFontSizeMultiplier={1.3}>
                            {col.title}
                          </Text>
                          <View style={styles.fieldTools}>
                            {canEdit && factsTextByColumn[col.id] ? (
                              <FoldIconButton
                                icon="bolt"
                                size={26}
                                onPress={() => {
                                  setActiveColumnId(col.id);
                                  insertFactsIntoColumn(col.id);
                                }}
                                accessibilityLabel={insertFactsLabel}
                              />
                            ) : null}
                            {canEdit ? (
                              draftBusyColumnId === col.id ? (
                                <View style={styles.draftBusy}>
                                  <ActivityIndicator size="small" color={fold.pine} />
                                </View>
                              ) : (
                                <FoldIconButton
                                  icon="auto-awesome"
                                  size={26}
                                  onPress={() => {
                                    if (draftBusyColumnId != null) return;
                                    setActiveColumnId(col.id);
                                    void runAiDraftForColumn(col.id);
                                  }}
                                  accessibilityLabel="AI 起草本栏"
                                />
                              )
                            ) : null}
                            {canEdit ? (
                              <FoldIconButton
                                icon="mic"
                                size={26}
                                onPress={() => openVoiceDraft(col.id)}
                                accessibilityLabel="语音记一笔"
                              />
                            ) : null}
                            <FoldIconButton
                              icon="schedule"
                              size={26}
                              onPress={() => {
                                setActiveColumnId(col.id);
                                void insertTimeIntoColumn(col.id);
                              }}
                              accessibilityLabel="插入时间"
                            />
                          </View>
                        </View>
                        <ReviewFieldEditor
                          model={colModel}
                          onChange={nextModel => commitFieldModel(col.id, nextModel)}
                          editorState={editorState}
                          onEditorStateChange={state => onEditorStateChange(col.id, state)}
                          controlledSelection={controlledSelectionByColumn[col.id]}
                          onClearControlledSelection={() => onClearControlledSelection(col.id)}
                          placeholder={col.placeholder || '写收获、卡点、下一步…'}
                          editable={canEdit}
                          textColor={fold.ink2}
                          placeholderColor={fold.faint}
                          caretColor={fold.pine}
                          backgroundColor="transparent"
                          containerStyle={styles.editor}
                          onFocus={scrollEditorIntoView}
                        />
                      </View>
                    );
                  })}
                </View>
              ) : null}

              {!isFactCard && dimension && isReviewActionFeedDimension(dimension.id) ? (
                <ReviewActionFeedStrip
                  dimensionId={dimension.id}
                  hint={
                    dimension.columns
                      .map(c => reviewContentToPlainDisplay(fields[c.id] ?? '').trim())
                      .find(Boolean) ?? ''
                  }
                  bodyText={dimension.columns
                    .map(c => reviewContentToPlainDisplay(fields[c.id] ?? '').trim())
                    .filter(Boolean)
                    .join('\n\n')}
                  scope={scope}
                  periodLabel={periodLabel || periodYmd}
                  openItems={actionFeedOpenItems}
                />
              ) : null}

              {isFactCard && moduleKey === 'health' && yesterdayRows.length > 0 && !keyboardOpen ? (
                <View style={[styles.yesterdayCard, { backgroundColor: fold.card, borderColor: fold.line }]}>
                  <View style={styles.yesterdayHead}>
                    <Text style={[styles.fieldTitle, { color: fold.ink2 }]} maxFontSizeMultiplier={1.3}>
                      <Text style={{ color: fold.faint }}>↺ </Text>昨日对照
                    </Text>
                    <Text style={[styles.yesterdayHint, { color: fold.faint }]}>只读 · 昨日</Text>
                  </View>
                  <View style={styles.yesterdayGrid}>
                    {yesterdayRows.map(row => {
                      const delta = row.current - row.prev;
                      return (
                        <View key={row.label} style={[styles.yesterdayCell, { backgroundColor: fold.paper2 }]}>
                          <Text
                            style={[styles.yesterdayValue, { color: fold.pine, fontFamily: foldFonts.mono }]}
                            numberOfLines={1}>
                            {row.current}
                            {delta !== 0 ? (
                              <Text style={{ color: delta > 0 ? fold.amber : fold.sage }}>
                                {' '}
                                {delta > 0 ? '+' : ''}
                                {delta}
                              </Text>
                            ) : null}
                          </Text>
                          <Text style={[styles.yesterdayLabel, { color: fold.muted }]}>{row.label}</Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {isFactCard && moduleKey && factComposeColumnId ? (
                <View ref={editorAnchorRef} collapsable={false}>
                  <ReviewBuiltinReflectionAddon
                    moduleKey={moduleKey as ReviewFactBuiltinKey}
                    scope={scope}
                    observation={builtinObservation.observation}
                    tips={builtinObservation.tips}
                    observationBusy={builtinObservation.busy}
                    observationSource={builtinObservation.source}
                    onRefreshObservation={builtinObservation.refresh}
                    canEdit={canEdit}
                    saving={saving}
                    savedFlash={savedFlash}
                    fieldModel={fieldModels[factComposeColumnId] ?? emptyReviewFieldModel()}
                    editorState={editorStateByColumn[factComposeColumnId] ?? DEFAULT_EDITOR_STATE}
                    controlledSelection={controlledSelectionByColumn[factComposeColumnId]}
                    draftBusy={draftBusyColumnId === factComposeColumnId}
                    onChange={nextModel => commitFieldModel(factComposeColumnId, nextModel)}
                    onEditorStateChange={state => onEditorStateChange(factComposeColumnId, state)}
                    onClearControlledSelection={() => onClearControlledSelection(factComposeColumnId)}
                    onUseAsDraft={useObservationAsDraft}
                    onSave={() => void persist({ force: true })}
                    onToolbar={onFactComposeToolbar}
                    onEditorFocus={scrollEditorIntoView}
                    compact={keyboardOpen}
                  />
                </View>
              ) : null}

              {!isFactCard && !keyboardOpen ? (
                <View style={styles.hintRow}>
                  <MaterialIcons name="image" size={10} color={fold.faint} />
                  <Text style={[styles.hintText, { color: fold.faint }]}>
                    图片块可点击右上角删除 · 每栏撤销 50 步
                  </Text>
                </View>
              ) : null}

              {isMyReview && !keyboardOpen ? (
                <View style={styles.aiPanelWrap}>
                  <ReviewMyReviewCrossAiPanel
                    filledNotes={countMyReviewFilledFactNotes({ scope, fields, template })}
                  />
                </View>
              ) : null}

              {!isFactCard && !isMyReview && !keyboardOpen ? (
                <View style={styles.aiPanelWrap}>
                  <ReviewAiAnalysisPanel
                    text={meta.ai_analysis}
                    busy={aiBusy}
                    canRun={canEdit}
                    onAnalyze={() => void runAi()}
                    disabledReason={
                      !canEdit
                        ? scope === 'monthly'
                          ? '仅每月最后三天及次月前三天可生成分析'
                          : '当前周期不可生成分析'
                        : undefined
                    }
                  />
                </View>
              ) : null}
            </ScrollView>

            {!isFactCard && !keyboardOpen ? (
              <View style={styles.toolbarArea}>
                <View
                  style={[
                    styles.toolbarWrap,
                    {
                      backgroundColor: fold.pineButton,
                      shadowColor: isDark ? '#000000' : '#32362B',
                      paddingBottom: Math.max(insets.bottom, Spacing.lg),
                    },
                  ]}>
                  <View style={styles.toolbarRow}>
                    <ToolButton
                      label="字号"
                      icon="format-size"
                      color={fold.onPineButton}
                      onPress={() => void applyToolbarAction('font')}
                      disabled={!canEdit || !activeColumn || !activeTextModel}
                      highlight
                    />
                    <ToolButton
                      label="待办"
                      icon="check-box-outline-blank"
                      color={fold.onPineButton}
                      onPress={() => void applyToolbarAction('todo')}
                      disabled={!canEdit || !activeColumn || !activeTextModel}
                    />
                    <ToolButton
                      label="图片"
                      icon="image"
                      color={fold.onPineButton}
                      onPress={() => void applyToolbarAction('image')}
                      disabled={!canEdit || !activeColumn}
                    />
                    <ToolButton
                      label="时间"
                      icon="schedule"
                      color={fold.onPineButton}
                      onPress={() => void applyToolbarAction('time')}
                      disabled={!canEdit || !activeColumn || !activeTextModel}
                    />
                    <View style={[styles.toolbarSep, { backgroundColor: 'rgba(255,255,255,0.15)' }]} />
                    <ToolButton
                      label="撤销"
                      icon="undo"
                      color={fold.onPineButton}
                      onPress={() => void applyToolbarAction('undo')}
                      disabled={!canEdit || !activeColumn}
                    />
                    <ToolButton
                      label="重做"
                      icon="redo"
                      color={fold.onPineButton}
                      onPress={() => void applyToolbarAction('redo')}
                      disabled={!canEdit || !activeColumn}
                    />
                  </View>
                  <View style={styles.saveBar}>
                    <View
                      style={[
                        styles.saveDot,
                        {
                          backgroundColor: saving
                            ? fold.amber
                            : savedFlash
                              ? fold.sage
                              : 'rgba(255,255,255,0.35)',
                        },
                      ]}
                    />
                    <Text style={[styles.saveText, { color: 'rgba(246,241,230,0.72)' }]}>
                      {saving ? '保存中…' : savedFlash ? '已自动保存 · 刚刚' : '自动保存已开启'}
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}
          </View>
        </KeyboardAvoidingView>
      )}

      <ReviewRewriteSheet
        visible={rewriteOpen}
        loading={rewriteBusy}
        error={rewriteError}
        mode={rewriteMode}
        draft={rewriteDraft}
        onClose={closeRewrite}
        onPickMode={setRewriteMode}
        onGenerate={() => void runRewrite()}
        onAccept={acceptRewrite}
      />

      <ReviewVoiceDraftSheet
        visible={voiceOpen}
        loading={voiceBusy}
        error={voiceError}
        value={voiceText}
        onChangeText={setVoiceText}
        onClose={closeVoice}
        onSubmit={() => void runVoiceDraft()}
      />
    </SafeAreaView>
  );
}

function ToolButton({
  label,
  icon,
  color,
  onPress,
  disabled,
  highlight,
}: {
  label: string;
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  color: string;
  onPress: () => void;
  disabled: boolean;
  highlight?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.toolBtn,
        highlight ? styles.toolBtnActive : null,
        { opacity: disabled ? 0.35 : pressed ? 0.7 : 1 },
      ]}>
      <MaterialIcons name={icon} size={17} color={color} />
      <Text style={[styles.toolBtnText, { color }]}>{label}</Text>
    </Pressable>
  );
}
