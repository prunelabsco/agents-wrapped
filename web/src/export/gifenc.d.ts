declare module 'gifenc' {
  type ImageBytes = Uint8Array | Uint8ClampedArray;
  type Palette = number[][];
  export function quantize(
    data: ImageBytes,
    maxColors: number,
    options?: { format: 'rgb444' },
  ): Palette;
  export function applyPalette(
    data: ImageBytes,
    palette: Palette,
    format?: 'rgb444',
  ): Uint8Array;
  export function GIFEncoder(): {
    writeFrame(
      index: Uint8Array,
      width: number,
      height: number,
      options: { palette?: Palette; delay: number },
    ): void;
    finish(): void;
    bytes(): Uint8Array<ArrayBuffer>;
  };
}
