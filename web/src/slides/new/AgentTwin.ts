import { typeText } from '../../fx/type-text';
import type { Messages } from '../../i18n/en';
import { formatSlideStatus } from '../../player/StatusLine';
import { stageWidth } from '../../stage/renderer';
import { wrapText } from '../../stage/scene/text';
import type { SlideDef, SlideProps } from '../registry';

function twinDetails({ data, t }: SlideProps) {
  const id = data.stats?.twin?.id;
  if (!id) return;
  const key = `twin${id[0]?.toUpperCase()}${id.slice(1)}` as keyof Messages;
  return {
    name: t(key),
    detail: t(`${key}Detail` as keyof Messages),
    label: t('twinFictional'),
  };
}

export const agentTwinSlide: SlideDef = {
  id: 'agent-twin',
  duration: 6000,
  shaderMode: 2,
  paletteVariant: 2,
  energy: 3,
  cue: 'impact',
  when: ({ stats }) => Boolean(stats?.twin),
  status: (props) => formatSlideStatus(props, props.t('twinTitle')),
  a11y: (props) => {
    const twin = twinDetails(props);
    return twin
      ? [props.t('twinTitle'), twin.name, twin.detail, twin.label].join('. ')
      : props.t('twinTitle');
  },
  draw: ({ context, palette, reducedMotion }, time, props) => {
    const twin = twinDetails(props);
    if (!twin) return;
    const x = stageWidth / 2;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = palette.text;
    context.font = '650 42px "JetBrains Mono Variable"';
    context.fillText(props.t('twinTitle'), x, 592, 880);

    context.fillStyle = palette.colors[4];
    context.font = '900 125px "Archivo Variable"';
    wrapText(context, twin.name, 850).forEach((line, index) => {
      const shown = typeText(line, time - index * 375, { reducedMotion });
      context.fillText(shown, x, 780 + index * 132, 850);
    });

    context.font = '550 52px "Archivo Variable"';
    wrapText(context, twin.detail, 820).forEach((line, index) =>
      context.fillText(line, x, 1190 + index * 64, 820),
    );
    context.font = '550 37px "JetBrains Mono Variable"';
    context.fillStyle = palette.text;
    context.fillText(twin.label, x, 1475, 870);
  },
};
