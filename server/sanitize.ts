export const MAX_MESSAGE_LENGTH = 20000;
export const MAX_HISTORY_TURNS = 40;
export const MAX_TITLE_LENGTH = 120;
export const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024; // 8 MB

export const ALLOWED_ATTACHMENT_MIME_TYPES = new Set<string>([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
]);

export interface SanitizedAttachment {
  name: string;
  mimeType: string;
  data: string; // base64 without data URL prefix
  size: number;
}

export interface IncomingHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Strips null bytes and unsafe C0 control characters while preserving tabs, newlines, and Unicode (including Devanagari).
 */
export function sanitizeText(input: unknown, maxLength = MAX_MESSAGE_LENGTH): string {
  if (typeof input !== 'string') return '';
  let cleaned = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code === 0 || (code < 32 && code !== 9 && code !== 10 && code !== 13) || code === 127) {
      continue;
    }
    cleaned += input[i];
  }
  return cleaned.trim().slice(0, maxLength);
}

export function sanitizeTitle(input: unknown): string {
  const text = sanitizeText(input, MAX_TITLE_LENGTH).replace(/\s+/g, ' ');
  return text || 'New Chat';
}

export function isValidEmail(email: string): boolean {
  if (email.length > 254 || email.length < 5) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function sanitizeExternalUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function validateAttachment(raw: unknown): { ok: true; value: SanitizedAttachment } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid attachment payload.' };
  }

  const record = raw as Record<string, unknown>;
  const mimeType = typeof record.mimeType === 'string' ? record.mimeType.trim().toLowerCase() : '';
  const name = sanitizeText(record.name, 160).replace(/[/\\]/g, '_') || 'attachment';
  const rawData = typeof record.data === 'string' ? record.data.trim() : '';

  if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(mimeType)) {
    return { ok: false, error: `Unsupported file type: ${mimeType || 'unknown'}` };
  }

  // Strip optional data URI prefix if present
  const base64Data = rawData.includes(',') && rawData.startsWith('data:')
    ? rawData.slice(rawData.indexOf(',') + 1)
    : rawData;

  if (!base64Data || !/^[A-Za-z0-9+/=]+$/.test(base64Data)) {
    return { ok: false, error: `Invalid file encoding for ${name}.` };
  }

  const estimatedBytes = Math.floor((base64Data.length * 3) / 4);
  if (estimatedBytes > MAX_ATTACHMENT_BYTES) {
    return { ok: false, error: `${name} exceeds the 8 MB limit.` };
  }

  return {
    ok: true,
    value: {
      name,
      mimeType,
      data: base64Data,
      size: estimatedBytes,
    },
  };
}

export function sanitizeHistory(rawHistory: unknown): IncomingHistoryMessage[] {
  if (!Array.isArray(rawHistory)) return [];
  const valid: IncomingHistoryMessage[] = [];

  for (const item of rawHistory.slice(-MAX_HISTORY_TURNS)) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const role = record.role === 'assistant' ? 'assistant' : record.role === 'user' ? 'user' : null;
    if (!role) continue;
    const content = sanitizeText(record.content, MAX_MESSAGE_LENGTH);
    if (!content) continue;
    valid.push({ role, content });
  }

  return valid;
}
