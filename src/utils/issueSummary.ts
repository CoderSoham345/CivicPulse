type SummaryFields = {
  title?: string;
  ward?: string;
  category?: string;
  severity?: string;
  status?: string;
  upvotes?: number;
  lat?: number;
  lng?: number;
  description?: string;
};

function textOrUnknown(value: string | undefined): string {
  return typeof value === 'string' && value.trim() ? value.trim() : 'Unknown';
}

function finiteNumber(value: number | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function formatIssueSummary(issue: SummaryFields): string {
  const coordinates = finiteNumber(issue.lat) && finiteNumber(issue.lng)
    ? `${issue.lat.toFixed(5)}, ${issue.lng.toFixed(5)}`
    : 'Unknown';
  return [
    `Issue: ${textOrUnknown(issue.title)}`,
    `- Ward: ${textOrUnknown(issue.ward)}`,
    `- Category: ${textOrUnknown(issue.category)}`,
    `- Severity: ${textOrUnknown(issue.severity)}`,
    `- Status: ${textOrUnknown(issue.status).replace(/_/g, ' ')}`,
    `- Upvotes: ${finiteNumber(issue.upvotes) ? issue.upvotes : 'Unknown'}`,
    `- Coordinates: ${coordinates}`,
    '',
    'Description:',
    textOrUnknown(issue.description),
  ].join('\n');
}
