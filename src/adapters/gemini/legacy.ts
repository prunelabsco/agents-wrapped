import { createReadStream } from 'node:fs';
import type { AdapterEnv } from '../../shared/schema.ts';
import { diagnostic, parseJson, record } from '../source.ts';

const maxRecord = 1024 * 1024;
const messagesStart = /(?:^\{|,)\s*"messages"\s*:\s*\[/u;

export async function* legacyRows(file: string, env: AdapterEnv) {
  const input = createReadStream(file, { encoding: 'utf8' });
  let header: string | undefined = '';
  let message = '';
  let oversized = false;
  let depth = 0;
  let quoted = false;
  let escaped = false;

  function decode() {
    if (!oversized && !message.trim()) return;
    const row = oversized ? undefined : record(parseJson(message));
    if (!row) diagnostic(env, 'Gemini CLI', 'skipped_line');
    message = '';
    oversized = false;
    return row;
  }

  try {
    for await (const chunk of input) {
      let content = String(chunk);
      if (header !== undefined) {
        header += content;
        const found = messagesStart.exec(header.trimStart());
        if (!found) {
          if (header.length > maxRecord) break;
          continue;
        }
        const start = header.indexOf(found[0]) + found[0].length;
        const meta = record(parseJson(`${header.slice(0, start)}]}`));
        if (!meta) break;
        yield meta;
        content = header.slice(start);
        header = undefined;
      }
      for (const character of content) {
        if (
          !quoted &&
          depth === 0 &&
          (character === ',' || character === ']')
        ) {
          const row = decode();
          if (row) yield row;
          if (character === ']') return;
          continue;
        }
        if (!oversized) {
          message += character;
          if (message.length > maxRecord) {
            message = '';
            oversized = true;
          }
        }
        if (quoted) {
          if (escaped) escaped = false;
          else if (character === '\\') escaped = true;
          else if (character === '"') quoted = false;
        } else if (character === '"') quoted = true;
        else if (character === '{' || character === '[') depth++;
        else if (character === '}' || character === ']') depth--;
      }
    }
    diagnostic(env, 'Gemini CLI', 'invalid_file');
  } catch {
    diagnostic(env, 'Gemini CLI', 'unreadable_file');
  } finally {
    input.destroy();
  }
}
