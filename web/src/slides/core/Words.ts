import { countUp } from '../../fx/count-up';
import { formatSlideStatus } from '../../player/StatusLine';
import { drawStat } from '../../stage/scene/number';
import type { SlideDef, SlideProps } from '../registry';

function bookEstimate(words: number, { locale, t }: SlideProps) {
  const books = words / 50_000;
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  return books < 0.01
    ? t('wordsUnderBookEstimate').replace('{books}', format.format(0.01))
    : t('wordsBookEstimate').replace('{books}', format.format(books));
}

export const wordsSlide: SlideDef = {
  id: 'words',
  duration: 5200,
  shaderMode: 0,
  paletteVariant: 1,
  energy: 1,
  when: ({ stats }) => (stats?.promptWords ?? 0) > 0,
  a11y: (props) => {
    const words = props.data.stats?.promptWords ?? 0;
    return `${new Intl.NumberFormat(props.locale).format(words)} ${props.t('wordsStatus')}. ${bookEstimate(words, props)}`;
  },
  status: (props) => formatSlideStatus(props, props.t('wordsStatus')),
  draw: (scene, time, props) => {
    const words = props.data.stats?.promptWords ?? 0;
    const shown = countUp(words, time, { reducedMotion: scene.reducedMotion });
    const value = new Intl.NumberFormat(props.locale).format(Math.round(shown));
    drawStat(scene, value, props.t('wordsStatus'), bookEstimate(words, props));
  },
};
