export type AiReply =
  | { kind: 'text'; text: string }
  | {
      kind: 'proposal';
      text: string;
      changes: Array<{ fieldId: string; value: string | number | boolean }>;
      saveSlot?: number;
    };

export type AiRequestBody = {
  room: 'patch' | 'system';
  ownerText: string;
  locale: string;
  snapshot: unknown;
  comparisonSnapshots?: unknown[];
};