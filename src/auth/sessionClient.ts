/** Same-origin owner session. The cookie lives on the HTTP response, not in localStorage. */

export async function probeSession(): Promise<boolean> {
  try {
    const response = await fetch('/api/session', { credentials: 'same-origin' });
    return response.status === 204;
  } catch {
    return false;
  }
}

export async function login(password: string): Promise<boolean> {
  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    return response.status === 204;
  } catch {
    return false;
  }
}

export async function logout(): Promise<void> {
  try {
    await fetch('/api/logout', { method: 'POST', credentials: 'same-origin' });
  } catch {
    // The next session probe still decides whether the owner is signed in.
  }
}
