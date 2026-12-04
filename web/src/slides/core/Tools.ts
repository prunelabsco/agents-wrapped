import { formatSlideStatus } from '../../player/StatusLine';
import { describeRows, drawRows, rankRows } from '../../stage/scene/list';
import type { SlideDef } from '../registry';

export const toolsSlide: SlideDef = {
  id: 'tools',
  duration: 5200,
  shaderMode: 1,
  paletteVariant: 0,
  energy: 1,
  when: ({ stats }) => stats?.tools.some(({ count }) => count > 0) ?? false,
  a11y: ({ data, locale, t }) =>
    describeRows(t('toolsTitle'), rankRows(data.stats?.tools ?? [], locale)),
  status: (props) => formatSlideStatus(props, props.t('toolsStatus')),
  draw: (scene, time, { data, locale, t }) => {
    drawRows(
      scene,
      time,
      t('toolsTitle'),
      rankRows(data.stats?.tools ?? [], locale),
    );
  },
};
