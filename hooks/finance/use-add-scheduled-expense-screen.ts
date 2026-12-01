/**
 * add-scheduled-expense 业务 Hook（2.G.4）：状态与用例。无 JSX。
 */
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { Layout } from '@/constants/design-tokens';
import { useFinanceFoldTheme } from '@/hooks/use-finance-fold-theme';

import { usePageApiSync } from '@/hooks/use-page-api-sync';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { resolveFinanceAccountForAutoLedger } from '@/lib/finance/finance-account-match';
import {
  findNextScheduledExpenseOccurrence,
  getScheduledFinanceExpenseById,
  newScheduledFinanceExpenseId,
  upsertScheduledFinanceExpense,
  type ScheduledExpenseRepeat,
  type ScheduledFinanceExpense,
} from '@/lib/finance/finance-scheduled-expense';
import { scheduleRunScheduledFinanceExpenses } from '@/lib/finance/finance-scheduled-expense-runner';
import { loadFinanceCatalogForAddScheduledExpense } from '@/hooks/finance/add-scheduled-expense-entity-writes';
import type { FinanceAccountBalanceRow } from '@/lib/repositories/finance/finance.types';
import { parseFinanceScheduledExpenseFromText } from '@/lib/zhipu-image-parse';
import { MaterialIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

const PAGE_API_KEY = 'add-scheduled-expense';

const REPEAT_TABS: { key: ScheduledExpenseRepeat; label: string; hint: string }[] = [
  { key: 'daily', label: '每天', hint: '按天循环' },
  { key: 'weekly', label: '每周', hint: '选星期' },
  { key: 'monthly', label: '每月', hint: '选日期' },
];

const WEEKDAY_OPTIONS = [
  { value: 1, label: '一' },
  { value: 2, label: '二' },
  { value: 3, label: '三' },
  { value: 4, label: '四' },
  { value: 5, label: '五' },
  { value: 6, label: '六' },
  { value: 7, label: '日' },
];

const MONTH_QUICK_DAYS = [1, 5, 8, 15, 18, 24, 28];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function defaultScheduleTime(): Date {
  const d = new Date();
  d.setHours(8, 0, 0, 0);
  return d;
}

function pickParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function applyTemplate(template: string): {
  name: string;
  amountText: string;
  repeatOption: ScheduledExpenseRepeat;
  weeklyDays: number[];
  monthlyDays: number[];
  hour: number;
  minute: number;
} {
  switch (template) {
    case 'rent':
      return {
        name: '房租',
        amountText: '3000',
        repeatOption: 'monthly',
        weeklyDays: [1],
        monthlyDays: [1],
        hour: 9,
        minute: 0,
      };
    case 'membership':
      return {
        name: '会员订阅',
        amountText: '15',
        repeatOption: 'monthly',
        weeklyDays: [1],
        monthlyDays: [18],
        hour: 8,
        minute: 30,
      };
    case 'insurance':
      return {
        name: '保险',
        amountText: '200',
        repeatOption: 'monthly',
        weeklyDays: [1],
        monthlyDays: [1],
        hour: 10,
        minute: 0,
      };
    default:
      return {
        name: '',
        amountText: '',
        repeatOption: 'daily',
        weeklyDays: [1, 2, 3, 4, 5],
        monthlyDays: [1],
        hour: 8,
        minute: 0,
      };
  }
}export type AddScheduledExpenseScreenModel = Record<string, any>;

export function useAddScheduledExpenseScreen(): AddScheduledExpenseScreenModel {

  const { wrapLoad } = usePageApiSync(PAGE_API_KEY);
  const router = useRouter();
  const params = useLocalSearchParams<{
    id?: string;
    template?: string;
    name?: string;
    amount?: string;
    repeat?: string;
    days?: string;
    hour?: string;
    minute?: string;
    account_hint?: string;
    include_in_budget?: string;
  }>();
  const editId = pickParam(params.id)?.trim() ?? '';
  const templateKey = pickParam(params.template)?.trim() ?? '';
  const draftName = pickParam(params.name)?.trim() ?? '';
  const draftAmount = pickParam(params.amount)?.trim() ?? '';
  const draftRepeat = pickParam(params.repeat)?.trim().toLowerCase() ?? '';
  const draftDays = pickParam(params.days)?.trim() ?? '';
  const draftHour = pickParam(params.hour)?.trim() ?? '';
  const draftMinute = pickParam(params.minute)?.trim() ?? '';
  const draftAccountHint = pickParam(params.account_hint)?.trim() ?? '';
  const draftIncludeInBudget = pickParam(params.include_in_budget)?.trim();
  const hasAssistantDraft = Boolean(draftName || draftAmount);
  const isEditMode = editId.length > 0;

  const insets = useSafeAreaInsets();
  const { ff, isDark, fonts: ffFonts } = useFinanceFoldTheme();
  const { animate: foldAnimate } = useFoldMotionGate();

  const bg = ff.paper;
  const card = isDark ? ff.paper2 : ff.card;
  const text = ff.ink;
  const subtle = ff.muted;
  const faint = ff.faint;
  const line = ff.line;
  const pine = ff.pine;
  const headerScrim = isDark ? 'rgba(23,43,36,0.94)' : 'rgba(243,238,228,0.94)';
  const chipBg = isDark ? ff.paper2 : '#F3EDE1';
  const chipIdle = isDark ? ff.paper2 : '#F8F3E9';
  const chipBorder = isDark ? line : '#E5DBC9';

  const [accounts, setAccounts] = React.useState<FinanceAccountBalanceRow[]>([]);
  const [loading, setLoading] = React.useState(isEditMode);
  const [saving, setSaving] = React.useState(false);
  const [savePop, setSavePop] = React.useState(false);

  const [name, setName] = React.useState('');
  const [amountText, setAmountText] = React.useState('');
  const [accountId, setAccountId] = React.useState('');
  const [repeatOption, setRepeatOption] = React.useState<ScheduledExpenseRepeat>('daily');
  const [weeklyDays, setWeeklyDays] = React.useState<number[]>([1, 2, 3, 4, 5]);
  const [monthlyDays, setMonthlyDays] = React.useState<number[]>([1]);
  const [scheduleTime, setScheduleTime] = React.useState(defaultScheduleTime);
  const [timesPerDay, setTimesPerDay] = React.useState(1);
  const [includeInBudget, setIncludeInBudget] = React.useState(true);
  const [enabled, setEnabled] = React.useState(true);
  const [timePickerOpen, setTimePickerOpen] = React.useState(false);
  const [accountPickerOpen, setAccountPickerOpen] = React.useState(false);
  const [monthPickerOpen, setMonthPickerOpen] = React.useState(false);
  const [aiDraftText, setAiDraftText] = React.useState('');
  const [aiDraftLoading, setAiDraftLoading] = React.useState(false);

  React.useEffect(() => {
    void wrapLoad(async () => {
      try {
        const catalog = await loadFinanceCatalogForAddScheduledExpense({ serverFallback: true });
        const accts = catalog.accounts;
        setAccounts(accts);
        if (!isEditMode && accts.length > 0) {
          setAccountId((prev) => prev || accts[0].id);
        }
        if (isEditMode) {
          const row = await getScheduledFinanceExpenseById(editId);
          if (!row) {
            toast.error('该定时支出可能已被删除。');
            router.back();
            return;
          }
          setName(row.name);
          setAmountText(row.amount.toFixed(2));
          setAccountId(row.accountId);
          setRepeatOption(row.repeatOption);
          setWeeklyDays(row.weeklyDays.length ? row.weeklyDays : [1]);
          setMonthlyDays(row.monthlyDays.length ? row.monthlyDays : [1]);
          const t = defaultScheduleTime();
          t.setHours(row.hour, row.minute, 0, 0);
          setScheduleTime(t);
          setTimesPerDay(row.timesPerDay);
          setIncludeInBudget(row.includeInBudget);
          setEnabled(row.enabled);
        } else if (hasAssistantDraft) {
          if (draftName) setName(draftName.slice(0, 40));
          if (draftAmount) {
            const n = Number(draftAmount);
            if (Number.isFinite(n) && n > 0) setAmountText(String(n));
          }
          const repeat: ScheduledExpenseRepeat =
            draftRepeat === 'weekly' || draftRepeat === 'daily' || draftRepeat === 'monthly'
              ? draftRepeat
              : 'monthly';
          setRepeatOption(repeat);
          const parsedDays = draftDays
            .split(',')
            .map((x) => parseInt(x.trim(), 10))
            .filter((n) => Number.isFinite(n));
          if (repeat === 'weekly') {
            const days = parsedDays.filter((d) => d >= 1 && d <= 7);
            setWeeklyDays(days.length ? days : [1]);
          } else if (repeat === 'monthly') {
            const days = parsedDays.filter((d) => d >= 1 && d <= 31);
            setMonthlyDays(days.length ? days : [1]);
          }
          const t = defaultScheduleTime();
          const h = parseInt(draftHour, 10);
          const m = parseInt(draftMinute, 10);
          t.setHours(Number.isFinite(h) ? Math.min(23, Math.max(0, h)) : 9, Number.isFinite(m) ? Math.min(59, Math.max(0, m)) : 0, 0, 0);
          setScheduleTime(t);
          if (draftIncludeInBudget === '0' || draftIncludeInBudget === 'false') {
            setIncludeInBudget(false);
          }
          if (draftAccountHint && accts.length > 0) {
            const matched = resolveFinanceAccountForAutoLedger(
              accts.map((a) => ({ id: a.id, name: a.name, account_no: a.account_no })),
              { accountName: draftAccountHint },
            );
            if (matched) setAccountId(matched.id);
          }
        } else if (templateKey) {
          const tpl = applyTemplate(templateKey);
          setName(tpl.name);
          setAmountText(tpl.amountText);
          setRepeatOption(tpl.repeatOption);
          setWeeklyDays(tpl.weeklyDays);
          setMonthlyDays(tpl.monthlyDays);
          const t = defaultScheduleTime();
          t.setHours(tpl.hour, tpl.minute, 0, 0);
          setScheduleTime(t);
        }
      } catch (e) {
        console.warn('Failed to load scheduled expense form:', e);
      } finally {
        setLoading(false);
      }
    });
  }, [
    draftAccountHint,
    draftAmount,
    draftDays,
    draftHour,
    draftIncludeInBudget,
    draftMinute,
    draftName,
    draftRepeat,
    editId,
    hasAssistantDraft,
    isEditMode,
    router,
    templateKey,
    wrapLoad,
  ]);

  const selectedAccount = accounts.find((a) => a.id === accountId) ?? null;
  const motionOn = foldAnimate && !loading;

  const previewItem = React.useMemo((): ScheduledFinanceExpense | null => {
    const amount = parseFloat(amountText.trim().replace(/,/g, ''));
    if (!Number.isFinite(amount) || amount <= 0) return null;
    return {
      id: editId || 'preview',
      name: name.trim() || '定时支出',
      amount,
      accountId: accountId || 'preview',
      repeatOption,
      weeklyDays: repeatOption === 'weekly' ? weeklyDays : [],
      monthlyDays: repeatOption === 'monthly' ? monthlyDays : [],
      hour: scheduleTime.getHours(),
      minute: scheduleTime.getMinutes(),
      timesPerDay,
      includeInBudget,
      enabled,
      createdAt: new Date().toISOString(),
    };
  }, [
    accountId,
    amountText,
    editId,
    enabled,
    includeInBudget,
    monthlyDays,
    name,
    repeatOption,
    scheduleTime,
    timesPerDay,
    weeklyDays,
  ]);

  const nextPreview = React.useMemo(() => {
    if (!previewItem || !enabled) return null;
    return findNextScheduledExpenseOccurrence(previewItem);
  }, [enabled, previewItem]);

  const headerTitle = isEditMode ? '编辑定时支出' : '添加定时支出';
  const headerSub =
    repeatOption === 'daily'
      ? 'SCHEDULE · DAILY'
      : repeatOption === 'weekly'
        ? 'SCHEDULE · WEEKLY'
        : 'SCHEDULE · MONTHLY';

  const toggleWeeklyDay = React.useCallback((day: number) => {
    setWeeklyDays((prev) => {
      if (prev.includes(day)) {
        const next = prev.filter((d) => d !== day);
        return next.length ? next : [day];
      }
      return [...prev, day].sort((a, b) => a - b);
    });
  }, []);

  const toggleMonthlyDay = React.useCallback((day: number) => {
    setMonthlyDays((prev) => {
      if (prev.includes(day)) {
        const next = prev.filter((d) => d !== day);
        return next.length ? next : [day];
      }
      return [...prev, day].sort((a, b) => a - b);
    });
  }, []);

  const handleAiFill = React.useCallback(async () => {
    const text = aiDraftText.trim();
    if (!text) {
      toast.warn('请先输入一句话，例如：每月 1 号扣房贷 5200 招行');
      return;
    }
    if (aiDraftLoading) return;
    setAiDraftLoading(true);
    try {
      const result = await parseFinanceScheduledExpenseFromText({
        text,
        accounts: accounts.map((a) => ({ name: a.name, account_no: a.account_no })),
      });
      if (!result.ok) {
        toast.warn(result.error || '未能解析定时支出');
        return;
      }
      const d = result.data;
      setName(d.name);
      setAmountText(String(d.amount));
      setRepeatOption(d.repeat_hint);
      if (d.repeat_hint === 'weekly') {
        setWeeklyDays(d.days.length ? d.days : [1]);
      } else if (d.repeat_hint === 'monthly') {
        setMonthlyDays(d.days.length ? d.days : [1]);
      }
      const t = defaultScheduleTime();
      t.setHours(d.hour, d.minute, 0, 0);
      setScheduleTime(t);
      setIncludeInBudget(d.include_in_budget);
      const matched = resolveFinanceAccountForAutoLedger(accounts, {
        accountName: d.account_hint,
        paymentAccountLabel: d.account_hint,
      });
      if (matched) setAccountId(matched.id);
      toast.success('已预填表单，请确认后保存');
    } catch (e) {
      toast.error(toUserMessage(e, 'AI 填入失败，请稍后重试'));
    } finally {
      setAiDraftLoading(false);
    }
  }, [accounts, aiDraftLoading, aiDraftText]);

  const handleSave = React.useCallback(async () => {
    const title = name.trim();
    if (!title) {
      toast.warn('请填写名称，例如：地铁通勤、Netflix 订阅、房租');
      return;
    }
    const amount = parseFloat(amountText.trim().replace(/,/g, ''));
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.warn('请输入大于 0 的金额。');
      return;
    }
    if (!accountId) {
      toast.warn('需要指定用哪张卡/账户支付。');
      return;
    }
    if (repeatOption === 'weekly' && weeklyDays.length === 0) {
      toast.warn('每周模式下至少选择一天。');
      return;
    }
    if (repeatOption === 'monthly' && monthlyDays.length === 0) {
      toast.warn('每月模式下至少选择一天。');
      return;
    }

    setSaving(true);
    try {
      await upsertScheduledFinanceExpense({
        id: isEditMode ? editId : newScheduledFinanceExpenseId(),
        name: title,
        amount,
        accountId,
        repeatOption,
        weeklyDays: repeatOption === 'weekly' ? weeklyDays : [],
        monthlyDays: repeatOption === 'monthly' ? monthlyDays : [],
        hour: scheduleTime.getHours(),
        minute: scheduleTime.getMinutes(),
        timesPerDay,
        includeInBudget,
        enabled,
      });
      scheduleRunScheduledFinanceExpenses('save');
      try {
        const { syncFinanceScheduledExpenseReminders } = await import(
          '@/lib/finance/finance-reminder-notifications'
        );
        await syncFinanceScheduledExpenseReminders();
      } catch {
        /* 提醒同步失败不阻断保存 */
      }
      setSavePop(true);
      toast.success('已保存并重新计算下次执行');
      router.back();
    } catch (e) {
      toast.error(toUserMessage(e, '保存失败，请稍后重试'));
    } finally {
      setSaving(false);
    }
  }, [
    accountId,
    amountText,
    editId,
    enabled,
    includeInBudget,
    isEditMode,
    monthlyDays,
    name,
    repeatOption,
    router,
    scheduleTime,
    timesPerDay,
    weeklyDays,
  ]);

  const canSave = !saving && !loading;
  const saveBarBottom = 10 + Math.max(insets.bottom, 8);
  const accountTail =
    selectedAccount?.account_no && selectedAccount.account_no.length >= 4
      ? ` · ${selectedAccount.account_no.slice(-4)}`
      : '';

  const monthlyDayLabel =
    monthlyDays.length === 0
      ? '未选'
      : monthlyDays.length === 1
        ? `${monthlyDays[0]} 日`
        : `${monthlyDays.length} 天`;


  return {
    accountId,
    accountPickerOpen,
    accountTail,
    accounts,
    aiDraftLoading,
    aiDraftText,
    amountText,
    bg,
    canSave,
    card,
    chipBg,
    chipBorder,
    chipIdle,
    draftAccountHint,
    draftAmount,
    draftDays,
    draftHour,
    draftIncludeInBudget,
    draftMinute,
    draftName,
    draftRepeat,
    editId,
    enabled,
    faint,
    ff,
    ffFonts,
    foldAnimate,
    handleAiFill,
    handleSave,
    hasAssistantDraft,
    headerScrim,
    headerSub,
    headerTitle,
    includeInBudget,
    insets,
    isDark,
    isEditMode,
    line,
    loading,
    monthPickerOpen,
    monthlyDayLabel,
    monthlyDays,
    motionOn,
    name,
    nextPreview,
    params,
    pine,
    previewItem,
    repeatOption,
    router,
    saveBarBottom,
    savePop,
    saving,
    scheduleTime,
    selectedAccount,
    setAccountId,
    setAccountPickerOpen,
    setAccounts,
    setAiDraftLoading,
    setAiDraftText,
    setAmountText,
    setEnabled,
    setIncludeInBudget,
    setLoading,
    setMonthPickerOpen,
    setMonthlyDays,
    setName,
    setRepeatOption,
    setSavePop,
    setSaving,
    setScheduleTime,
    setTimePickerOpen,
    setTimesPerDay,
    setWeeklyDays,
    subtle,
    templateKey,
    text,
    timePickerOpen,
    timesPerDay,
    toggleMonthlyDay,
    toggleWeeklyDay,
    weeklyDays,
    wrapLoad,
  };
}
