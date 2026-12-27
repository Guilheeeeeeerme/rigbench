import { describe, expect, test } from 'vitest';
import { MidiSession } from '../../midi/session';
import { RolandGR55SysExConfig } from '../../protocol/RolandDevices';
import { FakeGr55 } from './fakeDevice';
import { Gr55Editor } from './editor';
import { GR55_MAP, TEMPORARY_PATCH_ADDRESS, userPatchAddress } from './patchLayout';
import { snapshotFromPatchImage } from './patchSnapshot';

const patchLevelOffset =
  GR55_MAP.temporaryPatch.common.patchLevel.address - TEMPORARY_PATCH_ADDRESS;

async function userSlotImage(slot: number, name: string, patchLevel = 72) {
  const device = new FakeGr55();
  device.nameUserPatch(slot, name);
  const levelField = GR55_MAP.temporaryPatch.common.patchLevel;
  const encoded = new Uint8Array(levelField.definition.size);
  levelField.definition.type.encode(patchLevel, encoded, 0, encoded.length);
  device.poke(userPatchAddress(slot) + patchLevelOffset, encoded);
  const session = new MidiSession(device, device, RolandGR55SysExConfig, 0x10, {
    gapMs: 0,
    timeoutMs: 400,
  });
  const editor = new Gr55Editor(session, undefined, { patchChangeSettleMs: 20 });
  await editor.readPatch();
  return editor.readUserPatch(slot);
}

describe('snapshotFromPatchImage', () => {
  test('labels slot metadata and maps a catalog field value', async () => {
    const image = await userSlotImage(3, 'Lead');
    const snap = snapshotFromPatchImage(image, 3, 'GUITAR');
    expect(snap.slot).toBe(3);
    expect(snap.name).toBe('Lead');
    const level = snap.fields.find((field) => field.fieldId === 'patch.master.output.patchLevel');
    expect(level?.value).toBe(72);
  });

  test('every field id is unique and known to the catalog', async () => {
    const image = await userSlotImage(0, 'Test');
    const snap = snapshotFromPatchImage(image, 0, 'GUITAR');
    const ids = snap.fields.map((field) => field.fieldId);
    expect(ids.length).toBeGreaterThan(20);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id.startsWith('patch.'))).toBe(true);
  });
});