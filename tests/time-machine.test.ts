import { expect, it } from 'vitest';
import { tellMonthStories } from '../src/core/heuristics/time-machine.ts';

it('compares 12 local calendar months and includes leap day', () => {
  const calendar = Array<number>(366).fill(0);
  calendar[0] = 20;
  calendar[31] = 10;
  calendar[59] = 10;
  calendar[60] = 5;
  const months = tellMonthStories(2024, calendar);
  expect(months).toHaveLength(12);
  expect(months.slice(0, 4)).toEqual([
    { month: 1, events: 20, activeDays: 1, narrative: 'start' },
    { month: 2, events: 20, activeDays: 2, narrative: 'daysUp' },
    { month: 3, events: 5, activeDays: 1, narrative: 'eventsDown' },
    { month: 4, events: 0, activeDays: 0, narrative: 'quiet' },
  ]);
});
