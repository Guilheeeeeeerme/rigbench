import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { HashRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { probeSession } from '../auth/sessionClient';
import { LocaleProvider, useT } from '../copy';
import { LoginScreen } from '../experience/LoginScreen';
import { BrowserGate } from '../shell/BrowserGate';
import { LocaleSwitch } from '../shell/LocaleSwitch';

// The GR-55 address map is large; it loads only when its editor is opened.
const Gr55Screen = lazy(() => import('../devices/gr55/Gr55Screen'));

function NotFound() {
  const t = useT();
  return (
    <main className="gate">
      <p className="brand">{t('app.name')}</p>
      <h1>{t('app.notFound')}</h1>
      <p>
        <Link to="/">{t('app.backHome')}</Link>
      </p>
    </main>
  );
}

function SessionGate({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    void probeSession().then(setSignedIn);
  }, []);

  if (signedIn === null) {
    return null;
  }
  if (!signedIn) {
    return <LoginScreen onSignedIn={() => setSignedIn(true)} />;
  }
  return children;
}

export function App() {
  return (
    <LocaleProvider>
      <SessionGate>
        <BrowserGate>
          {/* Hash routing, so the build works on any static host without rewrite rules. */}
          <HashRouter>
            <Suspense fallback={null}>
              <Routes>
                <Route path="/" element={<Navigate to="/conectar" replace />} />
                <Route path="/conectar" element={<Gr55Screen />} />
                <Route element={<Gr55Screen />}>
                  <Route path="/show" />
                  <Route path="/ensaio" />
                  <Route path="/instrumento" />
                </Route>
                <Route path="/som" element={<Navigate to="/ensaio" replace />} />
                <Route path="/setup" element={<Navigate to="/ensaio" replace />} />
                <Route path="/preparar" element={<Navigate to="/ensaio" replace />} />
                <Route path="/palco" element={<Navigate to="/show" replace />} />
                <Route path="/gr55/*" element={<Navigate to="/conectar" replace />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </HashRouter>
        </BrowserGate>
      </SessionGate>
      <LocaleSwitch />
    </LocaleProvider>
  );
}
