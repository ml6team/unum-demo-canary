import { describe, expect, it } from 'vitest';
import {
  compareSeverity,
  operationalSummary,
  overallStatus,
  STATUS_LABEL,
  UPDATE_LABEL,
  worstStatus,
} from './status';
import type { Service, ServiceStatus } from './types';

function service(id: string, status: ServiceStatus): Service {
  return { id, name: id, description: '', status };
}

describe('worstStatus', () => {
  it('is operational for no statuses', () => {
    expect(worstStatus([])).toBe('operational');
  });

  it('picks the most severe status', () => {
    expect(worstStatus(['degraded', 'major-outage', 'partial-outage'])).toBe('major-outage');
    expect(worstStatus(['operational', 'degraded'])).toBe('degraded');
  });
});

describe('compareSeverity', () => {
  it('orders operational < degraded < partial < major', () => {
    const sorted: ServiceStatus[] = ['major-outage', 'operational', 'partial-outage', 'degraded'];
    sorted.sort(compareSeverity);
    expect(sorted).toEqual(['operational', 'degraded', 'partial-outage', 'major-outage']);
  });
});

describe('overallStatus', () => {
  it('reports all systems operational when every service is', () => {
    const result = overallStatus([service('api', 'operational'), service('web', 'operational')]);
    expect(result).toEqual({
      status: 'operational',
      title: 'All systems operational',
      affected: [],
    });
  });

  it('reports the worst current status and the affected services', () => {
    const result = overallStatus([
      service('api', 'degraded'),
      service('web', 'operational'),
      service('search', 'partial-outage'),
    ]);
    expect(result.status).toBe('partial-outage');
    expect(result.title).toBe('Partial system outage');
    expect(result.affected.map((s) => s.id)).toEqual(['api', 'search']);
  });

  it('reports a major outage', () => {
    expect(overallStatus([service('api', 'major-outage')]).title).toBe('Major system outage');
  });

  it('reports degraded performance', () => {
    expect(overallStatus([service('api', 'degraded')]).title).toBe(
      'Some systems are experiencing degraded performance',
    );
  });
});

describe('STATUS_LABEL', () => {
  it('has a human label for every status', () => {
    expect(STATUS_LABEL['partial-outage']).toBe('Partial outage');
  });
});

describe('UPDATE_LABEL', () => {
  it('labels incident and maintenance updates', () => {
    expect(UPDATE_LABEL.investigating).toBe('Investigating');
    expect(UPDATE_LABEL['in-progress']).toBe('In progress');
  });
});

describe('operationalSummary', () => {
  it('AC1: says how many of the listed services are operational', () => {
    const list = [
      service('a', 'operational'),
      service('b', 'operational'),
      service('c', 'degraded'),
    ];
    expect(operationalSummary(list)).toBe('2 of 3 operational');
  });

  it('AC2: counts only the operational status', () => {
    const list: Service[] = [
      service('a', 'degraded'),
      service('b', 'partial-outage'),
      service('c', 'major-outage'),
      service('d', 'operational'),
    ];
    expect(operationalSummary(list)).toBe('1 of 4 operational');
    expect(operationalSummary(list.slice(0, 3))).toBe('0 of 3 operational');
  });

  it('AC3: says All M operational when every service is operational', () => {
    const list = [service('a', 'operational'), service('b', 'operational')];
    expect(operationalSummary(list)).toBe('All 2 operational');
  });
});
