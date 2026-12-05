export type UILanguage = 'en' | 'hi' | 'hinglish';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  provider: 'email' | 'google';
}

export interface AttachmentPayload {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  data: string; // base64 without prefix
  previewUrl?: string;
}

export interface AttachmentMeta {
  name: string;
  mimeType: string;
  size: number;
  previewUrl?: string;
}

export interface GroundingSource {
  title: string;
  url: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  attachments?: AttachmentMeta[];
  sources?: GroundingSource[];
  usedWebSearch?: boolean;
  isError?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}
