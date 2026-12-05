import { countUp } from '../../fx/count-up';
import { formatSlideStatus } from '../../player/StatusLine';
import { stageWidth } from '../../stage/renderer';
import { wrapText } from '../../stage/scene/text';
import type { SlideDef, SlideProps } from '../registry';

function clockSummary(
  { locale, t }: SlideProps,
  counts: readonly number[],
  peak: number,
) {
  const format = new Intl.ListFormat(locale);
  const hours = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'UTC',
  });
  const peaks = counts.flatMap((count, hour) =>
    count === peak ? [hours.format(hour * 3_600_000)] : [],
  );
  return peaks.length === 24
    ? t('clockEven')
    : t('clockPeak').replace('{hours}', format.format(peaks));
}

export const clockSlide: SlideDef = {
  id: 'clock',
  duration: 5600,
  shaderMode: 2,
  paletteVariant: 0,
  energy: 2,
  when: ({ stats }) => stats?.hourHistogram.some((count) => count > 0) ?? false,
  status: (props) => formatSlideStatus(props, props.t('clockStatus')),
  a11y: (props) => {
    const counts = props.data.stats?.hourHistogram;
    const title = props.t('clockTitle');
    return counts?.some((count) => count > 0)
      ? `${title}. ${clockSummary(props, counts, Math.max(...counts))}`
      : title;
  },
  draw: ({ context, palette, reducedMotion }, time, props) => {
    const counts = props.data.stats?.hourHistogram;
    const peak = counts && Math.max(...counts);
    if (!counts || !peak) return;

    const cx = stageWidth / 2;
    const cy = 990;
    const growth = countUp(1, time, { reducedMotion });
    context.fillStyle = palette.colors[0];
    context.strokeStyle = palette.colors[2];
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(58, 420, stageWidth - 116, 1170, 36);
    context.fill();
    context.stroke();
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = palette.colors[4];
    context.font = '850 90px "Archivo Variable"';
    context.fillText(props.t('clockTitle'), cx, 500, 920);

    const hourLabel = new Intl.NumberFormat(props.locale, {
      minimumIntegerDigits: 2,
    });
    for (const [hour, count] of counts.entries()) {
      const angle = (hour / 24) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(angle);
      const y = Math.sin(angle);
      const length = (count / peak) * 174 * growth;
      context.strokeStyle = palette.colors[3];
      context.lineWidth = hour % 6 === 0 ? 7 : 4;
      context.beginPath();
      context.moveTo(cx + x * 148, cy + y * 148);
      context.lineTo(cx + x * 166, cy + y * 166);
      context.stroke();

      if (length > 0) {
        context.strokeStyle = count === peak ? palette.text : palette.colors[3];
        context.lineWidth = count === peak ? 23 : 15;
        context.beginPath();
        context.moveTo(cx + x * 172, cy + y * 172);
        context.lineTo(cx + x * (172 + length), cy + y * (172 + length));
        context.stroke();
      }

      if (hour % 6 === 0) {
        context.fillStyle = palette.colors[4];
        context.font = '650 39px "JetBrains Mono Variable"';
        context.fillText(hourLabel.format(hour), cx + x * 389, cy + y * 389);
      }
    }

    context.fillStyle = palette.colors[4];
    context.font = '600 42px "Archivo Variable"';
    const summary = clockSummary(props, counts, peak);
    const lines = wrapText(context, summary, 920);
    if (lines.length <= 4) {
      lines.forEach((line, index) =>
        context.fillText(line, cx, 1460 + index * 52, 920),
      );
    } else {
      context.fillText(props.t('clockTied'), cx, 1460, 920);
    }
  },
};
