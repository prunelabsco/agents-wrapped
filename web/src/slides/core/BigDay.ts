import { countUp } from '../../fx/count-up';
import { formatSlideStatus } from '../../player/StatusLine';
import { drawStat } from '../../stage/scene/number';
import type { SlideDef, SlideProps } from '../registry';

function dayLabel({ locale, data }: SlideProps) {
  const date = data.stats?.bigDay?.date;
  return date
    ? new Intl.DateTimeFormat(locale, {
        dateStyle: 'long',
        timeZone: 'UTC',
      }).format(new Date(date))
    : '';
}

function activityCount({ t, locale }: SlideProps, count: number) {
  return t(count === 1 ? 'bigDayEvent' : 'bigDayEvents').replace(
    '{count}',
    new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(count),
  );
}

export const bigDaySlide: SlideDef = {
  id: 'big-day',
  duration: 4700,
  shaderMode: 4,
  paletteVariant: 1,
  energy: 3,
  cue: 'impact',
  when: ({ stats }) => (stats?.bigDay?.events ?? 0) > 0,
  status: (props) => formatSlideStatus(props, props.t('bigDayStatus')),
  a11y: (props) => {
    const total = props.data.stats?.bigDay?.events ?? 0;
    return `${props.t('bigDayStatus')}. ${dayLabel(props)}. ${activityCount(props, total)}`;
  },
  draw: (scene, time, props) => {
    const total = props.data.stats?.bigDay?.events ?? 0;
    const shown = Math.round(
      countUp(total, time, { reducedMotion: scene.reducedMotion }),
    );
    drawStat(
      scene,
      new Intl.NumberFormat(props.locale).format(shown),
      props.t('bigDayStatus'),
      dayLabel(props),
    );
  },
};
