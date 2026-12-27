import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import {
  createSessionCookie,
  readSessionCookie,
  sessionClearCookie,
  sessionSetCookie,
  verifyPassword,
} from './auth.ts';

const HOST = '127.0.0.1';
const PORT = 8787;
const UNAUTHORIZED_BODY = JSON.stringify({ error: 'unauthorized' });

function sendUnauthorized(res: ServerResponse): void {
  res.writeHead(401, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  });
  res.end(UNAUTHORIZED_BODY);
}

function sendNoContent(res: ServerResponse, headers?: Record<string, string>): void {
  res.writeHead(204, headers);
  res.end();
}

function cookieHeader(req: IncomingMessage): string | undefined {
  const value = req.headers.cookie;
  return Array.isArray(value) ? value.join('; ') : value;
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) {
    return {};
  }
  return JSON.parse(raw) as unknown;
}

function passwordFromBody(body: unknown): string {
  if (!body || typeof body !== 'object' || !('password' in body)) {
    return '';
  }
  const password = (body as { password: unknown }).password;
  return typeof password === 'string' ? password : '';
}

function configuredAuth(): { hash: string; secret: string } | undefined {
  const hash = process.env.RIGBENCH_PASSWORD_HASH;
  const secret = process.env.RIGBENCH_SESSION_SECRET;
  if (!hash || !secret) {
    return undefined;
  }
  return { hash, secret };
}

async function handleLogin(req: IncomingMessage, res: ServerResponse): Promise<void> {
  let password = '';
  try {
    password = passwordFromBody(await readJsonBody(req));
  } catch {
    sendUnauthorized(res);
    return;
  }
  const auth = configuredAuth();
  if (!auth || !verifyPassword(password, auth.hash)) {
    sendUnauthorized(res);
    return;
  }
  const value = createSessionCookie(auth.secret, Date.now());
  sendNoContent(res, { 'Set-Cookie': sessionSetCookie(value) });
}

function handleLogout(_req: IncomingMessage, res: ServerResponse): void {
  sendNoContent(res, { 'Set-Cookie': sessionClearCookie() });
}

function handleSession(req: IncomingMessage, res: ServerResponse): void {
  const auth = configuredAuth();
  if (!auth || !readSessionCookie(auth.secret, cookieHeader(req), Date.now())) {
    sendUnauthorized(res);
    return;
  }
  sendNoContent(res);
}

const server = createServer((req, res) => {
  void (async () => {
    const path = (req.url ?? '').split('?')[0];
    const method = req.method ?? 'GET';
    if (method === 'POST' && path === '/api/login') {
      await handleLogin(req, res);
      return;
    }
    if (method === 'POST' && path === '/api/logout') {
      handleLogout(req, res);
      return;
    }
    if (method === 'GET' && path === '/api/session') {
      handleSession(req, res);
      return;
    }
    res.writeHead(404);
    res.end();
  })();
});

server.listen(PORT, HOST);
