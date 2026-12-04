import { createRenderer, stageHeight, stageWidth } from '../stage/renderer';
import { glyphFont, glyphs } from '../stage/shader/atlas';
import {
  drawTradingCard,
  tradingCard,
  tradingCardsSlide,
} from '../slides/new/TradingCards';
import { getPalette } from '../theme/palettes';
import { summarySlide } from '../slides/core/Summary';
import type { SlideProps } from '../slides/registry';
import type { Palette } from '../theme/palettes';
import { summaryFilename } from './filename';

export async function downloadSummaryPng(props: SlideProps, palette: Palette) {
  return downloadPng(props, palette, false);
}

export async function downloadTradingCardPng(
  props: SlideProps,
  palette: Palette,
) {
  return downloadPng(props, palette, true);
}

async function downloadPng(
  props: SlideProps,
  palette: Palette,
  isCard: boolean,
) {
  const { recap } = props.data;
  if (!recap) throw new Error('Missing recap');

  const selected = isCard ? tradingCard(props) : undefined;
  if (isCard && !selected) throw new Error('Missing trading card');
  const slide = selected ? tradingCardsSlide : summarySlide;
  const filename = selected
    ? summaryFilename(recap).replace(
        'summary.png',
        `card-${selected.card.agent}-${selected.index + 1}.png`,
      )
    : summaryFilename(recap);
  const frameColor = selected
    ? getPalette(selected.card.agent, slide.paletteVariant)
    : palette;
  await Promise.all([
    document.fonts.load('900 106px "Archivo Variable"'),
    document.fonts.load(glyphFont, glyphs),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = stageWidth;
  canvas.height = stageHeight;
  const renderer = createRenderer(canvas);
  if (!renderer) throw new Error('Missing canvas renderer');

  try {
    renderer.renderFrame(
      slide.duration,
      (context, time, framePalette) => {
        const scene = { context, palette: framePalette, reducedMotion: true };
        if (selected) drawTradingCard(scene, time, props, 414);
        else slide.draw(scene, time, props);
      },
      { mode: slide.shaderMode, reducedMotion: true, palette: frameColor },
    );
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        if (result) resolve(result);
        else reject(new Error('Unable to encode Summary PNG'));
      }, 'image/png');
    });
    const url = URL.createObjectURL(blob);
    try {
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
    } finally {
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  } finally {
    renderer.dispose();
  }
}
