import { fieldById, type RoomScope } from '../devices/gr55/fieldCatalog';
import type { GkMode } from '../devices/gr55/editor';
import type { AiReply } from './types';

export type ProposalRefusalCode = 'unknown-field' | 'wrong-room';

const USER_SLOT_MIN = 0;
const USER_SLOT_MAX = 296;

/**
 * saveSlot outside patch room → wrong-room.
 * saveSlot present but not an integer in 0..296 → unknown-field.
 */
function validateSaveSlot(
  room: RoomScope,
  saveSlot: number | undefined,
): ProposalRefusalCode | undefined {
  if (saveSlot === undefined) {
    return undefined;
  }
  if (room !== 'patch') {
    return 'wrong-room';
  }
  if (!Number.isInteger(saveSlot) || saveSlot < USER_SLOT_MIN || saveSlot > USER_SLOT_MAX) {
    return 'unknown-field';
  }
  return undefined;
}

export function validateProposal(
  room: RoomScope,
  reply: AiReply,
  mode: GkMode,
): { ok: true; reply: AiReply } | { ok: false; code: ProposalRefusalCode } {
  if (reply.kind === 'text') {
    return { ok: true, reply };
  }

  const saveSlotError = validateSaveSlot(room, reply.saveSlot);
  if (saveSlotError) {
    return { ok: false, code: saveSlotError };
  }

  for (const change of reply.changes) {
    const entry = fieldById(change.fieldId, mode);
    if (!entry) {
      return { ok: false, code: 'unknown-field' };
    }
    if (entry.area !== room) {
      return { ok: false, code: 'wrong-room' };
    }
  }

  return { ok: true, reply };
}