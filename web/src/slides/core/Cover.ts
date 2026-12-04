import { stagger } from '../../fx/stagger';
import { typeText } from '../../fx/type-text';
import { formatSlideStatus } from '../../player/StatusLine';
import { stageTitleFont, stageWidth } from '../../stage/renderer';
import { wrapText } from '../../stage/scene/text';
import type { SlideDef, SlideProps } from '../registry';

const center = stageWidth / 2;
const textWidth = stageWidth - 160;
const typingInterval = 34;
const years = {
  en: new Intl.NumberFormat('en', { useGrouping: false }),
  id: new Intl.NumberFormat('id', { useGrouping: false }),
};
const agentLists = {
  en: new Intl.ListFormat('en'),
  id: new Intl.ListFormat('id'),
};

function coverDetails({ data, locale, t }: SlideProps) {
  if (!data.recap) return { year: '', agents: '' };
  const year = years[locale].format(data.recap.year);
  const agents = data.recap.agents.map(({ agent }) => t(agent));
  return { year, agents: agentLists[locale].format(agents) };
}

export const coverSlide: SlideDef = {
  id: 'cover',
  duration: 5000,
  shaderMode: 0,
  paletteVariant: 0,
  energy: 0,
  a11y: (props) => {
    const { year, agents } = coverDetails(props);
    return [
      props.t('title'),
      year,
      agents,
      props.data.recap?.diagnostics.partial && props.t('partialCoverage'),
    ]
      .filter(Boolean)
      .join('. ');
  },
  status: (props) => formatSlideStatus(props, props.t('coverStatus')),
  draw: ({ context, palette, reducedMotion }, time, props) => {
    const { year, agents } = coverDetails(props);
    context.font = stageTitleFont;
    context.fontStretch = 'expanded';
    context.textAlign = 'left';
    context.textBaseline = 'middle';
    context.fillStyle = palette.colors[4];

    const lines = wrapText(context, props.t('title'), textWidth);
    const title = lines.join('\n');
    const typed = typeText(title, time, {
      msPerCharacter: typingInterval,
      reducedMotion,
    }).split('\n');
    const titleY = year ? 728 : 960;
    typed.forEach((line, index) => {
      const fullWidth = context.measureText(lines[index] ?? line).width;
      const x = center - Math.min(textWidth, fullWidth) / 2;
      const y = titleY + (index - (lines.length - 1) / 2) * 112;
      context.fillText(line, x, y, textWidth);
      if (
        !reducedMotion &&
        index === typed.length - 1 &&
        time < title.length * typingInterval + 900 &&
        time % 1000 < 500
      ) {
        const end = x + Math.min(context.measureText(line).width, textWidth);
        context.fillStyle = palette.text;
        context.fillRect(end + 8, y - 36, 14, 72);
      }
    });

    if (!year) return;
    const entrance = { delay: 420, duration: 500, reducedMotion };
    const showYear = stagger(1, time, entrance);
    context.textAlign = 'center';
    context.font = '900 276px "Archivo Variable"';
    context.fontStretch = 'expanded';
    context.fillStyle = palette.text;
    context.globalAlpha = showYear;
    context.fillText(year, center, 974 + (1 - showYear) * 40, textWidth);

    if (!agents) return;
    const showAgents = stagger(1, time - 160, entrance);
    context.font = '600 42px "JetBrains Mono Variable"';
    context.fontStretch = 'normal';
    context.fillStyle = palette.colors[4];
    context.globalAlpha = showAgents;
    wrapText(context, agents, textWidth).forEach((line, index) => {
      context.fillText(
        line,
        center,
        1166 + index * 58 + (1 - showAgents) * 24,
        textWidth,
      );
    });
    if (props.data.recap?.diagnostics.partial) {
      context.font = '560 32px "JetBrains Mono Variable"';
      context.fillStyle = palette.text;
      context.fillText(props.t('partialCoverage'), center, 1360, textWidth);
    }
  },
};
