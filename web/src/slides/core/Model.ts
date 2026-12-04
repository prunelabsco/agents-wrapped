import { formatSlideStatus } from '../../player/StatusLine';
import { describeRows, drawRows } from '../../stage/scene/list';
import type { SlideDef, SlideProps, ViewData } from '../registry';

export function hasModels({ stats }: ViewData) {
  return stats?.models.some(({ count }) => count > 0) ?? false;
}

function modelDetails({ data, locale, t }: SlideProps) {
  const models = data.stats?.models.filter(({ count }) => count > 0) ?? [];
  const format = new Intl.NumberFormat(locale);
  const tied = models.length > 1 && models[0]?.count === models[1]?.count;
  return {
    title: t('modelTitle'),
    rows: models.slice(0, 3).map(({ label, count }) => ({
      label,
      value: format.format(count),
    })),
    note: tied ? t('modelTie') : '',
  };
}

export const modelSlide: SlideDef = {
  id: 'model',
  duration: 5400,
  shaderMode: 1,
  paletteVariant: 0,
  energy: 2,
  when: hasModels,
  a11y: (props) => {
    const { title, rows, note } = modelDetails(props);
    return [describeRows(title, rows), note].filter(Boolean).join('. ');
  },
  status: (props) => formatSlideStatus(props, props.t('modelStatus')),
  draw: (scene, time, props) => {
    const { title, rows, note } = modelDetails(props);
    drawRows(scene, time, title, rows, note);
  },
};
