import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deriveChatTitle,
  detectSpeechLocale,
  formatFileSize,
  groupChatsByDate,
  isSafeHttpUrl,
  stripMarkdownForSpeech,
} from './formatters';
import { UI_STRINGS } from './i18n';
import type { ChatSession } from '../types/chat';

test('deriveChatTitle truncates long prompts cleanly', () => {
  assert.equal(deriveChatTitle('Short title'), 'Short title');
  assert.equal(deriveChatTitle('   '), 'New Chat');
  const long = 'Explain how distributed consensus algorithms like Raft and Paxos work in detail';
  const title = deriveChatTitle(long);
  assert.ok(title.endsWith('...'));
  assert.ok(title.length <= 44);
});

test('formatFileSize formats bytes, KB, and MB', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(3 * 1024 * 1024), '3.0 MB');
});

test('isSafeHttpUrl allows only http and https', () => {
  assert.equal(isSafeHttpUrl('https://ai.google.dev'), true);
  assert.equal(isSafeHttpUrl('http://localhost:3000'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
});

test('stripMarkdownForSpeech removes markdown syntax and code fences', () => {
  const md = '## Title\nHere is **bold** and `inline`.\n```ts\nconst x = 1;\n```\nSee [link](https://example.com).';
  const spoken = stripMarkdownForSpeech(md);
  assert.equal(spoken.includes('**'), false);
  assert.equal(spoken.includes('```'), false);
  assert.equal(spoken.includes('bold'), true);
  assert.equal(spoken.includes('link'), true);
});

test('detectSpeechLocale detects Devanagari text automatically', () => {
  assert.equal(detectSpeechLocale('नमस्ते आप कैसे हैं?', 'en'), 'hi-IN');
  assert.equal(detectSpeechLocale('Hello there', 'en'), 'en-US');
  assert.equal(detectSpeechLocale('Kaise ho bhai', 'hinglish'), 'en-IN');
});

test('groupChatsByDate sorts and categorizes chats into buckets', () => {
  const now = new Date('2026-12-05T12:00:00Z').getTime();
  const oneDay = 24 * 60 * 60 * 1000;
  const chats: ChatSession[] = [
    { id: '1', title: 'Old', createdAt: now - 15 * oneDay, updatedAt: now - 15 * oneDay, messages: [] },
    { id: '2', title: 'Today', createdAt: now - 1000, updatedAt: now - 1000, messages: [] },
    { id: '3', title: 'Yesterday', createdAt: now - oneDay, updatedAt: now - oneDay, messages: [] },
    { id: '4', title: 'Last week', createdAt: now - 4 * oneDay, updatedAt: now - 4 * oneDay, messages: [] },
  ];
  const groups = groupChatsByDate(chats, now);
  assert.equal(groups.today[0]?.id, '2');
  assert.equal(groups.yesterday[0]?.id, '3');
  assert.equal(groups.previous7Days[0]?.id, '4');
  assert.equal(groups.earlier[0]?.id, '1');
});

test('all UI languages provide 4 suggested prompts and required strings', () => {
  for (const lang of ['en', 'hi', 'hinglish'] as const) {
    const s = UI_STRINGS[lang];
    assert.ok(s.appName.length > 0);
    assert.ok(s.welcomeTitle.length > 0);
    assert.equal(s.suggestedPrompts.length, 4);
  }
});
