import { useState, type FormEvent } from 'react';
import { login } from '../auth/sessionClient';
import { useT } from '../copy';

export function LoginScreen({ onSignedIn }: { onSignedIn: () => void }) {
  const t = useT();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailed(false);
    const ok = await login(password);
    setBusy(false);
    if (ok) {
      onSignedIn();
      return;
    }
    setFailed(true);
  }

  return (
    <main className="gate">
      <p className="brand">{t('app.name')}</p>
      <h1>{t('auth.title')}</h1>
      <form className="ports" onSubmit={(event) => void onSubmit(event)}>
        <label>
          {t('auth.password')}
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            disabled={busy}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {failed ? <p role="alert">{t('auth.failed')}</p> : null}
        <button type="submit" className="primary" disabled={busy}>
          {busy ? t('auth.signingIn') : t('auth.submit')}
        </button>
      </form>
    </main>
  );
}
