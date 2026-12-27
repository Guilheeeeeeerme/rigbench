import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type JSX } from 'react';
import { useT } from '../copy';
import type { Translate } from '../copy';
import type {
  MusicalIntention,
  OperationResult,
  PreviewGroup,
  PreviewResult,
} from '../intentions/types';
import type { GkMode, Gr55Editor } from '../devices/gr55/editor';
import type { FieldHost } from '../devices/gr55/FieldControl';
import type { Gr55IntentionSession } from '../devices/gr55/intentions/session';
import { buildSystemPages } from '../devices/gr55/systemPages';
import { ConversationPanel } from './ConversationPanel';
import { GroupStack } from './GroupStack';
import type { SetupCalibration, SetupInstrument } from './SetupScreen';

const GUITAR_BASS_FIELD_LABEL = 'GUITAR/BASS Select';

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

export function InstrumentScreen(props: {
  session: Gr55IntentionSession;
  editor: Gr55Editor;
  host: FieldHost;
  instruments: readonly SetupInstrument[];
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
  const gkHold = useRef(false);
  const pages = useMemo(() => buildSystemPages(t), [t]);
  const gkMode = useSyncExternalStore(
    props.editor.subscribe,
    () => props.editor.gkMode,
    () => props.editor.gkMode,
  ) as GkMode;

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
    if (gkHold.current) return;
    const gk = confirmed.gk;
    if (!gk) return;
    seedGkFromConfirmed(gk);
  }, [confirmed, seedGkFromConfirmed]);

  const instrument =
    props.instruments.find((item) => item.id === instrumentId) ?? props.instruments[0];

  const confirmSystemWrite = useCallback(
    (fieldLabel: string) => {
      const base = t('instrumento.systemConfirm', fieldLabel);
      const message =
        fieldLabel === GUITAR_BASS_FIELD_LABEL
          ? `${t('setup.bassWarn')}\n\n${base}`
          : base;
      return window.confirm(message);
    },
    [t],
  );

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

  return (
    <div className="room-layout">
      <div className="room-layout__main setup-room">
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

        <GroupStack
          pages={pages}
          host={props.host}
          locked={busy}
          confirmSystemWrite={confirmSystemWrite}
        />
      </div>
      <aside className="room-layout__conversation">
        <ConversationPanel
          room="system"
          mode={gkMode}
          session={props.session}
          host={props.host}
          ready={Boolean(confirmed) && !state.blocked}
          midiLocked={busy}
        />
      </aside>
    </div>
  );
}