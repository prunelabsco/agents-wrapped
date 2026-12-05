#!/usr/bin/env node
import { writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { Command, InvalidArgumentError, Option } from 'commander';
import openBrowser from 'open';
import { adapters } from '../adapters/registry.ts';
import { agentIdSchema, type AgentId } from '../shared/schema.ts';
import { discoverAgents, scan } from './scan.ts';
import { startServer } from './server.ts';

function parseInteger(value: string, max: number): number {
  const number = Number(value);
  if (!/^\d+$/u.test(value) || number < 1 || number > max) {
    throw new InvalidArgumentError(`Expected an integer from 1 to ${max}.`);
  }
  return number;
}

function parseAgents(value: string): AgentId[] {
  const agents = agentIdSchema
    .array()
    .safeParse(value.split(',').map((agent) => agent.trim()));
  if (!agents.success) {
    throw new InvalidArgumentError('Choose from claude, codex, and gemini.');
  }
  return [...new Set(agents.data)];
}

const program = new Command()
  .name('agents-wrapped')
  .description('A local yearly recap of your AI coding agents.')
  .option(
    '--year <year>',
    'Choose the recap year',
    (value) => parseInteger(value, 9998),
    new Date().getFullYear(),
  )
  .option('--agent <list>', 'Limit agents (comma-separated)', parseAgents)
  .option('--hide-projects', 'Hide project names by default in the viewer')
  .option('--json <file>', 'Save the recap as JSON without opening a browser')
  .option('--no-open', 'Print the viewer URL without opening a browser')
  .option('--port <port>', 'Choose the viewer port', (value) =>
    parseInteger(value, 65535),
  )
  .addOption(
    new Option('--lang <language>', 'Override the UI language').choices([
      'en',
      'id',
    ]),
  )
  .addOption(
    new Option(
      '--claude-export <zip>',
      'Include a Claude.ai chat export',
    ).conflicts('demo'),
  )
  .option('--demo', 'Use bundled synthetic activity');

program.parse();

const {
  agent,
  claudeExport,
  demo,
  hideProjects,
  json,
  lang,
  open,
  port,
  year,
} = program.opts<{
  agent?: AgentId[];
  claudeExport?: string;
  demo?: boolean;
  hideProjects?: boolean;
  json?: string;
  lang?: 'en' | 'id';
  open?: boolean;
  port?: number;
  year: number;
}>();

const environment = { home: homedir(), envVars: process.env };

async function selectAgents(): Promise<AgentId[]> {
  if (agent) return agent;
  if (demo) return adapters.map(({ id }) => id);

  const candidates: AgentId[] = [];
  for (const {
    id,
    displayName,
    command,
    historyDirectory,
  } of await discoverAgents(environment)) {
    if (!id) {
      if (command)
        console.error(`${displayName}: command found, recap unavailable.`);
      continue;
    }
    const hasExport = id === 'claude' && Boolean(claudeExport);
    if (!command && !historyDirectory && !hasExport) continue;
    const details = [
      command ? 'command found' : '',
      historyDirectory ? 'history folder found' : '',
      hasExport ? 'export provided' : '',
    ].filter(Boolean);
    console.error(`${displayName}: ${details.join(', ')}.`);
    if (historyDirectory || hasExport) candidates.push(id);
  }
  if (candidates.length === 0)
    program.error('No supported agent history folders found. Try --demo.');
  if (!process.stdin.isTTY)
    program.error(
      `Choose the histories to read with --agent ${candidates.join(',')}.`,
    );

  const reader = createInterface({
    input: process.stdin,
    output: process.stderr,
  });
  try {
    const choice = await reader.question(
      `Read local history for which agents? [${candidates.join(', ')}; Enter for all, q to cancel] `,
    );
    if (choice.trim().toLowerCase() === 'q') process.exit(0);
    const selected = choice.trim() ? parseAgents(choice) : candidates;
    if (selected.some((id) => !candidates.includes(id)))
      program.error(
        'Choose from the agents with a history folder or export listed above.',
      );
    return selected;
  } finally {
    reader.close();
  }
}

try {
  const agents = await selectAgents();
  if (claudeExport && !agents.includes('claude')) {
    program.error('--claude-export requires Claude in --agent.');
  }
  const unsupported = agents.filter(
    (id) => !adapters.some(({ id: supported }) => id === supported),
  );
  if (unsupported.length) {
    const message = `No adapters available for: ${unsupported.join(', ')}.`;
    if (unsupported.length === agents.length) program.error(message);
    console.error(message);
  }

  const data = await scan(
    { range: { year }, agents, demo, claudeExport },
    environment,
    (message) => console.error(message),
  );

  if (data.agents.length === 0 && !data.claudeChat) {
    program.error(`No agent activity found for ${year}. Try --demo.`);
  }
  if (json) {
    await writeFile(json, `${JSON.stringify(data, null, 2)}\n`, {
      flag: 'wx',
      mode: 0o600,
    });
  } else {
    const webRoot = fileURLToPath(new URL('./web/', import.meta.url));
    const { url, closed } = await startServer(data, { webRoot, port });
    if (demo) url.searchParams.set('demo', '');
    if (lang) url.searchParams.set('lang', lang);
    if (hideProjects) url.searchParams.set('hideProjects', '1');
    console.log(url.href);
    if (open) {
      await openBrowser(url.href).catch(() => {
        console.error('Could not open the browser. Open the URL above.');
      });
    }
    await closed;
  }
} catch (error) {
  program.error(
    error instanceof Error ? error.message : 'Could not prepare recap.',
  );
}
