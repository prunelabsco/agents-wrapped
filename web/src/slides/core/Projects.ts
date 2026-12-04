import { formatSlideStatus } from '../../player/StatusLine';
import { projectAlias } from '../../privacy/alias';
import { describeRows, drawRows } from '../../stage/scene/list';
import type { SlideDef, SlideProps, ViewData } from '../registry';

function projectRows({ data, locale }: SlideProps) {
  const format = new Intl.NumberFormat(locale);
  const projects = data.stats?.projects.filter(({ count }) => count > 0) ?? [];
  return projects.slice(0, 5).map(({ label, count }, index) => ({
    label: data.hideProjects ? projectAlias(index) : label,
    value: format.format(count),
  }));
}

export function hasProjects({ stats }: ViewData) {
  return stats?.projects.some(({ count }) => count > 0) ?? false;
}

export const projectsSlide: SlideDef = {
  id: 'projects',
  duration: 5800,
  shaderMode: 1,
  paletteVariant: 1,
  energy: 1,
  when: hasProjects,
  a11y: (props) => describeRows(props.t('projectsTitle'), projectRows(props)),
  status: (props) => formatSlideStatus(props, props.t('projectsStatus')),
  draw: (scene, time, props) => {
    drawRows(scene, time, props.t('projectsTitle'), projectRows(props));
  },
};
