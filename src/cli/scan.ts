import { constants } from 'node:fs';
import { access, stat } from 'node:fs/promises';
import { delimiter, isAbsolute, join } from 'node:path';
import { configRoot } from '../adapters/claude/source.ts';
import { codexRoot } from '../adapters/codex/index.ts';
import { geminiRoot } from '../adapters/gemini/index.ts';
import { readClaudeExport } from '../adapters/claude/chat-export.ts';
import { adapters } from '../adapters/registry.ts';
import { aggregateYear } from '../core/aggregate.ts';
import { tellMonthStories } from '../core/heuristics/time-machine.ts';
import { estimateTopPercent } from '../core/heuristics/top-percent.ts';
import {
  wrappedDataSchema,
  type AdapterEnv,
  type AgentId,
  type Diagnostic,
  type NormalizedEvent,
  type WrappedData,
  type YearRange,
  type YearStats,
} from '../shared/schema.ts';

type ActivityStats = ReturnType<typeof aggregateYear>['combined'];

function toYearStats(
  activity: ActivityStats,
  partial: boolean,
  year: number,
): YearStats {
  return {
    ...activity,
    topPercent: estimateTopPercent(activity.activeDays, partial),
    months: tellMonthStories(year, activity.calendar),
  };
}

function demoEvents(
  year: number,
  agents: readonly AgentId[],
): NormalizedEvent[] {
  if (agents.length !== 1 || agents[0] !== 'claude')
    return multiDemoEvents(year, agents);
  const day = `${String(year).padStart(4, '0')}-06-15`;
  const base = {
    agent: 'claude',
    sessionId: 'demo',
    projectKey: 'demo-atlas',
    projectName: 'Atlas',
    entrypoint: 'cli',
  } as const;
  const model = 'claude-sonnet-4-6';
  return [
    {
      ...base,
      ts: `${day}T12:00:00Z`,
      kind: 'user_prompt',
      text: 'Add a test for the calendar.',
    },
    {
      ...base,
      ts: `${day}T12:03:00Z`,
      kind: 'tool_call',
      toolName: 'Edit',
      filePaths: ['calendar.test.ts'],
    },
    { ...base, ts: `${day}T12:05:00Z`, kind: 'assistant_message', model },
    {
      ...base,
      ts: `${day}T12:05:00Z`,
      kind: 'usage',
      model,
      usage: {
        input: 1400,
        output: 240,
        cacheRead: 0,
        cacheWrite: 0,
        reasoning: 0,
      },
    },
  ];
}

function multiDemoEvents(
  year: number,
  agents: readonly AgentId[],
): NormalizedEvent[] {
  const scenarios = [
    {
      month: '01',
      day: '05',
      prompt: '/review Review the deployment checklist.',
      tool: 'Read',
      file: 'docs/launch.md',
    },
    {
      month: '03',
      day: '19',
      prompt: 'Fix the timeline layout on narrow screens.',
      tool: 'Edit',
      file: 'src/timeline.tsx',
    },
    {
      month: '04',
      day: '12',
      prompt:
        'Please refactor the data loader and add tests for the yearly timeline boundary.',
      tool: 'Bash',
      file: 'test_timeline.py',
    },
    {
      month: '08',
      day: '16',
      prompt: 'Deploy the export worker update.',
      tool: 'Task',
      file: 'worker.ts',
    },
    {
      month: '11',
      day: '02',
      prompt: 'Write documentation for share cards.',
      tool: 'Edit',
      file: 'README.md',
    },
  ];
  const models = {
    claude: 'claude-sonnet-4-6',
    codex: 'gpt-5.2-codex',
    gemini: 'gemini-3.1-pro-preview',
  };
  const places = { claude: 'cli', codex: 'Codex Desktop', gemini: 'vscode' };
  const projects = ['Harbor', 'Atlas', 'Kite'];
  const YYYY = String(year).padStart(4, '0');
  return scenarios.flatMap(({ month, day, prompt, tool, file }, index) =>
    agents.flatMap((agent, position): NormalizedEvent[] => {
      if (position === 2 && index % 2 === 1) return [];
      const projectName = projects[index % projects.length];
      const start = position * 8;
      const date = `${YYYY}-${month}-${day}T${index % 2 === 0 ? '13' : '21'}`;
      const ts = (offset: number) =>
        `${date}:${String(start + offset).padStart(2, '0')}:00Z`;
      const base = {
        agent,
        projectName,
        projectKey: projectName?.toLowerCase(),
        sessionId: `demo-${agent}-${index}`,
        model: models[agent],
        entrypoint: places[agent],
      };
      const skillCalls: NormalizedEvent[] =
        agent === 'claude' && index === 0
          ? [
              {
                ...base,
                ts: ts(1),
                kind: 'tool_call',
                toolName: 'Skill',
                skillCall: { name: 'review', id: 'demo-review' },
              },
            ]
          : [];
      return [
        { ...base, ts: ts(0), kind: 'user_prompt', text: prompt },
        ...skillCalls,
        {
          ...base,
          ts: ts(2),
          kind: 'tool_call',
          toolName: tool,
          filePaths: [file],
        },
        { ...base, ts: ts(4), kind: 'assistant_message' },
        {
          ...base,
          ts: ts(5),
          kind: 'usage',
          usage: {
            input: (index + 3) * 2700,
            output: 1300,
            cacheRead: 450,
            cacheWrite: 0,
            reasoning: 240,
          },
        },
      ];
    }),
  );
}

type DiscoveryEnv = Pick<AdapterEnv, 'home' | 'envVars'>;

async function commandAvailable(name: string, env: DiscoveryEnv) {
  const path = env.envVars.PATH ?? env.envVars.Path ?? '';
  const extensions =
    process.platform === 'win32'
      ? (env.envVars.PATHEXT ?? '.COM;.EXE;.BAT;.CMD')
          .split(';')
          .filter(Boolean)
      : [''];
  for (const directory of path.split(delimiter)) {
    if (!isAbsolute(directory)) continue;
    for (const extension of extensions) {
      const file = join(directory, name + extension);
      try {
        if (!(await stat(file)).isFile()) continue;
        await access(file, constants.X_OK);
        return true;
      } catch {
        continue;
      }
    }
  }
  return false;
}

export async function discoverAgents(env: DiscoveryEnv) {
  const locate = { claude: configRoot, codex: codexRoot, gemini: geminiRoot };
  return Promise.all([
    ...adapters.map(async ({ id, displayName }) => {
      const [command, root] = await Promise.all([
        commandAvailable(id, env),
        stat(locate[id](env)).catch(() => undefined),
      ]);
      return {
        id,
        displayName,
        command,
        historyDirectory: root?.isDirectory() ?? false,
      };
    }),
    commandAvailable('opencode', env).then((command) => ({
      id: null,
      displayName: 'OpenCode',
      command,
      historyDirectory: false,
    })),
  ]);
}

interface ScanOptions {
  range: YearRange;
  agents: readonly AgentId[];
  demo?: boolean;
  claudeExport?: string;
}

export async function scan(
  { range, agents, demo, claudeExport }: ScanOptions,
  environment: Omit<AdapterEnv, 'onDiagnostic'>,
  report: (message: string) => void,
): Promise<WrappedData> {
  const diagnostics: WrappedData['diagnostics'] = {
    skippedLines: 0,
    partial: false,
    notes: [],
  };
  const notes = new Set<string>();
  function onDiagnostic({ code, message }: Diagnostic) {
    if (code === 'skipped_line') diagnostics.skippedLines++;
    else diagnostics.partial = true;
    notes.add(message);
  }
  const partialAgents = new Set<AgentId>();
  const selected = adapters.filter(({ id }) => agents.includes(id));
  const sources = demo
    ? []
    : await Promise.all(
        selected.map(async (adapter) => {
          const env = {
            ...environment,
            onDiagnostic(diagnostic: Diagnostic) {
              if (diagnostic.code !== 'skipped_line')
                partialAgents.add(adapter.id);
              onDiagnostic(diagnostic);
            },
          };
          const source = await adapter.detect(env, range);
          if (!source) return;
          if (source.partial) partialAgents.add(adapter.id);
          report(
            `${adapter.displayName}: ${source.fileCount} transcript file(s).`,
          );
          const events: NormalizedEvent[] = [];
          for await (const event of adapter.read(env, range))
            events.push(event);
          const fallback = await adapter.readFallback?.(env, range);
          return { source, events, fallback };
        }),
      );
  const events = demo ? demoEvents(range.year, agents) : [];
  const fallbackByAgent: Parameters<typeof aggregateYear>[2] = {};
  for (const result of sources) {
    if (!result) continue;
    const { source, fallback } = result;
    for (const event of result.events) events.push(event);
    if (fallback) fallbackByAgent[source.agent] = fallback;
    diagnostics.partial ||= source.partial;
    for (const note of source.notes) notes.add(note);
  }

  const claudeChat = claudeExport
    ? await readClaudeExport(claudeExport, range, ({ message }) => {
        throw new Error(message);
      })
    : demo && agents.length > 1 && agents.includes('claude')
      ? { conversations: 3, messages: 12 }
      : undefined;
  const { combined, perAgent, multiAgent } = aggregateYear(
    events,
    range,
    fallbackByAgent,
  );
  const rankedAgents = agents.flatMap((agent) => {
    const stats = perAgent[agent];
    if (!stats) return [];
    const activity = stats.calendar.reduce((sum, count) => sum + count, 0);
    return [{ agent, activity, stats }];
  });
  rankedAgents.sort((left, right) => right.activity - left.activity);
  diagnostics.notes = [...notes];

  return wrappedDataSchema.parse({
    version: 1,
    year: range.year,
    generatedAt: new Date().toISOString(),
    agents: rankedAgents.map(({ agent }) => ({
      agent,
      ...(partialAgents.has(agent) && { partial: true }),
    })),
    combined: toYearStats(combined, diagnostics.partial, range.year),
    perAgent: Object.fromEntries(
      rankedAgents.map(({ agent, stats }) => [
        agent,
        toYearStats(stats, partialAgents.has(agent), range.year),
      ]),
    ),
    multiAgent,
    claudeChat,
    diagnostics,
  } satisfies WrappedData);
}
