import { incidentState } from './incidents';
import { DAY_MS, HOUR_MS, MINUTE_MS } from './time';
import type { Incident } from './types';

export type LastIncident =
  | { kind: 'none' }
  | { kind: 'ongoing'; startedAt: string }
  | { kind: 'past'; startedAt: string };

/** The latest incident (never maintenance) that affected the service and has started by `now`. */
export function lastIncidentFor(serviceId: string, incidents: Incident[], now: Date): LastIncident {
  const started = incidents
    .filter(
      (i) =>
        i.kind === 'incident' &&
        i.affectedServiceIds.includes(serviceId) &&
        incidentState(i, now) !== 'upcoming',
    )
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  const active = started.find((i) => incidentState(i, now) === 'active');
  if (active) return { kind: 'ongoing', startedAt: active.startedAt };
  const latest = started[0];
  return latest ? { kind: 'past', startedAt: latest.startedAt } : { kind: 'none' };
}

function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'} ago`;
}

/** "3 days ago", "5 hours ago", "45 minutes ago" or "just now". */
export function formatRelative(iso: string, now: Date): string {
  const ms = Math.max(0, now.getTime() - Date.parse(iso));
  if (ms >= DAY_MS) return plural(Math.floor(ms / DAY_MS), 'day');
  if (ms >= HOUR_MS) return plural(Math.floor(ms / HOUR_MS), 'hour');
  if (ms >= MINUTE_MS) return plural(Math.floor(ms / MINUTE_MS), 'minute');
  return 'just now';
}

export function lastIncidentText(last: LastIncident, now: Date): string {
  if (last.kind === 'none') return 'No incidents recorded';
  if (last.kind === 'ongoing') return 'Incident ongoing';
  return `Last incident ${formatRelative(last.startedAt, now)}`;
}

/** "Sep 28, 2026, 14:05 GMT+2" in the given time zone, by default the visitor's. */
export function formatLocalDateTime(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'short',
    ...(timeZone ? { timeZone } : {}),
  }).format(new Date(iso));
}
