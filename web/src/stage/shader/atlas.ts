export const glyphs = ' .:-=+*/<>{}#%@';
export const glyphWidth = 24;
export const glyphHeight = 36;
export const glyphFont = '700 29px "JetBrains Mono Variable"';

export function makeGlyphAtlas(
  createCanvas: () => HTMLCanvasElement | OffscreenCanvas,
) {
  const canvas = createCanvas();
  canvas.width = glyphWidth * glyphs.length;
  canvas.height = glyphHeight;
  const context = canvas.getContext('2d');
  if (!context) return;

  context.fillStyle = '#000';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#fff';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `${glyphFont}, monospace`;
  for (const [index, glyph] of [...glyphs].entries()) {
    context.fillText(
      glyph,
      (index + 0.5) * glyphWidth,
      glyphHeight / 2 + 1,
      glyphWidth,
    );
  }
  return canvas;
}
