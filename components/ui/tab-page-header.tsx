/**
 * 主 Tab 统一顶栏：日期标题 + 天气/空气简条 + 按 Tab 按需工具图标。
 *
 * 布局铁律（防切 Tab 跳动）：
 * - 图标尺寸 / 触控盒全 Tab 锁定
 * - Agent / 消息永远贴右侧固定，域内工具在其左侧按需出现
 * - 天气在第二行右侧，与副文案同行
 * - pageBackground 原样使用（氛围下为 transparent，不改写成遮罩/实色）
 */
import { AgentHeaderEntry } from '@/components/assistant';
import { MessagesHeaderEntry } from '@/components/notifications';
import { PageDateTitle } from '@/components/ui/page-date-title';
import { TabPageWeatherChip } from '@/components/ui/tab-page-weather-chip';
import { Spacing } from '@/constants/design-tokens';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type TabPageId = 'home' | 'tasks' | 'finance' | 'review' | 'profile';

/** 内置工具键；各 Tab 只渲染自己需要的（Agent/消息为公共，始终在最右） */
export type TabHeaderTool =
  | 'agent'
  | 'messages'
  | 'settings'
  | 'calendar'
  | 'sync'
  | 'template'
  | 'more';

/** 全 Tab 锁定：图标字号 */
export const TAB_HEADER_ICON_SIZE = 20;
/** 全 Tab 锁定：触控盒边长 */
export const TAB_HEADER_HIT = 32;

const TAB_TOOLS: Record<TabPageId, readonly TabHeaderTool[]> = {
  home: ['settings'],
  tasks: ['calendar'],
  finance: ['calendar', 'sync'],
  review: ['template', 'more'],
  profile: ['more'],
};

export type TabPageHeaderToolsProps = {
  tab: TabPageId;
  iconColor: string;
  /** @deprecated 已锁定为 TAB_HEADER_ICON_SIZE，传入无效 */
  iconSize?: number;
  /** @deprecated 触控盒已锁定，勿再传宽高/底色 */
  toolButtonStyle?: StyleProp<ViewStyle>;
  messagesBadgeColor?: string;
  messagesBadgeBorderColor?: string;
  /** 插在域内工具之前（如任务积分筹码） */
  extraTrailing?: React.ReactNode;
  /** 跳过本 Tab 默认域内工具（改用 extraTrailing 自定义） */
  omitTools?: readonly TabHeaderTool[];
  onSettingsPress?: () => void;
  onCalendarPress?: () => void;
  onSyncPress?: () => void;
  onTemplatePress?: () => void;
  onMorePress?: () => void;
  templateAccessibilityLabel?: string;
  /** @deprecated 可读性改由顶栏半透明遮罩处理 */
  legible?: boolean;
};

function ToolIconButton({
  icon,
  onPress,
  accessibilityLabel,
  color,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  onPress?: () => void;
  accessibilityLabel: string;
  color: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !onPress }}
      hitSlop={6}
      style={({ pressed }) => [
        styles.toolBtn,
        { opacity: !onPress ? 0.4 : pressed ? 0.82 : 1 },
      ]}>
      <MaterialIcons name={icon} size={TAB_HEADER_ICON_SIZE} color={color} />
    </Pressable>
  );
}

/** 仅右侧工具行：可嵌进 FoldDateTitle 等自定义标题 */
export function TabPageHeaderTools({
  tab,
  iconColor,
  messagesBadgeColor,
  messagesBadgeBorderColor,
  extraTrailing,
  omitTools,
  onSettingsPress,
  onCalendarPress,
  onSyncPress,
  onTemplatePress,
  onMorePress,
  templateAccessibilityLabel = '编辑复盘标题与栏目',
}: TabPageHeaderToolsProps) {
  const omit = new Set(omitTools ?? []);
  const has = (tool: TabHeaderTool) => TAB_TOOLS[tab].includes(tool) && !omit.has(tool);

  const hitStyle = styles.toolBtn;

  return (
    <View style={styles.tools}>
      <View style={styles.tabTools}>
        {extraTrailing}
        {has('settings') ? (
          <ToolIconButton
            icon="settings"
            onPress={onSettingsPress}
            accessibilityLabel="设置"
            color={iconColor}
          />
        ) : null}
        {has('calendar') ? (
          <ToolIconButton
            icon="calendar-today"
            onPress={onCalendarPress}
            accessibilityLabel="日历"
            color={iconColor}
          />
        ) : null}
        {has('sync') ? (
          <ToolIconButton
            icon="sync"
            onPress={onSyncPress}
            accessibilityLabel="同步"
            color={iconColor}
          />
        ) : null}
        {has('template') ? (
          <ToolIconButton
            icon="grid-view"
            onPress={onTemplatePress}
            accessibilityLabel={templateAccessibilityLabel}
            color={iconColor}
          />
        ) : null}
        {has('more') ? (
          <ToolIconButton
            icon="more-horiz"
            onPress={onMorePress}
            accessibilityLabel="更多"
            color={iconColor}
          />
        ) : null}
      </View>
      <View style={styles.commonTools}>
        <AgentHeaderEntry color={iconColor} size={TAB_HEADER_ICON_SIZE} style={hitStyle} />
        <MessagesHeaderEntry
          color={iconColor}
          size={TAB_HEADER_ICON_SIZE}
          badgeColor={messagesBadgeColor}
          badgeBorderColor={messagesBadgeBorderColor}
          style={hitStyle}
        />
      </View>
    </View>
  );
}

export type TabPageHeaderProps = TabPageHeaderToolsProps & {
  dateLabel: string;
  weekdayLabel?: string;
  subLabel?: string;
  sub?: React.ReactNode;
  title?: React.ReactNode;
  ink: string;
  muted: string;
  serifFontFamily?: string;
  pageBackground: string;
  borderColor: string;
  insetsTop?: number;
  showWeather?: boolean;
  weatherChipBg?: string;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  titleStyle?: StyleProp<ViewStyle>;
  hideBottomBorder?: boolean;
  padded?: boolean;
};

export function TabPageHeader({
  tab,
  dateLabel,
  weekdayLabel = '',
  subLabel,
  sub,
  title,
  ink,
  muted,
  serifFontFamily,
  pageBackground,
  borderColor,
  insetsTop,
  showWeather = true,
  weatherChipBg,
  children,
  style,
  titleStyle,
  hideBottomBorder,
  padded = true,
  iconColor,
  messagesBadgeColor,
  messagesBadgeBorderColor,
  extraTrailing,
  omitTools,
  onSettingsPress,
  onCalendarPress,
  onSyncPress,
  onTemplatePress,
  onMorePress,
  templateAccessibilityLabel,
}: TabPageHeaderProps) {
  const insets = useSafeAreaInsets();
  const topPad = insetsTop ?? insets.top;

  const tools = (
    <TabPageHeaderTools
      tab={tab}
      iconColor={iconColor}
      messagesBadgeColor={messagesBadgeColor}
      messagesBadgeBorderColor={messagesBadgeBorderColor}
      extraTrailing={extraTrailing}
      omitTools={omitTools}
      onSettingsPress={onSettingsPress}
      onCalendarPress={onCalendarPress}
      onSyncPress={onSyncPress}
      onTemplatePress={onTemplatePress}
      onMorePress={onMorePress}
      templateAccessibilityLabel={templateAccessibilityLabel}
    />
  );

  const weather = showWeather ? (
    <TabPageWeatherChip
      ink={ink}
      muted={muted}
      borderColor={borderColor}
      backgroundColor={weatherChipBg ?? 'transparent'}
    />
  ) : null;

  return (
    <View
      style={[
        styles.header,
        !padded && styles.headerUnpadded,
        {
          paddingTop: topPad,
          backgroundColor: pageBackground,
          borderBottomColor: borderColor,
          borderBottomWidth: hideBottomBorder ? 0 : StyleSheet.hairlineWidth,
        },
        style,
      ]}
      collapsable={false}>
      {title ? (
        <View style={[styles.customBlock, titleStyle]}>
          <View style={styles.titleRow}>
            <View style={styles.titleLeft}>{title}</View>
            {tools}
          </View>
          {weather ? <View style={styles.customWeatherRow}>{weather}</View> : null}
        </View>
      ) : (
        <PageDateTitle
          dateLabel={dateLabel}
          weekdayLabel={weekdayLabel}
          subLabel={subLabel}
          sub={sub}
          subTrailing={weather}
          ink={ink}
          muted={muted}
          serifFontFamily={serifFontFamily}
          style={titleStyle}
          trailing={tools}
        />
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
    zIndex: 10,
  },
  headerUnpadded: {
    paddingHorizontal: 0,
    paddingBottom: 0,
  },
  customBlock: {
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    minHeight: 32,
  },
  titleLeft: {
    flex: 1,
    minWidth: 0,
  },
  customWeatherRow: {
    alignItems: 'flex-end',
    minHeight: 22,
    justifyContent: 'center',
  },
  tools: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
    flexShrink: 0,
  },
  tabTools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  commonTools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  toolBtn: {
    width: TAB_HEADER_HIT,
    height: TAB_HEADER_HIT,
    borderRadius: TAB_HEADER_HIT / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
});
