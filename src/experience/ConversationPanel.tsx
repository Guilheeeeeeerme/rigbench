import { useState, type FormEvent, type JSX } from 'react';
import { sendChat } from '../ai/client';
import type { AiReply } from '../ai/types';
import { validateProposal } from '../ai/validateProposal';
import { useLocale, useT } from '../copy';
import type { FieldHost } from '../devices/gr55/FieldControl';
import type { GkMode } from '../devices/gr55/editor';
import {
  fieldById,
  patchCatalog,
  systemCatalog,
  type RoomScope,
} from '../devices/gr55/fieldCatalog';
import type { Gr55IntentionSession } from '../devices/gr55/intentions/session';
import type { PatchSnapshot } from '../devices/gr55/patchSnapshot';
import type { OperationResult } from '../intentions/types';

const USER_SLOT_MAX = 296;

type ChatLine = { role: 'owner' | 'assistant' | 'error'; text: string };

function fieldLabel(description: string): string {
  return description.replace(/\s*\(GK mode:\w+\)$/, '');
}

function catalogValue(value: unknown): string | number | boolean {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  return String(value);
}

function shownValue(value: string | number | boolean): string {
  return String(value);
}

export function userSlotsFromText(text: string): number[] {
  const slots = new Set<number>();
  for (const match of text.matchAll(/\bUSER\s*(\d+)\b/gi)) {
    const slot = Number(match[1]);
    if (Number.isInteger(slot) && slot >= 0 && slot <= USER_SLOT_MAX) {
      slots.add(slot);
    }
  }
  return [...slots];
}

function asksForSlotSnapshots(text: string): boolean {
  return (
    /\bUSER\s*\d+/i.test(text) &&
    /compar|diferen|difference|versus|\bvs\b|between|snapshot|slot/i.test(text)
  );
}

function currentFields(room: RoomScope, mode: GkMode, host: FieldHost) {
  const catalog = room === 'patch' ? patchCatalog(mode) : systemCatalog();
  return catalog.map((entry) => {
    const result = host.read(entry.field);
    const value = result.ok
      ? catalogValue(result.value)
      : [...result.raw].map((byte) => byte.toString(16).padStart(2, '0')).join(' ');
    return { fieldId: entry.fieldId, value };
  });
}

function changeLabel(
  t: ReturnType<typeof useT>,
  mode: GkMode,
  fields: Array<{ fieldId: string; value: string | number | boolean }>,
  change: { fieldId: string; value: string | number | boolean },
): string {
  const entry = fieldById(change.fieldId, mode);
  const name = entry ? fieldLabel(entry.field.definition.description) : change.fieldId;
  const previous = fields.find((field) => field.fieldId === change.fieldId);
  return t(
    'ai.change',
    name,
    previous ? shownValue(previous.value) : '—',
    shownValue(change.value),
  );
}

export function ConversationPanel(props: {
  room: RoomScope;
  mode: GkMode;
  session: Gr55IntentionSession;
  host: FieldHost;
  ready: boolean;
  midiLocked: boolean;
  beforeSave?: () => Promise<OperationResult>;
  afterSave?: () => void;
}): JSX.Element {
  const t = useT();
  const locale = useLocale();
  const [draft, setDraft] = useState('');
  const [lines, setLines] = useState<ChatLine[]>([]);
  const [proposal, setProposal] = useState<Extract<AiReply, { kind: 'proposal' }> | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();

  const fields = currentFields(props.room, props.mode, props.host);

  async function loadSlotSnapshots(slots: number[]): Promise<PatchSnapshot[]> {
    const images: PatchSnapshot[] = [];
    for (const slot of slots) {
      images.push(await props.session.readUserPatchSnapshot(slot));
    }
    return images;
  }

  async function requestReply(text: string, extraSlots: number[]): Promise<AiReply> {
    const wanted = [...new Set([...userSlotsFromText(text), ...extraSlots])];
    const slots = wanted.length > 0 ? await loadSlotSnapshots(wanted) : undefined;
    const snapshot = slots ? { fields, slots } : { fields };
    return sendChat({
      room: props.room,
      locale,
      text,
      snapshot,
    });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending || !props.ready) return;
    setDraft('');
    setError(undefined);
    setProposal(null);
    setLines((current) => [...current, { role: 'owner', text }]);
    setSending(true);
    try {
      let reply = await requestReply(text, []);
      if (reply.kind === 'text' && asksForSlotSnapshots(reply.text)) {
        const missing = userSlotsFromText(reply.text);
        if (missing.length > 0) {
          setLines((current) => [...current, { role: 'assistant', text: reply.text }]);
          reply = await requestReply(text, missing);
        }
      }
      if (reply.kind === 'text') {
        setLines((current) => [...current, { role: 'assistant', text: reply.text }]);
        return;
      }
      const checked = validateProposal(props.room, reply, props.mode);
      if (!checked.ok) {
        setLines((current) => [...current, { role: 'error', text: t('ai.refused') }]);
        return;
      }
      setLines((current) => [...current, { role: 'assistant', text: reply.text }]);
      setProposal(reply);
    } catch {
      setError(t('ai.unavailable'));
    } finally {
      setSending(false);
    }
  }

  async function confirm() {
    if (!proposal || props.midiLocked) return;
    const checked = validateProposal(props.room, proposal, props.mode);
    if (!checked.ok) {
      setProposal(null);
      setError(t('ai.refused'));
      return;
    }
    const applied = await props.session.applyCatalogChanges(props.room, proposal.changes);
    if (!applied.ok) {
      setError(t('intention.failed'));
      return;
    }
    if (proposal.saveSlot != null) {
      if (props.beforeSave) {
        const named = await props.beforeSave();
        if (!named.ok) {
          setError(t('intention.failed'));
          return;
        }
      }
      const saved = await props.session.save(proposal.saveSlot);
      if (!saved.ok) {
        setError(t('intention.saveFailed'));
        setProposal(null);
        return;
      }
      props.afterSave?.();
    }
    setProposal(null);
    setError(undefined);
  }

  function cancel() {
    setProposal(null);
  }

  return (
    <section className="conversation-panel" aria-label={t('ai.title')}>
      <h2>{t('ai.title')}</h2>
      <div className="conversation-panel__messages">
        {lines.map((line, index) => (
          <p
            key={`${line.role}-${index}`}
            className={
              line.role === 'error'
                ? 'conversation-panel__error'
                : line.role === 'owner'
                  ? 'conversation-panel__owner'
                  : 'conversation-panel__assistant'
            }
          >
            {line.text}
          </p>
        ))}
      </div>
      {proposal ? (
        <div className="conversation-card">
          <ul>
            {proposal.changes.map((change) => (
              <li key={change.fieldId}>{changeLabel(t, props.mode, fields, change)}</li>
            ))}
          </ul>
          {proposal.saveSlot != null ? <p>{t('ai.saveSlot', proposal.saveSlot)}</p> : null}
          <div className="setup-actions">
            <button
              type="button"
              className="primary"
              disabled={props.midiLocked}
              onClick={() => void confirm()}
            >
              {t('ai.confirm')}
            </button>
            <button type="button" onClick={cancel}>
              {t('ai.cancel')}
            </button>
          </div>
        </div>
      ) : null}
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      <form className="conversation-panel__form" onSubmit={(event) => void onSubmit(event)}>
        <label>
          {t('ai.prompt')}
          <textarea
            value={draft}
            disabled={!props.ready || sending}
            rows={3}
            onChange={(event) => setDraft(event.target.value)}
          />
        </label>
        <button
          type="submit"
          className="primary"
          disabled={!props.ready || sending || !draft.trim()}
        >
          {t('ai.send')}
        </button>
      </form>
    </section>
  );
}
