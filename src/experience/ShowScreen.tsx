import { useEffect, useState, useSyncExternalStore, type JSX } from 'react';
import { useT } from '../copy';
import type { Translate } from '../copy';
import type { IntentionSession } from '../intentions/types';
import { snapshotIsSilent } from '../show/mix';
import { bandUserSlots, displaySoundName } from '../show/soundKind';

function phaseLabel(t: Translate, phase: string): string {
  switch (phase) {
    case 'applying':
      return t('intention.phases.applying');
    case 'applied':
      return t('intention.phases.applied');
    case 'saving':
      return t('intention.phases.saving');
    case 'saved':
      return t('intention.phases.saved');
    case 'uncertain':
      return t('intention.phases.uncertain');
    case 'verifying':
    case 'reading':
      return t('intention.phases.checking');
    default:
      return t('intention.phases.idle');
  }
}

export function ShowScreen(props: {
  session: IntentionSession;
  catalog: readonly { slot: number; name: string }[];
  onSelectSlot: (slot: number) => void;
  onGuitarOn: (on: boolean) => void;
  onEffectsOn: (on: boolean) => void;
  onGuitarLevel: (level: number) => void;
  onEffectsFader: (fader: number) => void;
  onOpenEnsaio: () => void;
  catalogFailed: boolean;
  onRetryScan: () => void;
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
  const titleName = displaySoundName(confirmed?.patchName ?? '');
  const bands = bandUserSlots(props.catalog);
  const sections = [
    ['song', t('show.songs'), bands.song],
    ['solo', t('show.solos'), bands.solo],
    ['clear', t('show.clear'), bands.clear],
    ['other', t('show.other'), bands.other],
  ] as const;

  useEffect(() => {
    if (!confirmed) return;
    setGuitarLevel(confirmed.normalLevel);
    setEffectsFader(confirmed.effectsFader);
  }, [confirmed]);

  return (
    <div className="show-room">
      <header className="show-head">
        <div className="show-title">
          <h1>{titleName || t('intention.unnamed')}</h1>
          <p>
            {confirmed?.slotLabel}
            <span className="now-phase">{phaseLabel(t, state.phase)}</span>
          </p>
        </div>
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
      ) : props.catalog.length === 0 ? (
        <div className="show-empty">
          <p>{t('show.empty')}</p>
          <button type="button" disabled={busy} onClick={props.onOpenEnsaio}>
            {t('show.openEnsaio')}
          </button>
        </div>
      ) : (
        <div className="show-catalog">
          {sections.map(([id, label, entries]) =>
            entries.length === 0 ? null : (
              <section key={id} className="show-band">
                <h2>{label}</h2>
                <div className="show-grid">
                  {entries.map((entry) => (
                    <button
                      key={entry.slot}
                      type="button"
                      className={confirmed?.userSlot === entry.slot ? 'is-selected' : undefined}
                      aria-pressed={confirmed?.userSlot === entry.slot}
                      disabled={busy}
                      onClick={() => props.onSelectSlot(entry.slot)}
                    >
                      {displaySoundName(entry.name)}
                    </button>
                  ))}
                </div>
              </section>
            ),
          )}
        </div>
      )}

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
    </div>
  );
}
