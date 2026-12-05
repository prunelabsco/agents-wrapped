import { z } from 'zod';

export const agentIdSchema = z.enum(['claude', 'codex', 'gemini']);
export type AgentId = z.infer<typeof agentIdSchema>;

type EventKind =
  'session_start' | 'user_prompt' | 'assistant_message' | 'tool_call' | 'usage';

const countSchema = z.int().nonnegative();
const tokenUsageSchema = z.object({
  input: countSchema,
  output: countSchema,
  cacheRead: countSchema,
  cacheWrite: countSchema,
  reasoning: countSchema,
});
export type TokenUsage = z.infer<typeof tokenUsageSchema>;

export interface NormalizedEvent {
  agent: AgentId;
  sessionId: string;
  ts: string;
  kind: EventKind;
  projectKey?: string;
  projectName?: string;
  entrypoint?: string;
  model?: string;
  toolName?: string;
  skillCall?: { name: string; id: string };
  usedClassicTool?: boolean;
  text?: string;
  filePaths?: string[];
  usage?: TokenUsage;
  isSubagent?: boolean;
}

export interface SourceInfo {
  agent: AgentId;
  roots: string[];
  fileCount: number;
  oldestTs?: string;
  partial: boolean;
  notes: string[];
}

export interface YearRange {
  year: number;
  timeZone?: string;
}

export interface Diagnostic {
  code: 'skipped_line' | 'unreadable_file' | 'invalid_file';
  message: string;
}

export interface AdapterEnv {
  home: string;
  envVars: Record<string, string | undefined>;
  onDiagnostic(diagnostic: Diagnostic): void;
}

export interface DailyFallbackStats {
  date: string;
  messageCount?: number;
  sessionCount?: number;
  promptCount?: number;
}

export interface AgentAdapter {
  id: AgentId;
  displayName: string;
  detect(env: AdapterEnv, range: YearRange): Promise<SourceInfo | null>;
  read(env: AdapterEnv, range: YearRange): AsyncIterable<NormalizedEvent>;
  readFallback?(
    env: AdapterEnv,
    range: YearRange,
  ): Promise<DailyFallbackStats[]>;
}

const rankedSchema = z.object({
  key: z.string(),
  label: z.string(),
  count: countSchema,
});

// TODO: Finalize the nested contracts as each feature lands (ADAPTERS.md §1.3, COMPONENTS.md §3).
const agentSummarySchema = z.object({
  agent: agentIdSchema,
  partial: z.boolean().optional(),
});
const monthStorySchema = z.object({
  month: z.int().min(1).max(12),
  activeDays: countSchema.default(0),
  events: countSchema.default(0),
  narrative: z.enum([
    '',
    'start',
    'quiet',
    'daysUp',
    'daysDown',
    'eventsUp',
    'eventsDown',
    'steady',
  ]),
});
const personaSchema = z.object({ code: z.string().length(4) });
const devAgeSchema = z.object({
  age: z.int().min(12).max(95),
  reason: z.string(),
});
const twinIdSchema = z.enum([
  'dawnArchitect',
  'midnightArchitect',
  'fireFighter',
  'nightFixer',
  'deskDetective',
  'nightLibrarian',
  'launchCaptain',
  'midnightCaptain',
  'crewCartographer',
  'nightDispatcher',
  'benchTinkerer',
  'sprintConductor',
]);
export type TwinId = z.infer<typeof twinIdSchema>;
const agentTwinSchema = z.object({ id: twinIdSchema });
const tradingCardSchema = z.object({
  agent: agentIdSchema,
  model: z.string().optional(),
  rarity: z.enum(['Common', 'Rare', 'Epic', 'Legendary']),
  sessions: countSchema,
  tokens: countSchema,
  tool: z.string().optional(),
});
const multiAgentStatsSchema = z.object({
  switches: z
    .array(
      z.object({ from: agentIdSchema, to: agentIdSchema, count: countSchema }),
    )
    .default([]),
});
export type MultiAgentStats = z.infer<typeof multiAgentStatsSchema>;
const chatStatsSchema = z.strictObject({
  conversations: countSchema,
  messages: countSchema,
});
export type ChatStats = z.infer<typeof chatStatsSchema>;

const yearStatsSchema = z.object({
  firstPrompt: z
    .object({ text: z.string().max(280), ts: z.iso.datetime() })
    .optional(),
  activeDays: countSchema,
  calendar: z.array(countSchema).min(365).max(366),
  sessions: countSchema,
  hours: z.number().nonnegative(),
  promptsSent: countSchema.optional(),
  promptWords: countSchema,
  hourHistogram: z.array(countSchema).length(24),
  weekdayHistogram: z.array(countSchema).length(7),
  bigDay: z.object({ date: z.iso.date(), events: countSchema }).optional(),
  models: z.array(rankedSchema),
  tools: z.array(rankedSchema),
  toolCategories: z.array(rankedSchema),
  skills: z.array(rankedSchema),
  projects: z.array(rankedSchema),
  languages: z.array(rankedSchema),
  useCases: z.array(rankedSchema),
  places: z.array(rankedSchema),
  tokens: tokenUsageSchema,
  valueUsd: z
    .object({ amount: z.number().nonnegative(), pricingDate: z.iso.date() })
    .optional(),
  months: z.array(monthStorySchema).length(12),
  topPercent: z.object({ percent: z.number().gt(0).max(100) }).optional(),
  persona: personaSchema.optional(),
  devAge: devAgeSchema.optional(),
  twin: agentTwinSchema.optional(),
  cards: z.array(tradingCardSchema).max(6),
});
export type TradingCard = z.infer<typeof tradingCardSchema>;
export type MonthStory = z.infer<typeof monthStorySchema>;
export type YearStats = z.infer<typeof yearStatsSchema>;

export const wrappedDataSchema = z.object({
  version: z.literal(1),
  year: z.int().positive(),
  generatedAt: z.iso.datetime(),
  agents: z.array(agentSummarySchema),
  combined: yearStatsSchema,
  perAgent: z.partialRecord(agentIdSchema, yearStatsSchema),
  multiAgent: multiAgentStatsSchema.optional(),
  claudeChat: chatStatsSchema.optional(),
  diagnostics: z.object({
    skippedLines: countSchema,
    partial: z.boolean(),
    notes: z.array(z.string()),
  }),
});
export type WrappedData = z.infer<typeof wrappedDataSchema>;
