import { RECENT_SEARCHES, type WardrobeItem } from '@/components/wardrobe/data';
import {
  WardrobeGarment,
  wardrobeItemPhotoSurface,
} from '@/components/wardrobe/garments';
import { IconClose, IconSearch } from '@/components/wardrobe/icons';
import { useWardrobeStyles } from '@/components/wardrobe/overlays/styles';
import type { SearchOverlayProps } from '@/components/wardrobe/overlays/types';
import { FOLD_MOTION_EASE } from '@/hooks/fold-motion';
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type { SearchOverlayProps } from '@/components/wardrobe/overlays/types';

const COLOR_TAGS: [string, string][] = [
  ['燕麦白', '#E8E0D1'],
  ['雾蓝', '#C4D7DC'],
  ['橄榄绿', '#C8D2BE'],
  ['焦糖棕', '#DEC3A5'],
  ['炭灰', '#C9C5BE'],
];

export const SearchOverlay = memo(function SearchOverlay({
  visible,
  items,
  onClose,
  onOpenItem,
}: SearchOverlayProps) {
  const { w, styles } = useWardrobeStyles();
  const [query, setQuery] = useState('');
  const [mounted, setMounted] = useState(false);
  const insets = useSafeAreaInsets();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-10)).current;

  // 先挂载节点，再开启动画，避免 native driver 在无视图时跑完导致透明度卡在 0
  useEffect(() => {
    if (visible) {
      setMounted(true);
      setQuery('');
    }
  }, [visible]);

  useEffect(() => {
    if (!mounted) return;
    if (visible) {
      opacity.setValue(0);
      translateY.setValue(-10);
      const anim = Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 320,
          easing: FOLD_MOTION_EASE,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 450,
          easing: FOLD_MOTION_EASE,
          useNativeDriver: true,
        }),
      ]);
      anim.start();
      return () => anim.stop();
    }
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: 260,
        easing: FOLD_MOTION_EASE,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: -10,
        duration: 320,
        easing: FOLD_MOTION_EASE,
        useNativeDriver: true,
      }),
    ]);
    anim.start(({ finished }) => {
      if (finished) setMounted(false);
    });
    return () => anim.stop();
  }, [mounted, opacity, translateY, visible]);

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return null;
    return items.filter((item) =>
      [item.name, item.category, item.brand, item.color, item.season, ...item.tags]
        .join(' ')
        .toLowerCase()
        .includes(term),
    );
  }, [items, query]);

  if (!mounted) return null;

  return (
    <Animated.View
      style={[
        styles.searchOverlay,
        {
          paddingTop: insets.top + 8,
          opacity,
          transform: [{ translateY }],
        },
      ]}
      pointerEvents={visible ? 'auto' : 'none'}>
      <View style={styles.searchTop}>
        <View style={styles.searchField}>
          <IconSearch size={16} color={w.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="搜索单品、颜色、品牌…"
            placeholderTextColor={w.muted2}
            style={styles.searchInput}
            autoFocus={visible}
            returnKeyType="search"
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <IconClose size={14} color={w.muted} />
            </Pressable>
          ) : null}
        </View>
        <Pressable onPress={onClose} hitSlop={8}>
          <Text style={styles.searchCancel}>取消</Text>
        </Pressable>
      </View>
      <ScrollView style={styles.searchBody} keyboardShouldPersistTaps="handled">
        {results == null ? (
          <>
            <Text style={styles.searchKicker}>RECENT · 最近搜索</Text>
            <View style={styles.searchTags}>
              {RECENT_SEARCHES.map((tag) => (
                <Pressable key={tag} style={styles.searchTag} onPress={() => setQuery(tag)}>
                  <Text style={styles.searchTagText}>{tag}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.searchKicker}>COLOR · 按色彩浏览</Text>
            <View style={styles.searchTags}>
              {COLOR_TAGS.map(([label, color]) => (
                <Pressable key={label} style={styles.searchTag} onPress={() => setQuery(label)}>
                  <View style={[styles.colorDot, { backgroundColor: color }]} />
                  <Text style={styles.searchTagText}>{label}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.searchKicker}>MOST WORN · 常穿单品</Text>
            <View style={styles.searchList}>
              {items
                .filter((i) => i.wear >= 8)
                .slice(0, 4)
                .map((item) => (
                  <SearchRow key={item.id} item={item} onPress={() => onOpenItem(item.id)} />
                ))}
            </View>
          </>
        ) : results.length === 0 ? (
          <View style={styles.searchEmpty}>
            <IconSearch size={28} color={w.muted2} />
            <Text style={styles.emptyTitle}>没有找到相关单品</Text>
            <Text style={styles.emptyHint}>试试「针织」「通勤」或「雾蓝」</Text>
          </View>
        ) : (
          <>
            <Text style={styles.searchKicker}>RESULT · {results.length} 件单品</Text>
            <View style={styles.searchList}>
              {results.map((item) => (
                <SearchRow key={item.id} item={item} onPress={() => onOpenItem(item.id)} />
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </Animated.View>
  );
});

function SearchRow({ item, onPress }: { item: WardrobeItem; onPress: () => void }) {
  const { w, styles } = useWardrobeStyles();
  return (
    <Pressable style={styles.searchRow} onPress={onPress}>
      <View
        style={[styles.srThumb, { backgroundColor: wardrobeItemPhotoSurface(item, w.card) }]}>
        <WardrobeGarment item={item} width={28} height={34} />
      </View>
      <View style={styles.srCopy}>
        <Text style={styles.searchRowTitle}>{item.name}</Text>
        <Text style={styles.searchRowNote}>
          {item.category} · {item.color} · {item.brand}
        </Text>
      </View>
      <Text style={styles.srPrice}>{item.price}</Text>
    </Pressable>
  );
}
