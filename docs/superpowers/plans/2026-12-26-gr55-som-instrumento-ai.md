**Status:** executed historical plan. Not the live origin. Production origin is `https://rigbench.gflab.dev`. Live SoT is `docs/current/show-setup.md`. Do not recreate `rigbench.ferredemo.dev`.

# GR-55 Som, Instrumento, and Owner AI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Host Rigbench on Hostinger for one signed-in owner, keep Palco as the show room, replace Setup with Som (full patch) and Instrumento (full system), and let a scoped AI conversation propose verified writes.

**Architecture:** The React app still owns Web MIDI, the serial queue, and confirmed readback. A Node server on Hostinger serves the built app, checks the owner session, and proxies OpenRouter. Som and Instrumento render grouped fields from the existing maps. The AI returns text or a field-id proposal; the browser refuses out-of-room fields and writes only after Confirm.

**Tech Stack:** React 19, Vite, TypeScript, React Router hash routes, Vitest, Node 22 `node:http`, OpenRouter Chat Completions, Hostinger VPS, Chrome Web MIDI.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-12-26-gr55-som-instrumento-ai-design.md`.
- One owner. Sign-in password. Cookie `rigbench_session`, HttpOnly, Secure, SameSite=Strict, 8 hours.
- Public URL: `https://rigbench.ferredemo.dev`.
- OpenRouter key stays on the server. Default model `google/gemini-2.5-flash`. Override with `OPENROUTER_MODEL`.
- Web MIDI stays in the browser. The server never talks to the pedal.
- After connect, land on Palco (`#/show`). Rooms: Palco, Som (`#/som`), Instrumento (`#/instrumento`).
- Palco has no AI. Som AI writes patch fields only. Instrumento AI writes system fields only.
- AI change requests show a conversation card. Confirm, then verified write + readback. Cancel writes nothing.
- Manual field edits still use the verified queue. Manual system edits need a pedal-wide confirm.
- Compare reads USER slot images and does not load them over the sounding patch.
- Recipes leave the default path.
- App opens in pt-BR. In pt-BR, pedal names are translated. In English, pedal names stay as printed.
- Browser storage remains `rigbench.locale` only.
- Do not rewrite `src/protocol/**` or `src/midi/**`.
- Never invent SysEx addresses. Never commit secrets. Never print secret values in chat, logs, or Markdown.
- UI strings through `t()` / `useT()`. Code and docs in English.
- Hash routing stays, so the Hostinger static host needs no SPA rewrite.
- Verification: `npm run check:copy`, `npm run typecheck`, focused Vitest, `npm run check:secrets`. Hardware checks use Chrome on this PC with the plugged-in GR-55.
- Simulated pedal remains `npm run dev` only.

This spec spans UI, MIDI session, auth, and Hostinger. The tasks below stay in one sequence so each task still leaves a working app. Do not start Hostinger deploy before local auth and AI tests pass.

## File map

| Path | Responsibility |
| --- | --- |
| `src/devices/gr55/routes.ts` | `conectar` / `show` / `som` / `instrumento` |
| `src/app/App.tsx` | Hash routes, login gate, setup redirects |
| `src/auth/sessionClient.ts` | Browser login, logout, session probe |
| `src/experience/LoginScreen.tsx` | Password form, no device imports |
| `src/devices/gr55/fieldCatalog.ts` | Stable `fieldId` → map field, area, room |
| `src/devices/gr55/systemPages.ts` | Instrumento groups from `systemMap.ts` |
| `src/devices/gr55/patchSnapshot.ts` | Decode a patch image into labeled values |
| `src/experience/GroupStack.tsx` | Collapsed groups + `FieldControl` |
| `src/experience/ConversationPanel.tsx` | Chat, compare, proposal card |
| `src/experience/SomScreen.tsx` | Som room, no device imports of protocol |
| `src/experience/InstrumentScreen.tsx` | Instrumento room |
| `src/ai/types.ts` | `AiReply`, request body |
| `src/ai/validateProposal.ts` | Room and catalog checks |
| `src/ai/client.ts` | `POST /api/ai/chat` |
| `server/index.ts` | Static files + `/api/*` |
| `server/auth.ts` | Password hash, cookie session |
| `server/openrouter.ts` | OpenRouter call, JSON reply parse |
| `server/*.test.ts` | Auth rejection, proposal parse, no key leak |
| `docs/current/show-setup.md` | New product IA SoT |

`src/experience/SetupScreen.tsx` stays in the tree unused by the default path until a later cleanup. `AdvancedPatchEditor.tsx` stays unused by the default path.

---

### Task 1: Routes for Som and Instrumento

**Files:**
- Modify: `src/devices/gr55/routes.ts`
- Modify: `src/app/App.tsx`
- Modify: `src/devices/gr55/Gr55Screen.tsx`
- Modify: `src/devices/gr55/routes.test.ts`
- Test: `src/devices/gr55/routes.test.ts`

**Interfaces:**
- Consumes: existing `connectRoute`, `showRoute`
- Produces: `somRoute = 'som'`, `instrumentoRoute = 'instrumento'`. `#/setup` redirects to `#/som`.

- [ ] **Step 1: Write the failing test**

Replace `src/devices/gr55/routes.test.ts` with:

```ts
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { connectRoute, instrumentoRoute, showRoute, somRoute } from './routes';

describe('GR-55 routes', () => {
  test('the live rooms are connect, show, som, and instrumento', () => {
    expect(connectRoute).toBe('conectar');
    expect(showRoute).toBe('show');
    expect(somRoute).toBe('som');
    expect(instrumentoRoute).toBe('instrumento');
  });

  test('connected rooms share one Gr55Screen layout', () => {
    const source = readFileSync(new URL('../../app/App.tsx', import.meta.url), 'utf8');
    expect(source).toMatch(/<Route element=\{<Gr55Screen \/>\}>/);
    expect(source).toMatch(/path="\/som"/);
    expect(source).toMatch(/path="\/instrumento"/);
    expect(source).toMatch(/path="\/setup".*Navigate to="\/som"/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/devices/gr55/routes.test.ts`  
Expected: FAIL, `somRoute` is not exported.

- [ ] **Step 3: Write minimal implementation**

`src/devices/gr55/routes.ts`:

```ts
export const connectRoute = 'conectar';
export const showRoute = 'show';
export const somRoute = 'som';
export const instrumentoRoute = 'instrumento';
export const setupRoute = 'setup';
```

In `src/app/App.tsx`, keep the shared `Gr55Screen` layout and add:

```tsx
<Route path="/som" />
<Route path="/instrumento" />
<Route path="/setup" element={<Navigate to="/som" replace />} />
```

In `src/devices/gr55/Gr55Screen.tsx`, treat `/som` and `/instrumento` like the current `/setup` connected path.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/devices/gr55/routes.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/devices/gr55/routes.ts src/devices/gr55/routes.test.ts src/app/App.tsx src/devices/gr55/Gr55Screen.tsx
git commit -m "Route Som and Instrumento and send Setup to Som."
```

---

### Task 2: Field catalog and room scope

**Files:**
- Create: `src/devices/gr55/fieldCatalog.ts`
- Create: `src/devices/gr55/fieldCatalog.test.ts`
- Create: `src/ai/types.ts`
- Create: `src/ai/validateProposal.ts`
- Create: `src/ai/validateProposal.test.ts`

**Interfaces:**
- Consumes: `buildPages`, `TEMPORARY_PATCH`, `SYSTEM`, `gkSet`, `SYSTEM_ADDRESS`, `SYSTEM_SPAN`
- Produces:

```ts
export type RoomScope = 'patch' | 'system';
export interface CatalogField {
  fieldId: string;
  area: RoomScope;
  field: FieldReference<FieldType<unknown>>;
}
export function patchCatalog(mode: GkMode): CatalogField[];
export function systemCatalog(): CatalogField[];
export function fieldById(fieldId: string, mode: GkMode): CatalogField | undefined;
export function validateProposal(
  room: RoomScope,
  reply: AiReply,
  mode: GkMode,
): { ok: true; reply: AiReply } | { ok: false; code: 'unknown-field' | 'wrong-room' };
```

`fieldId` format: `patch.<pageId>.<sectionSlug>.<key>` and `system.<block>.<key>` / `system.gkSetN.<key>`.

- [ ] **Step 1: Write the failing tests**

`src/devices/gr55/fieldCatalog.test.ts`:

```ts
import { describe, expect, test } from 'vitest';
import { fieldById, patchCatalog, systemCatalog } from './fieldCatalog';

describe('field catalog', () => {
  test('delay level is a patch field', () => {
    const entry = fieldById('patch.delay.delay.delayEffectLevel', 'GUITAR');
    expect(entry?.area).toBe('patch');
  });

  test('GK set select is a system field', () => {
    const entry = fieldById('system.common.gkSetSelect', 'GUITAR');
    expect(entry?.area).toBe('system');
  });

  test('catalogs are non-empty and ids are unique', () => {
    const ids = [...patchCatalog('GUITAR'), ...systemCatalog()].map((item) => item.fieldId);
    expect(ids.length).toBeGreaterThan(20);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
```

`src/ai/validateProposal.test.ts`:

```ts
import { describe, expect, test } from 'vitest';
import { validateProposal } from './validateProposal';

describe('validateProposal', () => {
  test('Som accepts a delay change', () => {
    const result = validateProposal(
      'patch',
      {
        kind: 'proposal',
        text: 'Raise delay',
        changes: [{ fieldId: 'patch.delay.delay.delayEffectLevel', value: 40 }],
      },
      'GUITAR',
    );
    expect(result.ok).toBe(true);
  });

  test('Som refuses a system field', () => {
    const result = validateProposal(
      'patch',
      {
        kind: 'proposal',
        text: 'Change GK set',
        changes: [{ fieldId: 'system.common.gkSetSelect', value: 1 }],
      },
      'GUITAR',
    );
    expect(result).toEqual({ ok: false, code: 'wrong-room' });
  });

  test('unknown field is refused', () => {
    const result = validateProposal(
      'patch',
      {
        kind: 'proposal',
        text: 'Nope',
        changes: [{ fieldId: 'patch.delay.delay.notAField', value: 1 }],
      },
      'GUITAR',
    );
    expect(result).toEqual({ ok: false, code: 'unknown-field' });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/devices/gr55/fieldCatalog.test.ts src/ai/validateProposal.test.ts`  
Expected: FAIL, modules not found.

- [ ] **Step 3: Write minimal implementation**

Build the catalog by walking `buildPages(mode)` for patch ids and `SYSTEM.common`, `SYSTEM.pedals`, and `gkSet(1..10)` for system ids. Skip reserved fields the same way `pages.ts` does.

`validateProposal` returns text replies unchanged. For proposals, look up every `fieldId`. Missing → `unknown-field`. `area !== room` → `wrong-room`. `saveSlot` is allowed only when `room === 'patch'` and `saveSlot` is an integer `0..296`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/devices/gr55/fieldCatalog.test.ts src/ai/validateProposal.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/devices/gr55/fieldCatalog.ts src/devices/gr55/fieldCatalog.test.ts src/ai/types.ts src/ai/validateProposal.ts src/ai/validateProposal.test.ts
git commit -m "Add a field catalog and refuse AI writes outside the open room."
```

---

### Task 3: Read a USER slot without loading it

**Files:**
- Modify: `src/devices/gr55/intentions/session.ts`
- Create: `src/devices/gr55/patchSnapshot.ts`
- Create: `src/devices/gr55/patchSnapshot.test.ts`
- Modify: `src/devices/gr55/intentions/showMix.test.ts` or create `src/devices/gr55/intentions/compareRead.test.ts`

**Interfaces:**
- Consumes: `editor.readUserPatch(slot)`, `temporaryPatchFields()`, existing fake GR-55
- Produces:

```ts
export interface PatchSnapshot {
  slot: number | null;
  name: string;
  fields: Array<{ fieldId: string; value: string | number | boolean }>;
}
export function snapshotFromPatchImage(
  image: Uint8Array,
  slot: number | null,
  mode: GkMode,
): PatchSnapshot;

// on Gr55IntentionSession:
readUserPatchSnapshot(slot: number): Promise<PatchSnapshot>;
applyCatalogChanges(
  room: RoomScope,
  changes: Array<{ fieldId: string; value: string | number | boolean }>,
): Promise<OperationResult>;
```

`readUserPatchSnapshot` uses `queue.run('read', ...)` and `editor.readUserPatch`. It must not call `loadUserSlotIntoWorkingCopy` or `selectSlot`.

- [ ] **Step 1: Write the failing test**

`src/devices/gr55/intentions/compareRead.test.ts` (reuse the fake pedal setup from `showMix.test.ts`):

```ts
import { describe, expect, test } from 'vitest';
// import the same connect helper used by showMix.test.ts

test('reading a USER snapshot does not change the sounding slot', async () => {
  const { session, editor } = await connectFake();
  const before = editor.patchSource;
  const snap = await session.readUserPatchSnapshot(0);
  expect(snap.slot).toBe(0);
  expect(editor.patchSource).toEqual(before);
});
```

Use the same fake-pedal connect sequence as `src/devices/gr55/intentions/showMix.test.ts`: construct the fake, open the editor, `readPatch()`, `readPatchLocation()`, then `createGr55Session`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/devices/gr55/intentions/compareRead.test.ts`  
Expected: FAIL, `readUserPatchSnapshot` is not a function.

- [ ] **Step 3: Write minimal implementation**

`snapshotFromPatchImage` walks `temporaryPatchFields()`, maps each field address back to a catalog `fieldId`, and decodes with the field type. Unknown raw bytes become the hex string already used by the editor.

`applyCatalogChanges` looks up each id, checks `area === room`, then calls the existing private `applyChanges` path with `{ area, field, value }`. Out-of-room ids return `{ ok: false, code: 'failed' }` and write nothing.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/devices/gr55/intentions/compareRead.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/devices/gr55/patchSnapshot.ts src/devices/gr55/patchSnapshot.test.ts src/devices/gr55/intentions/session.ts src/devices/gr55/intentions/compareRead.test.ts
git commit -m "Read a USER patch snapshot without changing the sounding slot."
```

---

### Task 4: System pages for Instrumento

**Files:**
- Create: `src/devices/gr55/systemPages.ts`
- Create: `src/devices/gr55/systemPages.test.ts`

**Interfaces:**
- Consumes: `SYSTEM`, `gkSet`, `GK_SET_COUNT`
- Produces: `buildSystemPages(t: Translate): Page[]` with ids `common`, `pedals`, `gk-1` … `gk-10`. Each section lists every mapped key of that struct.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, test } from 'vitest';
import { t } from '../../copy';
import { buildSystemPages } from './systemPages';

test('Instrumento pages cover common, pedals, and ten GK sets', () => {
  const pages = buildSystemPages(t);
  expect(pages.map((page) => page.id)).toEqual([
    'common',
    'pedals',
    'gk-1',
    'gk-2',
    'gk-3',
    'gk-4',
    'gk-5',
    'gk-6',
    'gk-7',
    'gk-8',
    'gk-9',
    'gk-10',
  ]);
  expect(pages[0]?.sections[0]?.keys).toContain('gkSetSelect');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/devices/gr55/systemPages.test.ts`  
Expected: FAIL, module not found.

- [ ] **Step 3: Write minimal implementation**

Reuse the `Page` / `Section` types from `pages.ts`. Build sections from the live `SYSTEM` and `gkSet` objects. Do not add unmapped fields (LCD contrast, auto power off).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/devices/gr55/systemPages.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/devices/gr55/systemPages.ts src/devices/gr55/systemPages.test.ts
git commit -m "Group mapped system fields for the Instrumento room."
```

---

### Task 5: Collapsed group stack

**Files:**
- Create: `src/experience/GroupStack.tsx`
- Modify: `src/app/styles.css`
- Modify: `src/devices/gr55/verifiedFieldHost.ts` only if a system confirm wrapper is required

**Interfaces:**
- Consumes: `Page[]`, `FieldHost`, `locked: boolean`
- Produces:

```tsx
export function GroupStack(props: {
  pages: readonly Page[];
  host: FieldHost;
  locked: boolean;
  confirmSystemWrite?: (fieldLabel: string) => boolean;
}): JSX.Element;
```

Groups render as `<details>` and start closed. Opening a group shows every section key, including non-essential keys. Type-gated keys still follow `visibleKeys` from the advanced editor: export `visibleKeys` from `AdvancedPatchEditor.tsx` or move it to `src/devices/gr55/visibleKeys.ts` and use it in both places.

System writes: if `confirmSystemWrite` returns false, do not call `host.write`.

- [ ] **Step 1: Write the failing source test**

Create `src/experience/GroupStack.test.ts`:

```ts
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

test('groups start collapsed', () => {
  const source = readFileSync(new URL('./GroupStack.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/<details/);
  expect(source).not.toMatch(/<details[^>]*\sopen/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/experience/GroupStack.test.ts`  
Expected: FAIL, file missing.

- [ ] **Step 3: Write minimal implementation**

Implement `GroupStack` with one `<details>` per page, page title as `<summary>`, and `FieldControl` for each visible key. Add CSS: `.room-layout` two columns, conversation `minmax(16rem, 22rem)`, groups stacked. Follow `docs/current/ui-guidelines.md`. No new accent color.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/experience/GroupStack.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/experience/GroupStack.tsx src/experience/GroupStack.test.ts src/app/styles.css src/devices/gr55/visibleKeys.ts src/devices/gr55/AdvancedPatchEditor.tsx
git commit -m "Show patch and system groups collapsed until opened."
```

---

### Task 6: Som and Instrumento rooms, Palco nav

**Files:**
- Create: `src/experience/SomScreen.tsx`
- Create: `src/experience/InstrumentScreen.tsx`
- Modify: `src/devices/gr55/Gr55ShowWorkspace.tsx`
- Modify: `src/devices/gr55/AppShell.tsx`
- Modify: `src/experience/ShowScreen.tsx` (`onOpenSetup` → Som)
- Modify: `src/copy/en.ts`, `src/copy/pt-BR.ts`

**Interfaces:**
- Consumes: `GroupStack`, `buildPages`, `buildSystemPages`, `verifiedFieldHost`, existing mix/save/catalog props
- Produces: Som shows catalog, new sound, mix, save, collapsed patch groups. Instrumento shows collapsed system groups. Nav labels: Palco, Som, Instrumento.

- [ ] **Step 1: Write the failing tests**

`src/devices/gr55/rooms.test.ts`:

```ts
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

test('the shell links Palco, Som, and Instrumento', () => {
  const source = readFileSync(new URL('./AppShell.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/somRoute/);
  expect(source).toMatch(/instrumentoRoute/);
  expect(source).not.toMatch(/setupRoute/);
});

test('Som does not mount recipes', () => {
  const source = readFileSync(new URL('../../experience/SomScreen.tsx', import.meta.url), 'utf8');
  expect(source).not.toMatch(/nylon-harmonica-exp/);
});
```

Add copy keys: `show.nav` stays Palco / Show; add `som.nav`, `instrumento.nav`, `som.open`. Empty Palco points to Som.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/devices/gr55/rooms.test.ts src/copy`  
Expected: FAIL

- [ ] **Step 3: Write minimal implementation**

`SomScreen` reuses the catalog/new-sound/mix/save blocks from `SetupScreen`, drops recipes, and mounts `GroupStack` with `buildPages`. `InstrumentScreen` mounts `GroupStack` with `buildSystemPages` and `confirmSystemWrite` using `window.confirm` with `t('instrumento.systemConfirm', fieldLabel)`. Guitar/Bass uses `t('setup.bassWarn')` plus the same confirm.

`Gr55ShowWorkspace` switches on pathname: show → `ShowScreen`, som → `SomScreen`, instrumento → `InstrumentScreen`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/devices/gr55/rooms.test.ts src/copy src/devices/gr55/routes.test.ts`  
Expected: PASS

- [ ] **Step 5: Manual simulated check**

Run: `npm run dev`  
Chrome `http://localhost:5173`: simulated pedal → Palco → Som. Open Delay, change a value if the fake accepts it. Open Instrumento. Palco still has no parameter groups.

- [ ] **Step 6: Commit**

```bash
git add src/experience/SomScreen.tsx src/experience/InstrumentScreen.tsx src/devices/gr55/Gr55ShowWorkspace.tsx src/devices/gr55/AppShell.tsx src/experience/ShowScreen.tsx src/copy/en.ts src/copy/pt-BR.ts src/devices/gr55/rooms.test.ts
git commit -m "Replace Setup with Som and Instrumento rooms."
```

---

### Task 7: Portuguese pedal names and shorter copy

**Files:**
- Modify: `src/copy/en.ts`
- Modify: `src/copy/pt-BR.ts`
- Modify: `src/copy/copy.test.ts`
- Modify: `docs/current/show-setup.md` Language section in the docs task; this task only changes dictionaries

**Interfaces:**
- Consumes: existing `Copy` schema
- Produces: pt-BR translations for page titles and field labels that today stay English (`PCM 1` → `PCM 1` may stay if it is the printed token; user-facing group titles become Portuguese: `Modelagem`, `Captador normal`, `Atraso`, `Reverberação`, `Pedal inteiro`). English keeps printed names.

Add a copy test:

```ts
it('pt-BR translates the delay page title', async () => {
  const { ptBR } = await import('./pt-BR');
  expect(ptBR.gr55.pages.delay).toBe('Atraso');
});
```

English `en.gr55.pages.delay` stays `'Delay'`.

Rewrite long hints into short sentences. Footer in both languages must say conversation text goes to the Rigbench server and OpenRouter; pedal edits stay on this computer and the pedal.

- [ ] **Step 1: Write the failing copy test**
- [ ] **Step 2: Run `npm run check:copy` — Expected: FAIL**
- [ ] **Step 3: Update both dictionaries, key for key**
- [ ] **Step 4: Run `npm run check:copy` — Expected: PASS**
- [ ] **Step 5: Commit**

```bash
git add src/copy/en.ts src/copy/pt-BR.ts src/copy/copy.test.ts
git commit -m "Shorten room copy and translate pedal names in Portuguese."
```

---

### Task 8: Owner sign-in server and login screen

**Files:**
- Create: `server/auth.ts`
- Create: `server/auth.test.ts`
- Create: `server/index.ts`
- Create: `src/auth/sessionClient.ts`
- Create: `src/experience/LoginScreen.tsx`
- Modify: `src/app/App.tsx`
- Modify: `src/session/storageAudit.ts` (cookie is not localStorage; leave the allow-list as `rigbench.locale`)
- Modify: `package.json` scripts: `"dev:api": "node --experimental-strip-types server/index.ts"`
- Modify: `vite.config.ts` — proxy `/api` to `http://127.0.0.1:8787`; add `server/**/*.test.ts` to Vitest `include`
- Modify: `src/copy/en.ts`, `src/copy/pt-BR.ts`
- Modify: `src/secretsGuard.test.ts` — also forbid `sk-or-v1-` OpenRouter keys

**Interfaces:**
- Consumes: env `RIGBENCH_PASSWORD_HASH`, `RIGBENCH_SESSION_SECRET`
- Produces:

```ts
// server/auth.ts
export function hashPassword(password: string, salt: Buffer): string; // scrypt$16384$8$1$saltHex$hashHex
export function verifyPassword(password: string, stored: string): boolean;
export function createSessionCookie(secret: string, now: number): string;
export function readSessionCookie(secret: string, cookieHeader: string | undefined, now: number): boolean;

// POST /api/login { password } → 204 + Set-Cookie, or 401
// POST /api/logout → 204 + clear cookie
// GET /api/session → 204 or 401
```

Password hash format: `scrypt$N$r$p$saltHex$hashHex` with `N=16384`, `r=8`, `p=1`. Login failures always return 401 with the same body.

Local protected files, created at execution time, never committed:

- `C:\Users\ferre\.codex\private\rigbench\owner-login.json`
- Server env file outside the repo

- [ ] **Step 1: Write the failing auth tests**

```ts
import { describe, expect, test } from 'vitest';
import { createSessionCookie, hashPassword, readSessionCookie, verifyPassword } from './auth';

test('a signed cookie round-trips and a tampered cookie fails', () => {
  const secret = 'test-secret-not-for-production';
  const cookie = createSessionCookie(secret, 1_000);
  expect(readSessionCookie(secret, `rigbench_session=${cookie}`, 1_000)).toBe(true);
  expect(readSessionCookie(secret, `rigbench_session=${cookie}x`, 1_000)).toBe(false);
});

test('password verify accepts the original and rejects another', () => {
  const stored = hashPassword('correct-horse', Buffer.alloc(16, 7));
  expect(verifyPassword('correct-horse', stored)).toBe(true);
  expect(verifyPassword('wrong', stored)).toBe(false);
});
```

`hashPassword` returns the stored string `scrypt$16384$8$1$<saltHex>$<hashHex>`.

- [ ] **Step 2: Run `npx vitest run server/auth.test.ts` — Expected: FAIL**
- [ ] **Step 3: Implement auth + `/api/login|logout|session`. LoginScreen shows when `GET /api/session` is 401. App routes stay hidden until session is 204.**
- [ ] **Step 4: Run auth tests and `npm run check:secrets` — Expected: PASS**
- [ ] **Step 5: Commit**

```bash
git add server/auth.ts server/auth.test.ts server/index.ts src/auth/sessionClient.ts src/experience/LoginScreen.tsx src/app/App.tsx package.json vite.config.ts src/copy/en.ts src/copy/pt-BR.ts src/secretsGuard.test.ts
git commit -m "Require owner sign-in before Connect and the AI API."
```

---

### Task 9: OpenRouter proxy

**Files:**
- Create: `server/openrouter.ts`
- Create: `server/openrouter.test.ts`
- Modify: `server/index.ts`

**Interfaces:**
- Consumes: `OPENROUTER_API_KEY` or file `RIGBENCH_OPENROUTER_KEY_FILE`, `OPENROUTER_MODEL`
- Produces:

```ts
export async function completeChat(input: {
  apiKey: string;
  model: string;
  system: string;
  user: string;
  fetchImpl?: typeof fetch;
}): Promise<string>;

export function parseAiReply(raw: string): AiReply;
```

`POST /api/ai/chat` requires a valid session. Body:

```ts
{
  room: 'patch' | 'system';
  locale: 'en' | 'pt-BR';
  text: string;
  snapshot: unknown;
}
```

The system prompt tells the model: reply in `locale`; return JSON only; use only `fieldId` values present in `snapshot`; never invent addresses; Som is patch; Instrumento is system; questions and comparisons are `kind: "text"`.

The handler returns `parseAiReply`. It never echoes the API key. Logs must not include the key or the password.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, test } from 'vitest';
import { parseAiReply } from './openrouter';

test('parses a text reply', () => {
  expect(parseAiReply('{"kind":"text","text":"Delay is 20"}')).toEqual({
    kind: 'text',
    text: 'Delay is 20',
  });
});

test('parses a proposal', () => {
  expect(
    parseAiReply(
      '{"kind":"proposal","text":"Raise delay","changes":[{"fieldId":"patch.delay.delay.delayEffectLevel","value":40}]}',
    ),
  ).toMatchObject({ kind: 'proposal' });
});
```

Add a fetch fake test: `completeChat` sends `Authorization: Bearer …` to `https://openrouter.ai/api/v1/chat/completions` and returns `choices[0].message.content`.

- [ ] **Step 2: Run `npx vitest run server/openrouter.test.ts` — Expected: FAIL**
- [ ] **Step 3: Implement proxy. Unauthenticated `POST /api/ai/chat` returns 401.**
- [ ] **Step 4: Run server tests — Expected: PASS**
- [ ] **Step 5: Commit**

```bash
git add server/openrouter.ts server/openrouter.test.ts server/index.ts
git commit -m "Proxy signed-in AI chat to OpenRouter without exposing the key."
```

---

### Task 10: Conversation panel and Confirm card

**Files:**
- Create: `src/ai/client.ts`
- Create: `src/experience/ConversationPanel.tsx`
- Create: `src/experience/ConversationPanel.test.ts`
- Modify: `src/experience/SomScreen.tsx`
- Modify: `src/experience/InstrumentScreen.tsx`
- Modify: `src/copy/en.ts`, `src/copy/pt-BR.ts`

**Interfaces:**
- Consumes: `validateProposal`, `session.applyCatalogChanges`, `session.save`, `session.readUserPatchSnapshot`, current confirmed snapshot
- Produces: right-hand conversation. Text replies render as text. Proposals render the change list, Confirm, Cancel. Confirm calls `applyCatalogChanges` then optional `save`. Cancel clears the card.

Compare flow: if the owner text matches a compare request, or the model asks for slot snapshots, the panel reads those USER slots first, then sends them in `snapshot.slots`.

- [ ] **Step 1: Write the failing source test**

```ts
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('proposal card confirms inside the conversation', () => {
  const source = readFileSync(new URL('./ConversationPanel.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/confirm/);
  expect(source).toMatch(/cancel/);
  expect(source).toMatch(/applyCatalogChanges/);
});
```

- [ ] **Step 2: Run test — Expected: FAIL**
- [ ] **Step 3: Implement panel. Palco does not import it. If `/api/ai/chat` fails, show `t('ai.unavailable')` and leave MIDI controls enabled.**
- [ ] **Step 4: Run `npx vitest run src/experience/ConversationPanel.test.ts src/ai/validateProposal.test.ts` — Expected: PASS**
- [ ] **Step 5: Manual simulated check**

`npm run dev` and `npm run dev:api` with a local key file. Sign in, simulated pedal, Som: ask “how are we”; expect text, no write. Ask for a delay change; Confirm; readback.

- [ ] **Step 6: Commit**

```bash
git add src/ai/client.ts src/experience/ConversationPanel.tsx src/experience/ConversationPanel.test.ts src/experience/SomScreen.tsx src/experience/InstrumentScreen.tsx src/copy/en.ts src/copy/pt-BR.ts
git commit -m "Add the Som and Instrumento conversation with a confirm card."
```

---

### Task 11: Secret generation and vault registry

**Files:**
- Modify: `C:\Users\ferre\OneDrive\Documents\Obsidian\personal\personal\Hostinger\Credenciais.md` (references only)
- Create: `C:\Users\ferre\OneDrive\Documents\Obsidian\personal\personal\Hostinger\Rigbench.md` (no secret values)
- Create protected local files outside the repo and outside OneDrive plaintext

**Interfaces:**
- Consumes: owner approval already given in the planning chat to generate tokens
- Produces: OpenRouter key, owner password, session secret. Registry rows only.

Do this task only at execution time, in the owner’s Chrome session.

- [ ] **Step 1: Create the private directory with ACL for the current user**

```bash
mkdir -p "/c/Users/ferre/.codex/private/rigbench"
```

- [ ] **Step 2: Generate owner password and session secret into protected files. Do not print them.**

```bash
node -e "const {randomBytes}=require('crypto'); const fs=require('fs'); const dir='C:/Users/ferre/.codex/private/rigbench'; fs.writeFileSync(dir+'/session-secret.txt', randomBytes(32).toString('hex'), {mode:0o600}); fs.writeFileSync(dir+'/owner-password.txt', randomBytes(18).toString('base64url'), {mode:0o600});"
```

Hash the password with the same `hashPassword` helper and store `RIGBENCH_PASSWORD_HASH` only on the server / local env file outside git.

- [ ] **Step 3: Open Chrome to `https://openrouter.ai/workspaces/default/keys`. Create a key named `Rigbench Hostinger`. Save the value once into `C:\Users\ferre\.codex\private\rigbench\openrouter-key.txt`. Do not paste it into chat, the repo, or the vault.**
- [ ] **Step 4: Update `Credenciais.md` and `Rigbench.md` with secret ids, paths, owner, rotation date. No values.**
- [ ] **Step 5: Run `npm run check:secrets` — Expected: PASS**
- [ ] **Step 6: Commit only repo files if the secrets guard or docs changed. Do not `git add` the private directory.**

---

### Task 12: Hostinger deploy

**Files:**
- Create: `server/README.md` (English, no secrets)
- Modify: `docs/current/connection-resume.md` if the public origin changes
- Hostinger: follow `gui-hostinger` — read live state, record `Operacoes.md`, do not dump env files

**Interfaces:**
- Consumes: Task 8–11 server, built `dist/`
- Produces: `https://rigbench.ferredemo.dev` serving the app and `/api/*`

- [ ] **Step 1: Confirm VPS identity with the Hostinger connector and SSH host-key check. Record the intended DNS name `rigbench.ferredemo.dev`.**
- [ ] **Step 2: Build locally: `npm run build`. Expected: `dist/` exists.**
- [ ] **Step 3: Install the Node server and static files on the VPS under a dedicated directory, non-root process, key file mode `0600`, HTTPS only.**
- [ ] **Step 4: Create DNS for `rigbench.ferredemo.dev` only after live DNS authority is confirmed. Do not disturb `decisions.ferredemo.dev`.**
- [ ] **Step 5: Verify `GET https://rigbench.ferredemo.dev/api/session` returns 401 without a cookie. Sign in from Chrome. Confirm Connect is reachable.**
- [ ] **Step 6: Update Hostinger `Estado.md` with URL, process, and remaining gaps. No secrets.**
- [ ] **Step 7: Commit repo deploy notes only.**

```bash
git add server/README.md docs/current/connection-resume.md
git commit -m "Document the Hostinger origin for the signed-in Rigbench app."
```

---

### Task 13: Hardware check on the plugged-in GR-55

**Files:**
- Modify: `docs/current/capability-matrix.md` only for rows actually measured
- Test: Chrome on this PC, GR-55 USB, local or Hostinger origin

**Interfaces:**
- Consumes: completed Tasks 1–12
- Produces: a written hardware note. Do not claim Android.

- [ ] **Step 1: Start the local stack if Hostinger is not ready: `npm run dev` and `npm run dev:api`.**
- [ ] **Step 2: Chrome, sign in, Connect to the real GR-55, land on Palco.**
- [ ] **Step 3: Som: open Delay, change effect level by hand, confirm the pedal readback matches.**
- [ ] **Step 4: Som: ask how the patch stands. Confirm no write.**
- [ ] **Step 5: Som: request a small delay change, Confirm, readback.**
- [ ] **Step 6: Som: compare the sounding patch with another named USER slot. Confirm the sounding slot did not change.**
- [ ] **Step 7: Instrumento: confirm a crafted Som proposal that names `system.common.gkSetSelect` is refused and nothing is written.**
- [ ] **Step 8: Palco: load a named sound, move both faders, mute Effects, guitar keeps sounding.**
- [ ] **Step 9: Record only the rows that passed. Leave SAVE power-cycle and Android USB open if not measured.**

---

### Task 14: Live docs and agent rules

**Files:**
- Modify: `docs/current/show-setup.md`
- Modify: `docs/current/README.md`
- Modify: `docs/current/glossary.md`
- Modify: `docs/current/recipes.md` (remove “No AI, ever”; point AI writes at show-setup)
- Modify: `docs/current/connection-resume.md`
- Modify: `README.md`
- Modify: `AGENTS.md`
- Modify: `.cursor/rules/rigbench-core.mdc`
- Modify: `.cursor/rules/copy-i18n.mdc`
- Modify: `docs/README.md`

**Interfaces:**
- Consumes: implemented rooms and Hostinger origin
- Produces: one SoT. Setup is superseded. GitHub Pages is not the product host.

- [ ] **Step 1: Rewrite `show-setup.md` for Palco / Som / Instrumento, sign-in, AI confirm, language (pt-BR translates pedal names).**
- [ ] **Step 2: Point superseded Setup claims at the new SoT. Do not leave two homes.**
- [ ] **Step 3: Update README product flow and drop “No AI” and GitHub Pages as the live host.**
- [ ] **Step 4: Run `npm run check:copy && npm run typecheck && npm run lint`**
- [ ] **Step 5: Commit**

```bash
git add docs/current README.md AGENTS.md .cursor/rules docs/README.md
git commit -m "Document Palco, Som, Instrumento, and the owner AI path."
```

---

## Spec coverage

| Spec section | Task |
| --- | --- |
| Sign-in, cookie, Hostinger URL | 8, 11, 12 |
| Palco unchanged, no AI | 6 |
| Som full patch groups, collapsed | 5, 6 |
| Instrumento full system groups | 4, 5, 6 |
| Field catalog, room refusal | 2 |
| Compare without loading | 3, 10 |
| Confirm card, verified writes | 3, 10 |
| OpenRouter proxy, key on server | 9, 11 |
| pt-BR pedal names | 7 |
| Hardware Chrome + GR-55 | 13 |
| Docs SoT | 14 |
| Recipes off the default path | 6 |

## Out of scope (do not do in this plan)

Collection import, iPad bridge, setlist, string meters, new recipes, Palco conversation, chat history storage, public signup, rewriting protocol/MIDI.
