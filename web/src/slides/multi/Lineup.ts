import { formatSlideStatus } from '../../player/StatusLine';
import { getPalette } from '../../theme/palettes';
import type { SlideDef, SlideProps, ViewData } from '../registry';

export function agentRows({ recap }: ViewData) {
  return (recap?.agents ?? [])
    .flatMap(({ agent }) => {
      const stats = recap?.perAgent[agent];
      return stats
        ? [{ agent, sessions: stats.sessions, days: stats.activeDays }]
        : [];
    })
    .sort((a, b) => b.sessions - a.sessions || b.days - a.days);
}

export function hasMultipleAgents(data: ViewData) {
  return agentRows(data).length > 1;
}

export function describeAgents(
  props: SlideProps,
  rows: ReturnType<typeof agentRows>,
) {
  const format = new Intl.NumberFormat(props.locale);
  return rows.map(
    ({ agent, sessions, days }) =>
      `${props.t(agent)}. ${props.t('summarySessions')} ${format.format(sessions)}. ${props.t('multiDays')} ${format.format(days)}`,
  );
}

export const lineupSlide: SlideDef = {
  id: 'lineup',
  duration: 5400,
  shaderMode: 1,
  paletteVariant: 1,
  energy: 2,
  when: hasMultipleAgents,
  status: (props) => formatSlideStatus(props, props.t('lineupTitle')),
  a11y: (props) =>
    [
      props.t('lineupTitle'),
      ...describeAgents(props, agentRows(props.data)),
    ].join('. '),
  draw: ({ context, palette }, _time, props) => {
    const format = new Intl.NumberFormat(props.locale);
    context.textBaseline = 'middle';
    context.textAlign = 'center';
    context.font = '890 102px "Archivo Variable"';
    context.fillStyle = palette.colors[4];
    context.fillText(props.t('lineupTitle'), 540, 540, 900);

    agentRows(props.data).forEach(({ agent, sessions }, index) => {
      const y = 690 + index * 229;
      const zone = getPalette(agent);
      context.fillStyle = zone.colors[0];
      context.fillRect(98, y, 884, 177);
      context.fillStyle = zone.text;
      context.fillRect(98, y, 10, 177);
      context.font = '750 60px "Archivo Variable"';
      context.textAlign = 'left';
      context.fillText(props.t(agent), 139, y + 70, 540);
      context.font = '560 35px "JetBrains Mono Variable"';
      context.fillStyle = zone.colors[4];
      context.fillText(props.t('summarySessions'), 139, y + 127, 540);
      context.textAlign = 'right';
      context.font = '850 88px "Archivo Variable"';
      context.fillText(format.format(sessions), 929, y + 90, 220);
    });
  },
};
