import styles from '../../app/App.module.css';
import { formatSlideStatus } from '../../player/StatusLine';
import { getPalette } from '../../theme/palettes';
import type { SlideDef, SlideProps } from '../registry';
import type { SceneCtx } from '../registry';

export function tradingCard(props: SlideProps) {
  const cards = props.data.stats?.cards ?? [];
  const index = props.selectedChoice ?? 0;
  const card = cards[index];
  if (!card) return;
  const { locale, t } = props;
  const format = new Intl.NumberFormat(locale);
  return {
    index,
    card,
    title: card.model ?? t(card.agent),
    rarity: t(`cards${card.rarity}`),
    stats: [
      [t('summarySessions'), format.format(card.sessions)],
      [t('cardsTokens'), format.format(card.tokens)],
      [t('cardsTool'), card.tool ?? t('cardsUnknown')],
    ],
  };
}

const width = 780;
const height = (width * 7) / 5;
const left = 150;
const glyphs = ['.', ':', '+', '%', '#', '/', '*'];

export function drawTradingCard(
  { context, reducedMotion }: SceneCtx,
  time: number,
  props: SlideProps,
  top = 470,
) {
  const details = tradingCard(props);
  if (!details) return;
  const { index, card, title, rarity, stats } = details;
  const palette = getPalette(card.agent, (index % 3) as 0 | 1 | 2);

  context.beginPath();
  context.roundRect(left, top, width, height, 38);
  context.fillStyle = palette.colors[0];
  context.fill();
  context.strokeStyle = palette.text;
  context.lineWidth = 5;
  context.stroke();
  context.save();
  context.clip();
  const pointer = reducedMotion ? undefined : props.pointer;
  const focal =
    pointer?.x ?? 540 + (reducedMotion ? 0 : 200 * Math.sin(time / 1500));
  const focalY = pointer?.y ?? top + 530;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '600 26px "JetBrains Mono Variable"';
  context.fillStyle = palette.text;
  for (let row = 0; row < 25; row++) {
    for (let column = 0; column < 22; column++) {
      const x = left + 35 + column * 34;
      const y = top + 42 + row * 42;
      const distance = Math.abs(x - focal + (y - focalY) * 0.55);
      context.globalAlpha = 0.05 + 0.33 * Math.max(0, 1 - distance / 210);
      context.fillText(
        glyphs[(row * 13 + column * 17 + index) % glyphs.length] ?? '.',
        x,
        y,
      );
    }
  }
  context.restore();

  context.textAlign = 'left';
  context.textBaseline = 'middle';
  context.font = '650 37px "JetBrains Mono Variable"';
  context.fillStyle = palette.text;
  context.fillText(rarity, left + 55, top + 100, 650);
  context.font = '900 92px "Archivo Variable"';
  context.fillStyle = palette.colors[4];
  context.fillText(title, left + 55, top + 240, 670);
  if (card.model) {
    context.font = '550 39px "JetBrains Mono Variable"';
    context.fillText(props.t(card.agent), left + 55, top + 322, 670);
  }

  stats.forEach(([label, value], row) => {
    const y = top + 530 + row * 121;
    context.fillStyle = palette.colors[0];
    context.fillRect(left + 42, y - 45, width - 84, 90);
    context.fillStyle = palette.text;
    context.font = '600 33px "JetBrains Mono Variable"';
    context.textAlign = 'left';
    context.fillText(label ?? '', left + 62, y, 330);
    context.fillStyle = palette.colors[4];
    context.font = '720 45px "Archivo Variable"';
    context.textAlign = 'right';
    context.fillText(value ?? '', left + width - 62, y, 330);
  });
  context.textAlign = 'left';
  context.font = '550 34px "JetBrains Mono Variable"';
  context.fillText(
    `#${String(index + 1).padStart(3, '0')}/365`,
    left + 56,
    top + 1000,
  );
}

export const tradingCardsSlide: SlideDef = {
  id: 'trading-cards',
  duration: 10800,
  shaderMode: 2,
  paletteVariant: 2,
  energy: 2,
  interactive: true,
  when: ({ stats }) => Boolean(stats?.sessions && stats.cards.length),
  status: (props) => formatSlideStatus(props, props.t('cardsTitle')),
  a11y: (props) => {
    const details = tradingCard(props);
    return details
      ? [
          props.t('cardsTitle'),
          details.title,
          details.rarity,
          ...details.stats.map((stat) => stat.join(' ')),
        ].join('. ')
      : props.t('cardsTitle');
  },
  draw: (scene, time, props) => {
    drawTradingCard(scene, time, props);
    const { context, palette } = scene;
    context.font = '850 69px "Archivo Variable"';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = palette.colors[4];
    context.fillText(props.t('cardsTitle'), 540, 370, 880);
  },
  Overlay: (props) => (
    <div
      className={styles.cardChoices}
      role="group"
      aria-label={props.t('cardsTitle')}
    >
      {props.data.stats?.cards.map((card, index) => (
        <button
          className={styles.viewerButton}
          key={index}
          type="button"
          data-slide-choice
          aria-label={card.model ?? props.t(card.agent)}
          aria-pressed={(props.selectedChoice ?? 0) === index}
          onClick={() => props.onSelectChoice(index)}
        >
          {String(index + 1)}
        </button>
      ))}
    </div>
  ),
};
