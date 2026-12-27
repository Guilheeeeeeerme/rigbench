import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import {
  createSessionCookie,
  readSessionCookie,
  sessionClearCookie,
  sessionSetCookie,
  verifyPassword,
} from './auth.ts';
import {
  buildSystemPrompt,
  completeChat,
  parseAiReply,
  resolveOpenRouterApiKey,
  resolveOpenRouterModel,
} from './openrouter.ts';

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

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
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

function hasValidSession(req: IncomingMessage): boolean {
  const auth = configuredAuth();
  return Boolean(auth && readSessionCookie(auth.secret, cookieHeader(req), Date.now()));
}

function chatRequestFromBody(
  body: unknown,
):
  | {
      room: 'patch' | 'system';
      locale: 'en' | 'pt-BR';
      text: string;
      snapshot: unknown;
    }
  | undefined {
  if (!body || typeof body !== 'object') {
    return undefined;
  }
  const obj = body as Record<string, unknown>;
  if (obj.room !== 'patch' && obj.room !== 'system') {
    return undefined;
  }
  if (obj.locale !== 'en' && obj.locale !== 'pt-BR') {
    return undefined;
  }
  if (typeof obj.text !== 'string') {
    return undefined;
  }
  return {
    room: obj.room,
    locale: obj.locale,
    text: obj.text,
    snapshot: obj.snapshot,
  };
}

async function handleAiChat(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (!hasValidSession(req)) {
    sendUnauthorized(res);
    return;
  }
  let body: unknown;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: 'invalid' });
    return;
  }
  const request = chatRequestFromBody(body);
  if (!request) {
    sendJson(res, 400, { error: 'invalid' });
    return;
  }
  const apiKey = resolveOpenRouterApiKey();
  if (!apiKey) {
    sendJson(res, 503, { error: 'unavailable' });
    return;
  }
  try {
    const raw = await completeChat({
      apiKey,
      model: resolveOpenRouterModel(),
      system: buildSystemPrompt(request.locale, request.room),
      user: JSON.stringify({
        room: request.room,
        locale: request.locale,
        text: request.text,
        snapshot: request.snapshot,
      }),
    });
    sendJson(res, 200, parseAiReply(raw));
  } catch {
    sendJson(res, 502, { error: 'unavailable' });
  }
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
    if (method === 'POST' && path === '/api/ai/chat') {
      await handleAiChat(req, res);
      return;
    }
    res.writeHead(404);
    res.end();
  })();
});

server.listen(PORT, HOST);
