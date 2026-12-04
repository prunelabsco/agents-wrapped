import { formatSlideStatus } from '../../player/StatusLine';
import { getPalette } from '../../theme/palettes';
import type { SlideDef } from '../registry';
import { hasMultipleAgents } from './Lineup';

export const comboSlide: SlideDef = {
  id: 'combo',
  duration: 5700,
  shaderMode: 2,
  paletteVariant: 0,
  energy: 2,
  when: (data) =>
    hasMultipleAgents(data) && Boolean(data.recap?.multiAgent?.switches[0]),
  status: (props) => formatSlideStatus(props, props.t('comboTitle')),
  a11y: ({ data, t, locale }) => {
    const pair = data.recap?.multiAgent?.switches[0];
    if (!pair) return t('comboTitle');
    const count = new Intl.NumberFormat(locale).format(pair.count);
    return `${t('comboTitle')}. ${t(pair.from)} → ${t(pair.to)}. ${t('comboCount').replace('{count}', count)}`;
  },
  draw: ({ context, palette }, _time, { data, t, locale }) => {
    const pair = data.recap?.multiAgent?.switches[0];
    if (!pair) return;
    context.textBaseline = 'middle';
    context.textAlign = 'center';
    context.font = '890 85px "Archivo Variable"';
    context.fillStyle = palette.colors[4];
    context.fillText(t('comboTitle'), 540, 552, 900);

    for (const [index, agent] of [pair.from, pair.to].entries()) {
      const y = 732 + index * 335;
      const zone = getPalette(agent, 2);
      context.fillStyle = zone.colors[0];
      context.fillRect(130, y, 820, 210);
      context.strokeStyle = zone.text;
      context.lineWidth = 3;
      context.strokeRect(130, y, 820, 210);
      context.fillStyle = zone.colors[4];
      context.font = '850 100px "Archivo Variable"';
      context.fillText(t(agent), 540, y + 104, 760);
    }

    context.fillStyle = palette.text;
    context.font = '650 68px "JetBrains Mono Variable"';
    context.fillText('↓', 540, 1003);
    context.font = '650 42px "JetBrains Mono Variable"';
    context.fillText(
      t('comboCount').replace(
        '{count}',
        new Intl.NumberFormat(locale).format(pair.count),
      ),
      540,
      1410,
      900,
    );
  },
};
