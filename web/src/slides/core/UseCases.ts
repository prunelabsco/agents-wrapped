import type { YearStats } from '../../../../src/shared/schema';
import { stagger } from '../../fx/stagger';
import type { Messages } from '../../i18n/en';
import { formatSlideStatus } from '../../player/StatusLine';
import { stageWidth } from '../../stage/renderer';
import { describeRows } from '../../stage/scene/list';
import type { SlideDef } from '../registry';

type Category = YearStats['useCases'][number];
type Bubble = Category & { x: number; y: number; radius: number };

const categoryLabels = new Map<string, keyof Messages>([
  ['bug', 'useCasesBug'],
  ['fix', 'useCasesBug'],
  ['test', 'useCasesTest'],
  ['refactor', 'useCasesRefactor'],
  ['docs', 'useCasesDocs'],
  ['ui', 'useCasesUi'],
  ['data', 'useCasesData'],
  ['deploy', 'useCasesDeploy'],
]);
const layouts = new WeakMap<readonly Category[], readonly Bubble[]>();
const gap = 12;

function pack(categories: readonly Category[]): readonly Bubble[] {
  const cached = layouts.get(categories);
  if (cached) return cached;

  const ranked = categories
    .filter(({ count }) => count > 0)
    .sort((left, right) => right.count - left.count)
    .slice(0, 7);
  const largest = ranked[0]?.count;
  if (!largest) return [];

  const bubbles: Bubble[] = [];
  for (const category of ranked) {
    const radius = 180 * Math.sqrt(category.count / largest);
    let x = bubbles.length
      ? Math.max(...bubbles.map((bubble) => bubble.x + bubble.radius)) +
        gap +
        radius
      : 0;
    let y = 0;
    for (const anchor of bubbles) {
      const distance = anchor.radius + radius + gap;
      for (let step = 0; step < 24; step++) {
        const angle = (step / 24) * Math.PI * 2;
        const cx = anchor.x + distance * Math.cos(angle);
        const cy = anchor.y + distance * Math.sin(angle);
        if (Math.hypot(cx, cy) >= Math.hypot(x, y)) continue;
        if (
          bubbles.some(
            (bubble) =>
              Math.hypot(bubble.x - cx, bubble.y - cy) <
              bubble.radius + radius + gap - 0.001,
          )
        )
          continue;
        x = cx;
        y = cy;
      }
    }
    bubbles.push({ ...category, x, y, radius });
  }
  const left = Math.min(...bubbles.map(({ x, radius }) => x - radius));
  const right = Math.max(...bubbles.map(({ x, radius }) => x + radius));
  const top = Math.min(...bubbles.map(({ y, radius }) => y - radius));
  const bottom = Math.max(...bubbles.map(({ y, radius }) => y + radius));
  const scale = Math.min(880 / (right - left), 510 / (bottom - top));
  const fitted = bubbles.map(({ x, y, radius, ...category }) => ({
    ...category,
    x: stageWidth / 2 + (x - (left + right) / 2) * scale,
    y: 832 + (y - (top + bottom) / 2) * scale,
    radius: radius * scale,
  }));
  layouts.set(categories, fitted);
  return fitted;
}

function categoryLabel(
  { key, label }: Category,
  t: (key: keyof Messages) => string,
) {
  const message = categoryLabels.get(key);
  return message ? t(message) : label;
}

export const useCasesSlide: SlideDef = {
  id: 'use-cases',
  duration: 5800,
  shaderMode: 2,
  paletteVariant: 2,
  energy: 2,
  when: ({ stats }) => stats?.useCases.some(({ count }) => count > 0) ?? false,
  a11y: ({ data, locale, t }) => {
    const format = new Intl.NumberFormat(locale);
    const rows = pack(data.stats?.useCases ?? []).map((entry) => ({
      label: categoryLabel(entry, t),
      value: format.format(entry.count),
    }));
    return describeRows(t('useCasesTitle'), rows);
  },
  status: (props) => formatSlideStatus(props, props.t('useCasesStatus')),
  draw: ({ context, palette, reducedMotion }, time, { data, locale, t }) => {
    const bubbles = pack(data.stats?.useCases ?? []);
    const format = new Intl.NumberFormat(locale);
    const fills = [palette.text, palette.colors[3], palette.colors[4]];
    context.textBaseline = 'middle';
    context.textAlign = 'left';
    context.font = '850 88px "Archivo Variable"';
    context.fillStyle = palette.colors[4];
    context.fillText(t('useCasesTitle'), 80, 478, 920);

    context.fillStyle = palette.colors[0];
    context.globalAlpha = 0.9;
    context.fillRect(64, 1114, 952, bubbles.length * 68 + 28);
    bubbles.forEach((entry, index) => {
      const { x, y, radius } = entry;
      const color = fills[index % fills.length] ?? palette.text;
      const show = stagger(index, time, { reducedMotion });
      if (show === 0) return;
      const rank = format.format(index + 1);
      context.globalAlpha = show;
      context.fillStyle = color;
      context.beginPath();
      context.arc(x, y, radius * show, 0, Math.PI * 2);
      context.fill();

      const legendY = 1162 + index * 68;
      context.fillRect(91, legendY - 22, 48, 44);
      context.textAlign = 'center';
      context.font = '700 28px "JetBrains Mono Variable"';
      context.fillStyle = palette.colors[0];
      context.fillText(rank, 115, legendY, 40);
      if (radius >= 24) context.fillText(rank, x, y, radius * 1.6);

      context.textAlign = 'left';
      context.font = '650 42px "Archivo Variable"';
      context.fillStyle = palette.colors[4];
      context.fillText(categoryLabel(entry, t), 165, legendY, 580);
      context.textAlign = 'right';
      context.font = '650 40px "JetBrains Mono Variable"';
      context.fillText(format.format(entry.count), 980, legendY, 204);
    });
    context.globalAlpha = 1;
  },
};
