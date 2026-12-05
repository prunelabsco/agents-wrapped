import { personaNameKey } from '../../../../src/core/heuristics/persona-names';
import { decode } from '../../fx/decode';
import { formatSlideStatus } from '../../player/StatusLine';
import { stageWidth } from '../../stage/renderer';
import { drawStat } from '../../stage/scene/number';
import { wrapText } from '../../stage/scene/text';
import type { SlideDef, SlideProps, ViewData } from '../registry';

export const hasPersona = ({ stats }: ViewData) =>
  Boolean(stats?.persona?.code.trim());

export function personaTraits(
  code: string,
  t: SlideProps['t'],
  compact = false,
) {
  if (!personaNameKey(code)) return [];
  const keys = [
    code[0] === 'B' ? 'personaBuild' : 'personaExplore',
    code[1] === 'D' ? 'personaDelegate' : 'personaSolo',
    code[2] === 'O' ? 'personaNight' : 'personaDay',
    code[3] === 'D' ? 'personaDeep' : 'personaQuick',
  ] as const;
  return keys.map((key, index) => ({
    label: `${code[index]} · ${t(`${key}Label`)}`,
    detail: t(compact ? `${key}Short` : key),
  }));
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
      ...personaTraits(code, t).flatMap(({ label, detail }) => [label, detail]),
    ]
      .filter(Boolean)
      .join('. ');
  },
  draw: (scene, time, props) => {
    const { context, palette } = scene;
    const { data, t } = props;
    const code = data.stats?.persona?.code.trim();
    if (!code) return;
    const nameKey = personaNameKey(code);
    const traits = personaTraits(code, t);
    const revealedCode = decode(code, time, {
      reducedMotion: scene.reducedMotion,
    });
    if (!nameKey) {
      drawStat(scene, revealedCode, t('personaTitle'), '', { panel: true });
      return;
    }

    const left = 108;
    const detailX = 392;
    const detailWidth = stageWidth - left - detailX;
    const lineHeight = 47;
    let rowY = 958;
    context.font = '500 38px "Archivo Variable"';
    const rows = traits.map(({ label, detail }) => {
      const lines = wrapText(context, detail, detailWidth);
      const y = rowY;
      rowY += lines.length * lineHeight + 25;
      return { label, lines, y };
    });

    const top = 364;
    context.fillStyle = palette.colors[0];
    context.strokeStyle = palette.colors[2];
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(58, top, stageWidth - 116, rowY - top, 36);
    context.fill();
    context.stroke();
    drawStat(scene, revealedCode, t(nameKey), '', { y: 598 });

    context.textAlign = 'left';
    for (const { label, lines, y } of rows) {
      context.font = '750 38px "Archivo Variable"';
      context.fillStyle = palette.text;
      context.fillText(label, left, y, detailX - left - 24);
      context.font = '500 38px "Archivo Variable"';
      context.fillStyle = palette.colors[4];
      lines.forEach((line, index) => {
        context.fillText(line, detailX, y + index * lineHeight, detailWidth);
      });
    }
  },
};
