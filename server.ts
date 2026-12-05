import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { formatGeminiError, streamGeminiResponse } from './server/ai.ts';
import {
  clearSessionCookie,
  extractTokenFromRequest,
  hashPassword,
  requireAuth,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  isValidEmail,
  MAX_ATTACHMENT_BYTES,
  sanitizeHistory,
  sanitizeText,
  sanitizeTitle,
  validateAttachment,
  type SanitizedAttachment,
} from './server/sanitize.ts';
import {
  createUser,
  deleteChatForUser,
  findUserByEmail,
  findUserById,
  listChatsForUser,
  renameChatForUser,
  upsertChatForUser,
  type StoredMessage,
} from './server/storage.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Strict CORS configuration when ALLOWED_ORIGINS is specified (never wildcard on auth endpoints)
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json({ limit: '16mb' }));

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_ATTACHMENT_BYTES, files: 4 },
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please try again in a few minutes.' },
  });

  const chatLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many messages sent in a short time. Please wait a few seconds.' },
  });

  // Health & client config capabilities (never leaks secrets)
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() || null,
    });
  });

  // Current authenticated user
  app.get('/api/auth/me', async (req, res) => {
    const token = extractTokenFromRequest(req);
    if (!token) {
      res.json({ user: null });
      return;
    }
    const payload = verifySessionToken(token);
    if (!payload) {
      res.json({ user: null });
      return;
    }
    const user = await findUserById(payload.sub);
    if (!user) {
      res.json({ user: null });
      return;
    }
    res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        provider: user.provider,
      },
    });
  });

  app.post('/api/auth/register', authLimiter, async (req, res) => {
    try {
      const email = sanitizeText(req.body?.email, 254).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const name = sanitizeText(req.body?.name, 80);

      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (password.length < 8 || password.length > 128) {
        res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
        return;
      }

      const existing = await findUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const passwordHash = hashPassword(password);
      const user = await createUser({
        email,
        name: name || email.split('@')[0],
        passwordHash,
        provider: 'email',
      });

      const token = signSessionToken({
        sub: user.id,
        email: user.email,
        name: user.name,
        provider: 'email',
      });
      setSessionCookie(res, token, req);
      res.status(201).json({
        user: { id: user.id, email: user.email, name: user.name, provider: user.provider },
      });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Could not create account. Please try again.' });
    }
  });

  app.post('/api/auth/login', authLimiter, async (req, res) => {
    try {
      const email = sanitizeText(req.body?.email, 254).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!isValidEmail(email) || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const user = await findUserByEmail(email);
      if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = signSessionToken({
        sub: user.id,
        email: user.email,
        name: user.name,
        provider: user.provider,
      });
      setSessionCookie(res, token, req);
      res.json({
        user: { id: user.id, email: user.email, name: user.name, provider: user.provider },
      });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Sign-in failed. Please try again.' });
    }
  });

  app.post('/api/auth/google', authLimiter, async (req, res) => {
    try {
      const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
      if (!googleClientId) {
        res.status(501).json({ error: 'Google Sign-In is not configured on this server (missing GOOGLE_CLIENT_ID).' });
        return;
      }

      const credential = typeof req.body?.credential === 'string' ? req.body.credential.trim() : '';
      if (!credential) {
        res.status(400).json({ error: 'Missing Google credential token.' });
        return;
      }

      // Verify Google ID token directly with Google's tokeninfo endpoint
      const verifyResp = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
      );
      if (!verifyResp.ok) {
        res.status(401).json({ error: 'Invalid Google sign-in token.' });
        return;
      }

      const tokenInfo = (await verifyResp.json()) as {
        aud?: string;
        email?: string;
        email_verified?: string;
        name?: string;
      };

      if (tokenInfo.aud !== googleClientId || tokenInfo.email_verified !== 'true' || !tokenInfo.email) {
        res.status(401).json({ error: 'Google token verification failed.' });
        return;
      }

      const email = tokenInfo.email.toLowerCase();
      let user = await findUserByEmail(email);
      if (!user) {
        user = await createUser({
          email,
          name: sanitizeText(tokenInfo.name, 80) || email.split('@')[0],
          provider: 'google',
        });
      }

      const token = signSessionToken({
        sub: user.id,
        email: user.email,
        name: user.name,
        provider: 'google',
      });
      setSessionCookie(res, token, req);
      res.json({
        user: { id: user.id, email: user.email, name: user.name, provider: user.provider },
      });
    } catch (err) {
      console.error('Google auth error:', err);
      res.status(500).json({ error: 'Google Sign-In failed.' });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(res, req);
    res.json({ ok: true });
  });

  // Protected persistent chat CRUD routes
  app.get('/api/chats', requireAuth, async (req: AuthenticatedRequest, res) => {
    const chats = await listChatsForUser(req.authUser!.sub);
    res.json({ chats });
  });

  app.put('/api/chats/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const chatId = sanitizeText(req.params.id, 100);
      if (!chatId) {
        res.status(400).json({ error: 'Invalid chat ID.' });
        return;
      }
      const title = sanitizeTitle(req.body?.title);
      const createdAt = typeof req.body?.createdAt === 'number' ? req.body.createdAt : Date.now();
      const updatedAt = typeof req.body?.updatedAt === 'number' ? req.body.updatedAt : Date.now();
      const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];

      const messages: StoredMessage[] = rawMessages.slice(0, 200).map((m: Record<string, unknown>) => ({
        id: sanitizeText(m?.id, 100) || crypto.randomUUID(),
        role: m?.role === 'assistant' ? 'assistant' : 'user',
        content: sanitizeText(m?.content, 40000),
        createdAt: typeof m?.createdAt === 'number' ? m.createdAt : Date.now(),
        usedWebSearch: Boolean(m?.usedWebSearch),
        isError: Boolean(m?.isError),
        attachments: Array.isArray(m?.attachments)
          ? m.attachments.slice(0, 4).map((a: Record<string, unknown>) => ({
              name: sanitizeText(a?.name, 160),
              mimeType: sanitizeText(a?.mimeType, 80),
              size: typeof a?.size === 'number' ? a.size : 0,
            }))
          : undefined,
        sources: Array.isArray(m?.sources)
          ? m.sources.slice(0, 8).map((s: Record<string, unknown>) => ({
              title: sanitizeText(s?.title, 120),
              url: sanitizeText(s?.url, 500),
            }))
          : undefined,
      }));

      const saved = await upsertChatForUser(req.authUser!.sub, {
        id: chatId,
        title,
        createdAt,
        updatedAt,
        messages,
      });

      res.json({ chat: saved });
    } catch (err) {
      console.error('Save chat error:', err);
      res.status(500).json({ error: 'Failed to save chat.' });
    }
  });

  app.patch('/api/chats/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const chatId = sanitizeText(req.params.id, 100);
    const title = sanitizeTitle(req.body?.title);
    const updated = await renameChatForUser(req.authUser!.sub, chatId, title);
    if (!updated) {
      res.status(404).json({ error: 'Chat not found.' });
      return;
    }
    res.json({ chat: updated });
  });

  app.delete('/api/chats/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const chatId = sanitizeText(req.params.id, 100);
    const deleted = await deleteChatForUser(req.authUser!.sub, chatId);
    if (!deleted) {
      res.status(404).json({ error: 'Chat not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Optional multipart upload endpoint for validating & converting files to safe base64 payloads
  app.post('/api/upload', chatLimiter, upload.array('files', 4), (req, res) => {
    const files = (req.files as Express.Multer.File[]) || [];
    const results: SanitizedAttachment[] = [];
    for (const f of files) {
      const mime = f.mimetype.toLowerCase();
      if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(mime)) {
        res.status(400).json({ error: `Unsupported file type: ${f.mimetype}` });
        return;
      }
      results.push({
        name: sanitizeText(f.originalname, 160) || 'file',
        mimeType: mime,
        data: f.buffer.toString('base64'),
        size: f.size,
      });
    }
    res.json({ files: results });
  });

  // Streaming SSE Chat Endpoint
  app.post('/api/chat/stream', chatLimiter, async (req, res) => {
    const prompt = sanitizeText(req.body?.prompt);
    const history = sanitizeHistory(req.body?.history);
    const webSearch = Boolean(req.body?.webSearch);
    const voiceMode = Boolean(req.body?.voiceMode);

    const rawAttachments = Array.isArray(req.body?.attachments) ? req.body.attachments.slice(0, 4) : [];
    const attachments: SanitizedAttachment[] = [];
    for (const rawAtt of rawAttachments) {
      const checked = validateAttachment(rawAtt);
      if (!checked.ok) {
        res.status(400).json({ error: checked.error });
        return;
      }
      attachments.push(checked.value);
    }

    if (!prompt && attachments.length === 0) {
      res.status(400).json({ error: 'Please enter a message or attach a file.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const abortController = new AbortController();
    req.on('close', () => {
      abortController.abort();
    });

    try {
      for await (const event of streamGeminiResponse({
        prompt,
        history,
        attachments,
        webSearch,
        voiceMode,
        signal: abortController.signal,
      })) {
        if (abortController.signal.aborted) break;
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      }

      if (!abortController.signal.aborted) {
        res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
      }
      res.end();
    } catch (err) {
      const formatted = formatGeminiError(err);
      if (!abortController.signal.aborted) {
        res.write(`data: ${JSON.stringify({ type: 'error', error: formatted.message, status: formatted.status })}\n\n`);
      }
      res.end();
    }
  });

  // Vite dev middleware or production static assets
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lumen AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
