export function stagger(
  index: number,
  time: number,
  { delay = 70, duration = 360, reducedMotion = false } = {},
): number {
  if (reducedMotion) return 1;
  const elapsed = time - index * delay;
  if (elapsed < 0) return 0;
  if (elapsed >= duration) return 1;
  return 1 - (1 - elapsed / duration) ** 3;
}
