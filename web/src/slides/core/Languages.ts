import { formatSlideStatus } from '../../player/StatusLine';
import { describeRows, drawRows, rankRows } from '../../stage/scene/list';
import type { SlideDef } from '../registry';

export const languagesSlide: SlideDef = {
  id: 'languages',
  duration: 5200,
  shaderMode: 1,
  paletteVariant: 1,
  energy: 1,
  when: ({ stats }) => stats?.languages.some(({ count }) => count > 0) ?? false,
  a11y: ({ data, locale, t }) =>
    describeRows(
      t('languagesTitle'),
      rankRows(data.stats?.languages ?? [], locale),
    ),
  status: (props) => formatSlideStatus(props, props.t('languagesStatus')),
  draw: (scene, time, { data, locale, t }) => {
    drawRows(
      scene,
      time,
      t('languagesTitle'),
      rankRows(data.stats?.languages ?? [], locale),
    );
  },
};
