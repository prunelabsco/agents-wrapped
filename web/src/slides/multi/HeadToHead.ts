import { formatSlideStatus } from '../../player/StatusLine';
import { getPalette } from '../../theme/palettes';
import type { SlideDef } from '../registry';
import { agentRows, describeAgents, hasMultipleAgents } from './Lineup';

export const headToHeadSlide: SlideDef = {
  id: 'head-to-head',
  duration: 6000,
  shaderMode: 4,
  paletteVariant: 2,
  energy: 3,
  cue: 'impact',
  when: hasMultipleAgents,
  status: (props) => formatSlideStatus(props, props.t('headTitle')),
  a11y: (props) =>
    [
      props.t('headTitle'),
      ...describeAgents(props, agentRows(props.data).slice(0, 2)),
    ].join('. '),
  draw: ({ context, palette }, _time, props) => {
    const format = new Intl.NumberFormat(props.locale);
    context.textBaseline = 'middle';
    context.textAlign = 'center';
    context.font = '890 102px "Archivo Variable"';
    context.fillStyle = palette.colors[4];
    context.fillText(props.t('headTitle'), 540, 540, 900);

    agentRows(props.data)
      .slice(0, 2)
      .forEach(({ agent, sessions, days }, index) => {
        const x = 87 + index * 465;
        const zone = getPalette(agent, 1);
        context.fillStyle = zone.colors[0];
        context.fillRect(x, 690, 438, 770);
        context.strokeStyle = zone.text;
        context.lineWidth = 3;
        context.strokeRect(x, 690, 438, 770);
        context.fillStyle = zone.text;
        context.font = '800 61px "Archivo Variable"';
        context.fillText(props.t(agent), x + 219, 810, 390);
        for (const [row, [label, value]] of [
          [props.t('summarySessions'), sessions],
          [props.t('multiDays'), days],
        ].entries()) {
          const y = 1000 + row * 230;
          context.fillStyle = zone.colors[4];
          context.font = '890 122px "Archivo Variable"';
          context.fillText(format.format(Number(value)), x + 219, y, 380);
          context.fillStyle = zone.text;
          context.font = '580 36px "JetBrains Mono Variable"';
          context.fillText(String(label), x + 219, y + 83, 380);
        }
      });
  },
};
