import type {
  AgentId,
  DailyFallbackStats,
  NormalizedEvent,
  MultiAgentStats,
  TokenUsage,
  YearRange,
  YearStats,
} from '../shared/schema.ts';
import { inferTwin } from './heuristics/agent-twin.ts';
import { devAgePromptSignals, inferDevAge } from './heuristics/dev-age.ts';
import { inferPersona } from './heuristics/persona.ts';
import { buildAgentCards, finishCards } from './heuristics/trading-cards.ts';
import { classifyUseCase } from './heuristics/use-cases.ts';
import { normalizeLanguage } from './normalize/languages.ts';
import { normalizeModel } from './normalize/models.ts';
import { normalizePlace } from './normalize/places.ts';
import { normalizeTool } from './normalize/tools.ts';
import { estimateUsageUsd, pricingDate } from './pricing.ts';
import { collectSessions } from './sessions.ts';
import { weekdayIndex, yearCalendar } from './time.ts';

type ActivityStats = Omit<YearStats, 'months' | 'topPercent'>;

interface TimedEvent {
  event: NormalizedEvent;
  timestamp: number;
  date: string;
  hour: number;
}

type Rankings = Map<string, YearStats['tools'][number]>;

function countRank(rankings: Rankings, key: string, label = key): void {
  const row = rankings.get(key);
  if (row) {
    row.count++;
    if (row.label === key) row.label = label;
  } else {
    rankings.set(key, { key, label, count: 1 });
  }
}

function ranked(rankings: Rankings): YearStats['tools'] {
  return [...rankings.values()].sort(
    (left, right) =>
      right.count - left.count || left.key.localeCompare(right.key, 'en'),
  );
}

function eventKey(event: NormalizedEvent, timestamp: number): string {
  const { usage } = event;
  return JSON.stringify([
    event.agent,
    event.sessionId,
    timestamp,
    event.kind,
    event.projectKey,
    event.projectName,
    event.entrypoint,
    event.model,
    event.toolName,
    event.skillCall,
    event.usedClassicTool === true,
    event.text,
    event.filePaths,
    usage && [
      usage.input,
      usage.output,
      usage.cacheRead,
      usage.cacheWrite,
      usage.reasoning,
    ],
    event.isSubagent,
  ]);
}

function summarize(
  activity: readonly TimedEvent[],
  fallback: readonly DailyFallbackStats[],
  year: ReturnType<typeof yearCalendar>,
): ActivityStats {
  const daily = new Map<string, number>();
  const stats: ActivityStats = {
    cards: [],
    activeDays: 0,
    calendar: Array<number>(year.days).fill(0),
    sessions: 0,
    hours: 0,
    promptWords: 0,
    hourHistogram: Array<number>(24).fill(0),
    weekdayHistogram: Array<number>(7).fill(0),
    models: [],
    tools: [],
    toolCategories: [],
    languages: [],
    useCases: [],
    skills: [],
    projects: [],
    places: [],
    tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, reasoning: 0 },
  };
  const models: Rankings = new Map();
  const tools: Rankings = new Map();
  const toolCategories: Rankings = new Map();
  const languages: Rankings = new Map();
  const skills: Rankings = new Map();
  const projects: Rankings = new Map();
  const places: Rankings = new Map();
  const useCases: Rankings = new Map();
  const promptHours = Array<number>(24).fill(0);
  let promptsSent = 0;
  let delegated = false;
  const devAgeSignals = {
    words: 0,
    shorthand: 0,
    polite: 0,
    emoji: 0,
    classicTools: false,
  };
  let amount = 0;
  let fullyPriced = true;

  for (const { event, timestamp, date, hour } of activity) {
    daily.set(date, (daily.get(date) ?? 0) + 1);
    stats.hourHistogram[hour] = (stats.hourHistogram[hour] ?? 0) + 1;

    delegated ||= event.isSubagent === true;

    if (event.kind === 'user_prompt' && event.text?.trim()) {
      const words = event.text.trim().split(/\s+/u).length;
      if (!event.isSubagent) {
        promptsSent++;
        promptHours[hour] = (promptHours[hour] ?? 0) + 1;
        const category = classifyUseCase(event.text);
        if (category) countRank(useCases, category);
        const signals = devAgePromptSignals(event.text);
        devAgeSignals.words += words;
        devAgeSignals.shorthand += Number(signals.shorthand);
        devAgeSignals.polite += Number(signals.polite);
        devAgeSignals.emoji += Number(signals.emoji);
      }
      stats.firstPrompt ??= {
        text: event.text.slice(0, 280).replace(/[\uD800-\uDBFF]$/u, ''),
        ts: new Date(timestamp).toISOString(),
      };
      stats.promptWords += words;
    }
    if (event.kind === 'assistant_message' && event.model) {
      const { key, label } = normalizeModel(event.model);
      countRank(models, key, label);
    }
    if (event.kind === 'tool_call') {
      if (event.skillCall) countRank(skills, event.skillCall.name);
      devAgeSignals.classicTools ||= event.usedClassicTool === true;
      if (event.toolName) {
        countRank(tools, event.toolName);
        delegated ||= /^(?:agent|task|spawn_agent)$/iu.test(
          event.toolName.trim(),
        );
        countRank(toolCategories, normalizeTool(event.toolName));
      }
      for (const path of new Set(event.filePaths)) {
        const language = normalizeLanguage(path);
        if (language) countRank(languages, language.key, language.label);
      }
    }
    if (event.kind === 'usage' && event.usage) {
      for (const key of Object.keys(stats.tokens) as (keyof TokenUsage)[]) {
        stats.tokens[key] += event.usage[key];
      }
      const estimate = estimateUsageUsd(event.model, event.usage);
      if (estimate === undefined) fullyPriced = false;
      else amount += estimate;
    }
  }

  const sessions = collectSessions(activity);
  stats.sessions = sessions.length;
  let durationMs = 0;
  for (const session of sessions) {
    durationMs += session.durationMs;
    if (session.projectKey)
      countRank(projects, session.projectKey, session.projectName);
    if (session.entrypoint) {
      const { key, label } = normalizePlace(session.entrypoint);
      countRank(places, key, label);
    }
  }
  stats.hours = durationMs / 3_600_000;

  for (const row of fallback) {
    const count = row.messageCount ?? row.promptCount ?? 0;
    if (count > 0) daily.set(row.date, (daily.get(row.date) ?? 0) + count);
    promptsSent += row.promptCount ?? 0;
    stats.sessions += row.sessionCount ?? 0;
  }
  stats.promptsSent = promptsSent;

  for (const [date, events] of daily) {
    stats.calendar[year.dayIndex(date)] = events;
    const weekday = weekdayIndex(date);
    stats.weekdayHistogram[weekday] =
      (stats.weekdayHistogram[weekday] ?? 0) + events;
    if (
      !stats.bigDay ||
      events > stats.bigDay.events ||
      (events === stats.bigDay.events && date < stats.bigDay.date)
    ) {
      stats.bigDay = { date, events };
    }
  }

  stats.activeDays = daily.size;
  if (fullyPriced && amount > 0) stats.valueUsd = { amount, pricingDate };
  stats.models = ranked(models);
  stats.tools = ranked(tools);
  stats.toolCategories = ranked(toolCategories);
  stats.languages = ranked(languages);
  stats.skills = ranked(skills);
  stats.projects = ranked(projects);
  stats.places = ranked(places);
  stats.useCases = ranked(useCases);
  const persona = inferPersona({
    promptHours,
    toolCategories: stats.toolCategories,
    delegated,
    sessionCount: sessions.length,
    sessionMinutes: durationMs / 60_000,
  });
  if (persona) stats.persona = persona;
  const devAge = inferDevAge({ ...devAgeSignals, promptHours });
  if (devAge) stats.devAge = devAge;
  const twin = inferTwin({
    promptHours,
    words: devAgeSignals.words,
    toolCategories: stats.toolCategories,
    delegated,
  });
  if (twin) stats.twin = twin;
  return stats;
}

function summarizeSwitches(
  activity: readonly TimedEvent[],
): MultiAgentStats['switches'] {
  const switches = new Map<string, MultiAgentStats['switches'][number]>();
  let previous: TimedEvent | undefined;
  for (const current of activity) {
    if (
      current.event.kind !== 'user_prompt' ||
      current.event.isSubagent ||
      !current.event.text?.trim()
    )
      continue;
    const to = current.event.agent;
    const from = previous?.event.agent;
    if (
      previous &&
      from &&
      from !== to &&
      current.timestamp - previous.timestamp <= 30 * 60_000
    ) {
      const key = `${from}/${to}`;
      const total = switches.get(key) ?? { from, to, count: 0 };
      total.count++;
      switches.set(key, total);
    }
    previous = current;
  }
  return [...switches.values()].sort(
    (a, b) =>
      b.count - a.count ||
      a.from.localeCompare(b.from, 'en') ||
      a.to.localeCompare(b.to, 'en'),
  );
}

export function aggregateYear(
  events: Iterable<NormalizedEvent>,
  range: YearRange,
  fallbackByAgent: Partial<Record<AgentId, readonly DailyFallbackStats[]>> = {},
): {
  combined: ActivityStats;
  perAgent: Partial<Record<AgentId, ActivityStats>>;
  multiAgent?: MultiAgentStats;
} {
  const year = yearCalendar(range);
  const activity: TimedEvent[] = [];
  const seen = new Set<string>();
  for (const event of events) {
    const timestamp = Date.parse(event.ts);
    if (!Number.isFinite(timestamp)) continue;
    const { date, hour } = year.dateAt(timestamp);
    const index = year.dayIndex(date);
    if (!(index >= 0 && index < year.days)) continue;

    const key = eventKey(event, timestamp);
    if (seen.has(key)) continue;
    seen.add(key);
    activity.push({ event, timestamp, date, hour });
  }
  activity.sort((left, right) => left.timestamp - right.timestamp);

  const byAgent = new Map<AgentId, TimedEvent[]>();
  for (const item of activity) {
    const group = byAgent.get(item.event.agent) ?? [];
    group.push(item);
    byAgent.set(item.event.agent, group);
  }

  const perAgent: Partial<Record<AgentId, ActivityStats>> = {};
  const fallback: DailyFallbackStats[] = [];
  const cards: ReturnType<typeof buildAgentCards> = [];
  const agents = new Set([
    ...byAgent.keys(),
    ...(Object.keys(fallbackByAgent) as AgentId[]),
  ]);
  for (const agent of agents) {
    const group = byAgent.get(agent) ?? [];
    const covered = new Set(group.map(({ date }) => date));
    const rows = new Map<string, DailyFallbackStats>();
    for (const row of fallbackByAgent[agent] ?? []) {
      const index = year.dayIndex(row.date);
      if (!(index >= 0 && index < year.days) || covered.has(row.date)) continue;
      rows.set(row.date, row);
    }
    fallback.push(...rows.values());
    if (group.length || rows.size) {
      const stats = summarize(group, [...rows.values()], year);
      const agentCards = buildAgentCards(agent, stats, group);
      cards.push(...agentCards);
      stats.cards = finishCards(agentCards);
      perAgent[agent] = stats;
    }
  }
  const combined = summarize(activity, fallback, year);
  combined.cards = finishCards(cards);
  const multiAgent =
    agents.size > 1 ? { switches: summarizeSwitches(activity) } : undefined;
  return { combined, perAgent, multiAgent };
}
