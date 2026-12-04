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
    cards: [],
  };
}

function demoEvents(year: number): NormalizedEvent[] {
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
  const events =
    demo && agents.includes('claude') ? demoEvents(range.year) : [];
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
    : undefined;
  const { combined, perAgent } = aggregateYear(events, range, fallbackByAgent);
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
    agents: rankedAgents.map(({ agent }) => ({ agent })),
    combined: toYearStats(combined, diagnostics.partial, range.year),
    perAgent: Object.fromEntries(
      rankedAgents.map(({ agent, stats }) => [
        agent,
        toYearStats(stats, partialAgents.has(agent), range.year),
      ]),
    ),
    claudeChat,
    diagnostics,
  } satisfies WrappedData);
}
