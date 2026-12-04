type ModelFamily =
  'opus' | 'sonnet' | 'haiku' | 'gpt' | 'codex' | 'gemini' | 'other';

interface ModelName {
  key: string;
  label: string;
  family: ModelFamily;
}

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function normalizeModel(raw: string): ModelName {
  const id = raw
    .trim()
    .toLowerCase()
    .replace(/-(?:\d{8}|\d{4}-\d{2}-\d{2}|latest)$/u, '');
  const claude =
    /^claude-(?:(opus|sonnet|haiku)(?:-(\d+(?:[.-]\d+)*))?|(\d+(?:[.-]\d+)*)-(opus|sonnet|haiku))$/u.exec(
      id,
    );
  if (claude) {
    const family = claude[1] ?? claude[4];
    if (family === 'opus' || family === 'sonnet' || family === 'haiku') {
      const version = (claude[2] ?? claude[3])?.replaceAll('-', '.');
      return {
        key: ['claude', family, version?.replaceAll('.', '-')]
          .filter(Boolean)
          .join('-'),
        label: [titleCase(family), version].filter(Boolean).join(' '),
        family,
      };
    }
  }

  const gpt =
    /^gpt-(\d+(?:\.\d+)*o?)((?:-(?:codex|mini|nano|max|pro|preview))*)$/u.exec(
      id,
    );
  if (gpt?.[1] && gpt[2] !== undefined) {
    const variants = gpt[2].split('-').filter(Boolean);
    return {
      key: id,
      label: [`GPT-${gpt[1]}`, ...variants.map(titleCase)].join(' '),
      family: variants.includes('codex') ? 'codex' : 'gpt',
    };
  }
  if (id === 'codex-mini') {
    return { key: id, label: 'Codex Mini', family: 'codex' };
  }

  const gemini =
    /^gemini-(\d+(?:\.\d+)*)((?:-(?:flash|lite|pro|preview|exp|thinking))*)$/u.exec(
      id,
    );
  if (gemini?.[1] && gemini[2] !== undefined) {
    return {
      key: id,
      label: [
        'Gemini',
        gemini[1],
        ...gemini[2].split('-').filter(Boolean).map(titleCase),
      ].join(' '),
      family: 'gemini',
    };
  }

  return { key: raw, label: raw, family: 'other' };
}
