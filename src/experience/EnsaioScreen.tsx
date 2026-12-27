import { useEffect, useMemo, useState, useSyncExternalStore, type JSX } from 'react';
import { useT } from '../copy';
import type { OperationResult } from '../intentions/types';
import { snapshotIsSilent } from '../show/mix';
import {
  displaySoundName,
  prefixedUserName,
  soundKindFromName,
  type SoundKind,
} from '../show/soundKind';
import type { FieldHost } from '../devices/gr55/FieldControl';
import type { GkMode, Gr55Editor } from '../devices/gr55/editor';
import type { Gr55IntentionSession } from '../devices/gr55/intentions/session';
import { buildPages } from '../devices/gr55/pages';
import { ConversationPanel } from './ConversationPanel';
import { GroupStack } from './GroupStack';

const KINDS: readonly SoundKind[] = ['song', 'solo', 'clear'];

export function EnsaioScreen(props: {
  session: Gr55IntentionSession;
  editor: Gr55Editor;
  host: FieldHost;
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
  onSave: (prefixedName: string) => void;
  onCatalogRefresh: () => void;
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
  const [notice, setNotice] = useState<string>();
  const [naming, setNaming] = useState(false);
  const [soundName, setSoundName] = useState('');
  const [kind, setKind] = useState<SoundKind | null>(
    confirmed ? soundKindFromName(confirmed.patchName) : null,
  );
  const displayName = displaySoundName(confirmed?.patchName ?? '');
  const gkMode = useSyncExternalStore(
    props.editor.subscribe,
    () => props.editor.gkMode,
    () => props.editor.gkMode,
  ) as GkMode;
  const pages = useMemo(() => buildPages(gkMode, t), [gkMode, t]);
  const kindLabel = (id: SoundKind) =>
    id === 'song'
      ? t('ensaio.kindSong')
      : id === 'solo'
        ? t('ensaio.kindSolo')
        : t('ensaio.kindClear');

  useEffect(() => {
    if (!confirmed) return;
    setGuitarLevel(confirmed.normalLevel);
    setEffectsFader(confirmed.effectsFader);
  }, [confirmed]);

  useEffect(() => {
    setKind(confirmed ? soundKindFromName(confirmed.patchName) : null);
  }, [confirmed?.userSlot, confirmed?.patchName]);

  const report = (result: OperationResult) => {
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
    <div className="room-layout">
      <div className="room-layout__main setup-room">
        {notice && (
          <p className="error" role="alert">
            {notice}
          </p>
        )}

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
          <p>{displayName || t('intention.unnamed')}</p>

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
                    {displaySoundName(entry.name)}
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
                      maxLength={14}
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
            <div role="group" aria-label={t('ensaio.kind')} className="setup-actions">
              {KINDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={kind === id}
                  disabled={busy}
                  onClick={() => setKind(id)}
                >
                  {kindLabel(id)}
                </button>
              ))}
            </div>
            {kind == null ? <p className="hint">{t('ensaio.needKind')}</p> : null}
            <button
              type="button"
              className="primary"
              disabled={
                busy ||
                confirmed?.userSlot == null ||
                kind == null ||
                displayName.trim().length === 0
              }
              onClick={() => {
                if (kind == null) return;
                props.onSave(prefixedUserName(kind, displayName));
              }}
            >
              {t('intention.save')}
              {confirmed?.tempDiffersFromUser ? (
                <span className="now-dot" aria-hidden="true" />
              ) : null}
            </button>
            <p className="hint">{t('intention.powerOff')}</p>
          </footer>
        </section>

        <GroupStack pages={pages} host={props.host} locked={busy} />
      </div>
      <aside className="room-layout__conversation">
        <ConversationPanel
          room="patch"
          mode={gkMode}
          session={props.session}
          host={props.host}
          ready={Boolean(confirmed) && !state.blocked}
          midiLocked={busy}
          beforeSave={async () => {
            if (kind == null || displayName.trim().length === 0) {
              return { ok: false, code: 'failed' };
            }
            return props.session.writePatchName(prefixedUserName(kind, displayName));
          }}
          afterSave={props.onCatalogRefresh}
        />
      </aside>
    </div>
  );
}
