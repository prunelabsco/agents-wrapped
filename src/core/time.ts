import type { YearRange } from '../shared/schema.ts';

const dayMs = 86_400_000;

export function yearCalendar({ year, timeZone }: YearRange) {
  const yearStart = Date.parse(
    `${String(year).padStart(4, '0')}-01-01T00:00:00Z`,
  );
  const nextYearStart = Date.parse(
    `${String(year + 1).padStart(4, '0')}-01-01T00:00:00Z`,
  );
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  });

  return {
    days: (nextYearStart - yearStart) / dayMs,
    dateAt(timestamp: number) {
      const parts = formatter.formatToParts(timestamp);
      const part = (type: Intl.DateTimeFormatPartTypes) =>
        parts.find((part) => part.type === type)?.value;
      return {
        date: `${part('year')?.padStart(4, '0')}-${part('month')}-${part('day')}`,
        hour: Number(part('hour')),
      };
    },
    dayIndex(date: string) {
      return (Date.parse(`${date}T00:00:00Z`) - yearStart) / dayMs;
    },
  };
}

export function weekdayIndex(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}
