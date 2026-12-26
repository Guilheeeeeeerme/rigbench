import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type JSX } from 'react';
import { useT } from '../copy';
import type { Translate } from '../copy';
import type {
  IntentionSession,
  MusicalIntention,
  OperationResult,
  PreviewGroup,
  PreviewResult,
  RecipeId,
} from '../intentions/types';
import { snapshotIsSilent } from '../show/mix';

const RECIPES: readonly RecipeId[] = [
  'nylon-harmonica-exp',
  'nylon-piano-strings-ctl',
  'solo-without-guitar',
];

export interface SetupCalibration {
  id: string;
  label: string;
  note: string;
  playFeel: number;
  lowVelocityCut: number;
  velocityDynamics: number;
}

export interface SetupInstrument {
  id: string;
  label: string;
  note: string;
  confirmPickup: boolean;
  bassMode: boolean;
  playFeel: number;
  lowVelocityCut: number;
  velocityDynamics: number;
  sensSeed: number;
  scaleMm: number;
  defaultCalibrationId?: string;
  pickups: readonly { id: string; label: string }[];
  calibrations: readonly SetupCalibration[];
}

function calibrationOfChoice(
  instrument: SetupInstrument,
  calibrationId: string,
): SetupCalibration | undefined {
  if (!instrument.calibrations.length) return undefined;
  return (
    instrument.calibrations.find((item) => item.id === calibrationId) ??
    instrument.calibrations.find((item) => item.id === instrument.defaultCalibrationId) ??
    instrument.calibrations[0]
  );
}

function gkDefaults(instrument: SetupInstrument, calibrationId: string) {
  const cal = calibrationOfChoice(instrument, calibrationId);
  return {
    playFeel: cal?.playFeel ?? instrument.playFeel,
    lowVelocityCut: cal?.lowVelocityCut ?? instrument.lowVelocityCut,
    velocityDynamics: cal?.velocityDynamics ?? instrument.velocityDynamics,
    sensSeed: instrument.sensSeed,
    scaleMm: instrument.scaleMm,
  };
}

function mergePreviews(first: PreviewResult, second: PreviewResult): PreviewResult {
  if (!first.ok) return first;
  if (!second.ok) return second;
  const groups = [...first.groups];
  for (const group of second.groups) {
    if (!groups.includes(group)) groups.push(group);
  }
  const scope = first.scope === second.scope ? first.scope : 'both';
  return { ok: true, groups, scope };
}

function recipeLabel(t: Translate, id: RecipeId): string {
  if (id === 'nylon-harmonica-exp') return t('intention.recipeHarmonica');
  if (id === 'nylon-piano-strings-ctl') return t('intention.recipeStrings');
  return t('intention.recipeSolo');
}

function groupLabel(t: Translate, group: PreviewGroup): string {
  switch (group) {
    case 'normal':
      return t('intention.groups.normal');
    case 'layer1':
      return t('intention.groups.layer1');
    case 'layer2':
      return t('intention.groups.layer2');
    case 'expression':
      return t('intention.groups.expression');
    case 'ctl':
      return t('intention.groups.ctl');
    case 'effect':
      return t('intention.groups.effect');
    case 'gkTouch':
      return t('intention.groups.gkTouch');
    case 'gkCut':
      return t('intention.groups.gkCut');
    case 'gkDynamics':
      return t('intention.groups.gkDynamics');
    case 'gkBalance':
      return t('intention.groups.gkBalance');
    case 'gkPickup':
      return t('intention.groups.gkPickup');
    case 'gkName':
      return t('intention.groups.gkName');
    case 'gkScale':
      return t('intention.groups.gkScale');
    case 'systemPedals':
      return t('intention.groups.systemPedals');
  }
}

function clampInt(value: string, min: number, max: number, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.round(parsed)));
}

export function SetupScreen(props: {
  session: IntentionSession;
  instruments: readonly SetupInstrument[];
  catalog: readonly { slot: number; name: string }[];
  firstEmptyUserSlot: number | null;
  catalogFailed: boolean;
  onRetryScan: () => void;
  onSelectSlot: (slot: number) => void;
  onNewSound: (slot: number, name: string) => Promise<OperationResult>;
  onGuitarOn: (on: boolean) => void;
  onEffectsOn: (on: boolean) => void;
  onGuitarLevel: (level: number) => void;
  onEffectsFader: (fader: number) => void;
  onSave: () => void;
}): JSX.Element {
  const t = useT();
  const state = useSyncExternalStore(
    props.session.subscribe,
    props.session.getState,
    props.session.getState,
  );
  const confirmed = state.confirmed;
  const busy =
    state.blocked ||
    state.phase === 'applying' ||
    state.phase === 'saving' ||
    state.phase === 'verifying' ||
    state.phase === 'reading';
  const guitarOn = confirmed?.normalMuted === false;
  const effectsOn =
    confirmed?.layers[0]?.muted === false ||
    confirmed?.layers[1]?.muted === false ||
    confirmed?.modelingMuted === false;
  const silentMix = confirmed ? snapshotIsSilent(confirmed.effectsSnapshot) : true;
  const [guitarLevel, setGuitarLevel] = useState(confirmed?.normalLevel ?? 0);
  const [effectsFader, setEffectsFader] = useState(confirmed?.effectsFader ?? 0);
  const [instrumentId, setInstrumentId] = useState(props.instruments[0]?.id ?? '');
  const [calibrationId, setCalibrationId] = useState(
    props.instruments[0]?.defaultCalibrationId ?? props.instruments[0]?.calibrations[0]?.id ?? '',
  );
  const [pickup, setPickup] = useState('');
  const [scale, setScale] = useState('');
  const [feel, setFeel] = useState(confirmed?.gk?.playFeel ?? 3);
  const [cut, setCut] = useState(confirmed?.gk?.lowVelocityCut ?? 3);
  const [dynamics, setDynamics] = useState(confirmed?.gk?.velocityDynamics ?? 4);
  const [sens, setSens] = useState<number[]>(() =>
    [0, 1, 2, 3, 4, 5].map((index) => confirmed?.gk?.sens[index] ?? 28),
  );
  const [preview, setPreview] = useState<Extract<PreviewResult, { ok: true }> | null>(null);
  const [pendingActivate, setPendingActivate] = useState<{
    instrument: MusicalIntention;
    calibration: MusicalIntention;
  } | null>(null);
  const [notice, setNotice] = useState<string>();
  const [naming, setNaming] = useState(false);
  const [soundName, setSoundName] = useState('');
  const gkHold = useRef(false);

  const seedGkFromConfirmed = useCallback(
    (gk: NonNullable<NonNullable<typeof confirmed>['gk']>) => {
      setFeel(gk.playFeel);
      setCut(gk.lowVelocityCut);
      setDynamics(gk.velocityDynamics);
      setSens([0, 1, 2, 3, 4, 5].map((index) => gk.sens[index] ?? 0));
    },
    [],
  );

  const loadInstrumentDefaults = (next: SetupInstrument, nextCalibrationId: string) => {
    const defaults = gkDefaults(next, nextCalibrationId);
    setFeel(defaults.playFeel);
    setCut(defaults.lowVelocityCut);
    setDynamics(defaults.velocityDynamics);
    setSens([0, 1, 2, 3, 4, 5].map(() => defaults.sensSeed));
    setScale(String(defaults.scaleMm));
    gkHold.current = true;
  };

  useEffect(() => {
    if (!confirmed) return;
    setGuitarLevel(confirmed.normalLevel);
    setEffectsFader(confirmed.effectsFader);
    if (gkHold.current) return;
    const gk = confirmed.gk;
    if (!gk) return;
    seedGkFromConfirmed(gk);
  }, [confirmed, seedGkFromConfirmed]);

  const instrument =
    props.instruments.find((item) => item.id === instrumentId) ?? props.instruments[0];

  const report = (result: OperationResult | PreviewResult) => {
    if (result.ok) {
      setNotice(undefined);
      return;
    }
    if (result.code === 'refused' && result.control === 'expression') {
      setNotice(t('intention.refusedExpression'));
    } else if (result.code === 'refused') {
      setNotice(t('intention.refusedCtl'));
    } else if (result.code === 'timeout') setNotice(t('intention.timeout'));
    else if (result.code === 'mismatch') setNotice(t('intention.mismatch'));
    else if (result.code === 'unsupported') setNotice(t('intention.unsupported'));
    else if (result.code === 'blocked') setNotice(t('intention.blocked'));
    else setNotice(t('intention.failed'));
  };

  const startActivate = () => {
    if (!instrument) return;
    const scaleMm = scale.trim() === '' ? undefined : Number(scale);
    const instrumentIntention: MusicalIntention = {
      kind: 'instrument',
      profileId: instrument.id,
      calibrationId: calibrationId || undefined,
      puType: pickup || undefined,
      scaleMm: scaleMm != null && Number.isFinite(scaleMm) ? scaleMm : undefined,
    };
    const calibrationIntention: MusicalIntention = {
      kind: 'calibration',
      playFeel: feel,
      lowVelocityCut: cut,
      velocityDynamics: dynamics,
      sensByString: sens,
    };
    const plan = mergePreviews(
      props.session.preview(instrumentIntention),
      props.session.preview(calibrationIntention),
    );
    if (!plan.ok) {
      report(plan);
      return;
    }
    gkHold.current = true;
    setPendingActivate({ instrument: instrumentIntention, calibration: calibrationIntention });
    setPreview(plan);
    setNotice(undefined);
  };

  const confirmActivate = () => {
    if (!pendingActivate) return;
    void props.session
      .applyMany([pendingActivate.instrument, pendingActivate.calibration])
      .then((result) => {
        report(result);
        if (!result.ok) return;
        gkHold.current = false;
        const gk = props.session.getState().confirmed?.gk;
        if (gk) seedGkFromConfirmed(gk);
        setPreview(null);
        setPendingActivate(null);
      });
  };

  const cancelActivate = () => {
    setPreview(null);
    setPendingActivate(null);
    gkHold.current = false;
    const gk = props.session.getState().confirmed?.gk;
    if (gk) seedGkFromConfirmed(gk);
  };

  const applyRecipe = (id: RecipeId) => {
    const intention: MusicalIntention = { kind: 'recipe', id };
    const plan = props.session.preview(intention);
    if (!plan.ok) {
      report(plan);
      return;
    }
    void props.session.apply(intention).then(report);
  };

  const submitNewSound = () => {
    const slot = props.firstEmptyUserSlot;
    const name = soundName.trim();
    if (slot == null || name.length === 0) return;
    void props.onNewSound(slot, name).then((result) => {
      report(result);
      if (!result.ok) return;
      setNaming(false);
      setSoundName('');
    });
  };

  return (
    <div className="setup-room">
      {notice && (
        <p className="error" role="alert">
          {notice}
        </p>
      )}

      <section className="setup-block">
        <header className="setup-block-head">
          <h2>{t('setup.instrument')}</h2>
          <span
            className="scope chip-blue"
            title={t('gr55.workspace.pedalHint')}
            aria-label={`${t('intention.scopeSystem')}: ${t('gr55.workspace.pedalHint')}`}
          >
            <span className="dot" aria-hidden="true" />
            {t('intention.scopeSystem')}
          </span>
        </header>

        {preview && pendingActivate ? (
          <div className="setup-confirm">
            <p className="scope chip-blue">
              <span className="dot" aria-hidden="true" />
              {preview.scope === 'both'
                ? t('intention.scopeBoth')
                : preview.scope === 'system'
                  ? t('intention.scopeSystem')
                  : t('intention.scopePatch')}
            </p>
            <ul>
              {preview.groups.map((group) => (
                <li key={group}>{groupLabel(t, group)}</li>
              ))}
            </ul>
            <div className="setup-actions">
              <button type="button" className="primary" disabled={busy} onClick={confirmActivate}>
                {t('intention.apply')}
              </button>
              <button type="button" disabled={busy} onClick={cancelActivate}>
                {t('intention.cancel')}
              </button>
            </div>
          </div>
        ) : (
          <>
            <label>
              {t('intention.guitar')}
              <select
                value={instrument?.id ?? ''}
                disabled={busy}
                onChange={(event) => {
                  const nextId = event.target.value;
                  const next =
                    props.instruments.find((item) => item.id === nextId) ?? props.instruments[0];
                  setInstrumentId(nextId);
                  setPickup('');
                  const nextCalibrationId =
                    next?.defaultCalibrationId ?? next?.calibrations[0]?.id ?? '';
                  setCalibrationId(nextCalibrationId);
                  if (next) loadInstrumentDefaults(next, nextCalibrationId);
                }}
              >
                {props.instruments.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            {instrument?.confirmPickup && (
              <label>
                {t('intention.puType')}
                <select
                  value={pickup}
                  disabled={busy}
                  onChange={(event) => setPickup(event.target.value)}
                >
                  <option value="">{instrument.pickups[0]?.label ?? ''}</option>
                  {instrument.pickups.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {instrument && instrument.calibrations.length > 0 && (
              <label>
                <select
                  aria-label={
                    instrument.calibrations.find((item) => item.id === calibrationId)?.label ??
                    instrument.calibrations[0]?.label
                  }
                  value={calibrationId}
                  disabled={busy}
                  onChange={(event) => {
                    const nextId = event.target.value;
                    setCalibrationId(nextId);
                    const cal = calibrationOfChoice(instrument, nextId);
                    if (!cal) return;
                    gkHold.current = true;
                    setFeel(cal.playFeel);
                    setCut(cal.lowVelocityCut);
                    setDynamics(cal.velocityDynamics);
                  }}
                >
                  {instrument.calibrations.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              {t('intention.scale')}
              <input
                inputMode="numeric"
                value={scale}
                disabled={busy}
                onChange={(event) => {
                  gkHold.current = true;
                  setScale(event.target.value);
                }}
              />
            </label>
            <div className="setup-sens" role="group" aria-label={t('intention.sens')}>
              {sens.map((value, index) => (
                <label key={index}>
                  {t('intention.sens')} {index + 1}
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={value}
                    disabled={busy}
                    onChange={(event) => {
                      const next = [...sens];
                      next[index] = clampInt(event.target.value, 0, 100, value);
                      gkHold.current = true;
                      setSens(next);
                    }}
                  />
                </label>
              ))}
            </div>
            <label className="intention-range">
              {t('intention.playFeel')}
              <input
                type="range"
                min={1}
                max={5}
                value={feel}
                disabled={busy}
                onChange={(event) => {
                  gkHold.current = true;
                  setFeel(Number(event.target.value));
                }}
              />
              <output>{feel}</output>
            </label>
            <label className="intention-range">
              {t('intention.lowVelocityCut')}
              <input
                type="range"
                min={0}
                max={10}
                value={cut}
                disabled={busy}
                onChange={(event) => {
                  gkHold.current = true;
                  setCut(Number(event.target.value));
                }}
              />
              <output>{cut}</output>
            </label>
            <label className="intention-range">
              {t('intention.velocityDynamics')}
              <input
                type="range"
                min={0}
                max={10}
                value={dynamics}
                disabled={busy}
                onChange={(event) => {
                  gkHold.current = true;
                  setDynamics(Number(event.target.value));
                }}
              />
              <output>{dynamics}</output>
            </label>
            <p className="hint">{t('setup.meterHint')}</p>
            {instrument?.bassMode && <p className="hint">{t('setup.bassWarn')}</p>}
            <button
              type="button"
              className="primary"
              disabled={busy || !instrument}
              onClick={startActivate}
            >
              {t('setup.activate')}
            </button>
          </>
        )}
      </section>

      <section className="setup-block">
        <header className="setup-block-head">
          <h2>{t('setup.sounds')}</h2>
          <span
            className="scope chip-amber"
            title={t('gr55.workspace.workingCopyHint')}
            aria-label={`${t('gr55.workspace.workingCopy')}: ${t('gr55.workspace.workingCopyHint')}`}
          >
            <span className="dot" aria-hidden="true" />
            {t('gr55.workspace.workingCopy')}
          </span>
        </header>

        {props.catalogFailed ? (
          <div className="show-empty show-scan-failed" role="alert">
            <p>{t('show.scanFailed')}</p>
            <button type="button" disabled={busy} onClick={props.onRetryScan}>
              {t('show.retryScan')}
            </button>
          </div>
        ) : (
          <>
            <div className="setup-catalog">
              {props.catalog.map((entry) => (
                <button
                  key={entry.slot}
                  type="button"
                  className={confirmed?.userSlot === entry.slot ? 'is-selected' : undefined}
                  aria-pressed={confirmed?.userSlot === entry.slot}
                  disabled={busy}
                  onClick={() => props.onSelectSlot(entry.slot)}
                >
                  {entry.name}
                </button>
              ))}
            </div>
            {props.firstEmptyUserSlot == null ? (
              <p className="hint">{t('setup.noFreeSlot')}</p>
            ) : naming ? (
              <form
                className="setup-name"
                onSubmit={(event) => {
                  event.preventDefault();
                  submitNewSound();
                }}
              >
                <label>
                  {t('setup.soundName')}
                  <input
                    type="text"
                    value={soundName}
                    maxLength={16}
                    disabled={busy}
                    onChange={(event) => setSoundName(event.target.value)}
                  />
                </label>
                <div className="setup-actions">
                  <button
                    type="submit"
                    className="primary"
                    disabled={busy || soundName.trim().length === 0}
                  >
                    {t('setup.newSound')}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setNaming(false);
                      setSoundName('');
                    }}
                  >
                    {t('intention.cancel')}
                  </button>
                </div>
              </form>
            ) : (
              <button type="button" disabled={busy} onClick={() => setNaming(true)}>
                {t('setup.newSound')}
              </button>
            )}
          </>
        )}

        <div className="setup-recipes">
          {RECIPES.map((id) => (
            <button
              key={id}
              type="button"
              className={confirmed?.recipeId === id ? 'is-selected' : undefined}
              aria-pressed={confirmed?.recipeId === id}
              disabled={busy}
              onClick={() => applyRecipe(id)}
            >
              {recipeLabel(t, id)}
            </button>
          ))}
        </div>

        <div className="show-mix">
          <section className="show-fader">
            <button
              type="button"
              role="switch"
              aria-checked={guitarOn}
              aria-label={t('show.guitarOn')}
              disabled={busy || !confirmed}
              onClick={() => props.onGuitarOn(!guitarOn)}
            >
              {t('show.guitar')}
            </button>
            <label className="intention-range">
              {t('show.guitar')}
              <input
                type="range"
                min={0}
                max={100}
                value={guitarLevel}
                disabled={busy || !confirmed}
                onChange={(event) => setGuitarLevel(Number(event.target.value))}
                onPointerUp={(event) => props.onGuitarLevel(Number(event.currentTarget.value))}
                onBlur={(event) => props.onGuitarLevel(Number(event.currentTarget.value))}
              />
              <output>{guitarLevel}</output>
            </label>
          </section>
          <section className="show-fader">
            <button
              type="button"
              role="switch"
              aria-checked={effectsOn}
              aria-label={t('show.effectsOn')}
              disabled={busy || !confirmed}
              onClick={() => props.onEffectsOn(!effectsOn)}
            >
              {t('show.effects')}
            </button>
            <label className="intention-range">
              {t('show.effects')}
              <input
                type="range"
                min={0}
                max={100}
                value={effectsFader}
                disabled={busy || !confirmed || silentMix}
                onChange={(event) => setEffectsFader(Number(event.target.value))}
                onPointerUp={(event) => props.onEffectsFader(Number(event.currentTarget.value))}
                onBlur={(event) => props.onEffectsFader(Number(event.currentTarget.value))}
              />
              <output>{effectsFader}</output>
            </label>
            {silentMix && <p className="hint">{t('show.noEffectsMix')}</p>}
          </section>
        </div>

        <footer className="show-save">
          <button
            type="button"
            className="primary"
            disabled={busy || confirmed?.userSlot == null}
            onClick={props.onSave}
          >
            {t('intention.save')}
            {confirmed?.tempDiffersFromUser ? (
              <span className="now-dot" aria-hidden="true" />
            ) : null}
          </button>
          <p className="hint">{t('intention.powerOff')}</p>
        </footer>
      </section>
    </div>
  );
}
