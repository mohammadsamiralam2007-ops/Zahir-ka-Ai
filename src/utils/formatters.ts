import type { AttachmentPayload, ChatSession, UILanguage } from '../types/chat';

export const ALLOWED_CLIENT_MIME_TYPES = new Set([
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

export const MAX_CLIENT_FILE_BYTES = 8 * 1024 * 1024;

export function deriveChatTitle(prompt: string, fallback = 'New Chat'): string {
  const cleaned = prompt.replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  if (cleaned.length <= 44) return cleaned;
  return `${cleaned.slice(0, 41).trimEnd()}...`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function stripMarkdownForSpeech(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' Code snippet omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>-]{1,3}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectSpeechLocale(text: string, fallbackLanguage: UILanguage): string {
  // Check for Devanagari characters
  if (/[\u0900-\u097F]/.test(text)) {
    return 'hi-IN';
  }
  if (fallbackLanguage === 'hi') return 'hi-IN';
  if (fallbackLanguage === 'hinglish') return 'en-IN';
  return 'en-US';
}

export interface ChatDateGroups {
  today: ChatSession[];
  yesterday: ChatSession[];
  previous7Days: ChatSession[];
  earlier: ChatSession[];
}

export function groupChatsByDate(chats: ChatSession[], nowMs = Date.now()): ChatDateGroups {
  const startOfToday = new Date(nowMs);
  startOfToday.setHours(0, 0, 0, 0);
  const todayStart = startOfToday.getTime();
  const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
  const sevenDaysStart = todayStart - 7 * 24 * 60 * 60 * 1000;

  const groups: ChatDateGroups = {
    today: [],
    yesterday: [],
    previous7Days: [],
    earlier: [],
  };

  const sorted = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);

  for (const chat of sorted) {
    if (chat.updatedAt >= todayStart) {
      groups.today.push(chat);
    } else if (chat.updatedAt >= yesterdayStart) {
      groups.yesterday.push(chat);
    } else if (chat.updatedAt >= sevenDaysStart) {
      groups.previous7Days.push(chat);
    } else {
      groups.earlier.push(chat);
    }
  }

  return groups;
}

export function inferMimeType(file: File): string {
  if (file.type && ALLOWED_CLIENT_MIME_TYPES.has(file.type.toLowerCase())) {
    return file.type.toLowerCase();
  }
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'md') return 'text/markdown';
  if (ext === 'txt') return 'text/plain';
  if (ext === 'csv') return 'text/csv';
  if (ext === 'json') return 'application/json';
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  return file.type || 'application/octet-stream';
}

export function fileToAttachmentPayload(file: File): Promise<AttachmentPayload> {
  return new Promise((resolve, reject) => {
    const mimeType = inferMimeType(file);
    if (!ALLOWED_CLIENT_MIME_TYPES.has(mimeType)) {
      reject(new Error(`Unsupported file format (${file.name}). Allowed: images, PDF, TXT, MD, CSV, JSON.`));
      return;
    }
    if (file.size > MAX_CLIENT_FILE_BYTES) {
      reject(new Error(`${file.name} is too large. Maximum size is 8 MB.`));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
      resolve({
        id: crypto.randomUUID(),
        name: file.name,
        mimeType,
        size: file.size,
        data: base64,
        previewUrl: mimeType.startsWith('image/') ? result : undefined,
      });
    };
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}
