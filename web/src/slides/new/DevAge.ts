import { countUp } from '../../fx/count-up';
import type { Messages } from '../../i18n/en';
import { formatSlideStatus } from '../../player/StatusLine';
import { stageWidth } from '../../stage/renderer';
import { drawStat } from '../../stage/scene/number';
import { wrapText } from '../../stage/scene/text';
import type { SlideDef, SlideProps } from '../registry';

const reasonLabels = new Map<string, keyof Messages>([
  ['night', 'devAgeNight'],
  ['shorthand', 'devAgeShorthand'],
  ['emoji', 'devAgeEmoji'],
  ['polite', 'devAgePolite'],
  ['detailed', 'devAgeDetailed'],
  ['classicTools', 'devAgeClassicTools'],
]);

function ageDetails({ data, locale, t }: SlideProps) {
  const result = data.stats?.devAge;
  if (!result) return;
  return {
    age: result.age,
    format: new Intl.NumberFormat(locale),
    reason: t(reasonLabels.get(result.reason) ?? 'devAgeNeutral'),
    disclaimer: t('devAgeDisclaimer'),
  };
}

export const devAgeSlide: SlideDef = {
  id: 'dev-age',
  duration: 5500,
  shaderMode: 3,
  paletteVariant: 2,
  energy: 2,
  when: ({ stats }) => Boolean(stats?.devAge),
  status: (props) => formatSlideStatus(props, props.t('devAgeTitle')),
  a11y: (props) => {
    const details = ageDetails(props);
    if (!details) return props.t('devAgeTitle');
    return `${props.t('devAgeTitle')}: ${details.format.format(details.age)}. ${details.reason} ${details.disclaimer}`;
  },
  draw: (scene, time, props) => {
    const details = ageDetails(props);
    if (!details) return;
    const shown =
      countUp(details.age - 12, time, { reducedMotion: scene.reducedMotion }) +
      12;
    drawStat(
      scene,
      details.format.format(Math.round(shown)),
      props.t('devAgeTitle'),
      details.reason,
      { y: 790 },
    );

    const { context, palette } = scene;
    const width = stageWidth - 160;
    context.font = '600 40px "Archivo Variable"';
    context.fillStyle = palette.colors[4];
    wrapText(context, details.disclaimer, width).forEach((line, index) => {
      context.fillText(line, stageWidth / 2, 1300 + index * 50, width);
    });
  },
};
