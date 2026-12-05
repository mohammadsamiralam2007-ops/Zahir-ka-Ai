import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidEmail,
  sanitizeExternalUrl,
  sanitizeHistory,
  sanitizeText,
  sanitizeTitle,
  validateAttachment,
} from './sanitize';
import {
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './auth';

test('sanitizeText strips null bytes and control chars while keeping Devanagari and newlines', () => {
  const input = '  Hello\u0000 World\u0007\nनमस्ते दुनिया  ';
  assert.equal(sanitizeText(input), 'Hello World\nनमस्ते दुनिया');
});

test('sanitizeTitle normalizes whitespace and falls back cleanly', () => {
  assert.equal(sanitizeTitle('   '), 'New Chat');
  assert.equal(sanitizeTitle('  React   Hooks\nGuide  '), 'React Hooks Guide');
});

test('isValidEmail validates emails strictly', () => {
  assert.equal(isValidEmail('user@example.com'), true);
  assert.equal(isValidEmail('bad-email'), false);
  assert.equal(isValidEmail('a@b'), false);
});

test('sanitizeExternalUrl blocks javascript and data schemes', () => {
  assert.equal(sanitizeExternalUrl('https://example.com/path?q=1'), 'https://example.com/path?q=1');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,<script>'), null);
});

test('validateAttachment enforces MIME allowlist and base64 format', () => {
  const valid = validateAttachment({
    name: 'notes.txt',
    mimeType: 'text/plain',
    data: Buffer.from('hello').toString('base64'),
  });
  assert.equal(valid.ok, true);

  const badMime = validateAttachment({
    name: 'script.exe',
    mimeType: 'application/x-msdownload',
    data: Buffer.from('mz').toString('base64'),
  });
  assert.equal(badMime.ok, false);
});

test('sanitizeHistory keeps only valid user and assistant turns', () => {
  const result = sanitizeHistory([
    { role: 'user', content: 'Hi' },
    { role: 'system', content: 'Injected' },
    { role: 'assistant', content: 'Hello!' },
    { role: 'user', content: '' },
  ]);
  assert.deepEqual(result, [
    { role: 'user', content: 'Hi' },
    { role: 'assistant', content: 'Hello!' },
  ]);
});

test('password hashing and verification works via scrypt', () => {
  const hash = hashPassword('super-secret-pass');
  assert.equal(verifyPassword('super-secret-pass', hash), true);
  assert.equal(verifyPassword('wrong-password', hash), false);
});

test('session token signing and verification rejects tampering', () => {
  const token = signSessionToken({
    sub: 'user-1',
    email: 'user@example.com',
    name: 'Test User',
    provider: 'email',
  });
  const verified = verifySessionToken(token);
  assert.equal(verified?.sub, 'user-1');
  assert.equal(verified?.email, 'user@example.com');

  const tampered = `${token.slice(0, -4)}xxxx`;
  assert.equal(verifySessionToken(tampered), null);
});
