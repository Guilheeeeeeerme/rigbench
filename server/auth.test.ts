import { describe, expect, test } from 'vitest';
import { createSessionCookie, hashPassword, readSessionCookie, verifyPassword } from './auth';

test('a signed cookie round-trips and a tampered cookie fails', () => {
  const secret = 'test-secret-not-for-production';
  const cookie = createSessionCookie(secret, 1_000);
  expect(readSessionCookie(secret, `rigbench_session=${cookie}`, 1_000)).toBe(true);
  expect(readSessionCookie(secret, `rigbench_session=${cookie}x`, 1_000)).toBe(false);
});

test('password verify accepts the original and rejects another', () => {
  const stored = hashPassword('correct-horse', Buffer.alloc(16, 7));
  expect(verifyPassword('correct-horse', stored)).toBe(true);
  expect(verifyPassword('wrong', stored)).toBe(false);
});
