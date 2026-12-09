import type { FoldSemanticPalette } from '@/constants/review-fold-theme';

import type { IconTone } from '@/components/settings-drawer/global-settings-panel/types';

export function toneColors(palette: FoldSemanticPalette, tone: IconTone): { bg: string; fg: string } {
  switch (tone) {
    case 'amber':
      return { bg: palette.amberSoft, fg: palette.amber };
    case 'clay':
      return { bg: palette.claySoft, fg: palette.clay };
    case 'sage':
      return { bg: palette.sageSoft, fg: palette.sageInk };
    case 'pine':
    default:
      return { bg: palette.sageSoft, fg: palette.pine };
  }
}
