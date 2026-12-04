export function countUp(
  target: number,
  time: number,
  { duration = 1200, reducedMotion = false } = {},
): number {
  if (reducedMotion || duration <= 0 || time >= duration) return target;
  if (time <= 0) return 0;
  return target * (1 - (1 - time / duration) ** 4);
}
