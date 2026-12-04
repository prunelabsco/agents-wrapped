import { createRenderer, stageHeight, stageWidth } from '../stage/renderer';
import { glyphFont, glyphs } from '../stage/shader/atlas';
import { summarySlide } from '../slides/core/Summary';
import type { SlideProps } from '../slides/registry';
import type { Palette } from '../theme/palettes';
import { summaryFilename } from './filename';

export async function downloadSummaryPng(props: SlideProps, palette: Palette) {
  const { recap } = props.data;
  if (!recap) throw new Error('Missing recap');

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
      summarySlide.duration,
      (context, time, framePalette) => {
        summarySlide.draw(
          { context, palette: framePalette, reducedMotion: true },
          time,
          props,
        );
      },
      { mode: summarySlide.shaderMode, reducedMotion: true, palette },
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
      link.download = summaryFilename(recap);
      link.click();
    } finally {
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  } finally {
    renderer.dispose();
  }
}
