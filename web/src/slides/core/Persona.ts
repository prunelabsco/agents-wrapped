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
  return keys.map((key, index) => {
    const letter = code.charAt(index);
    const name = t(`${key}Label`);
    return {
      letter,
      name,
      label: `${letter} · ${name}`,
      detail: t(compact ? `${key}Short` : key),
    };
  });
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

    drawStat(scene, revealedCode, t(nameKey), '', { y: 490, panel: true });

    const left = 58;
    const gap = 24;
    const padding = 32;
    const cardWidth = (stageWidth - 2 * left - gap) / 2;
    const textWidth = cardWidth - 2 * padding;
    const bodyFont = '500 36px "Archivo Variable"';
    const lineHeight = 44;
    context.font = bodyFont;
    const cards = traits.map(({ letter, name, detail }) => ({
      letter,
      name,
      lines: wrapText(context, detail, textWidth),
    }));
    const cardHeight =
      192 + Math.max(...cards.map(({ lines }) => lines.length)) * lineHeight;

    context.textAlign = 'left';
    cards.forEach(({ letter, name, lines }, index) => {
      const x = left + (index % 2) * (cardWidth + gap);
      const y = 834 + Math.floor(index / 2) * (cardHeight + gap);
      context.fillStyle = palette.colors[0];
      context.strokeStyle = palette.colors[2];
      context.lineWidth = 3;
      context.beginPath();
      context.roundRect(x, y, cardWidth, cardHeight, 32);
      context.fill();
      context.stroke();

      const textX = x + padding;
      context.font = '900 104px "Archivo Variable"';
      context.fillStyle = palette.text;
      context.fillText(letter, textX, y + 73, textWidth);
      context.font = '780 44px "Archivo Variable"';
      context.fillStyle = palette.colors[4];
      context.fillText(name, textX, y + 148, textWidth);
      context.font = bodyFont;
      lines.forEach((line, index) => {
        context.fillText(line, textX, y + 199 + index * lineHeight, textWidth);
      });
    });
  },
};
