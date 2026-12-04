import { typeText } from '../../fx/type-text';
import { formatSlideStatus } from '../../player/StatusLine';
import { wrapText } from '../../stage/scene/text';
import type { SlideDef } from '../registry';

const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });

export const firstPromptSlide: SlideDef = {
  id: 'first-prompt',
  duration: 11000,
  shaderMode: 1,
  paletteVariant: 2,
  energy: 1,
  when: ({ stats }) => Boolean(stats?.firstPrompt?.text.trim()),
  a11y: ({ data, t }) =>
    `${t('firstPromptStatus')}. ${data.stats?.firstPrompt?.text.trim() ?? ''}`,
  status: (props) => formatSlideStatus(props, props.t('firstPromptStatus')),
  draw: ({ context, palette, reducedMotion }, time, { data, t }) => {
    const prompt = data.stats?.firstPrompt?.text.trim();
    if (!prompt) return;

    context.textAlign = 'left';
    context.textBaseline = 'middle';
    context.fillStyle = palette.colors[4];
    context.font = '850 88px "Archivo Variable"';
    context.fillText(t('firstPromptStatus'), 80, 652, 920);

    context.font = '500 42px "JetBrains Mono Variable"';
    const width = 792;
    const lines = wrapText(
      context,
      prompt.replace(/\s+/gu, ' '),
      width,
    ).flatMap((line) => {
      if (context.measureText(line).width <= width) return [line];

      const chunks: string[] = [];
      let chunk = '';
      for (const { segment } of graphemes.segment(line)) {
        if (chunk && context.measureText(chunk + segment).width > width) {
          chunks.push(chunk);
          chunk = '';
        }
        chunk += segment;
      }
      chunks.push(chunk);
      return chunks;
    });
    const lineHeight = Math.min(62, 800 / lines.length);
    const text = lines.join('\n');
    const interval = Math.min(34, 2600 / text.length);
    const typed = typeText(text, time, {
      msPerCharacter: interval,
      reducedMotion,
    }).split('\n');
    context.fillStyle = palette.colors[0];
    context.fillRect(80, 748, 920, lines.length * lineHeight + 74);
    context.strokeStyle = palette.colors[2];
    context.lineWidth = 3;
    context.strokeRect(80, 748, 920, lines.length * lineHeight + 74);
    context.fillStyle = palette.text;
    context.fillText('>', 112, 748 + 42 + 0.5 * lineHeight);
    typed.forEach((line, index) => {
      const y = 748 + 42 + (index + 0.5) * lineHeight;
      context.fillText(line, 162, y, width);
      if (
        !reducedMotion &&
        index === typed.length - 1 &&
        time < 3300 &&
        time % 900 < 450
      ) {
        context.fillRect(
          166 + Math.min(width, context.measureText(line).width),
          y - 20,
          13,
          40,
        );
      }
    });
  },
};
