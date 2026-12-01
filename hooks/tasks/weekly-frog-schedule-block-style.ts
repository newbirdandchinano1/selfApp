import type { SchedulePlacementRow } from '@/lib/schedule/types';
import { isStandaloneTodoTask } from '@/hooks/bridges/standalone-todo-task';
import type { ScheduleBlockKind, SubjectLookup } from '@/components/tasks/weekly-frog-schedule/types';

/** 占用 → 色种类：独立待办走 todo，项目本体走 proj，项目任务走 frog */
export function blockKindForPlacement(
  placement: SchedulePlacementRow,
  lookup: SubjectLookup,
): ScheduleBlockKind {
  if (placement.subjectKind === 'project') return 'proj';
  const task = lookup.tasks.find((t) => t.id === placement.subjectId);
  if (task && isStandaloneTodoTask(task)) return 'todo';
  return 'frog';
}

export function scheduleBlockStyle(
  kind: ScheduleBlockKind,
  opts: { isPast: boolean; allDone: boolean; isDark: boolean },
): {
  backgroundColor: string;
  borderColor: string;
  borderStyle: 'solid' | 'dashed';
  titleColor: string;
  metaColor: string;
  /** 完成块用浅底，勾选图标用深色 */
  doneOnLight: boolean;
} {
  // 已完成：整体退饱和 / 浅底，和未完成的实色块一眼可分（不止删除线）
  if (opts.allDone) {
    if (kind === 'habit') {
      return {
        backgroundColor: opts.isDark ? 'rgba(180,190,170,0.16)' : 'rgba(218,224,212,0.78)',
        borderColor: opts.isDark ? 'rgba(150,160,140,0.4)' : '#C2C9BB',
        borderStyle: 'dashed',
        titleColor: opts.isDark ? 'rgba(168,175,166,0.92)' : '#8A9388',
        metaColor: opts.isDark ? 'rgba(168,175,166,0.55)' : 'rgba(138,147,136,0.72)',
        doneOnLight: true,
      };
    }
    if (kind === 'todo') {
      return {
        backgroundColor: opts.isDark ? 'rgba(200,190,170,0.16)' : 'rgba(232,226,214,0.82)',
        borderColor: opts.isDark ? 'rgba(180,170,150,0.4)' : '#D0C8B6',
        borderStyle: 'solid',
        titleColor: opts.isDark ? 'rgba(180,170,150,0.9)' : '#9A9080',
        metaColor: opts.isDark ? 'rgba(180,170,150,0.55)' : 'rgba(154,144,128,0.72)',
        doneOnLight: true,
      };
    }
    if (kind === 'proj') {
      return {
        backgroundColor: opts.isDark ? 'rgba(180,188,176,0.16)' : 'rgba(220,224,216,0.82)',
        borderColor: opts.isDark ? 'rgba(160,168,155,0.4)' : '#C5CBBE',
        borderStyle: 'solid',
        titleColor: opts.isDark ? 'rgba(168,175,166,0.9)' : '#8A9388',
        metaColor: opts.isDark ? 'rgba(168,175,166,0.55)' : 'rgba(138,147,136,0.72)',
        doneOnLight: true,
      };
    }
    // frog 完成：浅百合绿底，对比未完成的深绿实色块
    return {
      backgroundColor: opts.isDark ? 'rgba(201,217,163,0.22)' : 'rgba(201,217,163,0.78)',
      borderColor: opts.isDark ? 'rgba(127,160,111,0.4)' : '#A8C08E',
      borderStyle: 'solid',
      titleColor: opts.isDark ? 'rgba(197,211,188,0.88)' : '#4B6048',
      metaColor: opts.isDark ? 'rgba(197,211,188,0.55)' : 'rgba(75,96,72,0.68)',
      doneOnLight: true,
    };
  }
  if (kind === 'habit') {
    // `.blk.habit`
    return {
      backgroundColor: opts.isDark ? 'rgba(226,236,211,0.28)' : 'rgba(226,236,211,0.8)',
      borderColor: opts.isDark ? 'rgba(175,195,142,0.55)' : '#AFC38E',
      borderStyle: 'dashed',
      titleColor: opts.isDark ? '#C5D6B4' : '#4C653F',
      metaColor: opts.isDark ? 'rgba(197,214,180,0.7)' : 'rgba(76,101,63,0.72)',
      doneOnLight: false,
    };
  }
  if (kind === 'todo') {
    // `.blk.todo`
    return {
      backgroundColor: opts.isDark ? 'rgba(246,232,204,0.28)' : 'rgba(246,232,204,0.88)',
      borderColor: opts.isDark ? 'rgba(230,204,162,0.55)' : '#E6CCA2',
      borderStyle: 'solid',
      titleColor: opts.isDark ? '#E2C896' : '#7A5B2D',
      metaColor: opts.isDark ? 'rgba(226,200,150,0.7)' : 'rgba(122,91,45,0.72)',
      doneOnLight: false,
    };
  }
  if (kind === 'proj') {
    // `.blk.proj`
    return {
      backgroundColor: opts.isDark ? 'rgba(230,236,224,0.22)' : 'rgba(230,236,224,0.9)',
      borderColor: opts.isDark ? 'rgba(200,211,190,0.5)' : '#C8D3BE',
      borderStyle: 'solid',
      titleColor: opts.isDark ? '#C5D3BC' : '#4B6048',
      metaColor: opts.isDark ? 'rgba(197,211,188,0.7)' : 'rgba(75,96,72,0.72)',
      doneOnLight: false,
    };
  }
  // `.blk.frog`：过去未完成略降饱和，仍保持深绿实色（与「已完成浅底」区分）
  if (opts.isPast) {
    return {
      backgroundColor: opts.isDark ? 'rgba(75,106,81,0.55)' : '#4B6A51',
      borderColor: opts.isDark ? 'rgba(127,160,111,0.28)' : 'rgba(55,82,61,0.35)',
      borderStyle: 'solid',
      titleColor: opts.isDark ? 'rgba(244,242,227,0.85)' : '#F4F2E3',
      metaColor: opts.isDark ? 'rgba(244,242,227,0.55)' : 'rgba(244,242,227,0.72)',
      doneOnLight: false,
    };
  }
  return {
    backgroundColor: opts.isDark ? 'rgba(53,96,74,0.88)' : '#35604A',
    borderColor: opts.isDark ? 'rgba(169,199,185,0.2)' : 'rgba(36,68,55,0.22)',
    borderStyle: 'solid',
    titleColor: '#F5F3E7',
    metaColor: 'rgba(245,243,231,0.72)',
    doneOnLight: false,
  };
}
