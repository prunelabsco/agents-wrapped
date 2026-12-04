import type { MonthStory } from '../../shared/schema.ts';

function describeMonth(
  activeDays: number,
  events: number,
  previous: MonthStory | undefined,
): MonthStory['narrative'] {
  if (!events) return 'quiet';
  if (!previous?.events) return 'start';
  const dayChange = (activeDays - previous.activeDays) / previous.activeDays;
  const eventChange = (events - previous.events) / previous.events;
  if (dayChange === 0 && eventChange === 0) return 'steady';
  if (Math.abs(dayChange) >= Math.abs(eventChange))
    return dayChange > 0 ? 'daysUp' : 'daysDown';
  return eventChange > 0 ? 'eventsUp' : 'eventsDown';
}

export function tellMonthStories(
  year: number,
  calendar: readonly number[],
): MonthStory[] {
  const months: MonthStory[] = [];
  const end = new Date(0);
  let start = 0;
  for (let month = 1; month <= 12; month++) {
    end.setUTCFullYear(year, month, 0);
    const next = start + end.getUTCDate();
    const days = calendar.slice(start, next);
    const activeDays = days.filter(Boolean).length;
    const events = days.reduce((sum, count) => sum + count, 0);
    months.push({
      month,
      activeDays,
      events,
      narrative: describeMonth(activeDays, events, months.at(-1)),
    });
    start = next;
  }
  return months;
}
