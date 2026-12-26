import { expect, test } from 'vitest';
import { MidiSession } from '../../../midi/session';
import { RolandGR55SysExConfig } from '../../../protocol/RolandDevices';
import { namedUserSlots } from '../../../show/userCatalog';
import { FakeGr55 } from '../fakeDevice';
import { Gr55Editor } from '../editor';
import { TEMPORARY_PATCH } from '../patchLayout';
import { Gr55System } from '../systemState';
import { createGr55Session } from './session';

test('simulated show path: recipe, save, reload from catalog, mute effects, guitar remains', async () => {
  const device = new FakeGr55();
  const midi = new MidiSession(device, device, RolandGR55SysExConfig, 0x10, {
    gapMs: 0,
    timeoutMs: 400,
  });
  const editor = new Gr55Editor(midi, undefined, { patchChangeSettleMs: 20 });
  const system = new Gr55System(midi);
  await editor.readPatch();
  await system.load();
  await editor.readPatchLocation();
  const intentions = createGr55Session(editor, system);

  expect(await intentions.writePatchName('Show Pad')).toEqual({ ok: true });
  expect(await intentions.apply({ kind: 'recipe', id: 'nylon-harmonica-exp' })).toEqual({
    ok: true,
  });
  expect(await intentions.setGuitarLevel(90)).toEqual({ ok: true });
  expect(await intentions.setEffectsFader(70)).toEqual({ ok: true });
  expect(await intentions.save(0)).toEqual({ ok: true });

  const catalog = namedUserSlots(await intentions.scanUserCatalog());
  expect(catalog.find((entry) => entry.slot === 0)?.name).toBe('Show Pad');

  expect(await intentions.selectSlot(0)).toEqual({ ok: true });
  expect(await intentions.setEffectsOn(false)).toEqual({ ok: true });
  expect(editor.read(TEMPORARY_PATCH.common.normalPuMute)).toEqual({ ok: true, value: false });
  expect(intentions.getState().confirmed?.userSlot).toBe(0);
}, 20_000);
