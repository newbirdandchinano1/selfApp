/**
 * projectCompletionLogDetailScreenStyles（2.G.7）。
 */
import { AppIcon } from '@/components/ui/app-icon';
import { AiCompletionLogCommentSheet } from '@/components/profile/ai-completion-log-comment-sheet';
import { FoldRiseIn, FOLD_MOTION_SPRING, useFoldMotionGate } from '@/hooks/fold-motion';
import { foldFonts } from '@/constants/review-fold-theme';
import { buildSourceFlow, formatDetailDateLine, formatDetailSubtitleYmd } from '@/hooks/bridges/project-completion-archive-ui';
import { toast } from '@/lib/app-feedback';
import { formatPoints } from '@/lib/reward-points';
import { formatCompletionArchiveCode, loadProjectCompletionLogById, parseCompletionLogTagNames, type ProjectCompletionLogRow } from '@/hooks/profile/project-completion-logs-entity-writes';
import * as Clipboard from 'expo-clipboard';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFoldTheme } from '@/hooks/use-fold-theme';

const projectCompletionLogDetailScreenStyles = StyleSheet.create({
  safe: {
    flex: 1
  },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 10,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center'
  },
  appBarTitleWrap: {
    flex: 1,
    minWidth: 0
  },
  appTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.2
  },
  appSub: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: '600'
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24
  },
  scroll: {
    paddingHorizontal: 15,
    paddingTop: 10,
    gap: 8
  },
  hero: {
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 14,
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative'
  },
  heroGlow: {
    position: 'absolute',
    top: -40,
    left: '15%',
    right: '15%',
    height: 120,
    borderRadius: 80,
    backgroundColor: 'rgba(226,240,230,0.9)'
  },
  stampWrap: {
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8
  },
  stampRing: {
    position: 'absolute',
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    borderStyle: 'dashed'
  },
  stamp: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center'
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: 0.2,
    marginBottom: 4
  },
  adate: {
    fontSize: 11,
    color: '#9AA097',
    letterSpacing: 0.3
  },
  apoints: {
    marginTop: 8,
    fontSize: 22,
    fontWeight: '700',
    color: '#3E7A5E'
  },
  apointsUnit: {
    fontSize: 11,
    color: '#9AA097',
    fontWeight: '400'
  },
  archMeta: {
    flexDirection: 'row',
    gap: 14,
    marginTop: 8
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  metaText: {
    fontSize: 11,
    color: '#7A857D',
    fontWeight: '600'
  },
  aiCommentBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#BFD4C6',
    backgroundColor: '#EAF3EC'
  },
  aiCommentText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#35624F'
  },
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 11
  },
  rowline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#4F5C53'
  },
  cardHint: {
    fontSize: 11,
    color: '#A0A69D'
  },
  tag: {
    height: 18,
    paddingHorizontal: 6,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center'
  },
  tagText: {
    fontSize: 10,
    fontWeight: '700'
  },
  flowNode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 5
  },
  fi: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center'
  },
  ft: {
    fontSize: 12,
    fontWeight: '700',
    color: '#3F4C44',
    lineHeight: 17
  },
  fs: {
    fontSize: 10,
    color: '#9A9F97',
    marginTop: 2
  },
  trailing: {
    fontSize: 10,
    color: '#A0A69D'
  },
  flowLine: {
    width: 1,
    height: 10,
    backgroundColor: '#DDD4C4',
    marginLeft: 12
  },
  flowEnd: {
    marginTop: 6,
    backgroundColor: '#FBEEDC',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 7
  },
  flowEndText: {
    fontSize: 11,
    color: '#8A6222',
    lineHeight: 16
  },
  tpills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 8
  },
  tpillOn: {
    height: 26,
    paddingHorizontal: 9,
    borderRadius: 7,
    backgroundColor: '#E7EFE9',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#BFD4C6',
    alignItems: 'center',
    justifyContent: 'center'
  },
  tpillOnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#3C5C4D'
  },
  noteQuoteWrap: {
    position: 'relative',
    paddingTop: 6,
    paddingLeft: 2
  },
  noteQuoteMark: {
    position: 'absolute',
    left: 0,
    top: -2,
    fontSize: 28,
    color: '#CFC3AE',
    fontFamily: foldFonts.serif
  },
  noteQuote: {
    fontSize: 14,
    lineHeight: 22,
    color: '#506057',
    paddingLeft: 10
  },
  pointRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 5,
    marginTop: 4
  },
  pointLabel: {
    fontSize: 12,
    color: '#7A857D'
  },
  pointVal: {
    fontSize: 13,
    fontWeight: '700'
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 6
  },
  netLabel: {
    fontSize: 12,
    fontWeight: '800'
  },
  netVal: {
    fontSize: 16,
    fontWeight: '700'
  },
  readOnly: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E4DAC9',
    borderStyle: 'dashed'
  },
  readOnlyText: {
    flex: 1,
    fontSize: 11,
    color: '#9AA097',
    lineHeight: 15
  },
  ghostBtn: {
    height: 42,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,252,245,0.55)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4
  },
  ghostBtnText: {
    fontSize: 13,
    fontWeight: '700'
  },
  formFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 6
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3
  },
  formFootText: {
    fontSize: 11,
    color: '#9BA099'
  }
});

export { projectCompletionLogDetailScreenStyles };
