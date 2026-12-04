import styles from '../../app/App.module.css';
import type { Messages } from '../../i18n/en';
import { formatSlideStatus } from '../../player/StatusLine';
import { stageWidth } from '../../stage/renderer';
import { wrapText } from '../../stage/scene/text';
import type { SlideDef, SlideProps } from '../registry';

const narratives = {
  '': 'monthQuiet',
  quiet: 'monthQuiet',
  start: 'monthStart',
  daysUp: 'monthDaysUp',
  daysDown: 'monthDaysDown',
  eventsUp: 'monthEventsUp',
  eventsDown: 'monthEventsDown',
  steady: 'monthSteady',
} satisfies Record<string, keyof Messages>;

const monthLabels = Object.fromEntries(
  (['en', 'id'] as const).map((locale) => [
    locale,
    Array.from({ length: 12 }, (_, index) => {
      const date = Date.UTC(2000, index, 1);
      return {
        short: new Intl.DateTimeFormat(locale, {
          month: 'short',
          timeZone: 'UTC',
        }).format(date),
        long: new Intl.DateTimeFormat(locale, {
          month: 'long',
          timeZone: 'UTC',
        }).format(date),
      };
    }),
  ]),
);

function monthLabel(month: number, locale: string, length: 'short' | 'long') {
  return monthLabels[locale]?.[month - 1]?.[length] ?? '';
}

function monthDetails(props: SlideProps, time: number) {
  const months = props.data.stats?.months ?? [];
  const month =
    props.selectedChoice == null
      ? months[Math.min(11, Math.floor(time / 800))]
      : months.find(({ month }) => month === props.selectedChoice);
  if (!month) return;
  const format = new Intl.NumberFormat(props.locale);
  return {
    month,
    name: monthLabel(month.month, props.locale, 'long'),
    stats: props
      .t('monthStats')
      .replace('{days}', format.format(month.activeDays))
      .replace('{events}', format.format(month.events)),
    narrative: props.t(narratives[month.narrative]),
    coverage: props.data.recap?.diagnostics.partial
      ? props.t('monthPartial')
      : '',
  };
}

export const timeMachineSlide: SlideDef = {
  id: 'time-machine',
  duration: 9800,
  shaderMode: 3,
  paletteVariant: 1,
  energy: 2,
  interactive: true,
  when: ({ stats }) =>
    Boolean(stats?.activeDays && stats.months.some(({ events }) => events > 0)),
  status: (props) => formatSlideStatus(props, props.t('timeMachineTitle')),
  a11y: (props) => {
    const details = monthDetails(props, 0);
    return details
      ? [details.name, details.stats, details.narrative, details.coverage]
          .filter(Boolean)
          .join('. ')
      : props.t('timeMachineTitle');
  },
  draw: ({ context, palette, reducedMotion }, time, props) => {
    const details = monthDetails(props, reducedMotion ? 0 : time);
    if (!details) return;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = palette.colors[4];
    context.font = '850 92px "Archivo Variable"';
    context.fillText(props.t('timeMachineTitle'), stageWidth / 2, 482, 880);
    for (const [index, month] of (props.data.stats?.months ?? []).entries()) {
      const x = 100 + (index % 4) * 220;
      const y = 610 + Math.floor(index / 4) * 145;
      const selected = details.month.month === month.month;
      context.fillStyle = selected ? palette.text : palette.colors[0];
      context.strokeStyle = palette.text;
      context.lineWidth = selected ? 5 : 2;
      context.fillRect(x + 5, y + 5, 210, 135);
      context.strokeRect(x + 5, y + 5, 210, 135);
      context.fillStyle = selected ? palette.colors[0] : palette.colors[4];
      context.font = '650 40px "JetBrains Mono Variable"';
      context.fillText(
        monthLabel(month.month, props.locale, 'short'),
        x + 110,
        y + 73,
        175,
      );
    }
    context.fillStyle = palette.text;
    context.font = '850 96px "Archivo Variable"';
    context.fillText(details.name, stageWidth / 2, 1170, 880);
    context.fillStyle = palette.colors[4];
    context.font = '600 40px "JetBrains Mono Variable"';
    context.fillText(details.stats, stageWidth / 2, 1260, 880);
    context.font = '650 52px "Archivo Variable"';
    wrapText(context, details.narrative, 840).forEach((line, index) =>
      context.fillText(line, stageWidth / 2, 1370 + index * 63, 840),
    );
    context.font = '500 36px "Archivo Variable"';
    wrapText(context, details.coverage, 840).forEach((line, index) =>
      context.fillText(line, stageWidth / 2, 1540 + index * 44, 840),
    );
  },
  Overlay: (props) => (
    <div
      className={styles.monthChoices}
      role="group"
      aria-label={props.t('timeMachineTitle')}
    >
      {props.data.stats?.months.map(({ month }) => (
        <button
          key={month}
          type="button"
          data-slide-choice
          aria-label={monthLabel(month, props.locale, 'long')}
          aria-pressed={props.selectedChoice === month}
          onClick={() => props.onSelectChoice(month)}
        />
      ))}
    </div>
  ),
};
