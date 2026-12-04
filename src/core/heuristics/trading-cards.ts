import type {
  AgentId,
  NormalizedEvent,
  TradingCard,
  YearStats,
} from '../../shared/schema.ts';
import { normalizeModel } from '../normalize/models.ts';
import { collectSessions } from '../sessions.ts';

type Card = Omit<TradingCard, 'rarity'>;
type TimedEvent = { event: NormalizedEvent; timestamp: number };

function tokenTotal(tokens: YearStats['tokens']) {
  return tokens.input + tokens.output + tokens.cacheRead + tokens.cacheWrite;
}

export function buildAgentCards(
  agent: AgentId,
  stats: Pick<YearStats, 'sessions' | 'tokens' | 'tools'>,
  activity: readonly TimedEvent[],
): Card[] {
  if (!stats.sessions) return [];
  const models = new Map<
    string,
    {
      label: string;
      activity: TimedEvent[];
      tokens: number;
      tools: Map<string, number>;
      messages: number;
    }
  >();

  for (const item of activity) {
    const { event } = item;
    if (!event.model) continue;
    const { key, label } = normalizeModel(event.model);
    const row = models.get(key) ?? {
      label,
      activity: [] as TimedEvent[],
      tokens: 0,
      tools: new Map(),
      messages: 0,
    };
    row.activity.push(item);
    if (event.kind === 'assistant_message') row.messages++;
    if (event.usage) row.tokens += tokenTotal(event.usage);
    if (event.toolName)
      row.tools.set(event.toolName, (row.tools.get(event.toolName) ?? 0) + 1);
    models.set(key, row);
  }

  return [
    {
      agent,
      sessions: stats.sessions,
      tokens: tokenTotal(stats.tokens),
      tool: stats.tools[0]?.label,
    },
    ...[...models.values()]
      .filter(({ messages }) => messages > 0)
      .sort(
        (a, b) =>
          b.messages - a.messages || a.label.localeCompare(b.label, 'en'),
      )
      .slice(0, 5)
      .map(({ label, activity, tokens, tools }) => ({
        agent,
        model: label,
        sessions: collectSessions(activity).length,
        tokens,
        tool: [...tools].sort(
          ([a, ac], [b, bc]) => bc - ac || a.localeCompare(b, 'en'),
        )[0]?.[0],
      })),
  ];
}

export function finishCards(cards: readonly Card[]): TradingCard[] {
  const sorted = [...cards].sort(
    (a, b) =>
      Number(Boolean(a.model)) - Number(Boolean(b.model)) ||
      b.sessions - a.sessions ||
      b.tokens - a.tokens,
  );
  return sorted.slice(0, 6).map((card) => {
    const below = sorted.filter(
      (other) => other.sessions < card.sessions,
    ).length;
    const tied = sorted.filter(
      (other) => other.sessions === card.sessions,
    ).length;
    const percentile =
      (below + (tied - 1) / 2) / Math.max(1, sorted.length - 1);
    const rarity =
      percentile >= 0.9
        ? 'Legendary'
        : percentile >= 0.65
          ? 'Epic'
          : percentile >= 0.35
            ? 'Rare'
            : 'Common';
    return { ...card, rarity };
  });
}
