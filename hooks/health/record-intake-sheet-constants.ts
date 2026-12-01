import { Dimensions, Easing } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import type { ManualType, TabKey } from '@/components/health/record-intake-sheet/types';
import React from 'react';

export const { height: screenHeight } = Dimensions.get('window');

export const AI_TEXT_MAX = 500;

/** 对齐设计稿 Token：`--ease` / `--spring` */
export const HEALTH_MOTION_EASE = Easing.bezier(0.22, 1, 0.36, 1);
export const HEALTH_MOTION_SPRING = Easing.bezier(0.34, 1.56, 0.64, 1);
/** AI 评价流式：22ms/字（设计稿 03） */
export const AI_EVAL_STREAM_MS = 22;
/** 四项数值错峰：45ms（设计稿 03 / N08） */
export const NUTRIENT_POP_STAGGER_MS = 45;
export const WAND_IDLE_SPIN_MS = 2400;
export const WAND_BUSY_SPIN_MS = 1000;
export const WAND_SPARK_COUNT = 10;
export const SAVE_BURST_COUNT = 12;
/** 拍照扫描线往返（设计稿 04 / 8.1） */
export const PHOTO_SCAN_LOOP_MS = 2400;
/** 非食物错误卡轻抖（设计稿 04） */
export const PHOTO_ERR_SHAKE_MS = 300;
export const PHOTO_SCAN_GLOW = '#F4D9A8';
export const PHOTO_NOT_FOOD_CODE = 'E_NOT_FOOD';
/** 手动 Tab：键盘/类型错峰入场（设计稿 anim-item / riseIn） */
export const MANUAL_ENTER_MS = 420;
export const MANUAL_ENTER_STAGGER_MS = 45;
export const MANUAL_ENTER_RISE_PX = 12;
/** 切营养类型：指示器弹簧位移（设计稿 05 / N10） */
export const MANUAL_TYPE_INDICATOR_MS = 220;
/** 数字块 bump（设计稿 bignumBump / N09） */
export const BIGNUM_BUMP_MS = 220;
/** 光标闪烁（设计稿 05） */
export const CARET_BLINK_MS = 1100;

export const MANUAL_TYPE_ORDER: ManualType[] = ['hydration', 'protein', 'carbohydrate', 'calories'];
/** 切类型时回落默认值（设计稿 MAN.def / N10） */
export const MANUAL_DEFAULTS: Record<ManualType, string> = {
  hydration: '250',
  protein: '20',
  carbohydrate: '30',
  calories: '420',
};

export const AI_TIPS = [
  { label: '份量', example: '「半碗 / 一杯 / 120g」' },
  { label: '烹饪', example: '「少油 / 无糖 / 加冰」' },
  { label: '时段', example: '「午饭 / 训练后」' },
] as const;

export const PHOTO_TIPS = [
  { label: '尽量俯拍', detail: '让食物完整入镜' },
  { label: '保持光线', detail: '避免逆光与重阴影' },
  { label: '单独拍摄', detail: '不要与餐具混在一起' },
] as const;

export const PHOTO_LABEL_TIPS = [
  { label: '拍清表头', detail: '看清「每100克」或「每份」' },
  { label: '避免反光', detail: '数字与单位要对齐入镜' },
  { label: '整表入镜', detail: '蛋白 / 碳水 / 热量尽量齐' },
] as const;

export const UNIT_HINTS = [
  '1 杯 ≈ 250 ml',
  '1 碗 ≈ 150 g',
  '1 个鸡蛋 ≈ 6 g 蛋白',
  '1 千卡 = 4.18 kJ',
] as const;

export const TABS: { key: TabKey; label: string; icon: React.ComponentProps<typeof MaterialIcons>['name'] }[] = [
  { key: 'ai', label: 'AI 记录', icon: 'auto-awesome' },
  { key: 'photo', label: '拍照记录', icon: 'photo-camera' },
  { key: 'manual', label: '手动记录', icon: 'edit' },
];
