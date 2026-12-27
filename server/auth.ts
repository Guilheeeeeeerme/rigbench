import { createHmac, scryptSync, timingSafeEqual } from 'node:crypto';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const HASH_BYTES = 32;
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

export const SESSION_COOKIE_NAME = 'rigbench_session';

export function hashPassword(password: string, salt: Buffer): string {
  const hash = scryptSync(password, salt, HASH_BYTES, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    return false;
  }
  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const saltHex = parts[4];
  const hashHex = parts[5];
  if (!Number.isInteger(n) || !Number.isInteger(r) || !Number.isInteger(p)) {
    return false;
  }
  if (n !== SCRYPT_N || r !== SCRYPT_R || p !== SCRYPT_P) {
    return false;
  }
  if (!saltHex || !hashHex || saltHex.length % 2 !== 0 || hashHex.length % 2 !== 0) {
    return false;
  }
  const salt = Buffer.from(saltHex, 'hex');
  const expected = Buffer.from(hashHex, 'hex');
  if (salt.length === 0 || expected.length === 0) {
    return false;
  }
  const actual = scryptSync(password, salt, expected.length, { N: n, r, p });
  if (actual.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(actual, expected);
}

export function createSessionCookie(secret: string, now: number): string {
  const payload = String(now);
  const signature = signPayload(secret, payload);
  return `${payload}.${signature}`;
}

export function readSessionCookie(
  secret: string,
  cookieHeader: string | undefined,
  now: number,
): boolean {
  if (!cookieHeader) {
    return false;
  }
  const value = namedCookie(cookieHeader, SESSION_COOKIE_NAME);
  if (!value) {
    return false;
  }
  const separator = value.indexOf('.');
  if (separator <= 0) {
    return false;
  }
  const payload = value.slice(0, separator);
  const signature = value.slice(separator + 1);
  const expected = signPayload(secret, payload);
  if (!safeEqualUtf8(signature, expected)) {
    return false;
  }
  const issued = Number(payload);
  if (!Number.isFinite(issued) || now < issued || now - issued > SESSION_TTL_MS) {
    return false;
  }
  return true;
}

export function sessionSetCookie(value: string, maxAgeSeconds = 28_800): string {
  return `${SESSION_COOKIE_NAME}=${value}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; Secure; SameSite=Strict`;
}

export function sessionClearCookie(): string {
  return sessionSetCookie('', 0);
}

function signPayload(secret: string, payload: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

function namedCookie(header: string, name: string): string | undefined {
  for (const part of header.split(';')) {
    const trimmed = part.trim();
    const equals = trimmed.indexOf('=');
    if (equals <= 0) {
      continue;
    }
    if (trimmed.slice(0, equals) === name) {
      return trimmed.slice(equals + 1);
    }
  }
  return undefined;
}

function safeEqualUtf8(left: string, right: string): boolean {
  const leftBuf = Buffer.from(left, 'utf8');
  const rightBuf = Buffer.from(right, 'utf8');
  if (leftBuf.length !== rightBuf.length) {
    return false;
  }
  return timingSafeEqual(leftBuf, rightBuf);
}
