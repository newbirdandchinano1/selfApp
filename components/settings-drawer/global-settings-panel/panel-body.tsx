import { ProfilePointsPane } from '@/components/profile';
import { AppInput } from '@/components/ui/app-input';
import { MotionPressable } from '@/components/ui/motion-pressable';
import { Motion } from '@/constants/design-tokens';
import { type FoldPalette, type FoldSemanticPalette } from '@/constants/review-fold-theme';
import {
  DEFAULT_CLOUD_AUTH_TOKEN,
  DEFAULT_CLOUD_SQL_API_URL,
} from '@/hooks/bridges/cloud-backup-config';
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
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { GestureDetector, ScrollView } from 'react-native-gesture-handler';

import { formatZhFullBackupTime } from './helpers';
import { styles } from './styles';
import type { ScrollHandle } from './types';
import { ActionRow, GroupCard, IconWell, NavRow, SectionTitle } from './ui-parts';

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
  dayBoundary: TasksDayBoundary;
  draftBoundary: TasksDayBoundary;
  setDraftBoundary: React.Dispatch<React.SetStateAction<TasksDayBoundary>>;
  dayBoundaryPages: DayBoundaryPageId[];
  toggleDayBoundaryPage: (page: DayBoundaryPageId, enabled: boolean) => void;
  dayBoundaryPickerVisible: boolean;
  setDayBoundaryPickerVisible: (v: boolean) => void;
  saveDayBoundary: () => void;
  cloudTokenDraft: string;
  setCloudTokenDraft: (v: string) => void;
  cloudTokenConfigured: boolean;
  cloudTokenSaving: boolean;
  clearCloudToken: () => void;
  saveCloudToken: () => void | Promise<void>;
  cloudBackupBusy: boolean;
  cloudRestoreBusy: boolean;
  localDbClearBusy: boolean;
  pendingResidualBusy: boolean;
  pendingResidualStatus: string;
  cloudOpBusy: boolean;
  backupProgress: string | null;
  restoreProgress: string | null;
  lastFullCloudBackupAtIso: string | null;
  requestCloudBackup: () => void;
  requestCloudRestore: () => void;
  requestLocalDatabaseClear: () => void;
  requestPendingResidualFlush: () => void;
  cloudDiagModal: { visible: boolean; title: string; subtitle: string; body: string };
  setCloudDiagModal: React.Dispatch<
    React.SetStateAction<{ visible: boolean; title: string; subtitle: string; body: string }>
  >;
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
    dayBoundary,
    draftBoundary,
    setDraftBoundary,
    dayBoundaryPages,
    toggleDayBoundaryPage,
    dayBoundaryPickerVisible,
    setDayBoundaryPickerVisible,
    saveDayBoundary,
    cloudTokenDraft,
    setCloudTokenDraft,
    cloudTokenConfigured,
    cloudTokenSaving,
    clearCloudToken,
    saveCloudToken,
    cloudBackupBusy,
    cloudRestoreBusy,
    localDbClearBusy,
    pendingResidualBusy,
    pendingResidualStatus,
    cloudOpBusy,
    backupProgress,
    restoreProgress,
    lastFullCloudBackupAtIso,
    requestCloudBackup,
    requestCloudRestore,
    requestLocalDatabaseClear,
    requestPendingResidualFlush,
    cloudDiagModal,
    setCloudDiagModal,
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
                hint="按分类管理拿手菜，支持食材/步骤分项录入与成品图"
                onPress={() => go('/my-recipes')}
                palette={palette}
                showDivider
              />
              <NavRow
                icon="checkroom"
                tone="clay"
                title="我的衣柜"
                hint="管理衣物与穿搭（建设中）"
                onPress={() => go('/my-wardrobe')}
                palette={palette}
                showDivider
              />
              <NavRow
                icon="description"
                tone="amber"
                title="备忘录"
                hint="本地备忘 · 离线保存；支持标题与正文，左滑可转待办或删除"
                onPress={() => go('/memo-list')}
                palette={palette}
              />
            </GroupCard>
            <GroupCard palette={palette}>
              <NavRow
                icon="notifications-none"
                tone="sage"
                title="通知管理"
                hint="总开关、各模块提醒与已预约列表"
                onPress={() => go({ pathname: '/messages', params: { tab: 'settings' } })}
                palette={palette}
                showDivider
              />
              <NavRow
                icon="public"
                tone="pine"
                title="博客"
                hint="浏览文章与说说，支持发布"
                onPress={() => go('/blog')}
                palette={palette}
              />
            </GroupCard>
          </View>

          <View>
            <SectionTitle title="系统管理" color={palette.inkSoft} />
            <GroupCard palette={palette}>
              <NavRow
                icon="place"
                tone="sage"
                title="天气位置"
                hint="自动定位，或手填城市名与经纬度"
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
                  <Text style={[styles.rowHint, { color: palette.muted }]}>
                    开启后使用深色界面；也可选择跟随系统。
                  </Text>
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
                  <Text style={[styles.rowHint, { color: palette.muted }]}>
                    开启后主页透出 Skia 氛围层；可跟随天气，或手动点选下方场景预览。
                  </Text>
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
                  <Text style={[styles.rowHint, { color: palette.muted, marginBottom: 8 }]}>
                    氛围场景 · 默认跟随天气
                  </Text>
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
              <Text style={[styles.rowTitle, { color: palette.ink, marginBottom: 4 }]}>日界线设置</Text>
              <Text style={[styles.rowHint, { color: palette.muted, lineHeight: 16, marginBottom: 10 }]}>
                自定义日界只作用于下方勾选页；未到时刻仍算「昨天」；未勾选页按 00:00；记账预算刷新日在记账页单独设。
              </Text>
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
                  <Text style={[styles.rowHint, { color: palette.muted }]}>点开选择时间</Text>
                </View>
                <MaterialIcons name="chevron-right" size={22} color={palette.muted} />
              </MotionPressable>
              <Text style={[styles.rowHint, { color: palette.muted, marginTop: 10, marginBottom: 6 }]}>
                作用页面 · 关闭某页后，该页改回凌晨 00:00…
              </Text>
              <View style={styles.toggleList}>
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
                        <Text style={[styles.toggleHint, { color: palette.muted }]}>{opt.hint}</Text>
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

          <View onLayout={ev => onSectionLayout('backup', ev.nativeEvent.layout.y)}>
            <SectionTitle title="云备份与同步" color={palette.inkSoft} />
            <View
              style={[
                styles.blockCard,
                {
                  backgroundColor: palette.card,
                  borderColor: palette.lineStrong,
                  shadowColor: palette.shadow,
                  marginBottom: 8,
                },
              ]}>
              <Text style={[styles.rowTitle, { color: palette.ink, marginBottom: 2 }]}>云端 SQL 访问密钥</Text>
              <Text style={[styles.rowHint, { color: palette.muted, marginBottom: 8, lineHeight: 16 }]}>
                接口：{DEFAULT_CLOUD_SQL_API_URL}。含自动增量同步、每 4 小时全表对齐；留空用内置密钥。
              </Text>
              <Text
                style={[
                  styles.rowHint,
                  {
                    color: cloudTokenConfigured ? palette.pine : palette.muted,
                    fontWeight: '700',
                    marginBottom: 8,
                  },
                ]}>
                {cloudTokenConfigured ? '已就绪，可使用下方备份与同步' : '将使用内置默认密钥'}
              </Text>
              <AppInput
                value={cloudTokenDraft}
                onChangeText={setCloudTokenDraft}
                placeholder={`可留空，使用内置默认密钥；默认 ${DEFAULT_CLOUD_AUTH_TOKEN.slice(0, 4)}…`}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
              />
              <View style={styles.btnRow}>
                <MotionPressable
                  onPress={clearCloudToken}
                  disabled={cloudTokenSaving}
                  pressScale={0.97}
                  style={[
                    styles.btn,
                    styles.btnGhost,
                    { borderColor: palette.lineStrong, backgroundColor: fold.cardSoft },
                  ]}>
                  <Text style={[styles.btnText, { color: palette.inkSoft }]}>清除</Text>
                </MotionPressable>
                <MotionPressable
                  onPress={() => void saveCloudToken()}
                  disabled={cloudTokenSaving}
                  pressScale={0.97}
                  style={[
                    styles.btn,
                    styles.btnPrimary,
                    { backgroundColor: fold.pineButton, shadowColor: fold.shadow },
                  ]}>
                  {cloudTokenSaving ? (
                    <ActivityIndicator size="small" color={fold.onPineButton} />
                  ) : (
                    <Text style={[styles.btnText, { color: fold.onPineButton }]}>保存密钥</Text>
                  )}
                </MotionPressable>
              </View>
            </View>

            <ActionRow
              icon="cloud-upload"
              tone="sage"
              title="一键全量备份到云端"
              hint="本机全部 SQLite 表上传至 Cloudflare D1"
              status={
                backupProgress ??
                (lastFullCloudBackupAtIso
                  ? `上次全量备份：${formatZhFullBackupTime(lastFullCloudBackupAtIso)}`
                  : '尚未在本机记录全量备份时间')
              }
              busy={cloudBackupBusy}
              onPress={requestCloudBackup}
              disabled={cloudOpBusy}
              palette={palette}
              progressColor={palette.pine}
            />
            <ActionRow
              icon="cloud-download"
              tone="sage"
              title="从云同步到本机"
              hint="从云端 D1 拉取并覆盖本机 SQLite"
              status={restoreProgress}
              busy={cloudRestoreBusy}
              onPress={requestCloudRestore}
              disabled={cloudOpBusy}
              palette={palette}
              progressColor={palette.pine}
            />
            <ActionRow
              icon="sync"
              tone="pine"
              title="同步残留"
              hint="按服务器优先清历史 pending（有则覆盖，无则丢弃）"
              status={pendingResidualBusy ? '正在按服务器对齐…' : pendingResidualStatus}
              busy={pendingResidualBusy}
              onPress={requestPendingResidualFlush}
              disabled={cloudOpBusy}
              palette={palette}
              progressColor={palette.pine}
            />
            {Platform.OS !== 'web' ? (
              <ActionRow
                icon="delete-forever"
                tone="clay"
                title="清空本地数据库（调试）"
                hint="删除全部本地业务数据并重建空库，不可恢复"
                busy={localDbClearBusy}
                danger
                onPress={requestLocalDatabaseClear}
                disabled={cloudOpBusy}
                palette={palette}
                progressColor={palette.clay}
              />
            ) : null}
          </View>
        </ScrollView>
      </GestureDetector>

      <Modal
        visible={dayBoundaryPickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDayBoundaryPickerVisible(false)}>
        <View style={styles.modalRoot}>
          <Pressable style={[styles.modalBackdrop, { backgroundColor: isDark ? 'rgba(18,26,22,0.55)' : 'rgba(32,42,37,0.45)' }]} onPress={() => setDayBoundaryPickerVisible(false)} />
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
            <Text style={[styles.rowHint, { color: palette.muted, marginBottom: 8 }]}>选择自定义日界时间</Text>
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
                style={[styles.btn, styles.btnGhost, { borderColor: palette.lineStrong, backgroundColor: fold.cardSoft }]}>
                <Text style={[styles.btnText, { color: palette.inkSoft }]}>恢复默认</Text>
              </MotionPressable>
              <MotionPressable
                onPress={() => setDayBoundaryPickerVisible(false)}
                pressScale={0.97}
                style={[styles.btn, styles.btnGhost, { borderColor: palette.lineStrong, backgroundColor: fold.cardSoft }]}>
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

      <Modal
        visible={cloudDiagModal.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setCloudDiagModal(m => ({ ...m, visible: false }))}>
        <View style={styles.modalRoot}>
          <Pressable
            style={[styles.modalBackdrop, { backgroundColor: isDark ? 'rgba(18,26,22,0.55)' : 'rgba(32,42,37,0.45)' }]}
            onPress={() => setCloudDiagModal(m => ({ ...m, visible: false }))}
          />
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: palette.card,
                borderColor: palette.line,
                shadowColor: fold.shadow,
                maxHeight: '80%',
              },
            ]}>
            <Text style={[styles.modalTitle, { color: palette.ink }]}>{cloudDiagModal.title}</Text>
            <Text style={[styles.rowHint, { color: palette.muted, marginTop: 4 }]}>{cloudDiagModal.subtitle}</Text>
            <ScrollView style={[styles.diagBody, { backgroundColor: fold.ink, marginTop: 12 }]} nestedScrollEnabled>
              <Text selectable style={{ fontSize: 11, fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }), color: fold.paper }}>
                {cloudDiagModal.body}
              </Text>
            </ScrollView>
            <MotionPressable
              onPress={() => setCloudDiagModal(m => ({ ...m, visible: false }))}
              pressScale={0.97}
              style={[styles.btn, styles.btnPrimary, { backgroundColor: fold.pineButton, marginTop: 14, alignSelf: 'stretch' }]}>
              <Text style={[styles.btnText, { color: fold.onPineButton }]}>关闭</Text>
            </MotionPressable>
          </View>
        </View>
      </Modal>
    </>
  );
}
