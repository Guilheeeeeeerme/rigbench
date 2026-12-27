# AGENTS.md — Rigbench

Coding-agent rules for this repository. User product docs: [README.md](./README.md).
Active design: [docs/current/](./docs/current/). Historical material: [docs/archive/](./docs/archive/) — never overrides code or this file.

## Precedence (highest wins)

1. **Code** — especially `src/devices/gr55/routes.ts`, `systemMap.ts`, `pages.ts`, `src/devices/gr55/intentions/`
2. **This file** + [docs/current/](./docs/current/)
3. **README.md** (user-facing; keep in sync when IA changes)
4. **docs/archive/** — research and shipped redesign plans only

Do **not** follow `docs/archive/prompt-v2-rigbench-palco.md` as a live briefing.

## Product (current — WIP)

React 19 + Vite + TypeScript app. Web MIDI SysEx to a Roland GR-55 stays in the browser. A same-origin Node server holds the owner sign-in cookie and the OpenRouter key.
The pedal is the only confirmed state. The browser stores the interface language (`rigbench.locale`) and nothing about the setup.
The app opens in Brazilian Portuguese. Language policy: [docs/current/show-setup.md](./docs/current/show-setup.md) (Language).
The owner signs in. Show has no AI. Ensaio and Instrumento may propose changes; Confirm is required before a write.

After connect, the GR-55 surfaces are **Show**, **Ensaio**, and **Instrumento**. Product flow:

```
Sign in → Connect → Show
                      Ensaio
                      Instrumento
```

Product SoT: [docs/current/show-setup.md](./docs/current/show-setup.md).
Hardware claims: [docs/current/capability-matrix.md](./docs/current/capability-matrix.md).
Connect: [docs/current/connection-resume.md](./docs/current/connection-resume.md).
Config scope (SYSTEM vs patch): [docs/current/gr55-config-scope.md](./docs/current/gr55-config-scope.md).
Production origin: `https://rigbench.gflab.dev`.

| Route | Role |
| --- | --- |
| `#/` | Redirects to **Connect** |
| `#/conectar` | **Connect** — MIDI ports / simulated pedal in development |
| `#/show` | **Show** — four bands, mix (default after connect). No Save. No conversation. |
| `#/ensaio` | **Ensaio** — whole patch, type, prefix Save, conversation |
| `#/instrumento` | **Instrumento** — whole mapped system, conversation |

`#/som`, `#/setup`, and `#/preparar` redirect to Ensaio. `#/palco` redirects to Show. `/gr55/*` redirects to Connect. Other unknown hashes (`bank`, `global`, `maestro`, `estudio`, `configuracao`, `dispositivo`, …) show **Not found**.

### Authority model

Writes, the queue, and save: [show-setup.md](./docs/current/show-setup.md) (Confirmed writes). Connect, Exit, Sync, and storage: [connection-resume.md](./docs/current/connection-resume.md).

- One operation at a time (`src/session/operationQueue.ts`). The mirror updates from the readback.
- While that batch is on the wire, ignore pedal churn (`holdRemoteMirror`).
- A timeout or a mismatch blocks the next edit until a new reading.
- Save is explicit. Never factory banks. Not automatic.

## Hard rules

- **Do not rewrite** `src/protocol/**` or `src/midi/**` unless the task explicitly requires a protocol/MIDI fix. Prefer `systemMap.ts` and device-layer types for system extensions.
- **No GPL FloorBoard** material (text, XML, skins) in the repo. Address facts only; MIT fork CASouthEast is the system-map reference (see README credits).
- **Scope chips**: 🟠 temporary working copy · 🔵 pedal-wide system. Every control must make scope obvious.
- **Writes**: patch and system parameters go out as verified DT1, then the readback updates the mirror. No ApplyBar / staging. No automatic USER write.
- **Owner AI** lives only in Ensaio and Instrumento. Confirm before a write. The OpenRouter key stays on the server. Never commit API keys. Never invent SysEx addresses or live calibration meters.
- **i18n**: UI strings through `t()` / `useT()` in both dictionaries. The app opens in pt-BR. Policy: [show-setup.md](./docs/current/show-setup.md) (Language). `npm run check:copy` must pass.
- **Data library is not code:** `docs/gr55-collection/` is a gitignored binary library. Never `git add` it, never let the app read its binaries, never rename a `.g5l`/`.mid` without its name-paired partner (see `docs/gr55-collection/AGENTS.md`).
- Prefer targeted reads and the smallest sufficient change. Do not run broad refactors or the full test matrix unless asked.

## Where to work

| Area | Path |
| --- | --- |
| App Redux store (connection phase only) | `src/app/store/**` |
| Visual UI (Linear dark) | `src/app/styles.css`, `index.html`, `docs/current/ui-guidelines.md` |
| Experience (no device imports) | `src/experience/ShowScreen.tsx`, `EnsaioScreen.tsx`, `InstrumentScreen.tsx` |
| Intentions and the GR-55 translator | `src/intentions/`, `src/devices/gr55/intentions/` |
| GR-55 shell | `Gr55Screen.tsx`, `AppShell.tsx`, `Gr55ShowWorkspace.tsx`, `ConnectScreen.tsx` |
| Recipe PCM names / GK starting points | `intentions/translate.ts` (`LAYER_PCM`), `instrumentProfiles.ts` |
| Advanced escape hatch | `AdvancedPatchEditor.tsx`, `verifiedFieldHost.ts`, `pages.ts` |
| Queue, tab lock, storage audit, save | `src/session/`, `sessionAuthority.ts`, `saveUserSlot.ts` |
| Connect / live MIDI | `connectionThunks.ts`, `connectionRuntime.ts` |
| System map / immediate system writes | `systemMap.ts`, `systemState.ts` |
| Copy | `src/copy/` |
| Frozen protocol / MIDI | `src/protocol/**`, `src/midi/**` |
| Data library (patches/manuals, gitignored) | `docs/gr55-collection/**` — its own AGENTS.md governs the subtree |

Recipes: [docs/current/recipes.md](./docs/current/recipes.md). Glossary: [docs/current/glossary.md](./docs/current/glossary.md).

## Verification

```bash
npm run check:copy
npm run typecheck
npm test # or a focused Vitest path for the files you touched
npm run check:secrets # if keys / storage / downloads touched
npm run lint # before a broad handoff
```

Dev: Node 22 (`.nvmrc`), `npm run dev` → `http://localhost:5173`. Use **simulated pedal** when hardware is unavailable. Chrome/Edge for real Web MIDI + SysEx.
Production is served from `https://rigbench.gflab.dev`. Local `npm run dev` stays at `/`. Local API: `npm run dev:api`.

## Documentation

After **every** change that affects IA, routes, connect/resume, surfaces, or
user-facing behavior:

1. Audit [docs/current/](./docs/current/), this file, [README.md](./README.md), and
   `.cursor/rules/` for drift.
2. **Deduplicate** — one SoT per topic; other docs get a one-line pointer, not a
   second story.
3. **Consolidate** — prefer updating the existing SoT over adding a parallel file.
4. Mark superseded claims in older specs (status banner), never leave two homes.

Index: [docs/current/README.md](./docs/current/README.md) (app specs) ·
[docs/README.md](./docs/README.md) (whole tree) · [docs/gr55-collection/AGENTS.md](./docs/gr55-collection/AGENTS.md) (data library).

## Communication

- Match the user’s language in chat.
- Code, commits, comments, and docs: **English**.
- The app opens in Brazilian Portuguese; English is the switch. Policy: [show-setup.md](./docs/current/show-setup.md) (Language).
