import { typeText } from '../../fx/type-text';
import { formatSlideStatus } from '../../player/StatusLine';
import { stageWidth } from '../../stage/renderer';
import { wrapText } from '../../stage/scene/text';
import type { SlideDef } from '../registry';
import { hasModels } from './Model';

export const modelTeaseSlide: SlideDef = {
  id: 'model-tease',
  duration: 3200,
  shaderMode: 0,
  paletteVariant: 2,
  energy: 1,
  when: hasModels,
  a11y: ({ t }) => t('modelTeaseTitle'),
  status: (props) => formatSlideStatus(props, props.t('modelStatus')),
  draw: ({ context, palette, reducedMotion }, time, { t }) => {
    const width = stageWidth - 160;
    context.font = '850 110px "Archivo Variable"';
    context.textBaseline = 'middle';
    context.textAlign = 'left';
    context.fillStyle = palette.text;
    const lines = wrapText(context, t('modelTeaseTitle'), width);
    const typed = typeText(lines.join('\n'), time, { reducedMotion }).split(
      '\n',
    );
    typed.forEach((line, index) => {
      const fullWidth = context.measureText(lines[index] ?? line).width;
      context.fillText(
        line,
        (stageWidth - Math.min(width, fullWidth)) / 2,
        870 + index * 130,
        width,
      );
    });
  },
};
