const categories = [
  {
    key: 'test',
    terms:
      /\b(?:tests?|testing|vitest|playwright|pytest|tes|pengujian|uji)\b/iu,
  },
  {
    key: 'refactor',
    terms: /\b(?:refactor(?:ing)?|refaktor|rapikan kode|rapihin kode)\b/iu,
  },
  {
    key: 'docs',
    terms: /\b(?:docs?|documentation|readme|changelog|dokumentasi|panduan)\b/iu,
  },
  {
    key: 'deploy',
    terms: /\b(?:deploy(?:ment|ing)?|rollback|ci\/cd|rilis|peluncuran)\b/iu,
  },
  {
    key: 'data',
    terms:
      /\b(?:database|dataset|migration|migrate|sql|basis data|migrasi)\b/iu,
  },
  {
    key: 'ui',
    terms:
      /\b(?:ui|ux|layout|stylesheet|css|responsive|antarmuka|tampilan|responsif)\b/iu,
  },
  {
    key: 'bug',
    terms:
      /\b(?:bugs?|bugfix|fix|debug|errors?|regression|perbaiki|galat|regresi)\b/iu,
  },
] as const;

export function classifyUseCase(text: string) {
  return categories.find(({ terms }) => terms.test(text))?.key;
}
