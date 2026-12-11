import { describe, expect, it } from 'vitest';
import {
  formatDateTime,
  formatDay,
  formatDuration,
  formatIncidentDuration,
  formatLocalDateTime,
  formatRange,
  formatRelativeTime,
  formatTime,
} from './format';
import { HOUR_MS, MINUTE_MS } from './time';

describe('formatDay', () => {
  it('renders a day key without shifting by timezone', () => {
    expect(formatDay('2026-08-12')).toBe('Aug 12, 2026');
    expect(formatDay('2026-10-01')).toBe('Oct 1, 2026');
  });
});

describe('formatTime', () => {
  it('renders 24-hour UTC time', () => {
    expect(formatTime('2026-09-10T22:40:00Z')).toBe('22:40');
    expect(formatTime('2026-09-11T01:05:00Z')).toBe('01:05');
  });
});

describe('formatDateTime', () => {
  it('renders month, day and UTC time', () => {
    expect(formatDateTime('2026-10-01T12:00:00Z')).toBe('Oct 1, 12:00 UTC');
  });
});

describe('formatRange', () => {
  it('omits the end date within one day', () => {
    expect(formatRange('2026-09-08T14:05:00Z', '2026-09-08T15:20:00Z')).toBe(
      'Sep 8, 14:05 – 15:20 UTC',
    );
  });

  it('repeats the date across midnight', () => {
    expect(formatRange('2026-09-10T22:40:00Z', '2026-09-11T01:15:00Z')).toBe(
      'Sep 10, 22:40 – Sep 11, 01:15 UTC',
    );
  });

  it('describes an ongoing range', () => {
    expect(formatRange('2026-10-01T11:00:00Z', null)).toBe('Since Oct 1, 11:00 UTC');
  });
});

describe('formatDuration', () => {
  it('renders minutes under an hour', () => {
    expect(formatDuration(45 * MINUTE_MS)).toBe('45m');
  });

  it('renders hours and minutes', () => {
    expect(formatDuration(2 * HOUR_MS + 35 * MINUTE_MS)).toBe('2h 35m');
  });

  it('drops zero minutes', () => {
    expect(formatDuration(3 * HOUR_MS)).toBe('3h');
  });

  it('rounds to the minute and never shows zero', () => {
    expect(formatDuration(59.6 * MINUTE_MS)).toBe('1h');
    expect(formatDuration(10_000)).toBe('1m');
  });
});

describe('formatIncidentDuration', () => {
  it('measures between two instants', () => {
    expect(formatIncidentDuration('2026-08-19T13:02:00Z', '2026-08-19T16:08:00Z')).toBe('3h 6m');
  });
});

describe('formatRelativeTime', () => {
  const now = new Date('2026-12-01T10:00:00Z');
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

  it('AC1: says "less than a minute ago" under a minute', () => {
    expect(formatRelativeTime(ago(20_000), now)).toBe('less than a minute ago');
  });

  it('AC1: uses singular and plural minutes', () => {
    expect(formatRelativeTime(ago(MINUTE_MS), now)).toBe('1 minute ago');
    expect(formatRelativeTime(ago(12 * MINUTE_MS), now)).toBe('12 minutes ago');
  });

  it('AC1: switches to hours and days', () => {
    expect(formatRelativeTime(ago(HOUR_MS), now)).toBe('1 hour ago');
    expect(formatRelativeTime(ago(3 * HOUR_MS + 40 * MINUTE_MS), now)).toBe('3 hours ago');
    expect(formatRelativeTime(ago(2 * 24 * HOUR_MS), now)).toBe('2 days ago');
  });

  it('AC3: moves from 12 to 13 minutes when a minute passes', () => {
    const from = '2026-12-01T09:48:00Z';
    expect(formatRelativeTime(from, new Date('2026-12-01T10:00:30Z'))).toBe('12 minutes ago');
    expect(formatRelativeTime(from, new Date('2026-12-01T10:01:00Z'))).toBe('13 minutes ago');
  });

  it('AC1: never shows a negative time for an instant in the future', () => {
    expect(formatRelativeTime(ago(-5 * MINUTE_MS), now)).toBe('less than a minute ago');
  });
});

describe('formatLocalDateTime', () => {
  it('AC2: shows the exact date and time in the given time zone', () => {
    expect(formatLocalDateTime('2026-12-01T09:42:00Z', 'Europe/Brussels')).toBe(
      '1 Dec 2026, 10:42 CET',
    );
  });

  it('AC2: follows the time zone it is given', () => {
    expect(formatLocalDateTime('2026-12-01T09:42:00Z', 'UTC')).toBe('1 Dec 2026, 09:42 UTC');
  });
});
