import { personaNameKey } from '../../../../src/core/heuristics/persona-names';
import { describePersona } from './Persona';
import { formatSlideStatus } from '../../player/StatusLine';
import { stageWidth } from '../../stage/renderer';
import { describeRows, type StatRow } from '../../stage/scene/list';
import { wrapText } from '../../stage/scene/text';
import type { SlideDef, SlideProps } from '../registry';

function summaryData(props: SlideProps) {
  const { data, locale, t } = props;
  const { recap, stats } = data;
  const format = new Intl.NumberFormat(locale);
  const metrics: StatRow[] = [];
  if (stats?.activeDays)
    metrics.push({
      label: t('daysStatus'),
      value: format.format(stats.activeDays),
    });
  if (stats?.sessions)
    metrics.push({
      label: t('summarySessions'),
      value: format.format(stats.sessions),
    });
  if (stats?.hours) {
    const unit = stats.hours < 1 ? 'minute' : 'hour';
    const amount = unit === 'minute' ? stats.hours * 60 : stats.hours;
    const duration = new Intl.NumberFormat(locale, {
      style: 'unit',
      unit,
      unitDisplay: 'short',
      maximumFractionDigits: 1,
    });
    metrics.push({
      label: t('hoursStatus'),
      value:
        amount < 0.1 ? `< ${duration.format(0.1)}` : duration.format(amount),
    });
  }
  const models =
    stats?.models
      .filter(({ count }) => count > 0)
      .slice(0, 3)
      .map(({ label, count }) => ({ label, value: format.format(count) })) ??
    [];
  const profile: StatRow[] = [];
  const code = stats?.persona?.code.trim();
  const personaName = code && personaNameKey(code);
  if (code) profile.push({ label: t('personaTitle'), value: code });
  if (stats?.devAge)
    profile.push({
      label: t('devAgeTitle'),
      value: format.format(stats.devAge.age),
    });
  return {
    year: recap?.year,
    agents: new Intl.ListFormat(locale).format(
      recap?.agents.map(({ agent }) => t(agent)) ?? [],
    ),
    metrics,
    models,
    profile,
    personaDetails:
      code && personaName
        ? `${t(personaName)}. ${describePersona(code, props)}`
        : '',
  };
}

export const summarySlide: SlideDef = {
  id: 'summary',
  duration: 6500,
  shaderMode: 1,
  paletteVariant: 0,
  energy: 1,
  when: ({ stats, recap }) =>
    Boolean(
      recap &&
      stats &&
      (stats.activeDays ||
        stats.sessions ||
        stats.hours ||
        stats.persona?.code.trim() ||
        stats.devAge ||
        stats.models.some(({ count }) => count > 0)),
    ),
  status: (props) => formatSlideStatus(props, props.t('summaryStatus')),
  a11y: (props) => {
    const { year, agents, metrics, models, profile, personaDetails } =
      summaryData(props);
    return [
      props.t('summaryStatus'),
      year,
      agents,
      ...metrics.map(({ label, value }) => `${label}: ${value}`),
      models.length ? describeRows(props.t('modelTitle'), models) : '',
      ...profile.map(({ label, value }) => `${label}: ${value}`),
      personaDetails,
      props.t('summaryPresentedBy'),
    ]
      .filter(Boolean)
      .join('. ');
  },
  draw: ({ context, palette }, _time, props) => {
    const { year, agents, metrics, models, profile, personaDetails } =
      summaryData(props);
    const x = 84;
    const width = stageWidth - 2 * x;
    const right = x + width - 35;
    context.textAlign = 'left';
    context.textBaseline = 'middle';
    context.fillStyle = palette.colors[0];
    context.strokeStyle = palette.colors[2];
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(x, 320, width, 1280, 28);
    context.fill();
    context.stroke();

    const left = x + 35;
    context.font = '650 36px "JetBrains Mono Variable"';
    context.fillStyle = palette.text;
    context.fillText(`> ${agents || props.t('title')}`, left, 491, width - 70);
    context.font = '900 106px "Archivo Variable"';
    context.fillStyle = palette.colors[4];
    context.fillText(
      `${props.t('summaryStatus')} ${year ?? ''}`,
      left,
      601,
      width - 70,
    );

    const columnWidth = (width - 70) / Math.max(1, metrics.length);
    let metricLabelLines = 0;
    metrics.forEach(({ value, label }, index) => {
      const column = left + columnWidth * index;
      context.font = '850 78px "Archivo Variable"';
      context.fillStyle = palette.text;
      context.fillText(value, column, 713, columnWidth - 16);
      context.font = '600 34px "Archivo Variable"';
      context.fillStyle = palette.colors[4];
      const lines = wrapText(context, label, columnWidth - 16);
      metricLabelLines = Math.max(metricLabelLines, lines.length);
      lines.forEach((line, lineIndex) => {
        context.fillText(line, column, 774 + lineIndex * 39, columnWidth - 16);
      });
    });

    let y = metrics.length ? 834 + (metricLabelLines - 1) * 39 : 660;
    if (models.length) {
      context.font = '650 36px "JetBrains Mono Variable"';
      context.fillStyle = palette.text;
      context.fillText(props.t('modelTitle'), left, y, width - 70);
      y += 76;
    }
    for (const [index, { label, value }] of [...models, ...profile].entries()) {
      context.strokeStyle = palette.colors[1];
      context.beginPath();
      context.moveTo(left, y - 40);
      context.lineTo(right, y - 40);
      context.stroke();
      context.textAlign = 'left';
      context.font = '660 43px "Archivo Variable"';
      context.fillStyle = palette.colors[4];
      context.fillText(label, left, y, width - 295);
      context.textAlign = 'right';
      context.font = '650 38px "JetBrains Mono Variable"';
      context.fillStyle = palette.text;
      context.fillText(value, right, y, 190);
      if (index === models.length && personaDetails) {
        context.textAlign = 'left';
        context.fillStyle = palette.colors[4];
        context.font = '500 31px "Archivo Variable"';
        const lines = wrapText(context, personaDetails, width - 70);
        lines.forEach((line, lineIndex) => {
          context.fillText(line, left, y + 48 + lineIndex * 36, width - 70);
        });
        y += 30 + lines.length * 36;
      }
      y += 84;
    }

    context.textAlign = 'left';
    context.fillStyle = palette.colors[4];
    context.font = '550 31px "JetBrains Mono Variable"';
    context.fillText('npx @prunelabsco/agents-wrapped', left, 1492, width - 70);
    context.fillStyle = palette.text;
    context.fillText(props.t('summaryPresentedBy'), left, 1546, width - 70);
  },
};
