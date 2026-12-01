import { describe, expect, it } from 'vitest';
import {
  activeIncidents,
  affectedServiceNames,
  emptyHistoryMessage,
  filterByService,
  groupByDay,
  historyStart,
  incidentState,
  pastIncidents,
  searchForService,
  serviceFromSearch,
  upcomingMaintenance,
  updatesNewestFirst,
} from './incidents';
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

describe('incidentState', () => {
  it('is upcoming before it starts', () => {
    expect(incidentState(incident('a', '2026-10-04T01:00:00Z', '2026-10-04T03:00:00Z'), NOW)).toBe(
      'upcoming',
    );
  });

  it('is active while unresolved', () => {
    expect(incidentState(incident('a', '2026-10-01T11:00:00Z', null), NOW)).toBe('active');
  });

  it('is active until its resolution time has passed', () => {
    expect(incidentState(incident('a', '2026-10-01T11:00:00Z', '2026-10-01T13:00:00Z'), NOW)).toBe(
      'active',
    );
  });

  it('is resolved after it ends', () => {
    expect(incidentState(incident('a', '2026-09-30T06:10:00Z', '2026-09-30T06:55:00Z'), NOW)).toBe(
      'resolved',
    );
  });
});

describe('historyStart', () => {
  it('starts 89 days before today so today is the 90th day', () => {
    expect(historyStart(NOW).toISOString()).toBe('2026-07-04T00:00:00.000Z');
  });
});

describe('pastIncidents', () => {
  const list = [
    incident('old', '2026-07-03T23:59:00Z', '2026-07-04T00:30:00Z'),
    incident('first-day', '2026-07-04T00:00:00Z', '2026-07-04T00:30:00Z'),
    incident('recent', '2026-09-30T06:10:00Z', '2026-09-30T06:55:00Z'),
    incident('ongoing', '2026-10-01T11:00:00Z', null),
    incident('future', '2026-10-04T01:00:00Z', '2026-10-04T03:00:00Z', { kind: 'maintenance' }),
  ];

  it('keeps incidents that started inside the window, newest first', () => {
    expect(pastIncidents(list, NOW).map((i) => i.id)).toEqual(['ongoing', 'recent', 'first-day']);
  });

  it('accepts a shorter window', () => {
    expect(pastIncidents(list, NOW, 2).map((i) => i.id)).toEqual(['ongoing', 'recent']);
  });
});

describe('upcomingMaintenance', () => {
  it('returns future maintenance only, soonest first', () => {
    const list = [
      incident('later', '2026-10-20T01:00:00Z', '2026-10-20T02:00:00Z', { kind: 'maintenance' }),
      incident('soon', '2026-10-04T01:00:00Z', '2026-10-04T03:00:00Z', { kind: 'maintenance' }),
      incident('done', '2026-08-08T02:00:00Z', '2026-08-08T03:30:00Z', { kind: 'maintenance' }),
      incident('not-maintenance', '2026-10-05T01:00:00Z', null),
    ];
    expect(upcomingMaintenance(list, NOW).map((i) => i.id)).toEqual(['soon', 'later']);
  });
});

describe('activeIncidents', () => {
  it('returns incidents in progress at now', () => {
    const list = [
      incident('done', '2026-09-30T06:10:00Z', '2026-09-30T06:55:00Z'),
      incident('ongoing', '2026-10-01T11:00:00Z', null),
    ];
    expect(activeIncidents(list, NOW).map((i) => i.id)).toEqual(['ongoing']);
  });
});

describe('groupByDay', () => {
  it('groups by UTC start day, newest day and incident first', () => {
    const groups = groupByDay([
      incident('a', '2026-09-09T09:12:00Z', '2026-09-09T11:47:00Z'),
      incident('b', '2026-09-10T22:40:00Z', '2026-09-11T01:15:00Z'),
      incident('c', '2026-09-09T18:00:00Z', '2026-09-09T18:30:00Z'),
    ]);
    expect(groups.map((g) => [g.day, g.incidents.map((i) => i.id)])).toEqual([
      ['2026-09-10', ['b']],
      ['2026-09-09', ['c', 'a']],
    ]);
  });

  it('places an incident that spans midnight on the day it started', () => {
    const [group] = groupByDay([incident('b', '2026-09-10T22:40:00Z', '2026-09-11T01:15:00Z')]);
    expect(group?.day).toBe('2026-09-10');
  });

  it('returns no groups for no incidents', () => {
    expect(groupByDay([])).toEqual([]);
  });
});

describe('updatesNewestFirst', () => {
  it('sorts updates newest first without mutating the incident', () => {
    const subject = incident('a', '2026-09-09T09:12:00Z', '2026-09-09T11:47:00Z', {
      updates: [
        { at: '2026-09-09T09:12:00Z', status: 'investigating', body: '' },
        { at: '2026-09-09T11:47:00Z', status: 'resolved', body: '' },
        { at: '2026-09-09T10:05:00Z', status: 'identified', body: '' },
      ],
    });
    expect(updatesNewestFirst(subject).map((u) => u.status)).toEqual([
      'resolved',
      'identified',
      'investigating',
    ]);
    expect(subject.updates[0]?.status).toBe('investigating');
  });
});

describe('affectedServiceNames', () => {
  it('lists names in service order and skips unknown ids', () => {
    const services = [
      { id: 'api', name: 'API', description: '', status: 'operational' as const },
      { id: 'web', name: 'Web app', description: '', status: 'operational' as const },
    ];
    const subject = incident('a', '2026-09-09T09:12:00Z', null, {
      affectedServiceIds: ['web', 'gone', 'api'],
    });
    expect(affectedServiceNames(subject, services)).toEqual(['API', 'Web app']);
  });
});

describe('filterByService', () => {
  const list = [
    incident('a', '2026-09-30T10:00:00Z', '2026-09-30T11:00:00Z', { affectedServiceIds: ['git'] }),
    incident('b', '2026-09-29T10:00:00Z', '2026-09-29T11:00:00Z', {
      affectedServiceIds: ['api', 'web'],
    }),
    incident('c', '2026-09-28T10:00:00Z', '2026-09-28T11:00:00Z', {
      affectedServiceIds: ['git', 'api'],
    }),
  ];

  it('AC1: null keeps every incident', () => {
    expect(filterByService(list, null).map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });

  it('AC2: keeps only incidents that affected the service', () => {
    expect(filterByService(list, 'git').map((i) => i.id)).toEqual(['a', 'c']);
  });

  it('AC3: days without a matching incident are absent after grouping', () => {
    expect(groupByDay(filterByService(list, 'git')).map((g) => g.day)).toEqual([
      '2026-09-30',
      '2026-09-28',
    ]);
  });

  it('AC4: a service with no incidents gives an empty list', () => {
    expect(filterByService(list, 'search')).toEqual([]);
  });
});

describe('serviceFromSearch', () => {
  const svcs = [
    { id: 'git', name: 'Git operations', description: '', status: 'operational' as const },
    { id: 'api', name: 'API', description: '', status: 'operational' as const },
  ];

  it('AC5: reads a known service id from the query string', () => {
    expect(serviceFromSearch('?service=git', svcs)).toBe('git');
  });

  it('AC1: no service in the URL means all services', () => {
    expect(serviceFromSearch('', svcs)).toBeNull();
  });

  it('AC6: an unknown service id falls back to all services', () => {
    expect(serviceFromSearch('?service=nope', svcs)).toBeNull();
  });
});

describe('searchForService', () => {
  it('AC5: builds the query string for a service', () => {
    expect(searchForService('git')).toBe('?service=git');
  });

  it('AC5: is empty for all services', () => {
    expect(searchForService(null)).toBe('');
  });
});

describe('emptyHistoryMessage', () => {
  const svcs = [
    { id: 'git', name: 'Git operations', description: '', status: 'operational' as const },
  ];

  it('AC4: names the selected service', () => {
    expect(emptyHistoryMessage(svcs, 'git')).toBe('No past incidents for Git operations.');
  });

  it('keeps the unfiltered text for all services', () => {
    expect(emptyHistoryMessage(svcs, null)).toBe('No incidents reported in the last 90 days.');
  });
});
