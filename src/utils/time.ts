const istFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function parseTimestamp(value: string): Date | undefined {
  // Legacy relative labels have no exact date; never guess one.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) {
    return undefined;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export function formatExactTimestamp(value: string): string | undefined {
  const date = parseTimestamp(value);
  if (!date) return undefined;
  const parts = istFormatter.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === type)?.value;
  return `${part('day')} ${part('month')} ${part('year')}, ${part('hour')}:${part('minute')} IST`;
}

export function formatRelativeTimestamp(value: string, now = Date.now()): string {
  const date = parseTimestamp(value);
  if (!date) return value || 'Unknown';
  const minutes = Math.floor((now - date.getTime()) / 60_000);
  if (minutes < 0) return formatExactTimestamp(value) ?? value;
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
