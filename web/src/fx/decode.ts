const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });
const glyphs = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function decode(
  text: string,
  time: number,
  { duration = 1200, seed = 0, reducedMotion = false } = {},
): string {
  if (reducedMotion || duration <= 0 || time >= duration) return text;

  const elapsed = Math.max(0, time);
  const tick = Math.floor(elapsed / 50);
  const characters = Array.from(
    graphemes.segment(text),
    ({ segment }) => segment,
  );
  const revealed = Math.floor((elapsed / duration) * characters.length);
  return characters
    .map((character, index) => {
      if (index < revealed || !/[\p{L}\p{N}]/u.test(character))
        return character;
      const hash =
        Math.imul(seed ^ tick, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b);
      return glyphs.charAt((hash >>> 0) % glyphs.length);
    })
    .join('');
}
