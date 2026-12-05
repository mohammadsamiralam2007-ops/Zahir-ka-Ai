import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  passwordHash?: string;
  provider: 'email' | 'google';
  createdAt: number;
}

export interface StoredAttachmentMeta {
  name: string;
  mimeType: string;
  size: number;
  previewUrl?: string;
}

export interface StoredSource {
  title: string;
  url: string;
}

export interface StoredMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  attachments?: StoredAttachmentMeta[];
  sources?: StoredSource[];
  usedWebSearch?: boolean;
  isError?: boolean;
}

export interface StoredChat {
  id: string;
  userId: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: StoredMessage[];
}

interface StoreData {
  users: StoredUser[];
  chats: StoredChat[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

let memoryStore: StoreData | null = null;
let writeChain: Promise<void> = Promise.resolve();

async function ensureStoreLoaded(): Promise<StoreData> {
  if (memoryStore) return memoryStore;
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const raw = await fs.readFile(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    memoryStore = {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      chats: Array.isArray(parsed.chats) ? parsed.chats : [],
    };
  } catch {
    memoryStore = { users: [], chats: [] };
  }
  return memoryStore;
}

function persistStore(): Promise<void> {
  writeChain = writeChain.then(async () => {
    if (!memoryStore) return;
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmpPath = `${STORE_PATH}.${crypto.randomUUID()}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(memoryStore, null, 2), 'utf8');
    await fs.rename(tmpPath, STORE_PATH);
  }).catch((err) => {
    console.error('Failed to persist store:', err);
  });
  return writeChain;
}

export async function findUserByEmail(email: string): Promise<StoredUser | null> {
  const store = await ensureStoreLoaded();
  const normalized = email.trim().toLowerCase();
  return store.users.find((u) => u.email.toLowerCase() === normalized) || null;
}

export async function findUserById(id: string): Promise<StoredUser | null> {
  const store = await ensureStoreLoaded();
  return store.users.find((u) => u.id === id) || null;
}

export async function createUser(input: {
  email: string;
  name: string;
  passwordHash?: string;
  provider: 'email' | 'google';
}): Promise<StoredUser> {
  const store = await ensureStoreLoaded();
  const user: StoredUser = {
    id: crypto.randomUUID(),
    email: input.email.trim().toLowerCase(),
    name: input.name.trim() || input.email.split('@')[0] || 'User',
    passwordHash: input.passwordHash,
    provider: input.provider,
    createdAt: Date.now(),
  };
  store.users.push(user);
  await persistStore();
  return user;
}

export async function listChatsForUser(userId: string): Promise<StoredChat[]> {
  const store = await ensureStoreLoaded();
  return store.chats
    .filter((c) => c.userId === userId)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function upsertChatForUser(
  userId: string,
  chat: Omit<StoredChat, 'userId'>
): Promise<StoredChat> {
  const store = await ensureStoreLoaded();
  const existingIdx = store.chats.findIndex((c) => c.id === chat.id && c.userId === userId);
  const record: StoredChat = {
    id: chat.id,
    userId,
    title: chat.title,
    createdAt: chat.createdAt,
    updatedAt: chat.updatedAt,
    messages: chat.messages,
  };

  if (existingIdx >= 0) {
    store.chats[existingIdx] = record;
  } else {
    store.chats.unshift(record);
  }
  await persistStore();
  return record;
}

export async function renameChatForUser(userId: string, chatId: string, title: string): Promise<StoredChat | null> {
  const store = await ensureStoreLoaded();
  const chat = store.chats.find((c) => c.id === chatId && c.userId === userId);
  if (!chat) return null;
  chat.title = title;
  chat.updatedAt = Date.now();
  await persistStore();
  return chat;
}

export async function deleteChatForUser(userId: string, chatId: string): Promise<boolean> {
  const store = await ensureStoreLoaded();
  const prevLen = store.chats.length;
  store.chats = store.chats.filter((c) => !(c.id === chatId && c.userId === userId));
  if (store.chats.length === prevLen) return false;
  await persistStore();
  return true;
}
