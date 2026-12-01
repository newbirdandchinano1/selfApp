import {
  FOLD_MOTION_EASE,
  FOLD_MOTION_SPRING,
  FoldPopIn,
  FoldRiseIn,
  useFoldMotionGate,
} from '@/hooks/fold-motion';
import {
  financeFoldFonts,
  type FinanceFoldPalette,
} from '@/constants/finance-fold-theme';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Pressable,
  Switch,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { FinanceFoldSheetHead } from './chrome';
import {
  isDarkPreview,
  SCAN_Y_BOTTOM,
  SCAN_Y_TOP,
  softField,
  softSage,
  softTrack,
} from './helpers';
import { styles } from './styles';
import type { FinanceAlbumMultiItem, FinanceAlbumScanResult } from './types';

export function FinanceFoldAlbumScanPanel({
  ff,
  fonts = financeFoldFonts,
  imageUri,
  scanning,
  result,
  error,
  includeInBudget,
  onToggleBudget,
  onConfirm,
  onCorrect,
  onClose,
  confirming,
  onSplitMulti,
  splitLoading,
  multiItems,
  onConfirmMultiItem,
  onConfirmAllMulti,
}: {
  ff: FinanceFoldPalette;
  fonts?: typeof financeFoldFonts;
  imageUri: string | null;
  scanning: boolean;
  result: FinanceAlbumScanResult | null;
  error: string | null;
  includeInBudget: boolean;
  onToggleBudget: () => void;
  onConfirm: () => void;
  onCorrect: () => void;
  onClose: () => void;
  confirming: boolean;
  /** 单笔结果上「拆成多笔」 */
  onSplitMulti?: () => void;
  splitLoading?: boolean;
  multiItems?: FinanceAlbumMultiItem[] | null;
  onConfirmMultiItem?: (id: string) => void;
  onConfirmAllMulti?: () => void;
}) {
  const { animate, motionReduced } = useFoldMotionGate();
  const scanAnim = React.useRef(new Animated.Value(0)).current;
  const confidencePulse = React.useRef(new Animated.Value(0.55)).current;
  const scanGradId = React.useId().replace(/[^a-zA-Z0-9]/g, '');

  React.useEffect(() => {
    if (!scanning || motionReduced) {
      scanAnim.stopAnimation();
      scanAnim.setValue(0);
      return;
    }
    scanAnim.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanAnim, {
          toValue: 1,
          duration: 1050,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(scanAnim, {
          toValue: 0,
          duration: 1050,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [motionReduced, scanAnim, scanning]);

  React.useEffect(() => {
    if (!result || motionReduced) {
      confidencePulse.setValue(1);
      return;
    }
    confidencePulse.setValue(0.45);
    const anim = Animated.sequence([
      Animated.timing(confidencePulse, {
        toValue: 1.08,
        duration: 320,
        easing: FOLD_MOTION_SPRING,
        useNativeDriver: true,
      }),
      Animated.timing(confidencePulse, {
        toValue: 1,
        duration: 220,
        easing: FOLD_MOTION_EASE,
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [confidencePulse, motionReduced, result]);

  const scanY = scanAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [SCAN_Y_TOP, SCAN_Y_BOTTOM],
  });
  const scanLineOpacity = scanAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.45, 1, 0.45],
  });

  return (
    <View style={styles.albumPanel}>
      <FinanceFoldSheetHead
        ff={ff}
        fonts={fonts}
        title={scanning ? '正在读这张支付截图' : result ? '识图结果' : '相册识图'}
        subtitle={
          scanning
            ? '识别与匹配在本机完成，图片不会上传。'
            : result
              ? '核对后确认入账，也可修正字段。'
              : '从截图里找回一笔生活'
        }
        onClose={onClose}
        trailing={
          scanning ? (
            <View style={[styles.localTag, { backgroundColor: softSage(ff) }]}>
              <Text style={[styles.localTagText, { color: ff.pine }]}>本地 AI</Text>
            </View>
          ) : undefined
        }
      />

      <View
        style={[
          styles.scanPreview,
          {
            backgroundColor: isDarkPreview(ff),
            borderColor: ff.line2,
          },
        ]}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.scanImage} resizeMode="cover" />
        ) : (
          <View style={styles.scanPlaceholderWrap}>
            <View style={[styles.scanSheetCard, { backgroundColor: ff.card, borderColor: ff.line2 }]}>
              <Text style={[styles.payFrom, { color: ff.faint }]}>微信支付 · 付款成功</Text>
              <Text style={[styles.payAmt, { color: ff.ink, fontFamily: fonts.mono }]}>¥—.——</Text>
              <Text style={[styles.payTo, { color: ff.ink2 }]}>等待选择截图</Text>
            </View>
          </View>
        )}
        {result ? (
          <Animated.View
            style={[
              styles.confidence,
              {
                backgroundColor: 'rgba(29,64,52,0.85)',
                opacity: confidencePulse,
                transform: [{ scale: confidencePulse }],
              },
            ]}>
            <MaterialIcons name="auto-awesome" size={10} color={ff.amber} />
            <Text style={[styles.confidenceText, { fontFamily: fonts.mono }]}>
              {result.confidenceLabel ?? '置信度 高'}
            </Text>
          </Animated.View>
        ) : null}
        {scanning ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.scanLine,
              {
                opacity: scanLineOpacity,
                transform: [{ translateY: scanY }],
              },
            ]}>
            {/* 仅细线：左右透明渐变，无色块辉光底 */}
            <Svg width="100%" height={2} style={styles.scanLineSvg}>
              <Defs>
                <LinearGradient id={`scanLine${scanGradId}`} x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor={ff.amber} stopOpacity="0" />
                  <Stop offset="0.22" stopColor={ff.amber} stopOpacity="0.55" />
                  <Stop offset="0.5" stopColor={ff.amber} stopOpacity="1" />
                  <Stop offset="0.78" stopColor={ff.amber} stopOpacity="0.55" />
                  <Stop offset="1" stopColor={ff.amber} stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="2" fill={`url(#scanLine${scanGradId})`} />
            </Svg>
            <View style={[styles.scanBadge, { backgroundColor: ff.amber2 }]}>
              <Text style={[styles.scanBadgeText, { color: ff.amberInk, fontFamily: fonts.mono }]}>
                SCANNING
              </Text>
            </View>
          </Animated.View>
        ) : null}
      </View>

      {error ? (
        <View style={[styles.errorBox, { backgroundColor: ff.clay2, borderColor: ff.clay }]}>
          <Text style={[styles.errorText, { color: ff.clayInk }]}>{error}</Text>
        </View>
      ) : null}

      {result ? (
        <FoldRiseIn animate={animate} index={0} fromY={10}>
          <View style={[styles.recognized, { backgroundColor: softSage(ff), borderColor: '#DCE7DE' }]}>
            <View style={styles.recognizedHead}>
              <MaterialIcons name="check-circle" size={16} color={ff.pine} />
              <Text style={[styles.recognizedTitle, { color: ff.pine }]}>
                已识别 1 笔{result.transaction_type === 'income' ? '收入' : '支出'}
              </Text>
              <View style={[styles.localTag, { backgroundColor: softSage(ff), marginLeft: 'auto' }]}>
                <Text style={[styles.localTagText, { color: ff.pine }]}>高置信</Text>
              </View>
            </View>
            <View style={styles.rgrid}>
              {[
                { k: '商户 / 标题', v: result.name },
                { k: '分类', v: result.categoryLabel },
                { k: '账户', v: result.accountName },
              ].map((cell, i) => (
                <FoldPopIn key={cell.k} animate={animate} index={i} staggerMs={50} delayMs={80}>
                  <View style={[styles.rg, { backgroundColor: 'rgba(255,252,245,0.55)' }]}>
                    <Text style={[styles.rgLabel, { color: ff.faint }]}>{cell.k}</Text>
                    <Text style={[styles.rgValue, { color: ff.ink2 }]} numberOfLines={1}>
                      {cell.v}
                    </Text>
                  </View>
                </FoldPopIn>
              ))}
            </View>
          </View>
        </FoldRiseIn>
      ) : null}

      {result ? (
        <>
          <View style={[styles.formRow, { borderBottomColor: ff.line }]}>
            <Text style={[styles.formLabel, { color: ff.muted }]}>计入本月预算</Text>
            <Switch
              value={includeInBudget}
              onValueChange={onToggleBudget}
              trackColor={{ false: ff.line2, true: ff.pine }}
              thumbColor={ff.card}
            />
          </View>
          <View style={styles.fieldGrid}>
            <View style={[styles.field, { backgroundColor: softField(ff), borderColor: ff.line }]}>
              <Text style={[styles.fieldLabel, { color: ff.faint }]}>发生时间</Text>
              <Text style={[styles.fieldValue, { color: ff.ink2 }]}>{result.happenedLabel}</Text>
            </View>
            <View style={[styles.field, { backgroundColor: softField(ff), borderColor: ff.line }]}>
              <Text style={[styles.fieldLabel, { color: ff.faint }]}>自动去重</Text>
              <Text style={[styles.fieldValue, { color: ff.ink2 }]}>
                {result.dedupeLabel ?? '未发现重复'}
              </Text>
            </View>
          </View>
          <View style={styles.ctaRow}>
            <Pressable
              onPress={onCorrect}
              style={({ pressed }) => [
                styles.correctBtn,
                {
                  backgroundColor: softTrack(ff),
                  borderColor: ff.line,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <Text style={[styles.correctBtnText, { color: ff.pine }]}>修正字段</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              disabled={confirming}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: ff.pine, flex: 1, opacity: pressed ? 0.9 : 1 },
              ]}>
              {confirming ? (
                <ActivityIndicator color={ff.onPine} />
              ) : (
                <Text style={[styles.primaryBtnText, { color: ff.onPine }]}>确认入账</Text>
              )}
            </Pressable>
          </View>
          {onSplitMulti ? (
            <Pressable
              onPress={onSplitMulti}
              disabled={splitLoading || confirming}
              style={({ pressed }) => [
                styles.splitMultiBtn,
                {
                  borderColor: ff.line,
                  backgroundColor: softTrack(ff),
                  opacity: splitLoading || confirming ? 0.6 : pressed ? 0.88 : 1,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="拆成多笔账单">
              {splitLoading ? (
                <ActivityIndicator color={ff.pine} size="small" />
              ) : (
                <MaterialIcons name="call-split" size={14} color={ff.pine} />
              )}
              <Text style={[styles.splitMultiText, { color: ff.pine }]}>
                {splitLoading ? '拆分中…' : '拆成多笔'}
              </Text>
            </Pressable>
          ) : null}
          <Text style={[styles.tip, { color: ff.faint }]}>支持连续识别多张截图 · 可一次入账多笔</Text>
        </>
      ) : null}

      {multiItems && multiItems.length > 0 ? (
        <View style={styles.multiList}>
          <Text style={[styles.multiTitle, { color: ff.ink }]}>
            识别到 {multiItems.length} 笔 · 逐条确认
          </Text>
          {multiItems.map((item) => (
            <View
              key={item.id}
              style={[
                styles.multiRow,
                {
                  borderColor: ff.line,
                  backgroundColor: softField(ff),
                  opacity: item.confirmed ? 0.55 : 1,
                },
              ]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.multiName, { color: ff.ink }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={[styles.multiMeta, { color: ff.muted }]} numberOfLines={1}>
                  {item.transaction_type === 'income' ? '收入' : '支出'} · ¥
                  {item.amount.toFixed(2)} · {item.categoryLabel} · {item.accountName}
                </Text>
              </View>
              {item.confirmed ? (
                <Text style={[styles.multiDone, { color: ff.pine }]}>已入账</Text>
              ) : (
                <Pressable
                  onPress={() => onConfirmMultiItem?.(item.id)}
                  disabled={confirming}
                  style={({ pressed }) => [
                    styles.multiConfirmBtn,
                    { backgroundColor: ff.pine, opacity: pressed ? 0.88 : 1 },
                  ]}>
                  <Text style={[styles.multiConfirmText, { color: ff.onPine }]}>确认</Text>
                </Pressable>
              )}
            </View>
          ))}
          {onConfirmAllMulti && multiItems.some((i) => !i.confirmed) ? (
            <Pressable
              onPress={onConfirmAllMulti}
              disabled={confirming}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: ff.pine, marginTop: 4, opacity: pressed ? 0.9 : 1 },
              ]}>
              {confirming ? (
                <ActivityIndicator color={ff.onPine} />
              ) : (
                <Text style={[styles.primaryBtnText, { color: ff.onPine }]}>全部确认入账</Text>
              )}
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {scanning ? (
        <Text style={[styles.tip, { color: ff.muted, marginTop: 12 }]}>正在识别金额、商户与账户…</Text>
      ) : null}
    </View>
  );
}
