import { CivicIssue } from '../types/issue';
import { MAX_PHOTO_BYTES } from './photoUpload';

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const MAX_IMAGE_URL_LENGTH = 2048;
const DATA_IMAGE_RE = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/;

/**
 * Validates and returns a safe image URL (`http(s)://` or bounded base64 JPEG/PNG/WebP data URL).
 * Returns `null` for dangerous schemes (`javascript:`, `data:text/html`, `data:image/svg+xml`, `file:`)
 * or malformed/oversized inputs.
 */
export function sanitizeImageUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/[\s\x00-\x1f\x7f]/.test(trimmed)) return null;

  if (trimmed.toLowerCase().startsWith('data:')) {
    const match = DATA_IMAGE_RE.exec(trimmed);
    if (!match) return null;
    const payload = match[2];
    if (payload.length === 0 || payload.length % 4 !== 0) return null;
    const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0;
    const decodedBytes = (payload.length / 4) * 3 - padding;
    if (decodedBytes < 1 || decodedBytes > MAX_PHOTO_BYTES) return null;
    return trimmed;
  }

  if (trimmed.length > MAX_IMAGE_URL_LENGTH) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return trimmed;
  } catch {
    return null;
  }
}

/**
 * Escapes HTML special characters so user-supplied strings cannot inject markup
 * when interpolated into Leaflet popup or tooltip HTML templates.
 */
export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (char) => HTML_ESCAPE_MAP[char]);
}

/**
 * Builds sanitized HTML for a Leaflet marker popup.
 */
export function buildIssuePopupHtml(issue: CivicIssue, color: string): string {
  const safeColor = escapeHtml(color);
  const safeCategory = escapeHtml(issue.category);
  const safeStatus = escapeHtml(issue.status);
  const safeTitle = escapeHtml(issue.title);
  const safeWard = escapeHtml(issue.ward);
  const safeLandmark = escapeHtml(issue.landmark);
  const safeUpvotes = Number.isFinite(issue.upvotes) ? issue.upvotes : 0;

  return `
        <div style="font-family: inherit; min-width: 220px; padding: 4px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <span style="font-size: 10px; text-transform: uppercase; font-weight: 700; color: ${safeColor};">${safeCategory}</span>
            <span style="font-size: 10px; padding: 2px 6px; border-radius: 9999px; background: rgba(255,255,255,0.1); color: #cbd5e1;">${safeStatus}</span>
          </div>
          <h4 style="font-size: 13px; font-weight: 600; color: #f8fafc; margin: 0 0 4px 0;">${safeTitle}</h4>
          <p style="font-size: 11px; color: #94a3b8; margin: 0 0 6px 0;">📍 ${safeWard} • ${safeLandmark}</p>
          <div style="display: flex; justify-content: space-between; font-size: 11px; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 4px;">
            <span style="color: #38bdf8; font-weight: 600;">▲ ${safeUpvotes} upvotes</span>
            <span style="color: #64748b;">Click to inspect</span>
          </div>
        </div>
      `;
}

/**
 * Builds sanitized HTML for a Leaflet marker hover tooltip.
 */
export function buildIssueTooltipHtml(issue: CivicIssue): string {
  const safeTitle = escapeHtml(issue.title);
  const safeSeverity = escapeHtml(issue.severity.toUpperCase());
  const safeUpvotes = Number.isFinite(issue.upvotes) ? issue.upvotes : 0;

  return `<div style="background: rgba(15, 23, 42, 0.95); color: #f8fafc; padding: 5px 10px; border-radius: 8px; font-size: 11px; border: 1px solid rgba(6, 182, 212, 0.4); font-weight: 600; box-shadow: 0 4px 12px rgba(0,0,0,0.5);">
          📍 ${safeTitle} • ${safeUpvotes} ▲ • ${safeSeverity}
        </div>`;
}
