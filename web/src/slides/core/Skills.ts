import { formatSlideStatus } from '../../player/StatusLine';
import { describeRows, drawRows, rankRows } from '../../stage/scene/list';
import type { SlideDef } from '../registry';

export const skillsSlide: SlideDef = {
  id: 'skills',
  duration: 5200,
  shaderMode: 1,
  paletteVariant: 2,
  energy: 1,
  when: ({ stats }) => stats?.skills.some(({ count }) => count > 0) ?? false,
  a11y: ({ data, locale, t }) =>
    describeRows(t('skillsTitle'), rankRows(data.stats?.skills ?? [], locale)),
  status: (props) => formatSlideStatus(props, props.t('skillsStatus')),
  draw: (scene, time, { data, locale, t }) => {
    drawRows(
      scene,
      time,
      t('skillsTitle'),
      rankRows(data.stats?.skills ?? [], locale),
    );
  },
};
