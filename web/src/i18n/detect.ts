export type Language = 'en' | 'id';

export function detectLanguage(
  locale: string,
  override?: string | null,
): Language {
  if (override === 'en' || override === 'id') return override;
  return locale.toLowerCase().startsWith('id') ? 'id' : 'en';
}
