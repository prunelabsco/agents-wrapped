import { decode } from '../../fx/decode';
import { formatSlideStatus } from '../../player/StatusLine';
import { drawStat } from '../../stage/scene/number';
import type { SlideDef, SlideProps } from '../registry';

function topLabel({ data, locale, t }: SlideProps) {
  const percent = data.stats?.topPercent?.percent ?? 0;
  const format = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 1,
  });
  const value =
    percent < 0.1 ? `< ${format.format(0.001)}` : format.format(percent / 100);
  return t('topPercentValue').replace('{percent}', value);
}

export const topPercentSlide: SlideDef = {
  id: 'top-percent',
  duration: 4700,
  shaderMode: 0,
  paletteVariant: 2,
  energy: 2,
  when: ({ stats }) => stats?.topPercent !== undefined,
  status: (props) => formatSlideStatus(props, props.t('topPercentTitle')),
  a11y: (props) =>
    `${props.t('topPercentTitle')}. ${topLabel(props)}. ${props.t('topPercentBasis')}`,
  draw: (scene, time, props) => {
    const shown = decode(topLabel(props), time, {
      reducedMotion: scene.reducedMotion,
    });
    drawStat(
      scene,
      shown,
      props.t('topPercentTitle'),
      props.t('topPercentBasis'),
    );
  },
};
