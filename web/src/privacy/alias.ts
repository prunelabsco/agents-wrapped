export function projectAlias(index: number) {
  return `project-${String(index + 1).padStart(2, '0')}`;
}
