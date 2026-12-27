import { readFileSync } from 'node:fs';
import type { AiReply } from '../src/ai/types.ts';

export const DEFAULT_OPENROUTER_MODEL = 'google/gemini-3.5-flash';
const OPENROUTER_CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions';

export async function completeChat(input: {
  apiKey: string;
  model: string;
  system: string;
  user: string;
  fetchImpl?: typeof fetch;
}): Promise<string> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const response = await fetchImpl(OPENROUTER_CHAT_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: input.model,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: input.system },
        { role: 'user', content: input.user },
      ],
    }),
  });
  if (!response.ok) {
    throw new Error('upstream');
  }
  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: unknown } }>;
  };
  const content = messageText(payload.choices?.[0]?.message?.content);
  if (!content) {
    throw new Error('upstream');
  }
  return content;
}

function messageText(content: unknown): string | undefined {
  if (typeof content === 'string') {
    return content;
  }
  if (!Array.isArray(content)) {
    return undefined;
  }
  const text = content
    .map((part) => {
      if (typeof part === 'string') {
        return part;
      }
      if (part && typeof part === 'object' && 'text' in part && typeof part.text === 'string') {
        return part.text;
      }
      return '';
    })
    .join('');
  return text || undefined;
}

function unwrapModelJson(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start >= 0 && end > start) {
    return candidate.slice(start, end + 1);
  }
  return candidate;
}

export function parseAiReply(raw: string): AiReply {
  const parsed = JSON.parse(unwrapModelJson(raw)) as unknown;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('invalid reply');
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.kind === 'text') {
    if (typeof obj.text !== 'string') {
      throw new Error('invalid reply');
    }
    return { kind: 'text', text: obj.text };
  }
  if (obj.kind === 'proposal') {
    if (typeof obj.text !== 'string' || !Array.isArray(obj.changes)) {
      throw new Error('invalid reply');
    }
    const changes = obj.changes.map(parseChange);
    const reply: AiReply = { kind: 'proposal', text: obj.text, changes };
    if (obj.saveSlot !== undefined) {
      if (typeof obj.saveSlot !== 'number') {
        throw new Error('invalid reply');
      }
      reply.saveSlot = obj.saveSlot;
    }
    return reply;
  }
  throw new Error('invalid reply');
}

export function buildSystemPrompt(locale: 'en' | 'pt-BR', room: 'patch' | 'system'): string {
  return [
    `Reply in ${locale}.`,
    'Return JSON only, with this exact shape and no other keys.',
    'Questions and comparisons: {"kind":"text","text":"..."}.',
    'Change requests: {"kind":"proposal","text":"...","changes":[{"fieldId":"...","value":40}]}.',
    'Include saveSlot only when the owner asks to save a USER slot.',
    'Use only fieldId values present in the snapshot.',
    'Never invent addresses.',
    'Ensaio is patch; Instrumento is system.',
    room === 'patch'
      ? 'The current room is Ensaio (patch).'
      : 'The current room is Instrumento (system).',
  ].join(' ');
}

export function resolveOpenRouterModel(env: NodeJS.ProcessEnv = process.env): string {
  const model = env.OPENROUTER_MODEL?.trim();
  return model || DEFAULT_OPENROUTER_MODEL;
}

export function resolveOpenRouterApiKey(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const fromEnv = env.OPENROUTER_API_KEY?.trim();
  if (fromEnv) {
    return fromEnv;
  }
  const filePath = env.RIGBENCH_OPENROUTER_KEY_FILE?.trim();
  if (!filePath) {
    return undefined;
  }
  try {
    const value = readFileSync(filePath, 'utf8').trim();
    return value || undefined;
  } catch {
    return undefined;
  }
}

function parseChange(value: unknown): { fieldId: string; value: string | number | boolean } {
  if (!value || typeof value !== 'object') {
    throw new Error('invalid reply');
  }
  const obj = value as Record<string, unknown>;
  if (typeof obj.fieldId !== 'string') {
    throw new Error('invalid reply');
  }
  const rawValue = obj.value;
  if (
    typeof rawValue !== 'string' &&
    typeof rawValue !== 'number' &&
    typeof rawValue !== 'boolean'
  ) {
    throw new Error('invalid reply');
  }
  return { fieldId: obj.fieldId, value: rawValue };
}
