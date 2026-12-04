import { countUp } from '../../fx/count-up';
import { formatSlideStatus } from '../../player/StatusLine';
import { drawStat } from '../../stage/scene/number';
import type { SlideDef, SlideProps } from '../registry';

function valueLabel({ locale, data }: SlideProps, amount: number) {
  const format = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    currencyDisplay: 'code',
  });
  if ((data.stats?.valueUsd?.amount ?? 0) < 0.01)
    return `< ${format.format(0.01)}`;
  return format.format(amount);
}

function pricingLabel({ locale, data, t }: SlideProps) {
  const date = data.stats?.valueUsd?.pricingDate;
  if (!date) return '';
  const formatted = new Intl.DateTimeFormat(locale, {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(date));
  return t('valuePricingDate').replace('{date}', formatted);
}

export const valueSlide: SlideDef = {
  id: 'value',
  duration: 4800,
  shaderMode: 0,
  paletteVariant: 1,
  energy: 2,
  when: ({ stats }) => (stats?.valueUsd?.amount ?? 0) > 0,
  status: (props) => formatSlideStatus(props, props.t('valueTitle')),
  a11y: (props) =>
    `${props.t('valueTitle')}. ${valueLabel(props, props.data.stats?.valueUsd?.amount ?? 0)}. ${pricingLabel(props)}`,
  draw: (scene, time, props) => {
    const amount = props.data.stats?.valueUsd?.amount ?? 0;
    const shown = countUp(amount, time, { reducedMotion: scene.reducedMotion });
    drawStat(
      scene,
      valueLabel(props, shown),
      props.t('valueTitle'),
      pricingLabel(props),
    );
  },
};
