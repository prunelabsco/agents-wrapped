const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });

export function typeText(
  text: string,
  time: number,
  { msPerCharacter = 34, reducedMotion = false } = {},
): string {
  if (reducedMotion || msPerCharacter <= 0) return text;
  const visible = Math.floor(time / msPerCharacter);
  if (visible <= 0) return '';
  if (visible >= text.length) return text;

  let remaining = visible;
  for (const { index } of graphemes.segment(text)) {
    if (remaining === 0) return text.slice(0, index);
    remaining -= 1;
  }
  return text;
}
