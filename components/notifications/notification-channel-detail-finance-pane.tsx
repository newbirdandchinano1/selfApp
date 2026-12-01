/**
 * 提醒设置 · 页面频道详情：财务页体。
 * 纯展示：读取偏好，仅通过回调提交写操作。
 */
import { Pressable, Switch, Text, View } from 'react-native';
import type { FoldPalette } from '@/constants/review-fold-theme';
import { getNotificationCategoryMeta, type FinanceReminderPrefs } from '@/hooks/notifications/notification-channel-entity-writes';
import { dailyReviewReminderTimeToDate, pad2, type NotificationChannelTimePickerKind } from './notification-channel-detail-shared';
import { channelDetailInk, styles } from './notification-channel-detail.styles';

type FinancePaneProps = {
  fold: FoldPalette;
  busy: boolean;
  finance: FinanceReminderPrefs;
  categories: Record<string, boolean>;
  onCategoryToggle: (id: string, enabled: boolean) => void;
  onPatchFinance: (finance: Partial<FinanceReminderPrefs>) => void;
  onOpenTimePicker: (
    kind: NotificationChannelTimePickerKind,
    initial: Date,
  ) => void;
  onOpenAutoLedger: () => void;
  onOpenScheduledExpenses: () => void;
};

export function NotificationChannelDetailFinancePane({
  fold,
  busy,
  finance,
  categories,
  onCategoryToggle,
  onPatchFinance,
  onOpenTimePicker,
  onOpenAutoLedger,
  onOpenScheduledExpenses,
}: FinancePaneProps) {
  const ink = channelDetailInk(fold);
  const track = { false: fold.trackOff, true: fold.pineButton } as const;

  const scheduledOn = categories['finance-scheduled-expense-reminder'] !== false;
  const budgetOn = categories['finance-budget-threshold-reminder'] !== false;
  const savingsOn = categories['finance-savings-nudge-reminder'] !== false;
  const ledgerOn = categories['finance-ledger-wrap-reminder'] !== false;
  const advanceOpts = [0, 15, 30, 60, 120] as const;
  const weekdayOpts = [
    { id: 0, label: '周日' },
    { id: 1, label: '周一' },
    { id: 2, label: '周二' },
    { id: 3, label: '周三' },
    { id: 4, label: '周四' },
    { id: 5, label: '周五' },
    { id: 6, label: '周六' },
  ] as const;

  return (
    <>
      <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, ink.sectionTitle]}>截图记账通知</Text>
          <Text style={[styles.sectionHint, ink.sectionHint]}>即时 · 无预约</Text>
        </View>
        <Text style={[styles.desc, ink.desc]}>
          {getNotificationCategoryMeta('auto-ledger').description}
        </Text>
        <View style={[styles.toggleRow, { marginTop: 6 }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, ink.rowTitle]}>允许截图记账通知</Text>
          </View>
          <Switch
            value={categories['auto-ledger'] !== false}
            disabled={busy}
            onValueChange={(v) => void onCategoryToggle('auto-ledger', v)}
            trackColor={track}
            thumbColor="#ffffff"
          />
        </View>
        <Pressable onPress={onOpenAutoLedger} style={styles.linkRow}>
          <Text style={[styles.linkLabel, ink.linkLabel]}>前往截图记账</Text>
          <Text style={[styles.linkValue, { color: fold.amber }]}>›</Text>
        </Pressable>
      </View>

      <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, ink.rowTitle]}>定时支出提醒</Text>
            <Text style={[styles.rowHint, ink.rowHint]}>应记前提醒；未入账可傍晚收口</Text>
          </View>
          <Switch
            value={scheduledOn}
            disabled={busy}
            onValueChange={(v) => void onCategoryToggle('finance-scheduled-expense-reminder', v)}
            trackColor={track}
            thumbColor="#ffffff"
          />
        </View>
        {scheduledOn ? (
          <>
            <Text style={[styles.sectionHint, ink.sectionHint, { marginTop: 4, marginBottom: 4 }]}>提前量</Text>
            <View style={styles.tpillRow}>
              {advanceOpts.map((mins) => {
                const on = finance.scheduledAdvanceMinutes === mins;
                return (
                  <Pressable
                    key={mins}
                    disabled={busy}
                    onPress={() => void onPatchFinance({ scheduledAdvanceMinutes: mins })}
                    style={[
                      styles.tpill,
                      {
                        borderColor: on ? fold.pineButton : fold.line,
                        backgroundColor: on ? fold.sage2 : fold.paper2,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.tpillText,
                        { color: on ? fold.pine : fold.muted, fontWeight: on ? '700' : '500' },
                      ]}>
                      {mins === 0 ? '到点' : `${mins} 分`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, ink.rowTitle]}>傍晚收口</Text>
                <Text style={[styles.rowHint, ink.rowHint]}>应记日仍未入账时再催一次</Text>
              </View>
              <Switch
                value={finance.scheduledEveningWrapEnabled}
                disabled={busy}
                onValueChange={(v) => void onPatchFinance({ scheduledEveningWrapEnabled: v })}
                trackColor={track}
                thumbColor="#ffffff"
              />
            </View>
            {finance.scheduledEveningWrapEnabled ? (
              <Pressable
                disabled={busy}
                onPress={() =>
                  onOpenTimePicker(
                    'finance-scheduled-wrap',
                    dailyReviewReminderTimeToDate(
                      finance.scheduledEveningWrapHour,
                      finance.scheduledEveningWrapMinute,
                    ),
                  )
                }
                style={styles.linkRow}>
                <Text style={[styles.linkLabel, ink.linkLabel]}>收口时刻</Text>
                <Text style={[styles.linkValue, { color: fold.amber }]}>
                  {pad2(finance.scheduledEveningWrapHour)}:
                  {pad2(finance.scheduledEveningWrapMinute)} ›
                </Text>
              </Pressable>
            ) : null}
            <Pressable onPress={onOpenScheduledExpenses} style={styles.linkRow}>
              <Text style={[styles.linkLabel, ink.linkLabel]}>管理定时支出</Text>
              <Text style={[styles.linkValue, { color: fold.amber }]}>›</Text>
            </Pressable>
          </>
        ) : null}
      </View>

      <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, ink.rowTitle]}>预算阈值提醒</Text>
            <Text style={[styles.rowHint, ink.rowHint]}>越过档位时推一次，不每日吵</Text>
          </View>
          <Switch
            value={budgetOn}
            disabled={busy}
            onValueChange={(v) => void onCategoryToggle('finance-budget-threshold-reminder', v)}
            trackColor={track}
            thumbColor="#ffffff"
          />
        </View>
        {budgetOn ? (
          <View style={[styles.tpillRow, { marginTop: 6 }]}>
            {([
              { key: 'budgetNotify50' as const, label: '50%' },
              { key: 'budgetNotify80' as const, label: '80%' },
              { key: 'budgetNotifyOver' as const, label: '超支' },
            ] as const).map((opt) => {
              const on = finance[opt.key] === true;
              return (
                <Pressable
                  key={opt.key}
                  disabled={busy}
                  onPress={() => void onPatchFinance({ [opt.key]: !on })}
                  style={[
                    styles.tpill,
                    {
                      borderColor: on ? fold.pineButton : fold.line,
                      backgroundColor: on ? fold.pineButton : fold.paper2,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.tpillText,
                      { color: on ? fold.pine : fold.muted, fontWeight: on ? '700' : '500' },
                    ]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>

      <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, ink.rowTitle]}>储蓄目标轻催</Text>
            <Text style={[styles.rowHint, ink.rowHint]}>每周一次；未设目标则跳过</Text>
          </View>
          <Switch
            value={savingsOn}
            disabled={busy}
            onValueChange={(v) => void onCategoryToggle('finance-savings-nudge-reminder', v)}
            trackColor={track}
            thumbColor="#ffffff"
          />
        </View>
        {savingsOn ? (
          <>
            <View style={[styles.tpillRow, { marginTop: 6 }]}>
              {weekdayOpts.map((w) => {
                const on = finance.savingsNudgeWeekday === w.id;
                return (
                  <Pressable
                    key={w.id}
                    disabled={busy}
                    onPress={() => void onPatchFinance({ savingsNudgeWeekday: w.id })}
                    style={[
                      styles.tpill,
                      {
                        borderColor: on ? fold.pineButton : fold.line,
                        backgroundColor: on ? fold.pineButton : fold.paper2,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.tpillText,
                        { color: on ? fold.pine : fold.muted, fontWeight: on ? '700' : '500' },
                      ]}>
                      {w.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              disabled={busy}
              onPress={() =>
                onOpenTimePicker(
                  'finance-savings',
                  dailyReviewReminderTimeToDate(finance.savingsNudgeHour, finance.savingsNudgeMinute),
                )
              }
              style={styles.linkRow}>
              <Text style={[styles.linkLabel, ink.linkLabel]}>轻催时刻</Text>
              <Text style={[styles.linkValue, { color: fold.amber }]}>
                {pad2(finance.savingsNudgeHour)}:{pad2(finance.savingsNudgeMinute)} ›
              </Text>
            </Pressable>
          </>
        ) : null}
      </View>

      <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, ink.rowTitle]}>未记账收口</Text>
            <Text style={[styles.rowHint, ink.rowHint]}>当日无流水时傍晚提醒</Text>
          </View>
          <Switch
            value={ledgerOn}
            disabled={busy}
            onValueChange={(v) => void onCategoryToggle('finance-ledger-wrap-reminder', v)}
            trackColor={track}
            thumbColor="#ffffff"
          />
        </View>
        {ledgerOn ? (
          <Pressable
            disabled={busy}
            onPress={() =>
              onOpenTimePicker(
                'finance-ledger-wrap',
                dailyReviewReminderTimeToDate(finance.ledgerWrapHour, finance.ledgerWrapMinute),
              )
            }
            style={styles.linkRow}>
            <Text style={[styles.linkLabel, ink.linkLabel]}>收口时刻</Text>
            <Text style={[styles.linkValue, { color: fold.amber }]}>
              {pad2(finance.ledgerWrapHour)}:{pad2(finance.ledgerWrapMinute)} ›
            </Text>
          </Pressable>
        ) : null}
      </View>
    </>
  );
}
