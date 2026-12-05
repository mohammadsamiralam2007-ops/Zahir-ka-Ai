import { GoogleGenAI, type Content, type Part } from '@google/genai';
import {
  sanitizeExternalUrl,
  type IncomingHistoryMessage,
  type SanitizedAttachment,
} from './sanitize.ts';

export const SYSTEM_PROMPT =
  "Answer correctly and clearly. If unsure, say so. Reply in the user's language (Hindi, Hinglish or English).";

const MODEL_NAME = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface StreamChatParams {
  prompt: string;
  history: IncomingHistoryMessage[];
  attachments: SanitizedAttachment[];
  webSearch: boolean;
  voiceMode?: boolean;
  signal?: AbortSignal;
}

export interface GroundingSource {
  title: string;
  url: string;
}

export function buildConversationContents(params: StreamChatParams): Content[] {
  const contents: Content[] = [];

  for (const turn of params.history) {
    contents.push({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.content }],
    });
  }

  const userParts: Part[] = [];

  for (const file of params.attachments) {
    if (file.mimeType.startsWith('text/') || file.mimeType === 'application/json') {
      const decoded = Buffer.from(file.data, 'base64').toString('utf8').slice(0, 40000);
      userParts.push({
        text: `[Attached document: ${file.name}]\n\`\`\`\n${decoded}\n\`\`\``,
      });
    } else {
      userParts.push({
        inlineData: {
          mimeType: file.mimeType,
          data: file.data,
        },
      });
    }
  }

  const promptText = params.prompt.trim() || 'Please analyze the attached file(s) clearly.';
  userParts.push({ text: promptText });

  contents.push({
    role: 'user',
    parts: userParts,
  });

  return contents;
}

export async function* streamGeminiResponse(
  params: StreamChatParams
): AsyncGenerator<
  | { type: 'chunk'; text: string }
  | { type: 'sources'; sources: GroundingSource[] }
> {
  const ai = getAiClient();
  const contents = buildConversationContents(params);

  const systemInstruction = params.voiceMode
    ? `${SYSTEM_PROMPT} You are currently in a live spoken voice conversation: keep your replies natural, conversational, concise (2-4 sentences unless more detail is requested), and avoid markdown formatting characters like asterisks or code fences.`
    : SYSTEM_PROMPT;

  const responseStream = await ai.models.generateContentStream({
    model: MODEL_NAME,
    contents,
    config: {
      systemInstruction,
      ...(params.webSearch ? { tools: [{ googleSearch: {} }] } : {}),
    },
  });

  const seenUrls = new Set<string>();
  const collectedSources: GroundingSource[] = [];

  for await (const chunk of responseStream) {
    if (params.signal?.aborted) {
      break;
    }

    const chunkText = chunk.text;
    if (chunkText) {
      yield { type: 'chunk', text: chunkText };
    }

    const groundingChunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (Array.isArray(groundingChunks)) {
      for (const gc of groundingChunks) {
        const uri = sanitizeExternalUrl(gc?.web?.uri);
        if (uri && !seenUrls.has(uri)) {
          seenUrls.add(uri);
          collectedSources.push({
            title: (gc?.web?.title || new URL(uri).hostname).slice(0, 120),
            url: uri,
          });
        }
      }
    }
  }

  if (collectedSources.length > 0) {
    yield { type: 'sources', sources: collectedSources.slice(0, 8) };
  }
}

export function formatGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('not configured')) {
    return {
      status: 503,
      message: 'AI service key is missing or invalid. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'AI request quota temporarily reached. Please wait a moment and try again.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 502,
      message: 'Configured AI model is currently unavailable. Please try again shortly.',
    };
  }
  return {
    status: 500,
    message: 'Unable to complete AI response right now. Please try again.',
  };
}
