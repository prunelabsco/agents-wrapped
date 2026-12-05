import { typeText } from '../../fx/type-text';
import { formatSlideStatus } from '../../player/StatusLine';
import { stageWidth } from '../../stage/renderer';
import { wrapText } from '../../stage/scene/text';
import type { SlideDef } from '../registry';
import { hasPersona } from './Persona';

export const personaTeaseSlide: SlideDef = {
  id: 'persona-tease',
  duration: 3400,
  shaderMode: 2,
  paletteVariant: 0,
  energy: 1,
  cue: 'riser',
  when: hasPersona,
  status: (props) => formatSlideStatus(props, props.t('personaTitle')),
  a11y: ({ t }) => t('personaTeaseTitle'),
  draw: ({ context, palette, reducedMotion }, time, { t }) => {
    const width = 920;
    context.font = '850 110px "Archivo Variable"';
    context.fillStyle = palette.text;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    const lines = wrapText(context, t('personaTeaseTitle'), width);
    const panelHeight = lines.length * 126 + 100;
    context.fillStyle = palette.colors[0];
    context.beginPath();
    context.roundRect(
      58,
      900 - panelHeight / 2,
      stageWidth - 116,
      panelHeight,
      36,
    );
    context.fill();
    context.fillStyle = palette.text;
    const typed = typeText(lines.join('\n'), time, { reducedMotion }).split(
      '\n',
    );
    typed.forEach((line, index) => {
      context.fillText(
        line,
        stageWidth / 2,
        900 + (index - (lines.length - 1) / 2) * 126,
        width,
      );
    });
  },
};
