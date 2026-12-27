import type { GkMode } from './editor';
import { patchCatalog } from './fieldCatalog';
import { temporaryPatchFields } from './changeTracking';
import { GR55_MAP, TEMPORARY_PATCH_ADDRESS } from './patchLayout';

export interface PatchSnapshot {
  slot: number | null;
  name: string;
  fields: Array<{ fieldId: string; value: string | number | boolean }>;
}

const PATCH_NAME = GR55_MAP.temporaryPatch.common.patchName;
const PATCH_NAME_OFFSET = PATCH_NAME.address - TEMPORARY_PATCH_ADDRESS;

function hexBytes(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join(' ');
}

function patchNameFromImage(image: Uint8Array): string {
  const { type, size } = PATCH_NAME.definition;
  return type
    .decode(image, PATCH_NAME_OFFSET, size)
    .replace(/[^ -~]/g, ' ')
    .trimEnd();
}

function catalogValue(value: unknown): string | number | boolean {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  return String(value);
}

function catalogIdsByAddress(mode: GkMode): Map<number, string> {
  return new Map(patchCatalog(mode).map((entry) => [entry.field.address, entry.fieldId]));
}

export function snapshotFromPatchImage(
  image: Uint8Array,
  slot: number | null,
  mode: GkMode,
): PatchSnapshot {
  const idsByAddress = catalogIdsByAddress(mode);
  const fields: PatchSnapshot['fields'] = [];

  for (const span of temporaryPatchFields()) {
    const fieldId = idsByAddress.get(span.address);
    if (!fieldId) continue;
    const { type, size } = span.reference.definition;
    const offset = span.offset;
    try {
      fields.push({ fieldId, value: catalogValue(type.decode(image, offset, size)) });
    } catch {
      fields.push({
        fieldId,
        value: hexBytes(image.slice(offset, offset + size)),
      });
    }
  }

  return {
    slot,
    name: patchNameFromImage(image),
    fields,
  };
}