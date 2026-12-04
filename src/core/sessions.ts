import type { NormalizedEvent } from '../shared/schema.ts';

const sessionGapMs = 30 * 60 * 1000;

interface Session {
  durationMs: number;
  endedAt: number;
  projectKey?: string;
  projectName?: string;
  entrypoint?: string;
}

export function collectSessions(
  activity: Iterable<{ event: NormalizedEvent; timestamp: number }>,
): Session[] {
  const latestById = new Map<string, Session>();
  const sessions: Session[] = [];
  for (const { event, timestamp } of activity) {
    const key = JSON.stringify([event.agent, event.sessionId]);
    const latest = latestById.get(key);
    const gap = latest ? timestamp - latest.endedAt : Infinity;
    if (latest && gap <= sessionGapMs) {
      if (gap < sessionGapMs) latest.durationMs += gap;
      latest.endedAt = timestamp;
      if (latest.projectKey === undefined && event.projectKey !== undefined) {
        latest.projectKey = event.projectKey;
        latest.projectName = event.projectName;
      } else if (event.projectKey === latest.projectKey) {
        latest.projectName ??= event.projectName;
      }
      latest.entrypoint ??= event.entrypoint;
    } else {
      const session = {
        durationMs: 0,
        endedAt: timestamp,
        projectKey: event.projectKey,
        projectName: event.projectName,
        entrypoint: event.entrypoint,
      };
      sessions.push(session);
      latestById.set(key, session);
    }
  }
  return sessions;
}
