/**
 * 财务流水行：纯展示（图标 / 标题 / 标签 / 金额 / AI 评价展开）。
 */
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

export type FinanceTxnMetaTag = {
  label: string;
  tone?: 'time' | 'account' | 'status' | 'income' | 'expense' | 'transfer';
};

export type FinanceTxnListItem = {
  id: string;
  dayKey: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  iconColor: string;
  title: string;
  tags: FinanceTxnMetaTag[];
  amount: string;
  amountColor: string;
  insight: string;
  insightIsAiBody: boolean;
  /** 截图自动记账等进行中占位 */
  insightPendingAi: boolean;
  /** 截图自动记账 AI 分析中占位，尚未落库 */
  isPendingPlaceholder?: boolean;
};

export type FinanceTxnItemProps = {
  themeText: string;
  themeSubtle: string;
  dividerColor: string;
  monoFont?: string;
  item: FinanceTxnListItem;
  style?: StyleProp<ViewStyle>;
  showDivider?: boolean;
  onPress?: () => void;
};

function FinanceTxnItemInner({
  themeText,
  themeSubtle,
  dividerColor,
  monoFont,
  item,
  style,
  showDivider,
  onPress,
}: FinanceTxnItemProps) {
  const [expanded, setExpanded] = React.useState(
    () => item.insight.length <= 44 || !item.insightIsAiBody,
  );
  React.useEffect(() => {
    setExpanded(item.insight.length <= 44 || !item.insightIsAiBody);
  }, [item.insight, item.insightIsAiBody]);

  const canToggle = item.insightIsAiBody && item.insight.length > 44;
  const maxLines = canToggle && !expanded ? 2 : undefined;
  const iconTint = `${item.iconColor}18`;
  const timeTag = item.tags.find((t) => t.tone === 'time');
  const metaLine = item.tags
    .filter((t) => t.tone !== 'time')
    .map((t) => t.label)
    .join(' · ');

  const inner = (
    <Animated.View
      style={[
        styles.txnItem,
        showDivider
          ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: dividerColor }
          : null,
        style,
      ]}>
      <View style={[styles.txnIconWrap, { backgroundColor: iconTint }]}>
        <MaterialIcons name={item.icon} size={16} color={item.iconColor} />
      </View>
      <View style={styles.txnMain}>
        <Text style={[styles.txnTitle, { color: themeText }]} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={[styles.txnMetaLine, { color: themeSubtle }]} numberOfLines={1}>
          {metaLine || '—'}
        </Text>
        {item.insight ? (
          <View style={[styles.insightRow, item.insightPendingAi ? styles.insightRowPending : null]}>
            {item.insightPendingAi ? (
              <ActivityIndicator size="small" color={themeSubtle} />
            ) : (
              <MaterialIcons
                name="auto-awesome"
                size={11}
                color={item.insightIsAiBody ? item.iconColor : themeSubtle}
              />
            )}
            <View style={styles.insightBodyWrap}>
              <Text
                numberOfLines={maxLines}
                style={[
                  styles.insightText,
                  {
                    color: item.insightIsAiBody ? themeText : themeSubtle,
                    opacity: item.insightIsAiBody ? 0.72 : 0.85,
                  },
                ]}>
                {item.insight}
              </Text>
              {canToggle ? (
                <Pressable onPress={() => setExpanded((v) => !v)} hitSlop={8}>
                  <Text style={[styles.insightToggleText, { color: item.iconColor }]}>
                    {expanded ? '收起' : '展开'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : null}
      </View>
      <View style={styles.txnAmtCol}>
        <Text style={[styles.txnAmount, { color: item.amountColor, fontFamily: monoFont }]}>
          {item.amount}
        </Text>
        {timeTag ? (
          <Text style={[styles.txnTimeOnly, { color: themeSubtle }]}>{timeTag.label}</Text>
        ) : null}
      </View>
    </Animated.View>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [pressed && { opacity: 0.88 }]}>
        {inner}
      </Pressable>
    );
  }

  return inner;
}

export const FinanceTxnItem = React.memo(FinanceTxnItemInner);

const styles = StyleSheet.create({
  txnItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 7,
    paddingHorizontal: 2,
  },
  txnIconWrap: {
    width: 29,
    height: 29,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txnMain: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  txnTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  txnMetaLine: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  txnAmtCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 2,
    paddingRight: 2,
  },
  txnTimeOnly: {
    fontSize: 10,
    fontWeight: '500',
    opacity: 0.75,
  },
  txnAmount: {
    flexShrink: 0,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  insightRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    paddingRight: 2,
  },
  insightRowPending: {
    opacity: 0.9,
  },
  insightBodyWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  insightToggleText: {
    fontSize: 10,
    fontWeight: '700',
    opacity: 0.9,
  },
  insightText: {
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 15,
    letterSpacing: 0.1,
  },
});
