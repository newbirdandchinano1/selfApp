/**
 * 桌宠素材表。
 *
 * - pet-idle.json：坐姿待机（含眨眼）
 * - pet-peek.png：藏边专用「半个脑袋 + 爪子扒屏幕边」（没有就做不出瑞星扒边感）
 *
 * 出 peek 图时把坐姿猫当参考，提示词见文件末尾注释。
 */
import type { AgentPetLottieSources } from '@/types/agent-pet';
import type { ImageSourcePropType } from 'react-native';

const idle = require('@/components/agent-pet/assets/pet-idle.json');

export const PET_LOTTIE_SOURCES: AgentPetLottieSources = {
  idle,
  // thinking: require('@/components/agent-pet/assets/pet-thinking.json'),
  // working: require('@/components/agent-pet/assets/pet-working.json'),
};

/** 无 Lottie 时的静态图兜底 */
export const PET_IMAGE_FALLBACK = require('@/components/agent-pet/assets/9d439f56-784a-41a9-a057-cecad0adb85b.png');

/**
 * 藏边扒边图（半个脑袋 + 爪子扶边）。
 * 可随时用更好的 AI 图覆盖同名 `pet-peek.png`。
 */
export const PET_PEEK_IMAGE: ImageSourcePropType = require('@/components/agent-pet/assets/pet-peek.png');

/*
AI 出图提示词（上传你的坐姿猫当参考图 + 下面文字）：

Same character as reference: ginger-and-white tabby chibi cat, sage-green bucket hat
with tiny leaves, green bandana with golden bell. NEW POSE only: classic desktop pet
peek — half of the head peeking from behind a vertical screen bezel, both front paws
gripping / holding onto the screen edge. Body mostly hidden behind the edge. Transparent
background, square 1024, clean sticker cartoon, no full sitting body, no text.
*/
