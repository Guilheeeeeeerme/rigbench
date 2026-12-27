import { describe, expect, test } from 'vitest';
import { buildSystemPrompt, completeChat, parseAiReply } from './openrouter';

test('system prompt names the exact JSON reply shape', () => {
  const prompt = buildSystemPrompt('pt-BR', 'patch');
  expect(prompt).toContain('{"kind":"text","text":"..."}');
  expect(prompt).toContain(
    '{"kind":"proposal","text":"...","changes":[{"fieldId":"...","value":40}]}',
  );
  expect(prompt).toContain('saveSlot');
});

test('parses a text reply', () => {
  expect(parseAiReply('{"kind":"text","text":"Delay is 20"}')).toEqual({
    kind: 'text',
    text: 'Delay is 20',
  });
});

test('parses a fenced JSON reply', () => {
  expect(parseAiReply('```json\n{"kind":"text","text":"Delay is 20"}\n```')).toEqual({
    kind: 'text',
    text: 'Delay is 20',
  });
});

test('parses a proposal', () => {
  expect(
    parseAiReply(
      '{"kind":"proposal","text":"Raise delay","changes":[{"fieldId":"patch.delay.delay.delayEffectLevel","value":40}]}',
    ),
  ).toMatchObject({ kind: 'proposal' });
});

test('completeChat posts Bearer token and returns message content', async () => {
  const dummyKey = 'test-dummy-key';
  let capturedUrl = '';
  let capturedInit: RequestInit | undefined;
  const fetchImpl: typeof fetch = async (input, init) => {
    capturedUrl = String(input);
    capturedInit = init;
    return new Response(
      JSON.stringify({
        choices: [{ message: { content: '{"kind":"text","text":"ok"}' } }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const content = await completeChat({
    apiKey: dummyKey,
    model: 'google/gemini-2.5-flash',
    system: 'sys',
    user: 'hello',
    fetchImpl,
  });

  expect(capturedUrl).toBe('https://openrouter.ai/api/v1/chat/completions');
  expect(capturedInit?.method).toBe('POST');
  const headers = capturedInit?.headers as Record<string, string>;
  expect(headers.Authorization).toBe(`Bearer ${dummyKey}`);
  expect(JSON.parse(String(capturedInit?.body))).toMatchObject({
    response_format: { type: 'json_object' },
  });
  expect(content).toBe('{"kind":"text","text":"ok"}');
});
