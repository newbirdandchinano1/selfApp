/**
 * 任务页视觉壳：主题色、入场动画、键盘避让、分段面板态。
 * 主 Hook（use-tasks-screen）只接线本 Hook；无业务写入。
 */
import type { ProjectListFlatItem } from '@/components/tasks/tasks-project-list-item';
import { useTaskStatusToneColors } from '@/hooks/tasks/use-task-status-tone-colors';
import { FOLD_MOTION_EASE } from '@/hooks/fold-motion';
import {
  Spacing,
  getMinTouchTarget,
  getTaskUiColors,
} from '@/constants/design-tokens';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import { useWeatherAwareTaskFoldTheme } from '@/hooks/use-weather-aware-fold-theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { useHomeSkeletonReveal } from '@/hooks/use-home-skeleton-reveal';
import { useNotificationSourceBadges } from '@/hooks/use-notification-source-badges';
import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import { tasksScreenStyles as styles } from '@/hooks/tasks/tasks-screen.styles';
import type { TasksDayBoundary } from '@/lib/tasks/tasks-logical-day';
import React from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Keyboard,
  LayoutAnimation,
  Platform,
  FlatList,
  UIManager,
  View,
  useWindowDimensions,
  type KeyboardEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const HABIT_CARD_GAP = 10;
function habitGridColumnsForWidth(w: number): number {
  if (w >= 900) return 4;
  if (w >= 600) return 3;
  return 2;
}

export type UseTasksScreenChromeParams = {
  tasksFullPageSkeletonPending: boolean;
  dayBoundary: TasksDayBoundary;
  projectTab: string;
};

export function useTasksScreenChrome(params: UseTasksScreenChromeParams) {
  const { tasksFullPageSkeletonPending, dayBoundary, projectTab } = params;

  const { enabled: reduceMotion, ready: motionReady } = useReducedMotionState();
  const sourceBadges = useNotificationSourceBadges();
  const { width: windowWidth } = useWindowDimensions();
  const habitGridColumns = habitGridColumnsForWidth(windowWidth);
  /** 桌面端（web 宽屏）：两栏布局——左列日程表，右列 Tab 窗格（项目/待办/小习惯） */
  const isWideTwoPane = Platform.OS === 'web' && windowWidth >= 1100;
  /** Measured width of the habit grid row — avoids guessing padding (tabs / safe area / web max-width). */
  const [habitItemsRowWidth, setHabitItemsRowWidth] = React.useState(0);
  const habitGridItemWidth = React.useMemo(() => {
    const gap = HABIT_CARD_GAP;
    const cols = habitGridColumns;
    const rowWidth =
      habitItemsRowWidth > 1
        ? habitItemsRowWidth
        : Math.max(120, windowWidth - Spacing.md * 2 - Spacing['4xl'] * 2);
    return (rowWidth - gap * (cols - 1)) / cols;
  }, [habitGridColumns, habitItemsRowWidth, windowWidth]);

  const onHabitItemsRowLayout = React.useCallback((e: { nativeEvent: { layout: { width: number } } }) => {
    const w = e.nativeEvent.layout.width;
    setHabitItemsRowWidth((prev) => (Math.abs(prev - w) < 0.5 ? prev : w));
  }, []);

  const tasksContentRevealDoneRef = React.useRef(false);
  const {
    showSkeleton: showTasksSkeleton,
    skeletonMounted: tasksSkeletonMounted,
    skeletonOpacity: tasksSkeletonOpacity,
    contentOpacity: tasksContentOpacity,
  } = useHomeSkeletonReveal(tasksFullPageSkeletonPending);

  const { colors, isDark, shadows } = useAppTheme();
  const { tf, pageBackground, atmosphereActive } = useWeatherAwareTaskFoldTheme();
  const taskStatusTones = useTaskStatusToneColors();
  const taskUi = getTaskUiColors(isDark);
  const habitBreakSuccess = taskUi.habitBreakSuccess;
  /** level 0..4 对应 5 档；图例多一格 heat5 表示「多」顶端 */
  const livePulse = React.useRef(new Animated.Value(0)).current;
  /** 默认「待办」= index 1；与 secondaryPane 初值对齐 */
  const paneInd = React.useRef(new Animated.Value(1)).current;
  const touchTarget = getMinTouchTarget(Platform.OS);
  const insets = useSafeAreaInsets();
  const maxFontScale = 1.35;

  /** 项目 / 待办 / 小习惯并排分段，一次只展示一块 */
  const [secondaryPane, setSecondaryPane] = React.useState<'habits' | 'todos' | 'projects'>('todos');
  /** 键盘占用高度：用于主列表底部留白，避免快捷待办被键盘挡住后无法滚到位 */
  const [mainScrollKeyboardPad, setMainScrollKeyboardPad] = React.useState(0);
  const mainScrollRef = React.useRef<FlatList<ProjectListFlatItem>>(null);
  const quickTodoAnchorRef = React.useRef<React.ComponentRef<typeof View> | null>(null);
  const mainScrollOffsetYRef = React.useRef(0);
  const keyboardHeightRef = React.useRef(0);
  const quickTodoInputFocusedRef = React.useRef(false);

  const scrollQuickTodoAboveKeyboard = React.useCallback(() => {
    const kb = keyboardHeightRef.current;
    if (kb <= 0) return;
    const node = quickTodoAnchorRef.current;
    if (!node || typeof node.measureInWindow !== 'function') return;
    node.measureInWindow((x: number, y: number, w: number, h: number) => {
      const winH = Dimensions.get('window').height;
      const margin = 16;
      const visibleBottom = winH - kb - margin;
      const inputBottom = y + h;
      if (inputBottom <= visibleBottom) return;
      const delta = inputBottom - visibleBottom;
      const nextY = mainScrollOffsetYRef.current + delta;
      mainScrollRef.current?.scrollToOffset({ offset: Math.max(0, nextY), animated: true });
    });
  }, []);

  React.useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const winH = Dimensions.get('window').height;
    const onShow = (e: KeyboardEvent) => {
      const { height, screenY } = e.endCoordinates;
      let h = Math.max(0, Math.round(height));
      if (Platform.OS === 'ios' && screenY > 0 && screenY < winH) {
        const fromScreenY = Math.max(0, Math.round(winH - screenY));
        h = Math.min(h, fromScreenY);
      }
      keyboardHeightRef.current = h;
      setMainScrollKeyboardPad(h);
      if (quickTodoInputFocusedRef.current) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            scrollQuickTodoAboveKeyboard();
          });
        });
      }
    };
    const onHide = () => {
      keyboardHeightRef.current = 0;
      setMainScrollKeyboardPad(0);
    };
    const subShow = Keyboard.addListener(showEvent, onShow);
    const subHide = Keyboard.addListener(hideEvent, onHide);
    return () => {
      subShow.remove();
      subHide.remove();
    };
  }, [scrollQuickTodoAboveKeyboard]);

  const pageFadeAnim = React.useRef(new Animated.Value(0)).current;
  const pageTranslateAnim = React.useRef(new Animated.Value(18)).current;
  /** 项目面板透明度/位移。初值即终态，避免首次进入被分段 effect 从 0 再拉一次。 */
  const projectAnim = React.useRef(new Animated.Value(1)).current;
  const bgFloatAnim = React.useRef(new Animated.Value(0)).current;
  /** 作废进行中的 projectAnim 回调，保证同一时刻只有这一处 effect 能写入。 */
  const projectIntroGenRef = React.useRef(0);
  /** 已经播放过入场的项目分类。未真正开播前不推进，避免 effect 重跑丢掉这一次。 */
  const projectIntroTabRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (tasksFullPageSkeletonPending) return;

    const snapPage = () => {
      pageFadeAnim.stopAnimation();
      pageTranslateAnim.stopAnimation();
      pageFadeAnim.setValue(1);
      pageTranslateAnim.setValue(0);
      tasksContentOpacity.setValue(1);
      tasksContentRevealDoneRef.current = true;
    };

    // 已揭示过或减少动态 / 偏好未就绪：只保证终态，禁止再把 pageFadeAnim 打回 0
    if (tasksContentRevealDoneRef.current || !motionReady || reduceMotion) {
      snapPage();
      return;
    }

    snapPage();
  }, [
    tasksFullPageSkeletonPending,
    motionReady,
    pageFadeAnim,
    pageTranslateAnim,
    reduceMotion,
    tasksContentOpacity,
  ]);

  /**
   * projectAnim 的唯一写入者。
   * 首次内容就绪只停在终态；项目分类变化且项目面板可见时才从 0.9 spring 到 1。
   * 面板不可见时不在后台播放，等切回项目面板再播一次。
   */
  React.useEffect(() => {
    if (tasksFullPageSkeletonPending) return;

    if (!motionReady) {
      projectAnim.stopAnimation();
      projectAnim.setValue(1);
      return;
    }

    const snapProjectPane = () => {
      projectIntroGenRef.current += 1;
      projectAnim.stopAnimation();
      projectAnim.setValue(1);
    };

    if (reduceMotion) {
      projectIntroTabRef.current = projectTab;
      snapProjectPane();
      return;
    }

    const introTab = projectIntroTabRef.current;
    if (introTab === null || introTab === projectTab || secondaryPane !== 'projects') {
      if (introTab === null || introTab === projectTab) {
        projectIntroTabRef.current = projectTab;
      }
      snapProjectPane();
      return;
    }

    const fromTab = introTab;
    projectIntroTabRef.current = projectTab;
    const gen = projectIntroGenRef.current + 1;
    projectIntroGenRef.current = gen;
    let introStarted = false;
    projectAnim.stopAnimation(() => {
      if (projectIntroGenRef.current !== gen) return;
      introStarted = true;
      projectAnim.setValue(0.9);
      Animated.spring(projectAnim, {
        toValue: 1,
        speed: 18,
        bounciness: 7,
        useNativeDriver: true,
      }).start();
    });

    return () => {
      projectIntroGenRef.current += 1;
      if (!introStarted && projectIntroTabRef.current === projectTab) {
        projectIntroTabRef.current = fromTab;
      }
      projectAnim.stopAnimation();
    };
  }, [tasksFullPageSkeletonPending, motionReady, projectAnim, projectTab, reduceMotion, secondaryPane]);

  React.useEffect(() => {
    if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
  }, []);

  React.useEffect(() => {
    if (!motionReady || reduceMotion) {
      bgFloatAnim.stopAnimation();
      bgFloatAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bgFloatAnim, {
          toValue: 1,
          duration: 3200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(bgFloatAnim, {
          toValue: 0,
          duration: 3200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      bgFloatAnim.stopAnimation();
    };
  }, [bgFloatAnim, motionReady, reduceMotion]);

  React.useEffect(() => {
    if (reduceMotion || !motionReady) {
      livePulse.setValue(1);
      return;
    }
    livePulse.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(livePulse, {
          toValue: 1,
          duration: TaskFoldMotion.livePulse / 2,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(livePulse, {
          toValue: 0,
          duration: TaskFoldMotion.livePulse / 2,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      livePulse.stopAnimation();
    };
  }, [livePulse, motionReady, reduceMotion]);

  React.useEffect(() => {
    const idx = secondaryPane === 'projects' ? 0 : secondaryPane === 'todos' ? 1 : 2;
    if (reduceMotion || !motionReady) {
      paneInd.setValue(idx);
      return;
    }
    const anim = Animated.timing(paneInd, {
      toValue: idx,
      duration: TaskFoldMotion.paneInd,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [motionReady, paneInd, reduceMotion, secondaryPane]);

  const selectSecondaryPane = React.useCallback((pane: 'habits' | 'todos' | 'projects') => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSecondaryPane(pane);
  }, []);

  const bg = pageBackground;
  /**
   * 氛围夜间：侧滑行与分区壳同为 60% 玻璃；操作条用 SwipeActionsReveal 按 progress 显隐。
   * 无氛围：侧滑仍用不透明实底盖钮。
   */
  const swipeCoverBg = isDark ? '#1B2621' : '#FFFCF5';
  const swipeBg = atmosphereActive && isDark ? tf.paper2 : swipeCoverBg;
  const card = isDark ? (atmosphereActive ? tf.card : tf.paper2) : tf.card;
  const modalCardBg = isDark ? colors.accentCard : card;
  const soft = colors.input;
  const outline = tf.muted;
  const outlineVariant = tf.line;
  const primary = tf.pond;
  const secondary = tf.frog;
  const tertiary = colors.tertiary;
  const error = colors.danger;
  const success = tf.frog;
  const dayBoundaryLabel = `${String(dayBoundary.hour).padStart(2, '0')}:${String(dayBoundary.minute).padStart(2, '0')}`;
  const projectDoneSurface = isDark ? colors.surfaceMuted : colors.capsule;
  /** 已放弃项目：红色底，与完成绿底区分 */
  const projectCancelledSurface = isDark ? taskUi.overdueSurface : taskUi.dangerSoftWash;

  /**
   * 氛围分区壳：日间米白实底；夜间墨绿玻璃不透明度 60%。
   * 无氛围时沿用原纸色卡。
   */
  const atmosphereShellBg = atmosphereActive
    ? isDark
      ? tf.cardSoft
      : tf.card
    : card;
  const atmosphereShellBorder = atmosphereActive
    ? isDark
      ? tf.line
      : 'rgba(216,205,187,0.75)'
    : colors.outline;
  const sectionCardStyle = React.useMemo(
    () => [
      styles.sectionCard,
      atmosphereActive ? null : shadows.card,
      {
        backgroundColor: atmosphereShellBg,
        borderColor: atmosphereShellBorder,
      },
    ],
    [atmosphereActive, atmosphereShellBg, atmosphereShellBorder, shadows.card],
  );
  /** 次要分区：无阴影卡片壳，仅用顶部分隔线区分 */
  const stackedSectionStyle = React.useMemo(
    () => [styles.section, styles.stackedSection, { borderTopColor: colors.outline }],
    [colors.outline],
  );
  /**
   * 待办行面：氛围夜间走 60% 玻璃；无氛围实底。
   * 合上时侧滑钮靠 SwipeActionsReveal 隐藏，不依赖实色遮盖。
   */
  const todoListSurface =
    atmosphereActive && isDark
      ? tf.paper2
      : isDark
        ? swipeCoverBg
        : 'rgba(255,252,245,0.92)';
  /** 设计稿 `.card.panes`：三窗格统一暖纸/玻璃卡片（强制无阴影） */
  const panesCardStyle = React.useMemo(
    () => [
      styles.panesCard,
      {
        backgroundColor: atmosphereActive
          ? isDark
            ? tf.cardSoft
            : tf.card
          : todoListSurface,
        borderColor: isDark ? tf.line : 'rgba(216,205,187,0.75)',
        shadowColor: 'transparent',
        shadowOpacity: 0,
        shadowRadius: 0,
        shadowOffset: { width: 0, height: 0 },
        elevation: 0,
      },
    ],
    [atmosphereActive, isDark, tf.card, tf.cardSoft, tf.line, todoListSurface],
  );

  const emptyCardBg = isDark ? colors.surfaceMuted : colors.surfaceSubtle;

  return {
    bg,
    bgFloatAnim,
    card,
    colors,
    dayBoundaryLabel,
    emptyCardBg,
    error,
    habitBreakSuccess,
    habitGridItemWidth,
    insets,
    isDark,
    isWideTwoPane,
    mainScrollKeyboardPad,
    mainScrollOffsetYRef,
    mainScrollRef,
    maxFontScale,
    modalCardBg,
    motionReady,
    onHabitItemsRowLayout,
    outline,
    outlineVariant,
    pageBackground,
    pageFadeAnim,
    pageTranslateAnim,
    panesCardStyle,
    primary,
    projectAnim,
    projectCancelledSurface,
    projectDoneSurface,
    quickTodoAnchorRef,
    quickTodoInputFocusedRef,
    reduceMotion,
    scrollQuickTodoAboveKeyboard,
    secondary,
    secondaryPane,
    selectSecondaryPane,
    sectionCardStyle,
    showTasksSkeleton,
    soft,
    sourceBadges,
    stackedSectionStyle,
    success,
    swipeBg,
    taskStatusTones,
    taskUi,
    tasksContentOpacity,
    tasksSkeletonMounted,
    tasksSkeletonOpacity,
    tertiary,
    tf,
    todoListSurface,
    touchTarget,
    windowWidth,
  };
}
