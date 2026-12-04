import { stagger } from '../../fx/stagger';
import type { Messages } from '../../i18n/en';
import { formatSlideStatus } from '../../player/StatusLine';
import { stageWidth } from '../../stage/renderer';
import { describeRows } from '../../stage/scene/list';
import { wrapText } from '../../stage/scene/text';
import type { SlideDef, SlideProps } from '../registry';

const labels = new Map<string, keyof Messages>([
  ['terminal', 'codingPlaceTerminal'],
  ['desktop', 'codingPlaceDesktop'],
  ['vscode', 'codingPlaceVsCode'],
  ['jetbrains', 'codingPlaceJetBrains'],
  ['sdk', 'codingPlaceSdk'],
  ['web', 'codingPlaceWeb'],
]);

function placeRows({ data, locale, t }: SlideProps) {
  const totals = new Map<keyof Messages, number>();
  for (const { key, count } of data.stats?.places ?? []) {
    if (count <= 0) continue;
    const label = labels.get(key) ?? 'codingPlaceOther';
    totals.set(label, (totals.get(label) ?? 0) + count);
  }

  const format = new Intl.NumberFormat(locale);
  return [...totals.entries()]
    .sort(([a, left], [b, right]) => right - left || a.localeCompare(b, 'en'))
    .map(([key, count]) => ({
      label: t(key),
      count,
      value: format.format(count),
    }));
}

export const codingPlaceSlide: SlideDef = {
  id: 'coding-place',
  duration: 5600,
  shaderMode: 1,
  paletteVariant: 1,
  energy: 1,
  when: ({ stats }) => stats?.places.some(({ count }) => count > 0) ?? false,
  status: (props) => formatSlideStatus(props, props.t('codingPlaceStatus')),
  a11y: (props) => describeRows(props.t('codingPlaceTitle'), placeRows(props)),
  draw: ({ context, palette, reducedMotion }, time, props) => {
    const rows = placeRows(props);
    const max = rows[0]?.count;
    if (!max) return;

    const x = 80;
    const width = stageWidth - 2 * x;
    context.textAlign = 'left';
    context.textBaseline = 'middle';
    context.font = '850 90px "Archivo Variable"';
    context.fillStyle = palette.colors[4];
    const title = wrapText(context, props.t('codingPlaceTitle'), width);
    title.forEach((line, index) =>
      context.fillText(line, x, 510 + index * 98, width),
    );

    const top = 620 + (title.length - 1) * 98;
    context.fillStyle = palette.colors[0];
    context.beginPath();
    context.roundRect(x, top, width, rows.length * 122 + 36, 24);
    context.fill();

    const left = x + 34;
    const trackWidth = width - 68;
    rows.forEach(({ label, count, value }, index) => {
      const y = top + 64 + index * 122;
      context.textAlign = 'left';
      context.font = '700 52px "Archivo Variable"';
      context.fillStyle = palette.colors[4];
      context.fillText(label, left, y, trackWidth - 275);
      context.textAlign = 'right';
      context.font = '650 44px "JetBrains Mono Variable"';
      context.fillStyle = palette.text;
      context.fillText(value, left + trackWidth, y, 248);

      const show = stagger(index, time, { reducedMotion });
      context.fillStyle = palette.colors[1];
      context.fillRect(left, y + 35, trackWidth, 14);
      context.fillStyle = count === max ? palette.text : palette.colors[3];
      context.fillRect(left, y + 35, (count / max) * trackWidth * show, 14);
    });
  },
};
