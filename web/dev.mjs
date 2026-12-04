import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';

const {
  values: { lang },
} = parseArgs({ options: { lang: { type: 'string' } } });
if (lang !== undefined && lang !== 'en' && lang !== 'id')
  throw new Error('--lang must be en or id.');

const configFile = fileURLToPath(new URL('./vite.config.ts', import.meta.url));
const server = await createServer({ configFile });
await server.listen();

const origin = server.resolvedUrls?.local[0];
console.log(new URL(lang ? `/?demo&lang=${lang}` : '/?demo', origin).href);
