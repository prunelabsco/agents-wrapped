import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { scan } from '../src/cli/scan.ts';
import { startServer } from '../src/cli/server.ts';
import { wrappedDataSchema, type YearStats } from '../src/shared/schema.ts';

it('validates a v1 aggregate and rejects a malformed histogram', () => {
  const stats: YearStats = {
    activeDays: 0,
    calendar: Array.from({ length: 365 }, () => 0),
    sessions: 0,
    hours: 0,
    promptWords: 0,
    hourHistogram: Array.from({ length: 24 }, () => 0),
    weekdayHistogram: Array.from({ length: 7 }, () => 0),
    models: [],
    tools: [],
    toolCategories: [],
    skills: [],
    projects: [],
    languages: [],
    useCases: [],
    places: [],
    tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, reasoning: 0 },
    months: Array.from({ length: 12 }, (_, index) => ({
      month: index + 1,
      activeDays: 0,
      events: 0,
      narrative: '',
    })),
    persona: { code: 'BOLD' },
    devAge: { age: 35, reason: 'Fixture' },
    twin: { id: 'dawnArchitect' },
    cards: [],
  };
  const data = {
    version: 1,
    year: 2026,
    generatedAt: '2026-12-04T00:00:00.000Z',
    agents: [{ agent: 'claude' }],
    combined: stats,
    perAgent: { claude: stats },
    claudeChat: { conversations: 2, messages: 5 },
    diagnostics: { skippedLines: 0, partial: false, notes: [] },
  };

  expect(wrappedDataSchema.parse(data)).toEqual(data);
  expect(
    wrappedDataSchema.safeParse({
      ...data,
      combined: { ...stats, hourHistogram: [0] },
    }).success,
  ).toBe(false);
  for (const percent of [0, -1, 100.1]) {
    expect(
      wrappedDataSchema.safeParse({
        ...data,
        combined: { ...stats, topPercent: { percent } },
      }).success,
    ).toBe(false);
  }
  for (const percent of [0.1, 5, 100]) {
    expect(
      wrappedDataSchema.parse({
        ...data,
        combined: { ...stats, topPercent: { percent } },
      }).combined.topPercent,
    ).toEqual({ percent });
  }
});

it('exports bundled demo and scanned fixture data through the CLI', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'agents-wrapped-cli-'));
  const fixture = fileURLToPath(
    new URL('../fixtures/claude/', import.meta.url),
  );
  const entry = fileURLToPath(new URL('../src/cli/main.ts', import.meta.url));
  const run = (args: string[], config: string) =>
    spawnSync(
      process.execPath,
      ['--experimental-strip-types', entry, ...args],
      {
        cwd: directory,
        encoding: 'utf8',
        env: {
          HOME: directory,
          USERPROFILE: directory,
          CLAUDE_CONFIG_DIR: config,
          TZ: 'Asia/Jakarta',
        },
      },
    );

  try {
    const demoArgs = [
      '--demo',
      '--agent',
      'claude',
      '--year',
      '2024',
      '--json',
      'demo.wrapped.json',
    ];
    const demo = run(demoArgs, join(directory, 'absent'));
    expect(demo.status, demo.stderr).toBe(0);
    const readRecap = async (name: string) =>
      wrappedDataSchema.parse(
        JSON.parse(await readFile(join(directory, name), 'utf8')),
      );
    const demoData = await readRecap('demo.wrapped.json');
    expect(demoData.year).toBe(2024);
    expect(demoData.combined.calendar).toHaveLength(366);
    expect(demoData.combined.sessions).toBe(1);
    expect(demoData.combined.persona).toBeUndefined();
    expect(demoData.combined.topPercent).toEqual({ percent: 100 });
    expect(demoData.perAgent.claude?.topPercent).toEqual({ percent: 100 });
    expect(demoData.combined.useCases).toEqual([
      { key: 'test', label: 'test', count: 1 },
    ]);
    expect(demoData.combined.devAge).toBeUndefined();
    expect(demoData.combined.twin).toBeUndefined();
    expect(run(demoArgs, fixture).status).toBe(1);

    const scan = run(
      [
        '--year',
        '2026',
        '--agent',
        'claude',
        '--claude-export',
        join(fixture, 'export.zip'),
        '--json',
        'scan.wrapped.json',
      ],
      fixture,
    );
    expect(scan.status, scan.stderr).toBe(0);
    expect(scan.stdout).toBe('');
    const data = await readRecap('scan.wrapped.json');
    expect(data.agents).toEqual([{ agent: 'claude', partial: true }]);
    expect(data.combined.sessions).toBe(7);
    expect(data.combined.persona?.code).toMatch(/^[BE][SD][LO][QD]$/u);
    expect(data.combined.persona).toEqual(data.perAgent.claude?.persona);
    expect(data.combined.topPercent).toBeUndefined();
    expect(data.perAgent.claude?.topPercent).toBeUndefined();
    expect(data.claudeChat).toEqual({ conversations: 2, messages: 2 });
    expect(data.diagnostics).toMatchObject({ skippedLines: 1, partial: true });

    expect(run(['--year', '20.26'], fixture).status).toBe(1);
    expect(run(['--port', '65536'], fixture).status).toBe(1);
    expect(run(['--agent', 'claud'], fixture).status).toBe(1);
    expect(
      run(['--demo', '--claude-export', 'unused.zip'], fixture).status,
    ).toBe(1);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 15_000);

it('serves a synthetic recap through token-protected routes and shuts down', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'agents-wrapped-server-'));
  try {
    await mkdir(join(directory, 'assets'));
    await writeFile(
      join(directory, 'index.html'),
      '<script src="./assets/app.js"></script>',
    );
    await writeFile(join(directory, 'assets/app.js'), 'export {};');
    const data = await scan(
      { range: { year: 2026 }, agents: ['claude'], demo: true },
      { home: directory, envVars: {} },
      () => {},
    );
    const viewer = await startServer(data, { webRoot: directory });
    try {
      expect(viewer.url.hostname).toBe('127.0.0.1');
      const endpoint = new URL('/api/data', viewer.url);
      expect((await fetch(endpoint)).status).toBe(403);
      endpoint.search = viewer.url.search;
      expect(
        (await fetch(endpoint, { headers: { Origin: 'http://example.test' } }))
          .status,
      ).toBe(403);
      expect(await (await fetch(endpoint)).json()).toEqual(
        JSON.parse(JSON.stringify(data)),
      );

      const index = await fetch(viewer.url);
      expect(index.headers.get('cache-control')).toBe('no-store');
      const script = /src="([^"]+)"/u.exec(await index.text())?.[1];
      expect(script).toBeDefined();
      expect((await fetch(new URL('/assets/app.js', viewer.url))).status).toBe(
        403,
      );
      const asset = await fetch(new URL(script ?? '', viewer.url));
      expect(asset.headers.get('content-type')).toContain('javascript');
      expect(await asset.text()).toBe('export {};');

      const done = new URL('/api/done', viewer.url);
      expect((await fetch(done, { method: 'POST' })).status).toBe(403);
      done.search = viewer.url.search;
      expect((await fetch(done)).status).toBe(405);
      expect((await fetch(done, { method: 'POST' })).status).toBe(204);
      await viewer.closed;
      await expect(fetch(viewer.url)).rejects.toThrow();
    } finally {
      viewer.stop();
      await viewer.closed;
    }

    const idle = await startServer(data, { webRoot: directory, idleMs: 25 });
    await idle.closed;
    await expect(fetch(idle.url)).rejects.toThrow();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
