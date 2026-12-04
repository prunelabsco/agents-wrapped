import { countUp } from '../../fx/count-up';
import { formatSlideStatus } from '../../player/StatusLine';
import { drawStat } from '../../stage/scene/number';
import type { Language } from '../../i18n/detect';
import type { SlideDef, SlideProps } from '../registry';

function formatDuration(hours: number, shown: number, locale: Language) {
  const unit = hours < 1 ? 'minute' : 'hour';
  const format = new Intl.NumberFormat(locale, {
    style: 'unit',
    unit,
    unitDisplay: 'short',
    maximumFractionDigits: unit === 'hour' ? 1 : 0,
  });
  if (unit === 'hour') return format.format(shown);
  if (hours < 1 / 60 && shown === hours) return `<${format.format(1)}`;
  return format.format(shown * 60);
}

function duration(props: SlideProps, shown: number) {
  return formatDuration(props.data.stats?.hours ?? 0, shown, props.locale);
}

export const hoursSlide: SlideDef = {
  id: 'hours',
  duration: 4500,
  shaderMode: 0,
  paletteVariant: 2,
  energy: 1,
  when: ({ stats }) => (stats?.hours ?? 0) > 0,
  a11y: (props) =>
    `${props.t('hoursStatus')}. ${duration(props, props.data.stats?.hours ?? 0)}`,
  status: (props) => formatSlideStatus(props, props.t('hoursStatus')),
  draw: (scene, time, props) => {
    const shown = countUp(props.data.stats?.hours ?? 0, time, {
      reducedMotion: scene.reducedMotion,
    });
    drawStat(scene, duration(props, shown), props.t('hoursStatus'));
  },
};
