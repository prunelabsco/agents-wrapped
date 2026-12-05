import { personaNameKey } from '../../../../src/core/heuristics/persona-names';
import { personaTraits } from './Persona';
import { formatSlideStatus } from '../../player/StatusLine';
import { stageWidth } from '../../stage/renderer';
import { describeRows, type StatRow } from '../../stage/scene/list';
import { wrapText } from '../../stage/scene/text';
import type { SceneCtx, SlideDef, SlideProps } from '../registry';

function drawBuddy(
  context: SceneCtx['context'],
  right: number,
  centerY: number,
) {
  const x = right - 68;
  const y = centerY - 36;

  context.fillStyle = '#f1ebe2';
  context.beginPath();
  context.roundRect(x + 4, y, 60, 60, 13);
  context.fill();

  context.fillStyle = '#1e1c1a';
  context.beginPath();
  context.roundRect(x + 28, y + 16, 4, 15, 1.5);
  context.roundRect(x + 42, y + 16, 4, 15, 1.5);
  context.fill();

  context.fillStyle = '#d97757';
  context.beginPath();
  context.roundRect(x, y + 68, 68, 4, 2);
  context.fill();
}

function summaryData(props: SlideProps) {
  const { data, locale, t } = props;
  const { recap, stats } = data;
  const agent = recap?.agents.length === 1 ? recap.agents[0]?.agent : undefined;
  const format = new Intl.NumberFormat(locale);
  const metrics: StatRow[] = [];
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
      label: agent
        ? t('summaryTimeWith').replace('{agent}', t(agent))
        : t('summaryTime'),
      value:
        amount < 0.1 ? `< ${duration.format(0.1)}` : duration.format(amount),
    });
  }
  if (stats?.sessions)
    metrics.push({
      label: t('summarySessions'),
      value: format.format(stats.sessions),
    });
  if (stats?.promptsSent !== undefined)
    metrics.push({
      label: t('summaryPrompts'),
      value: format.format(stats.promptsSent),
    });
  if (stats?.activeDays)
    metrics.push({
      label: t('daysStatus'),
      value: format.format(stats.activeDays),
    });
  const topRows = (items: NonNullable<typeof stats>['models']) =>
    items
      .filter(({ count }) => count > 0)
      .slice(0, 3)
      .map(({ label, count }) => ({ label, value: format.format(count) }));
  const rankings = [
    { title: t('summaryModels'), rows: topRows(stats?.models ?? []) },
    { title: t('summarySkills'), rows: topRows(stats?.skills ?? []) },
  ].filter(({ rows }) => rows.length > 0);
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
    rankings,
    profile,
    personaName: personaName ? t(personaName) : '',
    traits: code ? personaTraits(code, t, true) : [],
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
        stats.promptsSent ||
        stats.persona?.code.trim() ||
        stats.devAge ||
        stats.models.some(({ count }) => count > 0) ||
        stats.skills.some(({ count }) => count > 0)),
    ),
  status: (props) => formatSlideStatus(props, props.t('summaryStatus')),
  a11y: (props) => {
    const { year, agents, metrics, rankings, profile, personaName, traits } =
      summaryData(props);
    return [
      props.t('summaryStatus'),
      year,
      agents,
      ...metrics.map(({ label, value }) => `${label}: ${value}`),
      ...rankings.map(({ title, rows }) => describeRows(title, rows)),
      ...profile.flatMap(({ label, value }, index) => [
        `${label}: ${value}`,
        ...(index === 0 && personaName
          ? [
              personaName,
              ...traits.flatMap(({ label, detail }) => [label, detail]),
            ]
          : []),
      ]),
      props.t('summaryPresentedBy'),
    ]
      .filter(Boolean)
      .join('. ');
  },
  draw: ({ context, palette }, _time, props) => {
    const { year, agents, metrics, rankings, profile, personaName, traits } =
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
    context.fillText(`> ${agents || props.t('title')}`, left, 434, width - 70);
    context.font = '900 106px "Archivo Variable"';
    context.fillStyle = palette.colors[4];
    context.fillText(
      `${props.t('summaryStatus')} ${year ?? ''}`,
      left,
      536,
      width - 70,
    );

    const gutter = 36;
    const metricWidth = (right - left - gutter) / 2;
    let metricY = 640;
    for (let index = 0; index < metrics.length; index += 2) {
      let labelLines = 1;
      metrics.slice(index, index + 2).forEach(({ value, label }, column) => {
        const metricX = left + column * (metricWidth + gutter);
        context.font = '850 78px "Archivo Variable"';
        context.fillStyle = palette.text;
        context.fillText(value, metricX, metricY, metricWidth);
        context.font = '650 34px "Archivo Variable"';
        context.fillStyle = palette.colors[4];
        const lines = wrapText(context, label, metricWidth);
        labelLines = Math.max(labelLines, lines.length);
        lines.forEach((line, lineIndex) => {
          context.fillText(
            line,
            metricX,
            metricY + 58 + lineIndex * 39,
            metricWidth,
          );
        });
      });
      metricY += 122 + (labelLines - 1) * 39;
    }

    let y = metrics.length ? metricY + 12 : 625;
    const rankingWidth =
      (right - left - gutter * (rankings.length - 1)) /
      Math.max(1, rankings.length);
    rankings.forEach(({ title, rows }, index) => {
      const column = left + (rankingWidth + gutter) * index;
      context.textAlign = 'left';
      context.font = '650 34px "JetBrains Mono Variable"';
      context.fillStyle = palette.text;
      context.fillText(title, column, y, rankingWidth);
      rows.forEach(({ label, value }, rowIndex) => {
        const rowY = y + 61 + rowIndex * 61;
        context.textAlign = 'left';
        context.font = '660 39px "Archivo Variable"';
        context.fillStyle = palette.colors[4];
        context.fillText(label, column, rowY, rankingWidth - 124);
        context.textAlign = 'right';
        context.font = '650 34px "JetBrains Mono Variable"';
        context.fillStyle = palette.text;
        context.fillText(value, column + rankingWidth, rowY, 106);
      });
    });
    if (rankings.length) {
      y += 84 + 61 * Math.max(...rankings.map(({ rows }) => rows.length));
    }
    for (const [index, { label, value }] of profile.entries()) {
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
      if (index === 0 && personaName) {
        context.textAlign = 'left';
        context.fillStyle = palette.colors[4];
        context.font = '750 34px "Archivo Variable"';
        context.fillText(personaName, left, y + 43, right - left);
        const traitDetailX = left + 250;
        traits.forEach(({ label, detail }, traitIndex) => {
          const traitY = y + 80 + traitIndex * 31;
          context.font = '650 29px "Archivo Variable"';
          context.fillText(label, left, traitY, traitDetailX - left - 20);
          context.font = '500 29px "Archivo Variable"';
          context.fillText(detail, traitDetailX, traitY, right - traitDetailX);
        });
        y += 42 + traits.length * 31;
      }
      y += 84;
    }

    context.textAlign = 'left';
    context.fillStyle = palette.colors[4];
    context.font = '550 31px "JetBrains Mono Variable"';
    context.fillText('npx @prunelabsco/agents-wrapped', left, 1492, width - 70);
    context.fillStyle = palette.text;
    const creditY = 1546;
    context.fillText(props.t('summaryPresentedBy'), left, creditY, width - 70);
    drawBuddy(context, right, creditY);
  },
};
