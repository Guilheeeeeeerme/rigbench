import type { Locale } from '../copy';
import type { RoomScope } from '../devices/gr55/fieldCatalog';
import type { AiReply } from './types';

export type ChatWireBody = {
  room: RoomScope;
  locale: Locale;
  text: string;
  snapshot: unknown;
};

/** Same-origin chat. The cookie is the session; the OpenRouter key never leaves the server. */
export async function sendChat(body: ChatWireBody): Promise<AiReply> {
  const response = await fetch('/api/ai/chat', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error('unavailable');
  }
  const payload = (await response.json()) as AiReply;
  if (!payload || (payload.kind !== 'text' && payload.kind !== 'proposal')) {
    throw new Error('unavailable');
  }
  return payload;
}
