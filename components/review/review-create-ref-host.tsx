/**
 * 新建页旁挂复盘参考：优先读路由 params.reviewRef，再回落 bridge。
 * 顶栏用透明 Modal 挂载，避免被页面裁切；并自动弹出正文弹层。
 */
import { FoldBottomSheet } from '@/components/ui/fold-bottom-sheet';
import { useFoldTheme } from '@/hooks/use-fold-theme';
import {
  consumePendingReviewCreateRef,
  releaseReviewCreateRef,
} from '@/hooks/bridges/review-create-ref-bridge';
import { MaterialIcons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

function firstParam(raw: string | string[] | undefined): string {
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw) && typeof raw[0] === 'string') return raw[0];
  return '';
}

export function ReviewCreateRefHost() {
  const { palette } = useFoldTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    reviewRef?: string | string[];
    reviewRefTitle?: string | string[];
    reviewRefSub?: string | string[];
  }>();

  const paramText = useMemo(() => firstParam(params.reviewRef).trim(), [params.reviewRef]);
  const paramTitle = useMemo(
    () => firstParam(params.reviewRefTitle).trim() || '复盘参考',
    [params.reviewRefTitle],
  );
  const paramSub = useMemo(() => firstParam(params.reviewRefSub).trim(), [params.reviewRefSub]);

  const [bridgeText, setBridgeText] = useState('');
  const [bridgeTitle, setBridgeTitle] = useState('复盘参考');
  const [bridgeSub, setBridgeSub] = useState('');
  const [open, setOpen] = useState(false);
  const [autoOpened, setAutoOpened] = useState(false);

  useEffect(() => {
    if (paramText) return;
    const next = consumePendingReviewCreateRef();
    if (next?.text.trim()) {
      setBridgeText(next.text.trim());
      setBridgeTitle(next.title?.trim() || '复盘参考');
      setBridgeSub(next.subtitle?.trim() || '');
    }
    return () => releaseReviewCreateRef();
  }, [paramText]);

  const text = paramText || bridgeText;
  const title = paramText ? paramTitle : bridgeTitle;
  const subtitle = (paramText ? paramSub : bridgeSub) || '对照写下，不会自动写入';

  useEffect(() => {
    if (!text || autoOpened) return;
    setOpen(true);
    setAutoOpened(true);
  }, [autoOpened, text]);

  if (!text) return null;

  const bannerTop = Math.max(insets.top, 8) + 52;

  return (
    <>
      <Modal visible={!open} transparent animationType="none" statusBarTranslucent>
        <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          <Pressable
            onPress={() => setOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="打开复盘参考"
            style={({ pressed }) => [
              styles.banner,
              {
                top: bannerTop,
                backgroundColor: palette.pine,
                opacity: pressed ? 0.9 : 1,
              },
            ]}>
            <MaterialIcons name="menu-book" size={16} color="#fff" />
            <Text style={styles.bannerText} numberOfLines={1}>
              复盘参考 · 点此对照
            </Text>
            <MaterialIcons name="expand-less" size={18} color="#fff" />
          </Pressable>
        </View>
      </Modal>

      <FoldBottomSheet
        visible={open}
        onClose={() => setOpen(false)}
        accessibilityLabel="关闭复盘参考"
        maxHeightRatio={0.72}>
        <View style={styles.sheetHead}>
          <View style={styles.sheetHeadText}>
            <Text style={[styles.sheetTitle, { color: palette.ink }]} maxFontSizeMultiplier={1.3}>
              {title}
            </Text>
            <Text style={[styles.sheetSub, { color: palette.muted }]} maxFontSizeMultiplier={1.3}>
              {subtitle}
            </Text>
          </View>
          <Pressable
            onPress={() => setOpen(false)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="关闭">
            <MaterialIcons name="close" size={22} color={palette.faint} />
          </Pressable>
        </View>
        <ScrollView style={styles.sheetScroll} showsVerticalScrollIndicator={false}>
          <Text style={[styles.body, { color: palette.inkSoft }]} maxFontSizeMultiplier={1.35}>
            {text}
          </Text>
        </ScrollView>
      </FoldBottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    elevation: 12,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  bannerText: {
    flex: 1,
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 4,
    paddingTop: 4,
    paddingBottom: 8,
  },
  sheetHeadText: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  sheetSub: {
    fontSize: 12,
    lineHeight: 17,
  },
  sheetScroll: {
    maxHeight: 420,
    paddingHorizontal: 4,
    paddingBottom: 12,
  },
  body: {
    fontSize: 14,
    lineHeight: 22,
  },
});
