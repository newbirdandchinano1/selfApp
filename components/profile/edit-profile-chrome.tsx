/** 编辑资料 · 顶部导航栏与 Tab 栏（纯展示，全部由 Screen 传入数据与回调）。 */
import { Pressable, Text, View } from 'react-native';
import { Animated } from 'react-native';
import { AppIcon } from '@/components/ui';
import { useFoldTheme } from '@/hooks/use-fold-theme';

import { TABS, editProfileStyles } from './edit-profile-ui';

type EditProfileChromeProps = {
  activeTab: string;
  activeSub: string;
  isDirty: boolean;
  onBackPress: () => void;
  onSavePress: () => void;
  onTabPress: (key: 'basic' | 'persona' | 'body') => void;
  saving: boolean;
  loading: boolean;
  tabIndicator: Animated.AnimatedInterpolation;
  indicatorWidth: number;
  indicatorX: Animated.AnimatedInterpolation;
  tabBarWidth: number;
  onTabsLayout: (w: number) => void;
  dirtyBarOpacity: Animated.AnimatedValue;
  dirtyBarY: Animated.AnimatedValue;
  isDirtyBarVisible: boolean;
  topInset: number;
};

export function EditProfileChrome({
  activeTab,
  activeSub,
  isDirty,
  onBackPress,
  onSavePress,
  onTabPress,
  saving,
  loading,
  tabIndicator,
  indicatorWidth,
  indicatorX,
  tabBarWidth,
  onTabsLayout,
  dirtyBarOpacity,
  dirtyBarY,
  isDirtyBarVisible,
  topInset,
}: EditProfileChromeProps) {
  const { fold } = useFoldTheme();
  const styles = editProfileStyles(fold);

  return (
    <>
      <View style={[styles.appBar, { paddingTop: topInset, borderBottomColor: fold.line }]}>
        <Pressable
          onPress={onBackPress}
          accessibilityRole="button"
          accessibilityLabel="返回"
          hitSlop={10}
          style={({ pressed }) => [
            styles.iconBtn,
            { borderColor: fold.line, backgroundColor: fold.card },
            pressed && { opacity: 0.88 },
          ]}>
          <AppIcon name="arrow-back" size={20} color={fold.ink} />
        </Pressable>
        <View style={styles.appBarTitleWrap}>
          <Text style={[styles.appTitle, { color: fold.ink }]}>编辑资料</Text>
          <Text style={[styles.appSub, { color: fold.muted }]} numberOfLines={1}>
            {activeSub}
          </Text>
        </View>
        <Pressable
          onPress={onSavePress}
          disabled={saving || loading || !isDirty}
          accessibilityRole="button"
          accessibilityLabel="保存"
          style={({ pressed }) => [
            styles.pillBtn,
            {
              backgroundColor: isDirty ? fold.pineButton : fold.paper2,
              borderColor: isDirty ? fold.pineButton : fold.line,
            },
            pressed && isDirty && { opacity: 0.9 },
            (!isDirty || saving || loading) && { opacity: 0.55 },
          ]}>
          <Text style={[styles.pillBtnLabel, { color: isDirty ? fold.onPineButton : fold.muted }]}>
            {saving ? '保存中' : '保存'}
          </Text>
        </Pressable>
      </View>

      <View
        style={[styles.ftabs, { marginHorizontal: 15, backgroundColor: fold.paper2 ?? fold.line }]}
        onLayout={(e) => onTabsLayout(e.nativeEvent.layout.width)}>
        {indicatorWidth > 0 ? (
          <Animated.View
            style={[
              styles.ftabInd,
              { width: indicatorWidth, backgroundColor: fold.card, transform: [{ translateX: indicatorX }] },
            ]}
          />
        ) : null}
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => onTabPress(tab.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={styles.ftabItem}>
              <Text
                style={[
                  styles.ftabLabel,
                  { color: active ? fold.pine : '#8B948D', fontWeight: active ? '800' : '700' },
                ]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.dirtyBar,
          {
            backgroundColor: '#FBEEDC',
            borderColor: '#E7CFA6',
            opacity: dirtyBarOpacity,
            transform: [{ translateY: dirtyBarY }],
            marginHorizontal: 15,
            marginBottom: isDirtyBarVisible ? 8 : 0,
            height: isDirtyBarVisible ? 28 : 0,
          },
        ]}>
        <View style={[styles.dirtyDot, { backgroundColor: fold.amber }]} />
        <Text style={styles.dirtyText}>有未保存的修改</Text>
      </Animated.View>
    </>
  );
}
