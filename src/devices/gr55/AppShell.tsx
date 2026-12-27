import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useT } from '../../copy';
import { useAppDispatch } from '../../app/store/hooks';
import type { Gr55Editor } from './editor';
import { disconnectPedal } from './connectionThunks';
import { LocaleSwitch } from '../../shell/LocaleSwitch';
import { Gr55ShowWorkspace } from './Gr55ShowWorkspace';
import { createGr55Session } from './intentions/session';
import { ensaioRoute, instrumentoRoute, showRoute } from './routes';
import { useSystem } from './SystemParts';

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Connected app: Exit · Show | Setup · Read again · single patch workspace.
 */
export function AppShell({ editor }: { editor: Gr55Editor }) {
  const t = useT();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const system = useSystem();
  const session = useMemo(() => createGr55Session(editor, system), [editor, system]);
  const view = useSyncExternalStore(session.subscribe, session.getState, session.getState);
  const [error, setError] = useState<unknown>();
  const [scanBusy, setScanBusy] = useState(false);
  const [catalogNonce, setCatalogNonce] = useState(0);
  const syncBusy = view.phase === 'verifying' || view.phase === 'reading' || scanBusy;

  const onSync = () => {
    void session
      .reread()
      .then(() => setCatalogNonce((nonce) => nonce + 1))
      .catch(setError);
  };

  const onExit = () => {
    dispatch(disconnectPedal());
    void navigate('/conectar');
  };

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'hidden') return;
      const current = session.getState();
      if (
        current.blocked ||
        current.phase === 'applying' ||
        current.phase === 'saving' ||
        current.phase === 'verifying' ||
        current.phase === 'reading' ||
        scanBusy
      ) {
        return;
      }
      void session.reread().catch(setError);
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [session, scanBusy]);

  return (
    <div className="app-shell">
      <header className="app-shell-bar">
        <button type="button" className="app-exit" onClick={onExit}>
          {t('gr55.exit')}
        </button>
        <h1 className="app-shell-title">{t('gr55.mvp.title')}</h1>
        <nav className="app-shell-nav">
          <NavLink to={`/${showRoute}`}>{t('show.nav')}</NavLink>
          <span aria-hidden="true"> | </span>
          <NavLink to={`/${ensaioRoute}`}>{t('ensaio.nav')}</NavLink>
          <span aria-hidden="true"> | </span>
          <NavLink to={`/${instrumentoRoute}`}>{t('instrumento.nav')}</NavLink>
        </nav>
        <div className="app-shell-actions">
          <LocaleSwitch inline />
          <span className="hint" role="status">
            {view.blocked ? t('intention.blocked') : t('gr55.authorityPedal')}
          </span>
          <button type="button" disabled={syncBusy} onClick={onSync} title={t('gr55.syncHint')}>
            {syncBusy ? t('gr55.syncBusy') : t('gr55.sync')}
          </button>
        </div>
      </header>

      {error != null && (
        <p className="error app-shell-error" role="alert">
          {t('gr55.error', errorText(error))}{' '}
          <button type="button" onClick={() => setError(undefined)}>
            {t('gr55.dismiss')}
          </button>
        </p>
      )}

      <div className="app-shell-body">
        <section className="app-main" aria-label={t('gr55.mvp.title')}>
          <Gr55ShowWorkspace
            editor={editor}
            session={session}
            catalogNonce={catalogNonce}
            onError={setError}
            onScanBusy={setScanBusy}
          />
        </section>
      </div>
    </div>
  );
}
