import { decode } from '../../fx/decode';
import { formatSlideStatus } from '../../player/StatusLine';
import { drawStat } from '../../stage/scene/number';
import type { SlideDef, ViewData } from '../registry';

export const hasPersona = ({ stats }: ViewData) =>
  Boolean(stats?.persona?.code.trim());

export const personaSlide: SlideDef = {
  id: 'persona',
  duration: 4700,
  shaderMode: 2,
  paletteVariant: 1,
  energy: 2,
  cue: 'impact',
  when: hasPersona,
  status: (props) => formatSlideStatus(props, props.t('personaTitle')),
  a11y: ({ data, t }) =>
    [t('personaTitle'), data.stats?.persona?.code].filter(Boolean).join('. '),
  draw: (scene, time, { data, t }) => {
    const code = data.stats?.persona?.code.trim();
    if (!code) return;
    drawStat(
      scene,
      decode(code, time, { reducedMotion: scene.reducedMotion }),
      t('personaTitle'),
    );
  },
};
