import { posix } from 'node:path';

const extensions = new Map([
  ['.bash', 'Shell'],
  ['.c', 'C'],
  ['.cc', 'C++'],
  ['.cpp', 'C++'],
  ['.cs', 'C#'],
  ['.css', 'CSS'],
  ['.dart', 'Dart'],
  ['.go', 'Go'],
  ['.hpp', 'C++'],
  ['.html', 'HTML'],
  ['.java', 'Java'],
  ['.js', 'JavaScript'],
  ['.jsx', 'JavaScript'],
  ['.cjs', 'JavaScript'],
  ['.mjs', 'JavaScript'],
  ['.kt', 'Kotlin'],
  ['.kts', 'Kotlin'],
  ['.lua', 'Lua'],
  ['.php', 'PHP'],
  ['.ps1', 'PowerShell'],
  ['.py', 'Python'],
  ['.rb', 'Ruby'],
  ['.rs', 'Rust'],
  ['.sh', 'Shell'],
  ['.sql', 'SQL'],
  ['.svelte', 'Svelte'],
  ['.swift', 'Swift'],
  ['.ts', 'TypeScript'],
  ['.tsx', 'TypeScript'],
  ['.cts', 'TypeScript'],
  ['.mts', 'TypeScript'],
  ['.vue', 'Vue'],
  ['.zig', 'Zig'],
  ['.zsh', 'Shell'],
]);

export function normalizeLanguage(
  filePath: string,
): { key: string; label: string } | undefined {
  const extension = posix.extname(filePath.replaceAll('\\', '/')).toLowerCase();
  const label = extensions.get(extension);
  if (label) return { key: label.toLowerCase(), label };
}
