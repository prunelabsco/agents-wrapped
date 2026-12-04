const labels = {
  terminal: 'Terminal',
  desktop: 'Desktop',
  vscode: 'VS Code',
  jetbrains: 'JetBrains',
  sdk: 'SDK',
  web: 'Web',
  other: 'Other',
} as const;

type CodingPlace = keyof typeof labels;

const terminal = new Set([
  'terminal',
  'cli',
  'tui',
  'codex-tui',
  'codex-cli-rs',
  'codex-exec',
]);

export function normalizePlace(entrypoint: string): {
  key: CodingPlace;
  label: string;
} {
  const name = entrypoint
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/gu, '-');
  let key: CodingPlace = 'other';
  if (terminal.has(name) || /^(?:claude|gemini|codex)-cli$/u.test(name)) {
    key = 'terminal';
  } else if (/(?:^|-)desktop(?:-|$)/u.test(name)) {
    key = 'desktop';
  } else if (
    /(?:^|-)(?:vscode|vs-code|visual-studio-code)(?:-|$)/u.test(name)
  ) {
    key = 'vscode';
  } else if (
    /(?:^|-)(?:jetbrains|intellij|pycharm|webstorm|phpstorm|rider|goland|rubymine|clion|datagrip|rustrover)(?:-|$)/u.test(
      name,
    )
  ) {
    key = 'jetbrains';
  } else if (/(?:^|-)sdk(?:-|$)/u.test(name)) {
    key = 'sdk';
  } else if (/(?:^|-)(?:web|browser)(?:-|$)/u.test(name)) {
    key = 'web';
  }
  return { key, label: labels[key] };
}
