import { ProfilePointsPane } from '@/components/profile';
import { MotionPressable } from '@/components/ui/motion-pressable';
import { Motion } from '@/constants/design-tokens';
import { type FoldPalette, type FoldSemanticPalette } from '@/constants/review-fold-theme';
import {
  WEATHER_ATMOSPHERE_WEBP_IDS,
  WEATHER_ATMOSPHERE_WEBP_LABELS,
  type WeatherAtmosphereWebpPick,
} from '@/lib/weather-atmosphere-webp-assets';
import {
  DAY_BOUNDARY_PAGE_OPTIONS,
  DEFAULT_TASKS_DAY_BOUNDARY,
  formatTasksDayBoundaryLabel,
  type DayBoundaryPageId,
  type TasksDayBoundary,
} from '@/hooks/bridges/tasks-logical-day';
import type { ThemePreference } from '@/lib/theme-preference';
import type { SettingsSection } from '../settings-drawer-context';
import { MaterialIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import React from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { GestureDetector, ScrollView } from 'react-native-gesture-handler';

import { styles } from './styles';
import type { ScrollHandle } from './types';
import { GroupCard, IconWell, NavRow, SectionTitle } from './ui-parts';

export type GlobalSettingsPanelBodyProps = {
  scrollGesture: React.ComponentProps<typeof GestureDetector>['gesture'];
  scrollRef: React.MutableRefObject<ScrollHandle | null>;
  palette: FoldSemanticPalette;
  fold: FoldPalette;
  isDark: boolean;
  go: (href: string | { pathname: string; params?: Record<string, string> }) => void;
  incentive: {
    pointsBalance: number;
    redeemableCount: number;
    weekEarned: number;
    weekSpent: number;
    wishLine: string;
    animate: boolean;
  };
  onSectionLayout: (section: SettingsSection, y: number) => void;
  isNight: boolean;
  onNightModeSwitch: (enabled: boolean) => void;
  preference: ThemePreference;
  setThemeMode: (pref: ThemePreference) => void;
  weatherWebpBgEnabled: boolean;
  onWeatherWebpBgSwitch: (enabled: boolean) => void;
  weatherWebpPick: WeatherAtmosphereWebpPick;
  onWeatherWebpPick: (pick: WeatherAtmosphereWebpPick) => void;
  agentPetEnabled: boolean;
  onAgentPetEnabledSwitch: (enabled: boolean) => void;
  dayBoundary: TasksDayBoundary;
  draftBoundary: TasksDayBoundary;
  setDraftBoundary: React.Dispatch<React.SetStateAction<TasksDayBoundary>>;
  dayBoundaryPages: DayBoundaryPageId[];
  toggleDayBoundaryPage: (page: DayBoundaryPageId, enabled: boolean) => void;
  dayBoundaryPickerVisible: boolean;
  setDayBoundaryPickerVisible: (v: boolean) => void;
  saveDayBoundary: () => void;
};

export function GlobalSettingsPanelBody(p: GlobalSettingsPanelBodyProps) {
  const {
    scrollGesture,
    scrollRef,
    palette,
    fold,
    isDark,
    go,
    incentive,
    onSectionLayout,
    isNight,
    onNightModeSwitch,
    preference,
    setThemeMode,
    weatherWebpBgEnabled,
    onWeatherWebpBgSwitch,
    weatherWebpPick,
    onWeatherWebpPick,
    agentPetEnabled,
    onAgentPetEnabledSwitch,
    dayBoundary,
    draftBoundary,
    setDraftBoundary,
    dayBoundaryPages,
    toggleDayBoundaryPage,
    dayBoundaryPickerVisible,
    setDayBoundaryPickerVisible,
    saveDayBoundary,
  } = p;

  return (
    <>
      <GestureDetector gesture={scrollGesture as never}>
        <ScrollView
          ref={node => {
            scrollRef.current = node as ScrollHandle | null;
          }}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          <View>
            <SectionTitle title="个人管理" color={palette.inkSoft} />
            <View style={{ marginBottom: 10 }}>
              <ProfilePointsPane
                pointsBalance={incentive.pointsBalance}
                redeemableCount={incentive.redeemableCount}
                weekEarned={incentive.weekEarned}
                weekSpent={incentive.weekSpent}
                wishLine={incentive.wishLine}
                animate={incentive.animate}
                onOpenWishBoard={() => go('/wish-board')}
              />
            </View>
            <GroupCard palette={palette}>
              <NavRow
                icon="restaurant-menu"
                tone="amber"
                title="我的菜谱"
                onPress={() => go('/my-recipes')}
                palette={palette}
                showDivider
              />
              <NavRow
                icon="checkroom"
                tone="clay"
                title="我的衣柜"
                onPress={() => go('/my-wardrobe')}
                palette={palette}
                showDivider
              />
              <NavRow
                icon="inventory-2"
                tone="pine"
                title="收纳箱"
                onPress={() => go('/storage-box')}
                palette={palette}
                showDivider
              />
              <NavRow
                icon="description"
                tone="amber"
                title="备忘录"
                onPress={() => go('/memo-list')}
                palette={palette}
                showDivider
              />
              <NavRow
                icon="public"
                tone="pine"
                title="博客"
                onPress={() => go('/blog')}
                palette={palette}
              />
            </GroupCard>
          </View>

          <View>
            <SectionTitle title="系统管理" color={palette.inkSoft} />
            <GroupCard palette={palette}>
              <NavRow
                icon="notifications-none"
                tone="sage"
                title="通知管理"
                onPress={() => go({ pathname: '/messages', params: { tab: 'settings' } })}
                palette={palette}
                showDivider
              />
              <NavRow
                icon="place"
                tone="sage"
                title="天气位置"
                onPress={() => go('/weather-location')}
                palette={palette}
              />
            </GroupCard>
          </View>

          <View onLayout={ev => onSectionLayout('appearance', ev.nativeEvent.layout.y)}>
            <View
              style={[
                styles.blockCard,
                {
                  backgroundColor: palette.card,
                  borderColor: palette.lineStrong,
                  shadowColor: palette.shadow,
                },
              ]}>
              <View style={styles.switchRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={[styles.rowTitle, { color: palette.ink }]}>夜间模式</Text>
                </View>
                <Switch
                  value={isNight}
                  onValueChange={onNightModeSwitch}
                  trackColor={{ false: fold.line2, true: fold.pineButton }}
                  thumbColor="#ffffff"
                  ios_backgroundColor={fold.line2}
                />
              </View>
              <View style={styles.chips}>
                {(['light', 'dark', 'system'] as const).map(mode => {
                  const labels = { light: '浅色', dark: '深色', system: '跟随系统' };
                  const selected = preference === mode;
                  return (
                    <MotionPressable
                      key={mode}
                      onPress={() => setThemeMode(mode)}
                      pressScale={0.97}
                      pressOpacity={1}
                      style={[
                        styles.chip,
                        {
                          borderColor: selected ? palette.pine : palette.lineStrong,
                          backgroundColor: selected ? palette.sageSoft : fold.cardSoft,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.chipText,
                          { color: selected ? palette.pine : palette.inkSoft },
                        ]}>
                        {labels[mode]}
                      </Text>
                    </MotionPressable>
                  );
                })}
              </View>

              <View
                style={[
                  styles.switchRow,
                  {
                    marginTop: 14,
                    paddingTop: 14,
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: palette.line,
                  },
                ]}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={[styles.rowTitle, { color: palette.ink }]}>天气氛围背景</Text>
                </View>
                <Switch
                  value={weatherWebpBgEnabled}
                  onValueChange={onWeatherWebpBgSwitch}
                  trackColor={{ false: fold.line2, true: fold.pineButton }}
                  thumbColor="#ffffff"
                  ios_backgroundColor={fold.line2}
                />
              </View>

              {weatherWebpBgEnabled ? (
                <View style={styles.webpPickWrap}>
                  <View style={styles.webpPickChips}>
                    {(
                      [
                        { id: 'auto' as const, label: '跟随天气' },
                        ...WEATHER_ATMOSPHERE_WEBP_IDS.map(id => ({
                          id,
                          label: WEATHER_ATMOSPHERE_WEBP_LABELS[id],
                        })),
                      ] as const
                    ).map(opt => {
                      const selected = weatherWebpPick === opt.id;
                      return (
                        <MotionPressable
                          key={opt.id}
                          onPress={() => onWeatherWebpPick(opt.id)}
                          pressScale={0.97}
                          pressOpacity={1}
                          style={[
                            styles.webpPickChip,
                            {
                              borderColor: selected ? palette.pine : palette.lineStrong,
                              backgroundColor: selected ? palette.sageSoft : fold.cardSoft,
                            },
                          ]}>
                          <Text
                            style={[
                              styles.chipText,
                              { color: selected ? palette.pine : palette.inkSoft },
                            ]}>
                            {opt.label}
                          </Text>
                        </MotionPressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              <View
                style={[
                  styles.switchRow,
                  {
                    marginTop: 14,
                    paddingTop: 14,
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: palette.line,
                  },
                ]}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={[styles.rowTitle, { color: palette.ink }]}>显示侧边 Agent 宠物</Text>
                  <Text style={[styles.rowHint, { color: palette.muted }]}>
                    关闭后一级页仍可从右上角进入 Agent
                  </Text>
                </View>
                <Switch
                  value={agentPetEnabled}
                  onValueChange={onAgentPetEnabledSwitch}
                  trackColor={{ false: fold.line2, true: fold.pineButton }}
                  thumbColor="#ffffff"
                  ios_backgroundColor={fold.line2}
                />
              </View>
            </View>
          </View>

          <View onLayout={ev => onSectionLayout('dayBoundary', ev.nativeEvent.layout.y)}>
            <View
              style={[
                styles.blockCard,
                {
                  backgroundColor: palette.card,
                  borderColor: palette.lineStrong,
                  shadowColor: palette.shadow,
                },
              ]}>
              <Text style={[styles.rowTitle, { color: palette.ink, marginBottom: 10 }]}>日界线设置</Text>
              <MotionPressable
                onPress={() => {
                  setDraftBoundary(dayBoundary);
                  setDayBoundaryPickerVisible(true);
                }}
                pressScale={Motion.pressScaleCard}
                pressOpacity={1}
                style={[
                  styles.inlineAction,
                  { borderColor: palette.line, backgroundColor: fold.cardSoft },
                ]}>
                <IconWell name="schedule" tone="sage" palette={palette} />
                <View style={styles.navText}>
                  <Text style={[styles.rowTitle, { color: palette.ink }]}>
                    日界时刻 {formatTasksDayBoundaryLabel(dayBoundary)}
                  </Text>
                </View>
                <MaterialIcons name="chevron-right" size={22} color={palette.muted} />
              </MotionPressable>
              <View style={[styles.toggleList, { marginTop: 10 }]}>
                {DAY_BOUNDARY_PAGE_OPTIONS.map(opt => {
                  const enabled = dayBoundaryPages.includes(opt.id);
                  return (
                    <View
                      key={opt.id}
                      style={[
                        styles.toggleItem,
                        {
                          borderColor: palette.line,
                          backgroundColor: fold.cardSoft,
                        },
                      ]}>
                      <View style={{ flex: 1, paddingRight: 10 }}>
                        <Text style={[styles.toggleTitle, { color: palette.ink }]}>{opt.label}</Text>
                      </View>
                      <Switch
                        value={enabled}
                        onValueChange={v => toggleDayBoundaryPage(opt.id, v)}
                        trackColor={{ false: fold.line2, true: fold.pineButton }}
                        thumbColor="#ffffff"
                        ios_backgroundColor={fold.line2}
                      />
                    </View>
                  );
                })}
              </View>
            </View>
          </View>
        </ScrollView>
      </GestureDetector>

      <Modal
        visible={dayBoundaryPickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDayBoundaryPickerVisible(false)}>
        <View style={styles.modalRoot}>
          <Pressable
            style={[
              styles.modalBackdrop,
              { backgroundColor: isDark ? 'rgba(18,26,22,0.55)' : 'rgba(32,42,37,0.45)' },
            ]}
            onPress={() => setDayBoundaryPickerVisible(false)}
          />
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: palette.card,
                borderColor: palette.line,
                shadowColor: fold.shadow,
              },
            ]}>
            <Text style={[styles.modalTitle, { color: palette.ink }]}>日界时刻</Text>
            <DateTimePicker
              value={new Date(2000, 0, 1, draftBoundary.hour, draftBoundary.minute)}
              mode="time"
              is24Hour
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              themeVariant={isDark ? 'dark' : 'light'}
              onChange={(_, date) => {
                if (date) setDraftBoundary({ hour: date.getHours(), minute: date.getMinutes() });
              }}
            />
            <View style={styles.btnRow}>
              <MotionPressable
                onPress={() => setDraftBoundary({ ...DEFAULT_TASKS_DAY_BOUNDARY })}
                pressScale={0.97}
                style={[
                  styles.btn,
                  styles.btnGhost,
                  { borderColor: palette.lineStrong, backgroundColor: fold.cardSoft },
                ]}>
                <Text style={[styles.btnText, { color: palette.inkSoft }]}>恢复默认</Text>
              </MotionPressable>
              <MotionPressable
                onPress={() => setDayBoundaryPickerVisible(false)}
                pressScale={0.97}
                style={[
                  styles.btn,
                  styles.btnGhost,
                  { borderColor: palette.lineStrong, backgroundColor: fold.cardSoft },
                ]}>
                <Text style={[styles.btnText, { color: palette.inkSoft }]}>取消</Text>
              </MotionPressable>
              <MotionPressable
                onPress={() => void saveDayBoundary()}
                pressScale={0.97}
                style={[styles.btn, styles.btnPrimary, { backgroundColor: fold.pineButton }]}>
                <Text style={[styles.btnText, { color: fold.onPineButton }]}>保存</Text>
              </MotionPressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
