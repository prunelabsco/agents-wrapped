import { personaNameKey } from '../../../../src/core/heuristics/persona-names';
import { decode } from '../../fx/decode';
import { formatSlideStatus } from '../../player/StatusLine';
import { drawStat } from '../../stage/scene/number';
import type { SlideDef, SlideProps, ViewData } from '../registry';

export const hasPersona = ({ stats }: ViewData) =>
  Boolean(stats?.persona?.code.trim());

export function describePersona(code: string, { locale, t }: SlideProps) {
  if (!personaNameKey(code)) return '';
  return (
    new Intl.ListFormat(locale).format([
      t(code[0] === 'B' ? 'personaBuild' : 'personaExplore'),
      t(code[1] === 'D' ? 'personaDelegate' : 'personaSolo'),
      t(code[2] === 'O' ? 'personaNight' : 'personaDay'),
      t(code[3] === 'D' ? 'personaDeep' : 'personaQuick'),
    ]) + '.'
  );
}

export const personaSlide: SlideDef = {
  id: 'persona',
  duration: 4700,
  shaderMode: 2,
  paletteVariant: 1,
  energy: 2,
  cue: 'impact',
  when: hasPersona,
  status: (props) => formatSlideStatus(props, props.t('personaTitle')),
  a11y: (props) => {
    const { data, t } = props;
    const code = data.stats?.persona?.code.trim() ?? '';
    const nameKey = personaNameKey(code);
    return [
      t('personaTitle'),
      code,
      nameKey && t(nameKey),
      describePersona(code, props),
    ]
      .filter(Boolean)
      .join('. ');
  },
  draw: (scene, time, props) => {
    const { data, t } = props;
    const code = data.stats?.persona?.code.trim();
    if (!code) return;
    const nameKey = personaNameKey(code);
    drawStat(
      scene,
      decode(code, time, { reducedMotion: scene.reducedMotion }),
      nameKey ? t(nameKey) : t('personaTitle'),
      describePersona(code, props),
      { panel: true },
    );
  },
};
