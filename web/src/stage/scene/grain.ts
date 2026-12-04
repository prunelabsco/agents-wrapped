import type { SceneContext } from '../renderer.js';

const tileSize = 256;

export function createGrain(
  context: SceneContext,
  createCanvas: () => HTMLCanvasElement | OffscreenCanvas,
) {
  const tile = createCanvas();
  tile.width = tile.height = tileSize;
  const texture = tile.getContext('2d');
  if (!texture) return;

  const image = texture.createImageData(tileSize, tileSize);
  const { data } = image;
  let seed = 0x9e3779b9;
  for (let index = 0; index < data.length; index += 4) {
    seed = Math.imul(seed, 1664525) + 1013904223;
    const shade = seed >>> 24;
    data[index] = shade;
    data[index + 1] = shade;
    data[index + 2] = shade;
    data[index + 3] = 255;
  }
  texture.putImageData(image, 0, 0);
  const pattern = context.createPattern(tile, 'repeat');
  if (!pattern) return;

  return (width: number, height: number) => {
    context.save();
    context.globalCompositeOperation = 'overlay';
    context.globalAlpha = 0.08;
    context.fillStyle = pattern;
    context.fillRect(0, 0, width, height);
    context.restore();
  };
}
