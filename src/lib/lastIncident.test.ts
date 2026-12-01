import { describe, expect, it } from 'vitest';
import {
  formatLocalDateTime,
  formatRelative,
  lastIncidentFor,
  lastIncidentText,
} from './lastIncident';
import type { Incident } from './types';

const NOW = new Date('2026-10-01T12:00:00Z');

function incident(
  id: string,
  startedAt: string,
  resolvedAt: string | null,
  extra: Partial<Incident> = {},
): Incident {
  return {
    id,
    kind: 'incident',
    title: id,
    impact: 'degraded',
    affectedServiceIds: ['api'],
    startedAt,
    resolvedAt,
    updates: [],
    ...extra,
  };
}

describe('formatRelative', () => {
  it('AC1: counts days, hours and minutes back from now', () => {
    expect(formatRelative('2026-09-28T12:00:00Z', NOW)).toBe('3 days ago');
    expect(formatRelative('2026-09-30T12:00:00Z', NOW)).toBe('1 day ago');
    expect(formatRelative('2026-10-01T07:00:00Z', NOW)).toBe('5 hours ago');
    expect(formatRelative('2026-10-01T11:15:00Z', NOW)).toBe('45 minutes ago');
    expect(formatRelative('2026-10-01T11:59:30Z', NOW)).toBe('just now');
  });
});

describe('lastIncidentFor', () => {
  it('AC1: uses the start of the most recent incident that affected the service', () => {
    const incidents = [
      incident('old', '2026-09-01T10:00:00Z', '2026-09-01T11:00:00Z'),
      incident('new', '2026-09-28T12:00:00Z', '2026-09-28T13:00:00Z'),
      incident('other', '2026-09-30T12:00:00Z', '2026-09-30T13:00:00Z', {
        affectedServiceIds: ['web'],
      }),
    ];
    expect(lastIncidentFor('api', incidents, NOW)).toEqual({
      kind: 'past',
      startedAt: '2026-09-28T12:00:00Z',
    });
  });

  it('AC2: ignores scheduled maintenance, past and upcoming', () => {
    const incidents = [
      incident('inc', '2026-09-01T10:00:00Z', '2026-09-01T11:00:00Z'),
      incident('maint', '2026-09-29T10:00:00Z', '2026-09-29T11:00:00Z', { kind: 'maintenance' }),
      incident('later', '2026-10-04T01:00:00Z', '2026-10-04T03:00:00Z', { kind: 'maintenance' }),
    ];
    expect(lastIncidentFor('api', incidents, NOW)).toEqual({
      kind: 'past',
      startedAt: '2026-09-01T10:00:00Z',
    });
    expect(lastIncidentFor('api', [incidents[1] as Incident], NOW)).toEqual({ kind: 'none' });
  });

  it('AC3: has none when no incident affects the service', () => {
    const incidents = [
      incident('web', '2026-09-30T12:00:00Z', null, { affectedServiceIds: ['web'] }),
    ];
    expect(lastIncidentFor('api', incidents, NOW)).toEqual({ kind: 'none' });
  });

  it('AC4: is ongoing when an active incident affects the service', () => {
    const incidents = [
      incident('old', '2026-09-01T10:00:00Z', '2026-09-01T11:00:00Z'),
      incident('live', '2026-10-01T09:00:00Z', null),
    ];
    expect(lastIncidentFor('api', incidents, NOW)).toEqual({
      kind: 'ongoing',
      startedAt: '2026-10-01T09:00:00Z',
    });
  });

  it('AC4: an active maintenance window is not an ongoing incident', () => {
    const incidents = [incident('m', '2026-10-01T11:00:00Z', null, { kind: 'maintenance' })];
    expect(lastIncidentFor('api', incidents, NOW)).toEqual({ kind: 'none' });
  });
});

describe('lastIncidentText', () => {
  it('AC1, AC3, AC4: gives the text of each of the three cases', () => {
    expect(lastIncidentText({ kind: 'past', startedAt: '2026-09-28T12:00:00Z' }, NOW)).toBe(
      'Last incident 3 days ago',
    );
    expect(lastIncidentText({ kind: 'none' }, NOW)).toBe('No incidents recorded');
    expect(lastIncidentText({ kind: 'ongoing', startedAt: '2026-10-01T09:00:00Z' }, NOW)).toBe(
      'Incident ongoing',
    );
  });
});

describe('formatLocalDateTime', () => {
  it('AC5: shows the exact start date and time in the given time zone', () => {
    const text = formatLocalDateTime('2026-09-28T12:05:00Z', 'Europe/Brussels');
    expect(text).toContain('Sep 28, 2026');
    expect(text).toContain('14:05');
    expect(text).toMatch(/GMT\+2|CEST/);
  });

  it('AC5: follows the zone, not UTC', () => {
    const text = formatLocalDateTime('2026-09-28T12:05:00Z', 'America/New_York');
    expect(text).toContain('08:05');
  });
});
