
import {
  parseCashFlowSectionSlug,
  useCashFlowProviderModel,
  useCashFlowShellModel,
  type CashFlowActiveTab,
  type CashFlowProviderModel,
  CASH_FLOW_SECTION_SLUGS,
} from '@/hooks/finance/use-cash-flow-screen';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CASH_FLOW_DASH_BG, CashFlowFoldDashboard } from './cash-flow-fold-dashboard';
import { CashFlowFoldDetail, type CashFlowDetailTab } from './cash-flow-fold-detail';
import { CashFlowFoldEntry } from './cash-flow-fold-entry';
import { CashFlowFoldLedger } from './cash-flow-fold-ledger';
import { CashFlowFoldSimulator } from './cash-flow-fold-simulator';
import { useFinanceFoldTheme } from '@/hooks/use-finance-fold-theme';

export type ActiveTab = CashFlowActiveTab;

export { CASH_FLOW_SECTION_SLUGS, parseCashFlowSectionSlug };

const CashFlowContext = React.createContext<CashFlowProviderModel | null>(null);

function useCashFlowContext() {
  const v = React.useContext(CashFlowContext);
  if (!v) throw new Error('CashFlowProvider missing');
  return v;
}

export function CashFlowProvider({ children }: { children: React.ReactNode }) {
  const model = useCashFlowProviderModel();
  return <CashFlowContext.Provider value={model}>{children}</CashFlowContext.Provider>;
}

export function CashFlowShell({ route }: { route: ActiveTab }) {
  const { state, setState, hydrated, metrics, showToast } = useCashFlowContext();
  const insets = useSafeAreaInsets();
  const { ff, isDark, fonts: ffFonts } = useFinanceFoldTheme();
  const {
    financeInsightsRefresh,
    reloadCashFlow,
    refreshControl,
    bindSimSave,
    simSaveRef,
    navigateToSection,
    headerTitle,
    headerSub,
    router,
  } = useCashFlowShellModel(route, setState);

  const isDash = route === 'dashboard';
  const bg = isDash ? CASH_FLOW_DASH_BG : ff.paper;
  const text = isDash ? '#F6F0E3' : ff.ink;
  const subtle = isDash ? '#9FB5A8' : ff.muted;
  const border = isDash ? 'rgba(235,219,189,0.12)' : ff.line;
  const headerScrim = isDash ? 'rgba(23,43,36,0.96)' : isDark ? 'rgba(23,43,36,0.94)' : 'rgba(243,238,228,0.94)';

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: bg }]} edges={['left', 'right']}>
      <View
        style={[
          styles.header,
          {
            borderBottomColor: border,
            backgroundColor: headerScrim,
            paddingTop: insets.top,
          },
        ]}>
        {route !== 'dashboard' ? (
          <View style={styles.headerDetailRow}>
            <Pressable
              onPress={() => router.back()}
              hitSlop={8}
              style={({ pressed }) => [styles.headerIconBtn, pressed && { opacity: 0.75 }]}>
              <MaterialIcons name="arrow-back-ios-new" size={18} color={subtle} />
            </Pressable>
            <View style={styles.headerDetailMid}>
              <Text style={[styles.headerTitle, { color: text, fontFamily: ffFonts.serif }]}>{headerTitle}</Text>
              {headerSub ? <Text style={[styles.headerSub, { color: subtle }]}>{headerSub}</Text> : null}
            </View>
            {route === 'entry' ? (
              <Pressable
                onPress={() => showToast('保存为常用模板', 'success')}
                style={({ pressed }) => [styles.headerPill, { borderColor: border, opacity: pressed ? 0.8 : 1 }]}>
                <MaterialIcons name="repeat" size={12} color={subtle} />
                <Text style={[styles.headerPillText, { color: subtle }]}>模板</Text>
              </Pressable>
            ) : route === 'ledger' ? (
              <Pressable
                onPress={() => router.push('/assets')}
                style={({ pressed }) => [styles.headerPill, { borderColor: border, opacity: pressed ? 0.8 : 1 }]}>
                <Text style={[styles.headerPillText, { color: subtle }]}>真实资产</Text>
                <MaterialIcons name="chevron-right" size={14} color={subtle} />
              </Pressable>
            ) : route === 'simulator' ? (
              <Pressable
                onPress={() => simSaveRef.current?.() ?? showToast('模拟已保存', 'success')}
                style={({ pressed }) => [styles.headerPill, { borderColor: border, opacity: pressed ? 0.8 : 1 }]}>
                <Text style={[styles.headerPillText, { color: subtle }]}>保存</Text>
              </Pressable>
            ) : route.startsWith('detail_') ? (
              <Pressable
                onPress={() => navigateToSection('simulator')}
                style={({ pressed }) => [styles.headerPill, { borderColor: border, opacity: pressed ? 0.8 : 1 }]}>
                <Text style={[styles.headerPillText, { color: subtle }]}>模拟调整</Text>
              </Pressable>
            ) : (
              <View style={{ width: 56 }} />
            )}
          </View>
        ) : (
          <View style={styles.headerDashRow}>
            <Pressable
              onPress={() => router.back()}
              hitSlop={8}
              style={({ pressed }) => [styles.headerIconBtn, pressed && { opacity: 0.7 }]}>
              <MaterialIcons name="arrow-back-ios-new" size={18} color={subtle} />
            </Pressable>
            <View style={styles.headerDashMid}>
              <Text style={[styles.headerTitle, { color: '#F7F0E2', fontFamily: ffFonts.serif }]}>{headerTitle}</Text>
              <Text style={[styles.headerSub, { color: '#9FB5A8' }]}>{headerSub}</Text>
            </View>
            <View style={styles.headerDashActions}>
              <Pressable
                onPress={() => showToast('模型设置', 'success')}
                style={({ pressed }) => [styles.headerIconBtnSoft, pressed && { opacity: 0.75 }]}>
                <MaterialIcons name="settings" size={18} color="#C9D6CE" />
              </Pressable>
              <Pressable
                onPress={() => {
                  void reloadCashFlow().then(() => showToast('已刷新现金流', 'success'));
                }}
                style={({ pressed }) => [styles.headerIconBtnSoft, pressed && { opacity: 0.75 }]}>
                <MaterialIcons name="sync" size={18} color="#C9D6CE" />
              </Pressable>
            </View>
          </View>
        )}
      </View>

      {!hydrated ? (
        <View style={[styles.cashFlowLoading, { paddingBottom: 28 + insets.bottom }]}>
          <ActivityIndicator size="large" color={subtle} />
          <Text style={[styles.cashFlowLoadingText, { color: subtle }]}>正在读取现金流数据…</Text>
        </View>
      ) : (
        <ScrollView
          refreshControl={refreshControl}
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 28 + insets.bottom }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {route === 'dashboard' ? (
            <CashFlowFoldDashboard
              state={state}
              metrics={metrics}
              onNavigate={navigateToSection}
              financeInsightsRefresh={financeInsightsRefresh}
            />
          ) : null}
          {route === 'entry' ? (
            <CashFlowFoldEntry state={state} metrics={metrics} setState={setState} showToast={showToast} />
          ) : null}
          {route === 'ledger' ? (
            <CashFlowFoldLedger
              state={state}
              metrics={metrics}
              onOpenAssets={() => router.push('/assets')}
            />
          ) : null}
          {route === 'simulator' ? (
            <CashFlowFoldSimulator
              state={state}
              currentMetrics={metrics}
              showToast={showToast}
              onSaveRequest={bindSimSave}
            />
          ) : null}
          {route.startsWith('detail_') ? (
            <CashFlowFoldDetail
              detailType={route as CashFlowDetailTab}
              state={state}
              metrics={metrics}
              setState={setState}
              showToast={showToast}
              onSimulate={() => navigateToSection('simulator')}
            />
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  cashFlowLoading: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 12 },
  cashFlowLoadingText: { fontSize: 14, textAlign: 'center' },
  header: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerDetailRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerDetailMid: { flex: 1, alignItems: 'center', paddingHorizontal: 8 },
  headerDashRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerDashMid: { flex: 1, paddingHorizontal: 8 },
  headerDashActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconBtnSoft: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  headerPill: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerPillText: { fontSize: 11, fontWeight: '700' },
  headerTitle: { fontSize: 17, fontWeight: '800', letterSpacing: 0.3 },
  headerSub: { fontSize: 10, letterSpacing: 0.8, marginTop: 2, textTransform: 'uppercase' },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 16 },
});
