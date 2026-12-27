import type { FieldReference, FieldType } from '../../../protocol/RolandAddressMap';
import { GR55_CAPABILITIES } from '../../contract/gr55Capabilities';
import type {
  ConfirmedView,
  IntentionSession,
  MusicalIntention,
  OperationResult,
  PedalRole,
  PreviewResult,
  RecipeId,
  SessionView,
} from '../../../intentions/types';
import {
  MismatchError,
  OperationQueue,
  QueueBlockedError,
  QueueTimeoutError,
} from '../../../session/operationQueue';
import { holdRemoteMirror, isPedalAuthority } from '../sessionAuthority';
import type { Gr55Editor } from '../editor';
import { formatUserSlot } from '../slots';
import { SYSTEM_ADDRESS, SYSTEM_SPAN, SYSTEM, gkSet } from '../systemMap';
import { TEMPORARY_PATCH, USER_PATCH_COUNT } from '../patchLayout';
import type { Gr55System } from '../systemState';
import {
  effectsFaderFromLevels,
  scaleEffectsMix,
  snapshotIsSilent,
  type EffectsMix,
} from '../../../show/mix';
import type { UserSlotName } from '../../../show/userCatalog';
import { fieldById, type RoomScope } from '../fieldCatalog';
import { snapshotFromPatchImage, type PatchSnapshot } from '../patchSnapshot';
import { readCtl, readExpression, translate, type FieldChange } from './translate';

const patch = TEMPORARY_PATCH;
const MUTE = true;
const SOUND = false;
/** Ceiling for 297 USER probes. Not a measured pedal limit. */
const CATALOG_SCAN_TIMEOUT_MS = 180_000;
/** Ceiling for a mapped system + patch reread. The 12s queue default is too short for that read in the browser. */
const FULL_READ_TIMEOUT_MS = 60_000;

export interface Gr55IntentionSession extends IntentionSession {
  writeField(field: FieldReference<FieldType<unknown>>, value: unknown): Promise<OperationResult>;
  scanUserCatalog(signal?: AbortSignal): Promise<UserSlotName[]>;
  readUserPatchSnapshot(slot: number): Promise<PatchSnapshot>;
  applyCatalogChanges(
    room: RoomScope,
    changes: Array<{ fieldId: string; value: string | number | boolean }>,
  ): Promise<OperationResult>;
  setGuitarOn(on: boolean): Promise<OperationResult>;
  setEffectsOn(on: boolean): Promise<OperationResult>;
  setGuitarLevel(level: number): Promise<OperationResult>;
  setEffectsFader(fader: number): Promise<OperationResult>;
  writePatchName(name: string): Promise<OperationResult>;
}

export function createGr55Session(editor: Gr55Editor, system: Gr55System): Gr55IntentionSession {
  const queue = new OperationQueue();
  const listeners = new Set<() => void>();
  let effectsSnapshot = readEffectsMix(editor);
  let view = capture(editor, system, null, effectsSnapshot);
  let restorePoint: FieldChange[] | null = null;
  let cached: SessionView = {
    phase: 'idle',
    detail: '',
    blocked: false,
    lastVerifiedAt: null,
    confirmed: view,
    canRestore: false,
  };
  queue.touchVerified();

  function publish(): void {
    const queued = queue.snapshot();
    cached = {
      phase: queued.phase,
      detail: queued.detail,
      blocked: queued.blocked,
      lastVerifiedAt: queued.lastVerifiedAt,
      confirmed: view,
      canRestore: restorePoint != null,
    };
    for (const listener of listeners) listener();
  }

  queue.subscribe(() => publish());
  editor.subscribe(() => {
    if (!isPedalAuthority()) return;
    const phase = queue.snapshot().phase;
    if (phase !== 'idle' && phase !== 'applied' && phase !== 'saved') return;
    const nextSlot =
      editor.patchSource?.kind === 'slot' ? editor.patchSource.userPatchNumber : null;
    if (nextSlot !== view.userSlot) refreshEffectsSnapshot();
    view = capture(
      editor,
      system,
      nextSlot === view.userSlot ? view.tempDiffersFromUser : null,
      effectsSnapshot,
    );
    publish();
  });
  publish();

  function refreshEffectsSnapshot(): void {
    effectsSnapshot = readEffectsMix(editor);
  }

  async function reloadView(refreshSnapshot = false): Promise<void> {
    if (refreshSnapshot) refreshEffectsSnapshot();
    const delta = await editor.differsFromCurrentUserSlot();
    view = capture(editor, system, delta, effectsSnapshot);
    publish();
  }

  async function commit(changes: FieldChange[], refreshSnapshot = false): Promise<void> {
    const prior: FieldChange[] = [];
    for (const change of changes) {
      prior.push(readChange(editor, system, change));
    }
    holdRemoteMirror(true);
    try {
      for (const change of changes) {
        const host = change.area === 'patch' ? editor : system;
        const result = change.raw
          ? await host.writeVerifiedBytes(change.field, change.raw)
          : await host.writeVerified(change.field, change.value);
        if (!result.match) throw new MismatchError();
      }
      restorePoint = prior;
    } finally {
      holdRemoteMirror(false);
    }
    await reloadView(refreshSnapshot);
  }

  async function reread(): Promise<void> {
    await queue.run(
      'read',
      'read',
      async () => {
        await system.load();
        await editor.readSystem();
        await editor.readPatch();
        await editor.readPatchLocation();
        await reloadView(true);
      },
      { timeoutMs: FULL_READ_TIMEOUT_MS },
    );
  }

  async function applyChanges(
    changes: FieldChange[],
    kind: 'apply' | 'save' = 'apply',
    refreshSnapshot = false,
  ): Promise<OperationResult> {
    if (queue.snapshot().blocked) return { ok: false, code: 'blocked' };
    try {
      await queue.run(kind, kind, async () => {
        await commit(changes, refreshSnapshot);
      });
      return { ok: true };
    } catch (error) {
      return mapError(error);
    }
  }

  return {
    capabilities: GR55_CAPABILITIES,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getState: () => cached,
    preview(intention): PreviewResult {
      const plan = translate(editor, system, intention);
      if (!plan.ok) return plan;
      return { ok: true, groups: plan.groups, scope: plan.scope };
    },
    async apply(intention: MusicalIntention): Promise<OperationResult> {
      if (queue.snapshot().blocked) return { ok: false, code: 'blocked' };
      try {
        if (queue.stale()) await reread();
        const plan = translate(editor, system, intention);
        if (!plan.ok) return plan;
        await queue.run('apply', intention.kind, async () => {
          const again = translate(editor, system, intention);
          if (!again.ok) throw new MismatchError();
          await commit(again.changes, intention.kind === 'recipe');
        });
        return { ok: true };
      } catch (error) {
        return mapError(error);
      }
    },
    async applyMany(intentions) {
      if (queue.snapshot().blocked) return { ok: false, code: 'blocked' };
      try {
        if (queue.stale()) await reread();
        for (const intention of intentions) {
          const plan = translate(editor, system, intention);
          if (!plan.ok) return plan;
        }
        await queue.run(
          'apply',
          intentions.map((intention) => intention.kind).join('+') || 'apply',
          async () => {
            const changes: FieldChange[] = [];
            for (const intention of intentions) {
              const again = translate(editor, system, intention);
              if (!again.ok) throw new MismatchError();
              changes.push(...again.changes);
            }
            await commit(
              changes,
              intentions.some((intention) => intention.kind === 'recipe'),
            );
          },
        );
        return { ok: true };
      } catch (error) {
        return mapError(error);
      }
    },
    async selectSlot(slot: number): Promise<OperationResult> {
      if (queue.snapshot().blocked) return { ok: false, code: 'blocked' };
      try {
        await queue.run(
          'read',
          'read',
          async () => {
            holdRemoteMirror(true);
            try {
              await editor.loadUserSlotIntoWorkingCopy(slot);
            } finally {
              holdRemoteMirror(false);
            }
            await reloadView(true);
          },
          { timeoutMs: FULL_READ_TIMEOUT_MS },
        );
        return { ok: true };
      } catch (error) {
        return mapError(error);
      }
    },
    async save(slot: number): Promise<OperationResult> {
      if (queue.snapshot().blocked) return { ok: false, code: 'blocked' };
      try {
        await queue.run(
          'save',
          'save',
          async () => {
            holdRemoteMirror(true);
            try {
              const verified = await editor.writeToUserSlotVerified(slot);
              if (!verified.ok) throw new MismatchError();
              await editor.readPatchLocation();
            } finally {
              holdRemoteMirror(false);
            }
            await reloadView(true);
          },
          { timeoutMs: FULL_READ_TIMEOUT_MS },
        );
        return { ok: true };
      } catch (error) {
        return mapError(error);
      }
    },
    async restore(): Promise<OperationResult> {
      if (!restorePoint) return { ok: false, code: 'failed' };
      const changes = restorePoint;
      const result = await applyChanges(changes, 'apply', true);
      if (result.ok) restorePoint = null;
      return result;
    },
    reread,
    async recover() {
      queue.unblock();
      try {
        await reread();
      } catch {
        queue.markUncertain('failed');
      }
    },
    writeField(field, value) {
      const area =
        field.address >= SYSTEM_ADDRESS && field.address < SYSTEM_ADDRESS + SYSTEM_SPAN
          ? 'system'
          : 'patch';
      return applyChanges([{ area, field, value }]);
    },
    async readUserPatchSnapshot(slot) {
      return queue.run('read', 'read', async () => {
        const image = await editor.readUserPatch(slot);
        return snapshotFromPatchImage(image, slot, editor.gkMode);
      });
    },
    async applyCatalogChanges(room, changes) {
      const mapped: FieldChange[] = [];
      for (const change of changes) {
        const entry = fieldById(change.fieldId, editor.gkMode);
        if (!entry || entry.area !== room) return { ok: false, code: 'failed' };
        mapped.push({ area: entry.area, field: entry.field, value: change.value });
      }
      return applyChanges(mapped);
    },
    async scanUserCatalog(signal) {
      if (queue.snapshot().blocked) throw new QueueBlockedError();
      return queue.run(
        'read',
        'catalog',
        async () => {
          const entries: UserSlotName[] = [];
          if (signal?.aborted) return entries;
          for (let slot = 0; slot < USER_PATCH_COUNT; slot++) {
            if (signal?.aborted) return entries;
            const probe = await editor.readUserPatchProbe(slot);
            entries.push({ slot, name: editor.nameOfPatch(probe) });
          }
          return entries;
        },
        { timeoutMs: CATALOG_SCAN_TIMEOUT_MS },
      );
    },
    setGuitarOn(on) {
      return applyChanges([
        { area: 'patch', field: patch.common.normalPuMute as never, value: on ? SOUND : MUTE },
      ]);
    },
    setEffectsOn(on) {
      const mute = on ? SOUND : MUTE;
      return applyChanges([
        { area: 'patch', field: patch.patchPCMTone1.muteSwitch as never, value: mute },
        { area: 'patch', field: patch.patchPCMTone2.muteSwitch as never, value: mute },
        { area: 'patch', field: patch.modelingTone.muteSwitch as never, value: mute },
      ]);
    },
    setGuitarLevel(level) {
      const clamped = Math.max(0, Math.min(100, Math.round(level)));
      return applyChanges([
        { area: 'patch', field: patch.common.normalPuLevel as never, value: clamped },
      ]);
    },
    async setEffectsFader(fader) {
      if (queue.snapshot().blocked) return { ok: false, code: 'blocked' };
      if (snapshotIsSilent(effectsSnapshot)) return { ok: true };
      const scaled = scaleEffectsMix(effectsSnapshot, fader);
      return applyChanges([
        { area: 'patch', field: patch.patchPCMTone1.partLevel as never, value: scaled.pcm1 },
        { area: 'patch', field: patch.patchPCMTone2.partLevel as never, value: scaled.pcm2 },
        { area: 'patch', field: patch.modelingTone.level as never, value: scaled.modeling },
      ]);
    },
    writePatchName(name) {
      return applyChanges([
        {
          area: 'patch',
          field: patch.common.patchName as never,
          value: name.slice(0, 16),
        },
      ]);
    },
  };
}

function mapError(error: unknown): OperationResult {
  if (error instanceof QueueBlockedError) return { ok: false, code: 'blocked' };
  if (error instanceof QueueTimeoutError) return { ok: false, code: 'timeout' };
  if (error instanceof MismatchError) return { ok: false, code: 'mismatch' };
  return { ok: false, code: 'failed' };
}

function readChange(editor: Gr55Editor, system: Gr55System, change: FieldChange): FieldChange {
  const host = change.area === 'patch' ? editor : system;
  const read = host.read(change.field as never) as
    { ok: true; value: unknown } | { ok: false; raw: Uint8Array };
  if (read.ok) return { area: change.area, field: change.field, value: read.value };
  if (read.raw.byteLength === 0) throw new MismatchError();
  return {
    area: change.area,
    field: change.field,
    value: undefined,
    raw: Uint8Array.from(read.raw),
  };
}

function numericLevel(read: { ok: true; value: unknown } | { ok: false }): number {
  return read.ok && typeof read.value === 'number' ? read.value : 0;
}

function readEffectsMix(editor: Gr55Editor): EffectsMix {
  return {
    pcm1: numericLevel(editor.read(patch.patchPCMTone1.partLevel)),
    pcm2: numericLevel(editor.read(patch.patchPCMTone2.partLevel)),
    modeling: numericLevel(editor.read(patch.modelingTone.level)),
  };
}

function capture(
  editor: Gr55Editor,
  system: Gr55System,
  tempDiffersFromUser: boolean | null,
  effectsSnapshot: EffectsMix,
): ConfirmedView {
  const slot = editor.patchSource?.kind === 'slot' ? editor.patchSource.userPatchNumber : null;
  const layers = [1, 2].map((slotNumber) => {
    const pcm = slotNumber === 1 ? patch.patchPCMTone1 : patch.patchPCMTone2;
    const tone = editor.read(pcm.toneSelect);
    const level = editor.read(pcm.partLevel);
    const mute = editor.read(pcm.muteSwitch);
    const levelValue = numericLevel(level);
    const muted = mute.ok && mute.value === true;
    const sounding = mute.ok && mute.value === false && levelValue > 0;
    return {
      slot: slotNumber as 1 | 2,
      on: sounding,
      muted,
      toneName: tone.ok ? String(tone.value).trim() : '',
      level: levelValue,
    };
  });
  const normalMute = editor.read(patch.common.normalPuMute);
  const normalLevelRead = editor.read(patch.common.normalPuLevel);
  const modelingMute = editor.read(patch.modelingTone.muteSwitch);
  const modelingLevel = numericLevel(editor.read(patch.modelingTone.level));
  const normalLevel = numericLevel(normalLevelRead);
  const currentMix = readEffectsMix(editor);
  const expression = readExpression(editor);
  const ctl = readCtl(editor);
  const confirmed: ConfirmedView = {
    patchName: editor.patchName,
    userSlot: slot,
    slotLabel: slot == null ? null : formatUserSlot(slot, editor.gkMode),
    tempDiffersFromUser,
    normalOn: normalMute.ok && normalMute.value === false && normalLevel > 0,
    modelingOn: !modelingMute.ok || modelingMute.value === false,
    normalLevel,
    normalMuted: normalMute.ok && normalMute.value === true,
    modelingLevel,
    modelingMuted: modelingMute.ok && modelingMute.value === true,
    effectsSnapshot: { ...effectsSnapshot },
    effectsFader: effectsFaderFromLevels(effectsSnapshot, currentMix),
    layers,
    expression,
    ctl,
    recipeId: null,
    gk: readGk(system),
  };
  confirmed.recipeId = matchRecipe(confirmed, expression, ctl);
  return confirmed;
}

function readGk(system: Gr55System): ConfirmedView['gk'] {
  const select = system.read(SYSTEM.common.gkSetSelect);
  if (!select.ok) return null;
  const set = gkSet(select.value + 1);
  const name = system.read(set.name);
  const playFeel = system.read(set.playFeel);
  const cut = system.read(set.lowVelocityCut);
  const dynamics = system.read(set.velocityDynamics);
  const sens = [1, 2, 3, 4, 5, 6].map((string) => {
    const key = `string${string}Sens` as 'string1Sens';
    const read = system.read(set[key]);
    return read.ok && typeof read.value === 'number' ? read.value : 0;
  });
  if (!playFeel.ok || !cut.ok || !dynamics.ok) return null;
  return {
    setNumber: select.value + 1,
    name: name.ok ? String(name.value).trim() : '',
    playFeel: playFeel.value,
    lowVelocityCut: cut.value,
    velocityDynamics: dynamics.value,
    sens,
  };
}

function matchRecipe(view: ConfirmedView, expression: PedalRole, ctl: PedalRole): RecipeId | null {
  if (view.modelingOn) return null;
  const [first, second] = view.layers;
  if (
    view.normalOn &&
    first?.on &&
    first.toneName === 'Harmonica 1' &&
    !second?.on &&
    expression === 'layer-1' &&
    ctl === 'off'
  ) {
    return 'nylon-harmonica-exp';
  }
  if (
    view.normalOn &&
    first?.on &&
    first.toneName === 'St.Piano 1' &&
    second?.on &&
    second.toneName === 'Strings 1' &&
    ctl === 'toggle-2' &&
    expression === 'off'
  ) {
    return 'nylon-piano-strings-ctl';
  }
  if (
    !view.normalOn &&
    first?.on &&
    first.toneName === 'Alto Sax' &&
    !second?.on &&
    expression === 'off' &&
    ctl === 'off'
  ) {
    return 'solo-without-guitar';
  }
  return null;
}
