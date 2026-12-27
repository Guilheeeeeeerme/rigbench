# Rigbench server

The Node process serves the built app and `/api/*` on one origin. Web MIDI stays in the browser. The OpenRouter key stays on the server.

## Local

```bash
npm run dev
npm run dev:api
```

Vite proxies `/api` to `http://127.0.0.1:8787`. The API reads `RIGBENCH_PASSWORD_HASH`, `RIGBENCH_SESSION_SECRET`, and either `OPENROUTER_API_KEY` or `RIGBENCH_OPENROUTER_KEY_FILE`. Optional: `OPENROUTER_MODEL`.

## Production

Public origin: `https://rigbench.gflab.dev`.

The container listens on `0.0.0.0:8787` inside Docker and is not published on the host. Caddy terminates HTTPS and reverse-proxies to that container. Session cookies stay `HttpOnly`, `Secure`, `SameSite=Strict`.

Required runtime files, mode `0600`, outside git:

- password hash and session secret
- OpenRouter key file

Do not commit those files. Do not print their values.
