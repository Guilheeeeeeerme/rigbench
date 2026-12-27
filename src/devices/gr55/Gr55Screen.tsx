import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../app/store/hooks';
import { setPhase } from '../../app/store/slices/connectionSlice';
import { AppShell } from './AppShell';
import { connectRoute, ensaioRoute, instrumentoRoute, setupRoute, showRoute } from './routes';
import { SystemProvider } from './SystemParts';
import { ConnectScreen } from './ConnectScreen';
import { getLiveConnection, retainLiveConnection } from './connectionRuntime';

/**
 * GR-55 shell. Editing starts only after a confirmed read. Nothing about the
 * pedal is restored from the browser.
 */
export default function Gr55Screen() {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const phase = useAppSelector((state) => state.connection.phase);
  const live = phase === 'connected' ? getLiveConnection() : undefined;
  const path = location.pathname;

  useEffect(() => {
    const release = retainLiveConnection(() => {
      dispatch(setPhase('needsPrompt'));
    });
    return release;
  }, [dispatch]);

  if (phase !== 'connected' || !live) {
    return (
      <>
        {path !== `/${connectRoute}` ? <Navigate to={`/${connectRoute}`} replace /> : null}
        <ConnectScreen />
      </>
    );
  }

  if (path === `/${connectRoute}` || path === '/') {
    return <Navigate to={`/${showRoute}`} replace />;
  }

  const { editor, system } = live;

  if (
    path === `/${showRoute}` ||
    path === `/${setupRoute}` ||
    path === `/${ensaioRoute}` ||
    path === `/${instrumentoRoute}`
  ) {
    return (
      <SystemProvider value={system}>
        <AppShell editor={editor} />
      </SystemProvider>
    );
  }

  return <Navigate to={`/${showRoute}`} replace />;
}
