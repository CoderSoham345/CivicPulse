import { CivicIssue } from '../types/issue';

const CSV_COLUMNS = [
  'id', 'title', 'description', 'category', 'severity', 'status', 'ward', 'landmark',
  'lat', 'lng', 'upvotes', 'createdAt', 'reporter', 'assignedContributor',
] as const;

function csvCell(value: unknown): string {
  let text = String(value ?? '');
  // Stop spreadsheets from running user text as a formula. Numbers stay as they are.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function issuesToCsv(issues: CivicIssue[]): string {
  const rows = issues.map(issue => CSV_COLUMNS.map(key => csvCell(issue[key])).join(','));
  return [CSV_COLUMNS.join(','), ...rows].join('\r\n');
}

export function issuesToJson(issues: CivicIssue[]): string {
  return JSON.stringify(issues, null, 2);
}

export function exportFileName(extension: 'csv' | 'json', date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `civicpulse-incidents-${day}.${extension}`;
}

export function downloadIssues(issues: CivicIssue[], format: 'csv' | 'json'): void {
  // The BOM lets Excel read Hindi, Marathi and other non-English text correctly.
  const content = format === 'csv' ? `\uFEFF${issuesToCsv(issues)}` : issuesToJson(issues);
  const type = format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json';
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = exportFileName(format);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
