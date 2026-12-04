import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { scan } from '../src/cli/scan.ts';

const {
  values: { lang },
} = parseArgs({ options: { lang: { type: 'string' } } });
if (lang !== undefined && lang !== 'en' && lang !== 'id')
  throw new Error('--lang must be en or id.');

const configFile = fileURLToPath(new URL('./vite.config.ts', import.meta.url));
const recap = await scan(
  { range: { year: 2026 }, agents: ['claude'], demo: true },
  { home: '', envVars: {} },
  () => {},
);
const multiRecap = await scan(
  { range: { year: 2026 }, agents: ['claude', 'codex', 'gemini'], demo: true },
  { home: '', envVars: {} },
  () => {},
);
const demoJson = JSON.stringify(recap);
const multiJson = JSON.stringify(multiRecap);
const server = await createServer({
  configFile,
  plugins: [
    {
      name: 'agents-wrapped-demo',
      configureServer(server) {
        server.middlewares.use('/api/demo', (request, response) => {
          if (request.method !== 'GET') {
            response.writeHead(405, { Allow: 'GET' }).end();
            return;
          }
          response.setHeader('Content-Type', 'application/json; charset=utf-8');
          response.end(request.url === '/?agents=all' ? multiJson : demoJson);
        });
      },
    },
  ],
});
await server.listen();

const origin = server.resolvedUrls?.local[0];
console.log(new URL(lang ? `/?demo&lang=${lang}` : '/?demo', origin).href);
