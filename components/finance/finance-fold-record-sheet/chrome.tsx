import {
  FOLD_MOTION_EASE,
  FOLD_MOTION_SPRING,
  useFoldMotionGate,
} from '@/hooks/fold-motion';
import {
  FINANCE_FOLD_DARK,
  FINANCE_FOLD_LIGHT,
  financeFoldFonts,
  type FinanceFoldPalette,
} from '@/constants/finance-fold-theme';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { isSoftPaper, softTrack, TAB_LABELS } from './helpers';
import { styles } from './styles';
import type { FinanceFoldSheetTab } from './types';

/** 弹层实色底：不用 weather 氛围下的玻璃 paper2/card，避免记一笔等 Modal 透出底层 */
const SHEET_SURFACE_DARK = FINANCE_FOLD_DARK.paper2;
const SHEET_SURFACE_LIGHT = FINANCE_FOLD_LIGHT.card;

/** 遮罩淡入 280ms + 弹层弹簧上滑 380ms */
export function FinanceFoldSheetChrome({
  ff,
  isDark,
  paddingBottom,
  maxHeight,
  marginBottom,
  onClose,
  children,
  style,
}: {
  ff: FinanceFoldPalette;
  isDark: boolean;
  paddingBottom: number;
  maxHeight: number;
  marginBottom: number;
  onClose: () => void;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { animate } = useFoldMotionGate();
  const scrim = React.useRef(new Animated.Value(animate ? 0 : 1)).current;
  const sheetY = React.useRef(new Animated.Value(animate ? 1 : 0)).current;

  React.useEffect(() => {
    if (!animate) {
      scrim.setValue(1);
      sheetY.setValue(0);
      return;
    }
    scrim.setValue(0);
    sheetY.setValue(1);
    const anim = Animated.parallel([
      Animated.timing(scrim, {
        toValue: 1,
        duration: 280,
        easing: FOLD_MOTION_EASE,
        useNativeDriver: true,
      }),
      Animated.timing(sheetY, {
        toValue: 0,
        duration: 380,
        easing: FOLD_MOTION_SPRING,
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [animate, scrim, sheetY]);

  const translateY = sheetY.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 420],
  });

  return (
    <View style={styles.overlay}>
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: isDark ? 'rgba(12,22,18,0.55)' : 'rgba(23,34,28,0.38)',
            opacity: scrim,
          },
        ]}
      />
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="关闭" />
      <Animated.View
        style={[
          styles.sheet,
          {
            backgroundColor: isDark ? SHEET_SURFACE_DARK : SHEET_SURFACE_LIGHT,
            borderTopColor: ff.line,
            paddingBottom,
            maxHeight,
            marginBottom,
            transform: [{ translateY }],
            shadowColor: ff.shadow,
          },
          style,
        ]}>
        <View
          pointerEvents="none"
          style={[
            styles.sheetWash,
            {
              backgroundColor: isDark
                ? 'rgba(244,228,200,0.04)'
                : 'rgba(244,228,200,0.17)',
            },
          ]}
        />
        <View style={[styles.handle, { backgroundColor: ff.line2 }]} />
        {children}
      </Animated.View>
    </View>
  );
}

export function FinanceFoldSheetHead({
  ff,
  fonts = financeFoldFonts,
  title,
  subtitle,
  onClose,
  trailing,
}: {
  ff: FinanceFoldPalette;
  fonts?: typeof financeFoldFonts;
  title: string;
  subtitle: string;
  onClose: () => void;
  trailing?: React.ReactNode;
}) {
  return (
    <View style={styles.head}>
      <View style={styles.headCopy}>
        <Text style={[styles.headTitle, { color: ff.pine, fontFamily: fonts.serif }]}>{title}</Text>
        <Text style={[styles.headSub, { color: ff.muted }]}>{subtitle}</Text>
      </View>
      {trailing ?? (
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="关闭"
          style={({ pressed }) => [
            styles.closeBtn,
            { backgroundColor: isSoftPaper(ff), opacity: pressed ? 0.8 : 1 },
          ]}>
          <MaterialIcons name="close" size={18} color={ff.muted} />
        </Pressable>
      )}
    </View>
  );
}

export function FinanceFoldSegment({
  ff,
  active,
  onChange,
  transferLabel = '转账',
}: {
  ff: FinanceFoldPalette;
  active: FinanceFoldSheetTab;
  onChange: (tab: FinanceFoldSheetTab) => void;
  transferLabel?: string;
}) {
  return (
    <View style={[styles.segment, { backgroundColor: softTrack(ff), borderColor: ff.line }]}>
      {TAB_LABELS.map((tab) => {
        const on = active === tab.key;
        const label = tab.key === 'transfer' ? transferLabel : tab.label;
        return (
          <Pressable
            key={tab.key}
            onPress={() => onChange(tab.key)}
            style={({ pressed }) => [
              styles.segmentBtn,
              on && {
                backgroundColor: ff.card,
                shadowColor: ff.shadow,
                shadowOpacity: 0.08,
                shadowRadius: 6,
                shadowOffset: { width: 0, height: 2 },
                elevation: 2,
              },
              pressed && { opacity: 0.88 },
            ]}>
            <Text
              style={[styles.segmentText, { color: on ? ff.pine : ff.muted, fontWeight: on ? '800' : '600' }]}
              numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
