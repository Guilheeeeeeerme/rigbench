import { describe, expect, test } from 'vitest';
import { MidiSession } from '../../../midi/session';
import { RolandGR55SysExConfig } from '../../../protocol/RolandDevices';
import { makeDataSetMessage } from '../../../protocol/RolandSysExProtocol';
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

describe('show mix session', () => {
  test('catalog scan keeps empty names so Setup can find a free slot', async () => {
    const { intentions } = await ready();
    const catalog = await intentions.scanUserCatalog();
    expect(catalog).toHaveLength(297);
    expect(catalog[0]).toEqual({ slot: 0, name: 'Verse Pad' });
    expect(catalog.some((entry) => entry.name.trim().length === 0)).toBe(true);
  }, 60_000);

  test('catalog scan occupies the queue so a mix write waits its turn', async () => {
    const { intentions } = await ready();
    const order: string[] = [];
    const scan = intentions.scanUserCatalog().then(() => {
      order.push('scan');
    });
    const mix = intentions.setGuitarLevel(40).then((result) => {
      expect(result).toEqual({ ok: true });
      order.push('mix');
    });
    await Promise.all([scan, mix]);
    expect(order).toEqual(['scan', 'mix']);
  }, 60_000);

  test('catalog scan is refused while the queue is blocked', async () => {
    const { device, intentions } = await ready();
    device.dropRequests = 1;
    const failed = await intentions.setGuitarLevel(80);
    expect(failed.ok).toBe(false);
    expect(intentions.getState().blocked).toBe(true);
    await expect(intentions.scanUserCatalog()).rejects.toMatchObject({ name: 'QueueBlockedError' });
  });

  test('an aborted catalog scan does not block the queue', async () => {
    const { intentions } = await ready();
    const abort = new AbortController();
    abort.abort();
    const entries = await intentions.scanUserCatalog(abort.signal);
    expect(entries).toEqual([]);
    expect(intentions.getState().blocked).toBe(false);
    expect(await intentions.setGuitarLevel(40)).toEqual({ ok: true });
  });

  test('effects fader scales PCM levels from the snapshot and leaves a zero layer at zero', async () => {
    const { editor, intentions } = await ready();
    await intentions.apply({ kind: 'recipe', id: 'nylon-piano-strings-ctl' });
    const before = intentions.getState().confirmed;
    expect(before?.effectsSnapshot.pcm1).toBeGreaterThan(0);
    const result = await intentions.setEffectsFader(50);
    expect(result).toEqual({ ok: true });
    const pcm1 = editor.read(patch.patchPCMTone1.partLevel);
    const pcm2 = editor.read(patch.patchPCMTone2.partLevel);
    expect(pcm1.ok && pcm1.value).toBe(Math.round((before!.effectsSnapshot.pcm1 * 50) / 100));
    expect(pcm2.ok && pcm2.value).toBe(Math.round((before!.effectsSnapshot.pcm2 * 50) / 100));
    expect(intentions.getState().confirmed?.effectsSnapshot).toEqual(before?.effectsSnapshot);
  });

  test('a same-slot recapture after the effects fader keeps the pre-fader snapshot', async () => {
    const { device, editor, intentions } = await ready();
    await intentions.apply({ kind: 'recipe', id: 'nylon-piano-strings-ctl' });
    const before = intentions.getState().confirmed?.effectsSnapshot;
    expect(before?.pcm1).toBeGreaterThan(0);
    const result = await intentions.setEffectsFader(50);
    expect(result).toEqual({ ok: true });
    const scaled = editor.read(patch.patchPCMTone1.partLevel);
    expect(scaled.ok && scaled.value).toBe(Math.round((before!.pcm1 * 50) / 100));
    device.emit(
      makeDataSetMessage(RolandGR55SysExConfig, 0x10, patch.patchPCMTone1.partLevel.address, [
        scaled.ok && typeof scaled.value === 'number' ? scaled.value : 0,
      ]),
    );
    const after = intentions.getState().confirmed;
    expect(after?.effectsSnapshot).toEqual(before);
    expect(after?.effectsFader).toBeLessThan(100);
  });

  test('effects off mutes PCM and modeling and leaves the normal pickup sounding', async () => {
    const { editor, intentions } = await ready();
    await intentions.apply({ kind: 'recipe', id: 'nylon-harmonica-exp' });
    const result = await intentions.setEffectsOn(false);
    expect(result).toEqual({ ok: true });
    expect(editor.read(patch.patchPCMTone1.muteSwitch)).toEqual({ ok: true, value: true });
    expect(editor.read(patch.modelingTone.muteSwitch)).toEqual({ ok: true, value: true });
    expect(editor.read(patch.common.normalPuMute)).toEqual({ ok: true, value: false });
  });

  test('a silent effects fader still reports a blocked queue', async () => {
    const { device, intentions } = await ready();
    const snapshot = intentions.getState().confirmed?.effectsSnapshot;
    expect(snapshot).toEqual({ pcm1: 0, pcm2: 0, modeling: 0 });
    device.dropRequests = 1;
    const failed = await intentions.setGuitarLevel(80);
    expect(failed.ok).toBe(false);
    expect(intentions.getState().blocked).toBe(true);
    const result = await intentions.setEffectsFader(50);
    expect(result).toEqual({ ok: false, code: 'blocked' });
  });

  test('a SYSTEM calibration apply does not re-baseline the effects snapshot', async () => {
    const { intentions } = await ready();
    await intentions.apply({ kind: 'recipe', id: 'nylon-piano-strings-ctl' });
    const snapshot = intentions.getState().confirmed?.effectsSnapshot;
    expect(snapshot?.pcm1).toBeGreaterThan(0);
    expect(await intentions.setEffectsFader(50)).toEqual({ ok: true });
    expect(intentions.getState().confirmed?.effectsSnapshot).toEqual(snapshot);
    expect(intentions.getState().confirmed?.effectsFader).toBe(50);
    expect(
      await intentions.apply({
        kind: 'calibration',
        playFeel: 4,
        lowVelocityCut: 3,
        velocityDynamics: 6,
      }),
    ).toEqual({ ok: true });
    const after = intentions.getState().confirmed;
    expect(after?.effectsSnapshot).toEqual(snapshot);
    expect(after?.effectsFader).toBe(50);
  });

  test('restore after a recipe refreshes the effects snapshot to the restored levels', async () => {
    const { editor, intentions } = await ready();
    const before = intentions.getState().confirmed?.effectsSnapshot;
    expect(before).toEqual({ pcm1: 0, pcm2: 0, modeling: 0 });
    const applied = await intentions.apply({ kind: 'recipe', id: 'nylon-piano-strings-ctl' });
    expect(applied).toEqual({ ok: true });
    const afterApply = intentions.getState().confirmed?.effectsSnapshot;
    expect(afterApply?.pcm1).toBeGreaterThan(0);
    expect(afterApply).not.toEqual(before);
    const restored = await intentions.restore();
    expect(restored).toEqual({ ok: true });
    const afterRestore = intentions.getState().confirmed?.effectsSnapshot;
    expect(afterRestore).toEqual(before);
    const pcm1 = editor.read(patch.patchPCMTone1.partLevel);
    const pcm2 = editor.read(patch.patchPCMTone2.partLevel);
    const modeling = editor.read(patch.modelingTone.level);
    expect(afterRestore).toEqual({
      pcm1: pcm1.ok && typeof pcm1.value === 'number' ? pcm1.value : -1,
      pcm2: pcm2.ok && typeof pcm2.value === 'number' ? pcm2.value : -1,
      modeling: modeling.ok && typeof modeling.value === 'number' ? modeling.value : -1,
    });
  });
});
