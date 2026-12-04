import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const cliPath = fileURLToPath(new URL('../src/cli/main.ts', import.meta.url));
const cli = spawnSync(
  process.execPath,
  ['--experimental-strip-types', cliPath, '--demo', ...process.argv.slice(2)],
  { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
);

if (cli.error) throw cli.error;
if (cli.status !== 0 || !cli.stdout.startsWith('/?demo')) {
  process.stdout.write(cli.stdout ?? '');
  process.exit(cli.status ?? 1);
}

const configFile = fileURLToPath(new URL('./vite.config.ts', import.meta.url));
const server = await createServer({ configFile });
await server.listen();

const origin = server.resolvedUrls?.local[0];
console.log(new URL(cli.stdout.trim(), origin).href);
