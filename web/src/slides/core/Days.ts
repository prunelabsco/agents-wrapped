import { countUp } from '../../fx/count-up';
import { stagger } from '../../fx/stagger';
import { formatSlideStatus } from '../../player/StatusLine';
import { drawStat } from '../../stage/scene/number';
import type { Language } from '../../i18n/detect';
import type { SlideDef } from '../registry';

const monthLabels = {
  en: new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }),
  id: new Intl.DateTimeFormat('id', { month: 'short', timeZone: 'UTC' }),
};

function calendarMonths(year: number, locale: Language) {
  const date = new Date(0);
  date.setUTCFullYear(year, 0, 1);
  let offset = 0;
  return Array.from({ length: 12 }, () => {
    const label = monthLabels[locale].format(date);
    const weekday = date.getUTCDay();
    const start = date.getTime();
    date.setUTCMonth(date.getUTCMonth() + 1);
    const days = (date.getTime() - start) / 86_400_000;
    const month = { label, weekday, days, offset };
    offset += days;
    return month;
  });
}

export const daysSlide: SlideDef = {
  id: 'days',
  duration: 5800,
  shaderMode: 1,
  paletteVariant: 0,
  energy: 1,
  when: ({ recap, stats }) => Boolean(recap && stats?.activeDays),
  a11y: ({ data, locale, t }) =>
    `${new Intl.NumberFormat(locale).format(data.stats?.activeDays ?? 0)} ${t('daysStatus')}`,
  status: (props) => formatSlideStatus(props, props.t('daysStatus')),
  draw: (scene, time, { data, locale, t }) => {
    if (!data.recap || !data.stats) return;
    const { context, palette, reducedMotion } = scene;
    const { activeDays, calendar } = data.stats;
    const shown = countUp(activeDays, time, { reducedMotion });
    drawStat(
      scene,
      new Intl.NumberFormat(locale).format(Math.round(shown)),
      t('daysStatus'),
      '',
      { y: 590 },
    );

    context.globalAlpha = 0.9;
    context.fillStyle = palette.colors[0];
    context.fillRect(64, 801, 952, 901);
    context.globalAlpha = 1;
    context.font = '600 35px "JetBrains Mono Variable"';
    context.textAlign = 'left';
    calendarMonths(data.recap.year, locale).forEach(
      ({ label, weekday, days, offset }, index) => {
        const x = 94 + (index % 3) * 310;
        const y = 850 + Math.floor(index / 3) * 216;
        context.globalAlpha = stagger(index, time - 250, { reducedMotion });
        context.fillStyle = palette.colors[4];
        context.fillText(label, x, y, 242);
        for (let day = 0; day < days; day++) {
          const slot = weekday + day;
          context.fillStyle =
            (calendar[offset + day] ?? 0) > 0
              ? palette.text
              : palette.colors[1];
          context.fillRect(
            x + (slot % 7) * 32,
            y + 31 + Math.floor(slot / 7) * 25,
            24,
            18,
          );
        }
      },
    );
    context.globalAlpha = 1;
  },
};
