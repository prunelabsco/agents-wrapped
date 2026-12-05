import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { readClaudeExport } from '../../src/adapters/claude/chat-export.ts';
import { claudeAdapter } from '../../src/adapters/claude/index.ts';
import { aggregateYear } from '../../src/core/aggregate.ts';
import type { AdapterEnv, Diagnostic } from '../../src/shared/schema.ts';

const fixture = fileURLToPath(
  new URL('../../fixtures/claude/', import.meta.url),
);
const range = { year: 2026, timeZone: 'Asia/Jakarta' };

function adapterEnv(
  root = fixture,
): AdapterEnv & { diagnostics: Diagnostic[] } {
  const diagnostics: Diagnostic[] = [];
  return {
    home: join(root, 'unused-home'),
    envVars: { CLAUDE_CONFIG_DIR: root },
    onDiagnostic: (diagnostic) => diagnostics.push(diagnostic),
    diagnostics,
  };
}

async function collect<T>(events: AsyncIterable<T>): Promise<T[]> {
  const collected: T[] = [];
  for await (const event of events) collected.push(event);
  return collected;
}

it('streams five sessions and deduplicates assistant messages and cumulative usage', async () => {
  const env = adapterEnv();
  const events = await collect(claudeAdapter.read(env, range));
  const sessions = events.filter(({ kind }) => kind === 'session_start');
  const messages = events.filter(({ kind }) => kind === 'assistant_message');
  const usage = events.filter(({ kind }) => kind === 'usage');
  expect(sessions).toHaveLength(5);
  expect(new Set(sessions.map(({ sessionId }) => sessionId)).size).toBe(5);
  expect(new Set(sessions.map(({ projectKey }) => projectKey)).size).toBe(2);
  expect(sessions.filter(({ isSubagent }) => isSubagent)).toHaveLength(1);
  expect(messages).toHaveLength(5);
  expect(new Set(messages.map(({ model }) => model)).size).toBe(3);
  expect(usage).toHaveLength(5);
  expect(
    usage.find(({ sessionId }) => sessionId === 'session-1')?.usage,
  ).toEqual({
    input: 10,
    output: 8,
    cacheRead: 2,
    cacheWrite: 1,
    reasoning: 0,
  });
  expect(events.filter(({ kind }) => kind === 'tool_call')).toEqual([
    expect.objectContaining({
      toolName: 'Read',
      filePaths: ['/synthetic/atlas/main.ts'],
    }),
  ]);
  expect(events.filter(({ kind }) => kind === 'user_prompt')).toHaveLength(5);
  expect(JSON.stringify(events)).not.toContain('Hidden tool output');
  expect(env.diagnostics).toEqual([
    { code: 'skipped_line', message: 'Skipped a line in Claude transcript.' },
  ]);
  expect(
    await collect(claudeAdapter.read(adapterEnv(), { ...range, year: 2025 })),
  ).toEqual([]);
});

it('reports partial coverage and fills only dates without transcript data', async () => {
  const env = adapterEnv();
  expect(await claudeAdapter.detect(env, range)).toMatchObject({
    agent: 'claude',
    fileCount: 5,
    oldestTs: '2026-01-25T12:00:00.000Z',
    partial: true,
  });
  expect(await claudeAdapter.readFallback(env, range)).toEqual([
    { date: '2026-01-04', messageCount: 12, sessionCount: 2, promptCount: 1 },
  ]);
  expect(env.diagnostics).toEqual([]);
});

it('uses the local date at the coverage threshold and accepts missing optional files', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agents-wrapped-claude-'));
  try {
    const env = adapterEnv(root);
    const project = join(root, 'projects', 'demo');
    await mkdir(project, { recursive: true });
    await writeFile(
      join(project, 'test.jsonl'),
      JSON.stringify({
        type: 'user',
        sessionId: 'demo',
        timestamp: '2026-01-21T17:00:00Z',
        message: { content: 'Synthetic prompt.' },
      }),
    );
    expect(
      await claudeAdapter.detect(env, { ...range, timeZone: 'UTC' }),
    ).toMatchObject({ partial: false });
    expect(await claudeAdapter.detect(env, range)).toMatchObject({
      partial: true,
    });
    expect(await claudeAdapter.readFallback(env, range)).toEqual([]);
    expect(env.diagnostics).toEqual([]);
    await rm(project, { recursive: true });
    await writeFile(
      join(root, 'history.jsonl'),
      '{"timestamp":1767528000000}\n',
    );
    expect(await claudeAdapter.detect(env, range)).toMatchObject({
      fileCount: 0,
      partial: true,
    });
    expect(await claudeAdapter.readFallback(env, range)).toEqual([
      { date: '2026-01-04', promptCount: 1 },
    ]);
    expect(
      await claudeAdapter.detect(adapterEnv(join(root, 'missing')), range),
    ).toBeNull();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it('counts ZIP conversations and messages in the local year and reports unreadable archives', async () => {
  const env = adapterEnv();
  const archive = join(fixture, 'export.zip');
  expect(await readClaudeExport(archive, range, env.onDiagnostic)).toEqual({
    conversations: 2,
    messages: 2,
  });
  expect(
    await readClaudeExport(
      archive,
      { ...range, timeZone: 'UTC' },
      env.onDiagnostic,
    ),
  ).toEqual({ conversations: 2, messages: 1 });
  expect(
    await readClaudeExport(
      join(fixture, 'history.jsonl'),
      range,
      env.onDiagnostic,
    ),
  ).toBeUndefined();
  expect(env.diagnostics).toEqual([
    { code: 'unreadable_file', message: 'Could not read Claude chat export.' },
  ]);
});

it('records direct classic tool use without retaining shell commands', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agents-wrapped-dev-age-'));
  try {
    const project = join(root, 'projects', 'synthetic');
    await mkdir(project, { recursive: true });
    const calls = [
      ['Bash', 'vim synthetic-secret.txt'],
      ['Bash', '/usr/bin/make synthetic-target'],
      ['Bash', 'echo vim synthetic-marker'],
      ['Bash', 'makeup synthetic-arg'],
      ['Read', 'make synthetic-ignored'],
    ];
    await writeFile(
      join(project, 'test.jsonl'),
      JSON.stringify({
        type: 'assistant',
        sessionId: 'synthetic',
        timestamp: '2026-01-04T12:00:00Z',
        message: {
          id: 'synthetic-message',
          content: calls.map(([name, command], index) => ({
            type: 'tool_use',
            id: `tool-${index}`,
            name,
            input: { command },
          })),
        },
      }),
    );
    const events = await collect(claudeAdapter.read(adapterEnv(root), range));
    const tools = events.filter(({ kind }) => kind === 'tool_call');
    expect(tools.map(({ usedClassicTool }) => usedClassicTool)).toEqual([
      true,
      true,
      undefined,
      undefined,
      undefined,
    ]);
    for (const [, command] of calls)
      expect(JSON.stringify(events)).not.toContain(command);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it('counts named skill calls individually and ignores unnamed ones', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agents-wrapped-skills-'));
  try {
    const project = join(root, 'projects', 'synthetic');
    await mkdir(project, { recursive: true });
    const row = JSON.stringify({
      type: 'assistant',
      sessionId: 'synthetic',
      timestamp: '2026-01-04T12:00:00Z',
      message: {
        id: 'synthetic-message',
        content: ['handoff', 'review', 'handoff', '', '/private/path'].map(
          (skill, index) => ({
            type: 'tool_use',
            id: `tool-${index}`,
            name: 'Skill',
            input: { skill, args: 'synthetic-private-argument' },
          }),
        ),
      },
    });
    await writeFile(join(project, 'skills.jsonl'), [row, row].join('\n'));
    const events = await collect(claudeAdapter.read(adapterEnv(root), range));
    expect(aggregateYear(events, range).combined.skills).toEqual([
      { key: 'handoff', label: 'handoff', count: 2 },
      { key: 'review', label: 'review', count: 1 },
    ]);
    expect(JSON.stringify(events)).not.toContain('synthetic-private-argument');
    expect(JSON.stringify(events)).not.toContain('/private/path');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
