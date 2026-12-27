import { describe, expect, test } from 'vitest';
import { MidiSession } from '../../../midi/session';
import { RolandGR55SysExConfig } from '../../../protocol/RolandDevices';
import { FakeGr55 } from '../fakeDevice';
import { Gr55Editor } from '../editor';
import { TEMPORARY_PATCH } from '../patchLayout';
import { Gr55System } from '../systemState';
import { createGr55Session } from './session';

const patch = TEMPORARY_PATCH;

async function ready() {
  const device = new FakeGr55();
  device.nameUserPatch(0, 'Verse Pad');
  const session = new MidiSession(device, device, RolandGR55SysExConfig, 0x10, {
    gapMs: 0,
    timeoutMs: 400,
  });
  const editor = new Gr55Editor(session, undefined, { patchChangeSettleMs: 20 });
  const system = new Gr55System(session);
  await editor.readPatch();
  await system.load();
  await editor.readPatchLocation();
  return { device, editor, intentions: createGr55Session(editor, system) };
}

describe('compare read', () => {
  test('reading a USER snapshot does not change the sounding slot', async () => {
    const { editor, intentions } = await ready();
    const before = editor.patchSource;
    const snap = await intentions.readUserPatchSnapshot(0);
    expect(snap.slot).toBe(0);
    expect(snap.name).toBe('Verse Pad');
    expect(editor.patchSource).toEqual(before);
  });

  test('applyCatalogChanges refuses a system field in the patch room', async () => {
    const { editor, intentions } = await ready();
    const before = editor.read(patch.common.patchLevel);
    const result = await intentions.applyCatalogChanges('patch', [
      { fieldId: 'system.common.gkSetSelect', value: 1 },
    ]);
    expect(result).toEqual({ ok: false, code: 'failed' });
    expect(editor.read(patch.common.patchLevel)).toEqual(before);
  });

  test('applyCatalogChanges writes an in-room patch field', async () => {
    const { editor, intentions } = await ready();
    const result = await intentions.applyCatalogChanges('patch', [
      { fieldId: 'patch.master.output.patchLevel', value: 80 },
    ]);
    expect(result).toEqual({ ok: true });
    const level = editor.read(patch.common.patchLevel);
    expect(level.ok && level.value).toBe(80);
  });
});