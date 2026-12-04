import { stagger } from '../../fx/stagger';
import { formatSlideStatus } from '../../player/StatusLine';
import { stageHeight, stageWidth } from '../../stage/renderer';
import { wrapText } from '../../stage/scene/text';
import type { SlideDef } from '../registry';

export const introSlide: SlideDef = {
  id: 'intro',
  duration: 3600,
  shaderMode: 0,
  paletteVariant: 1,
  energy: 0,
  a11y: ({ t }) => t('introTitle').replaceAll('\n', ' '),
  status: (props) => formatSlideStatus(props, props.t('introStatus')),
  draw: ({ context, palette, reducedMotion }, time, { t }) => {
    context.font = '900 120px "Archivo Variable"';
    context.fontStretch = 'expanded';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = palette.text;
    const width = stageWidth - 160;
    const lines = wrapText(context, t('introTitle'), width);
    const firstY = (stageHeight - (lines.length - 1) * 146) / 2;
    lines.forEach((line, index) => {
      const progress = stagger(index, time, { duration: 550, reducedMotion });
      context.globalAlpha = progress;
      context.fillText(
        line,
        stageWidth / 2,
        firstY + index * 146 + (1 - progress) * 52,
        width,
      );
    });
  },
};
