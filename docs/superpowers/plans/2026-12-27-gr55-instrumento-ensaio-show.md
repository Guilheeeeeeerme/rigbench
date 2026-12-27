# GR-55 Instrumento, Ensaio, and Show Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rename the connected rooms to Show, Ensaio, and Instrumento; make Show a four-band performance surface with mix and no Save; make Ensaio the only place that prefixes, names, and saves a USER sound.

**Architecture:** Prefix helpers in `src/show/soundKind.ts` parse USER names. `#/show` stays Show. `#/ensaio` replaces Som. Show groups the catalog into Songs, Solos/complements, Clear modes, and Other, strips the prefix for display, and keeps the guitar/effects mix. Ensaio keeps the whole-patch editor and conversation, adds a type picker, and writes `M `/`S `/`C ` on Save, including an AI save after Confirm. Instrumento stays the system room.

**Tech Stack:** React 19, Vite, TypeScript, React Router hash routes, Vitest, existing verified MIDI queue.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-12-27-gr55-instrumento-ensaio-show-design.md`.
- Three rooms after connect: **Show**, **Ensaio**, **Instrumento**.
- After a successful connect, land on **Show**.
- **Instrumento** is every global / system setting.
- **Ensaio** is the whole temporary patch: PCM layers, modeling, normal pickup, amp, effects, assigns, and the rest of the mapped patch.
- **Show** navigates USER sounds that Ensaio saved. It also keeps the current-sound mix.
- Clear playing uses both paths: mix on the current sound, and USER clear modes prepared in Ensaio.
- Return from a clear mode, solo, or complement by tapping the song name again. The song sounds stay in the Songs band.
- Save lives only in Ensaio. Show does not write a USER slot.
- Owner AI lives in Ensaio and Instrumento. Show has no conversation. Confirm is required before a write.
- Show bands: Songs, Solos/complements, Clear modes, Other.
- Band membership comes from the USER name prefix: `M` song, `S` solo/complement, `C` clear mode. A named USER without one of those prefixes appears under Other.
- Prefix form on the pedal: letter, space, then the rest of the name. Example: `M Asian DADGAD`. The full name, including prefix, stays within 16 characters.
- Show displays the name without the leading `M `, `S `, or `C `. Ensaio shows the type separately and the name without the prefix in the name field.
- Unprefixed names already on the pedal stay playable under Other until Ensaio saves them with a type.
- The browser still stores only `rigbench.locale`. Band membership is not stored in the browser.
- One verified write at a time. The mirror updates from the readback. Save is explicit. Never factory banks.
- Palco / Som names leave the live UI. `#/som`, `#/setup`, and `#/preparar` redirect to Ensaio. `#/palco` redirects to Show. Other legacy hashes still redirect to Connect.
- Setlist order is out of scope. The pedal does not store a song order, and the app does not add browser storage for one.
- Production origin stays `https://rigbench.gflab.dev`.
- Do not rewrite `src/protocol/**` or `src/midi/**`.
- Never invent SysEx addresses. Never commit secrets.
- UI strings through `t()` / `useT()` in both dictionaries. App opens in pt-BR. Code and docs in English.
- Matching is exact on the first two characters: uppercase letter and space. `MAsian` without a space is Other.
- The name field accepts at most 14 characters. While editing, the temporary patch name may stay unprefixed. Save, including an AI save after Confirm, writes the prefixed USER name.
- Hardware rows stay in `docs/current/capability-matrix.md`. This plan does not claim a new hardware pass.

This spec is one IA change. Keep the tasks in one sequence so each task still leaves a working app.

## File map

| Path | Responsibility |
| --- | --- |
| `src/show/soundKind.ts` | Prefix parse, display name, band grouping, prefixed save name |
| `src/show/soundKind.test.ts` | Prefix and band tests |
| `src/devices/gr55/routes.ts` | `conectar` / `show` / `ensaio` / `instrumento` |
| `src/app/App.tsx` | Hash routes and redirects |
| `src/devices/gr55/Gr55Screen.tsx` | Connected-path allowlist |
| `src/devices/gr55/AppShell.tsx` | Nav labels Show \| Ensaio \| Instrumento |
| `src/devices/gr55/Gr55ShowWorkspace.tsx` | Room switch, Ensaio save with prefix |
| `src/experience/ShowScreen.tsx` | Four bands, no Save, display names |
| `src/experience/EnsaioScreen.tsx` | Whole patch, type picker, Save (replaces `SomScreen.tsx`) |
| `src/experience/ConversationPanel.tsx` | Optional `beforeSave` so AI save writes the prefix |
| `src/copy/en.ts`, `src/copy/pt-BR.ts` | Show / Ensaio / band strings |
| `src/app/styles.css` | Band headings |
| `docs/current/show-setup.md` | Live IA SoT |
| `AGENTS.md`, `README.md`, glossary, rules | Pointers and room names |

`src/experience/SomScreen.tsx` is renamed to `EnsaioScreen.tsx`. `SetupScreen.tsx` stays unused by the default path.

---

### Task 1: Prefix helpers and Show bands

**Files:**
- Create: `src/show/soundKind.ts`
- Create: `src/show/soundKind.test.ts`
- Test: `src/show/soundKind.test.ts`

**Interfaces:**
- Consumes: `UserSlotName` from `src/show/userCatalog.ts` (`{ slot: number; name: string }`)
- Produces:
  - `export type SoundKind = 'song' | 'solo' | 'clear'`
  - `export type ShowBand = SoundKind | 'other'`
  - `export function soundKindFromName(name: string): SoundKind | null`
  - `export function displaySoundName(name: string): string`
  - `export function prefixedUserName(kind: SoundKind, displayName: string): string`
  - `export function bandUserSlots(entries: readonly UserSlotName[]): Record<ShowBand, UserSlotName[]>`
  - `prefixedUserName` trims `displayName`, rejects empty, and returns a string of length ≤ 16

- [ ] **Step 1: Write the failing test**

Create `src/show/soundKind.test.ts`:

```ts
import { expect, test } from 'vitest';
import {
  bandUserSlots,
  displaySoundName,
  prefixedUserName,
  soundKindFromName,
} from './soundKind';

test('M S C plus a space select the band; MAsian stays Other', () => {
  expect(soundKindFromName('M Asian DADGAD')).toBe('song');
  expect(soundKindFromName('S Alto Sax')).toBe('solo');
  expect(soundKindFromName('C Violao')).toBe('clear');
  expect(soundKindFromName('MAsian')).toBeNull();
  expect(soundKindFromName('Asian DADGAD')).toBeNull();
});

test('Show display drops only a valid prefix', () => {
  expect(displaySoundName('M Asian DADGAD')).toBe('Asian DADGAD');
  expect(displaySoundName('Asian DADGAD')).toBe('Asian DADGAD');
  expect(displaySoundName('MAsian')).toBe('MAsian');
});

test('Save prefixes the display name and stays within 16 characters', () => {
  expect(prefixedUserName('song', 'Asian DADGAD')).toBe('M Asian DADGAD');
  expect(prefixedUserName('clear', 'Violao')).toBe('C Violao');
  expect(prefixedUserName('solo', '12345678901234')).toBe('S 12345678901234');
  expect(prefixedUserName('song', '123456789012345').length).toBe(16);
});

test('named slots land in Songs, Solos, Clear, or Other', () => {
  expect(
    bandUserSlots([
      { slot: 0, name: 'M Asian DADGAD' },
      { slot: 1, name: 'S Alto Sax' },
      { slot: 2, name: 'C Violao' },
      { slot: 3, name: 'StackOfSoloSynth' },
    ]),
  ).toEqual({
    song: [{ slot: 0, name: 'M Asian DADGAD' }],
    solo: [{ slot: 1, name: 'S Alto Sax' }],
    clear: [{ slot: 2, name: 'C Violao' }],
    other: [{ slot: 3, name: 'StackOfSoloSynth' }],
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/show/soundKind.test.ts`

Expected: FAIL with `Cannot find module './soundKind'` or equivalent.

- [ ] **Step 3: Write minimal implementation**

Create `src/show/soundKind.ts`:

```ts
import type { UserSlotName } from './userCatalog';

export type SoundKind = 'song' | 'solo' | 'clear';
export type ShowBand = SoundKind | 'other';

const PREFIX: Record<SoundKind, string> = {
  song: 'M ',
  solo: 'S ',
  clear: 'C ',
};

export function soundKindFromName(name: string): SoundKind | null {
  if (name.startsWith('M ')) return 'song';
  if (name.startsWith('S ')) return 'solo';
  if (name.startsWith('C ')) return 'clear';
  return null;
}

export function displaySoundName(name: string): string {
  return soundKindFromName(name) ? name.slice(2) : name;
}

export function prefixedUserName(kind: SoundKind, displayName: string): string {
  const trimmed = displayName.trim().slice(0, 14);
  return `${PREFIX[kind]}${trimmed}`.slice(0, 16);
}

export function bandUserSlots(
  entries: readonly UserSlotName[],
): Record<ShowBand, UserSlotName[]> {
  const bands: Record<ShowBand, UserSlotName[]> = {
    song: [],
    solo: [],
    clear: [],
    other: [],
  };
  for (const entry of entries) {
    const kind = soundKindFromName(entry.name);
    bands[kind ?? 'other'].push(entry);
  }
  return bands;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/show/soundKind.test.ts`

Expected: PASS, 4 tests.

- [ ] **Step 5: Commit**

```bash
git add src/show/soundKind.ts src/show/soundKind.test.ts
git commit -m "Band USER names by M, S, and C prefixes."
```

---

### Task 2: Routes for Ensaio

**Files:**
- Modify: `src/devices/gr55/routes.ts`
- Modify: `src/app/App.tsx`
- Modify: `src/devices/gr55/Gr55Screen.tsx`
- Modify: `src/devices/gr55/routes.test.ts`
- Modify: `src/devices/gr55/rooms.test.ts`
- Test: `src/devices/gr55/routes.test.ts`

**Interfaces:**
- Consumes: `showRoute = 'show'`, `instrumentoRoute = 'instrumento'`
- Produces: `ensaioRoute = 'ensaio'`. `#/som`, `#/setup`, and `#/preparar` redirect to `#/ensaio`. `#/palco` redirects to `#/show`. Connected allowlist includes `ensaio`. `somRoute` is removed.

Until Task 5 lands, `Gr55ShowWorkspace.tsx` may still import `somRoute`. In this task, change that import to `ensaioRoute` and treat `path === '/ensaio'` as the patch room so the existing `SomScreen` still mounts.

- [ ] **Step 1: Write the failing test**

Replace `src/devices/gr55/routes.test.ts` with:

```ts
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { connectRoute, ensaioRoute, instrumentoRoute, showRoute } from './routes';

test('the live rooms are connect, show, ensaio, and instrumento', () => {
  expect(connectRoute).toBe('conectar');
  expect(showRoute).toBe('show');
  expect(ensaioRoute).toBe('ensaio');
  expect(instrumentoRoute).toBe('instrumento');
});

test('connected rooms share one Gr55Screen layout', () => {
  const source = readFileSync(new URL('../../app/App.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/<Route element=\{<Gr55Screen \/>\}>/);
  expect(source).toMatch(/path="\/ensaio"/);
  expect(source).toMatch(/path="\/instrumento"/);
  expect(source).toMatch(/path="\/som".*Navigate to="\/ensaio"/);
  expect(source).toMatch(/path="\/setup".*Navigate to="\/ensaio"/);
  expect(source).toMatch(/path="\/preparar".*Navigate to="\/ensaio"/);
  expect(source).toMatch(/path="\/palco".*Navigate to="\/show"/);
});
```

Replace the first test in `src/devices/gr55/rooms.test.ts` with:

```ts
test('the shell links Show, Ensaio, and Instrumento', () => {
  const source = readFileSync(new URL('./AppShell.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/ensaioRoute/);
  expect(source).toMatch(/instrumentoRoute/);
  expect(source).not.toMatch(/setupRoute/);
  expect(source).not.toMatch(/somRoute/);
});
```

Keep the recipes test, and point it at `EnsaioScreen.tsx` only after Task 5. In this task leave the SomScreen recipes assertion unchanged.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/devices/gr55/routes.test.ts src/devices/gr55/rooms.test.ts`

Expected: FAIL because `ensaioRoute` is not exported.

- [ ] **Step 3: Write minimal implementation**

`src/devices/gr55/routes.ts`:

```ts
export const connectRoute = 'conectar';
export const showRoute = 'show';
export const ensaioRoute = 'ensaio';
export const instrumentoRoute = 'instrumento';
export const setupRoute = 'setup';
```

In `src/app/App.tsx`, replace the connected routes and redirects with:

```tsx
<Route element={<Gr55Screen />}>
  <Route path="/show" />
  <Route path="/ensaio" />
  <Route path="/instrumento" />
</Route>
<Route path="/som" element={<Navigate to="/ensaio" replace />} />
<Route path="/setup" element={<Navigate to="/ensaio" replace />} />
<Route path="/preparar" element={<Navigate to="/ensaio" replace />} />
<Route path="/palco" element={<Navigate to="/show" replace />} />
```

In `src/devices/gr55/Gr55Screen.tsx`, import `ensaioRoute` instead of `somRoute`. Allow `ensaioRoute` in the connected path check. Keep the post-connect redirect to `showRoute`.

In `src/devices/gr55/AppShell.tsx`, import `ensaioRoute` and link `to={`/${ensaioRoute}`}`. Leave the visible label as the existing copy key until Task 3; after Task 3 the key is `ensaio.nav`.

In `src/devices/gr55/Gr55ShowWorkspace.tsx`, import `ensaioRoute` and set `room` from `path === `/${ensaioRoute}``. Keep mounting `SomScreen` until Task 5.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/devices/gr55/routes.test.ts src/devices/gr55/rooms.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/devices/gr55/routes.ts src/app/App.tsx src/devices/gr55/Gr55Screen.tsx src/devices/gr55/AppShell.tsx src/devices/gr55/Gr55ShowWorkspace.tsx src/devices/gr55/routes.test.ts src/devices/gr55/rooms.test.ts
git commit -m "Route Ensaio and redirect Som, Setup, and Palco hashes."
```

---

### Task 3: Copy for Show bands and Ensaio

**Files:**
- Modify: `src/copy/en.ts`
- Modify: `src/copy/pt-BR.ts`
- Test: `src/copy/copy.test.ts` via `npm run check:copy`

**Interfaces:**
- Consumes: existing `Copy = typeof en`
- Produces keys:
  - `show.nav` = `'Show'` / `'Show'`
  - `show.empty` points at Ensaio
  - `show.openEnsaio`
  - `show.songs`, `show.solos`, `show.clear`, `show.other`
  - `ensaio.nav`, `ensaio.open`
  - `ensaio.kind`, `ensaio.kindSong`, `ensaio.kindSolo`, `ensaio.kindClear`
  - `ensaio.needKind`
  - Remove `som.nav` and `som.open` after screens stop using them (Task 4 and Task 5). In this task add the new keys and keep `som.*` until those tasks land.

- [ ] **Step 1: Write the failing test**

Add to `src/copy/copy.test.ts`:

```ts
it('names the three connected rooms', async () => {
  const { en } = await import('./en');
  const { ptBR } = await import('./pt-BR');
  expect(en.show.nav).toBe('Show');
  expect(ptBR.show.nav).toBe('Show');
  expect(en.ensaio.nav).toBe('Ensaio');
  expect(ptBR.ensaio.nav).toBe('Ensaio');
  expect(en.instrumento.nav).toBe('Instrumento');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/copy/copy.test.ts`

Expected: FAIL because `ensaio` is missing.

- [ ] **Step 3: Write minimal implementation**

In both dictionaries, set:

`en.ts`:

```ts
show: {
  nav: 'Show',
  guitar: 'Guitar',
  effects: 'Effects',
  empty: 'No named USER sounds yet. Prepare one in Ensaio.',
  goSetup: 'Open Setup',
  openEnsaio: 'Open Ensaio',
  songs: 'Songs',
  solos: 'Solos and complements',
  clear: 'Clear modes',
  other: 'Other',
  scanFailed: 'Could not read the named USER sounds from the pedal.',
  retryScan: 'Try again',
  noEffectsMix: 'This sound has no effects mix to scale.',
  guitarOn: 'Guitar on',
  effectsOn: 'Effects on',
},
ensaio: {
  nav: 'Ensaio',
  open: 'Open Ensaio',
  kind: 'Type',
  kindSong: 'Song',
  kindSolo: 'Solo or complement',
  kindClear: 'Clear mode',
  needKind: 'Choose Song, Solo, or Clear before saving.',
},
```

`pt-BR.ts`:

```ts
show: {
  nav: 'Show',
  guitar: 'Guitarra',
  effects: 'Efeitos',
  empty: 'Ainda não há sons USER com nome. Prepare um em Ensaio.',
  goSetup: 'Abrir Preparar',
  openEnsaio: 'Abrir Ensaio',
  songs: 'Músicas',
  solos: 'Solos e complementos',
  clear: 'Modos claros',
  other: 'Outros',
  scanFailed: 'Não foi possível ler os sons USER com nome no pedal.',
  retryScan: 'Tentar de novo',
  noEffectsMix: 'Este som não tem mix de efeitos para ajustar.',
  guitarOn: 'Guitarra ligada',
  effectsOn: 'Efeitos ligados',
},
ensaio: {
  nav: 'Ensaio',
  open: 'Abrir Ensaio',
  kind: 'Tipo',
  kindSong: 'Música',
  kindSolo: 'Solo ou complemento',
  kindClear: 'Modo claro',
  needKind: 'Escolha Música, Solo ou Claro antes de gravar.',
},
```

Keep `som` until Task 5 deletes the last `t('som.*')` call. In `src/devices/gr55/AppShell.tsx`, change the middle nav label from `t('som.nav')` to `t('ensaio.nav')`. Change `t('show.nav')` stays, because that key now reads Show.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run check:copy`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/copy/en.ts src/copy/pt-BR.ts src/copy/copy.test.ts src/devices/gr55/AppShell.tsx
git commit -m "Add Show band and Ensaio copy."
```

---

### Task 4: Show bands and no Save

**Files:**
- Modify: `src/experience/ShowScreen.tsx`
- Modify: `src/devices/gr55/Gr55ShowWorkspace.tsx`
- Modify: `src/app/styles.css`
- Modify: `src/experience/ConversationPanel.test.ts`
- Create: `src/experience/ShowScreen.test.ts`
- Test: `src/experience/ShowScreen.test.ts`, `src/experience/ConversationPanel.test.ts`

**Interfaces:**
- Consumes: `bandUserSlots`, `displaySoundName` from Task 1; `show.openEnsaio` and band keys from Task 3
- Produces: `ShowScreen` props without `onSave`. `onOpenSetup` is renamed `onOpenEnsaio`. Empty catalog calls `onOpenEnsaio`. Catalog buttons show `displaySoundName(entry.name)`. Tapping a name, including the current song, calls `onSelectSlot(entry.slot)`.

- [ ] **Step 1: Write the failing test**

Create `src/experience/ShowScreen.test.ts`:

```ts
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('Show has four bands and no Save or conversation', () => {
  const source = readFileSync(new URL('./ShowScreen.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/bandUserSlots/);
  expect(source).toMatch(/displaySoundName/);
  expect(source).toMatch(/show\.songs/);
  expect(source).toMatch(/show\.solos/);
  expect(source).toMatch(/show\.clear/);
  expect(source).toMatch(/show\.other/);
  expect(source).not.toMatch(/onSave/);
  expect(source).not.toMatch(/ConversationPanel/);
  expect(source).not.toMatch(/intention\.save/);
});
```

Update `src/experience/ConversationPanel.test.ts`:

```ts
test('Show does not import the conversation panel', () => {
  const source = readFileSync(new URL('./ShowScreen.tsx', import.meta.url), 'utf8');
  expect(source).not.toMatch(/ConversationPanel/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/experience/ShowScreen.test.ts src/experience/ConversationPanel.test.ts`

Expected: FAIL because `ShowScreen.tsx` still contains `onSave`.

- [ ] **Step 3: Write minimal implementation**

In `ShowScreen.tsx`:
- Remove `onSave` from props.
- Rename `onOpenSetup` to `onOpenEnsaio`.
- Import `bandUserSlots` and `displaySoundName`.
- Title: `displaySoundName(confirmed?.patchName ?? '')` or `t('intention.unnamed')`.
- Empty button uses `t('show.openEnsaio')`.
- Replace the single grid with four sections. Skip a band whose array is empty. Each button label is `displaySoundName(entry.name)`. Keep `onClick={() => props.onSelectSlot(entry.slot)}` even when that slot is already selected, so tapping the song name again reloads it.
- Delete the Save footer.

Band render sketch:

```tsx
const bands = bandUserSlots(props.catalog);
const sections = [
  ['song', t('show.songs'), bands.song],
  ['solo', t('show.solos'), bands.solo],
  ['clear', t('show.clear'), bands.clear],
  ['other', t('show.other'), bands.other],
] as const;
```

In `Gr55ShowWorkspace.tsx`, stop passing `onSave` and `onOpenSetup` to `ShowScreen`. Pass `onOpenEnsaio={() => { void navigate(`/${ensaioRoute}`); }}`. Keep mix handlers.

Add to `src/app/styles.css`:

```css
.show-band {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.show-band h2 {
  margin: 0;
  font-size: 0.95rem;
  color: var(--text-secondary);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/experience/ShowScreen.test.ts src/experience/ConversationPanel.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/experience/ShowScreen.tsx src/experience/ShowScreen.test.ts src/experience/ConversationPanel.test.ts src/devices/gr55/Gr55ShowWorkspace.tsx src/app/styles.css
git commit -m "Show USER sounds in four bands and drop Show Save."
```

---

### Task 5: Ensaio type, prefix, and Save

**Files:**
- Create: `src/experience/EnsaioScreen.tsx` from `src/experience/SomScreen.tsx`
- Delete: `src/experience/SomScreen.tsx`
- Create: `src/experience/EnsaioScreen.test.ts`
- Modify: `src/devices/gr55/Gr55ShowWorkspace.tsx`
- Modify: `src/devices/gr55/rooms.test.ts`
- Modify: `src/experience/ConversationPanel.tsx`
- Modify: `src/copy/en.ts`, `src/copy/pt-BR.ts` (delete `som` after screens stop using it)
- Test: `src/experience/EnsaioScreen.test.ts`

**Interfaces:**
- Consumes: `SoundKind`, `soundKindFromName`, `displaySoundName`, `prefixedUserName` from Task 1; `session.writePatchName(name: string): Promise<OperationResult>`; `session.save(slot: number): Promise<OperationResult>`
- Produces:
  - `EnsaioScreen` with the current `SomScreen` props plus `onSave: (prefixedName: string) => void`
  - Type state `SoundKind | null`. Selecting a catalog slot sets type from `soundKindFromName`. Unprefixed current name leaves type `null` until the owner picks one.
  - Save is disabled when type is `null` or the display name is empty. Save calls `onSave(prefixedUserName(kind, displayName))`.
  - Name field `maxLength={14}` and shows `displaySoundName`.
  - `ConversationPanel` gains `beforeSave?: () => Promise<OperationResult>`. Confirm runs `beforeSave` before `session.save` when `saveSlot` is present.
  - Workspace `onSave` writes the prefixed name, then saves the current USER slot, then refreshes the catalog.

- [ ] **Step 1: Write the failing test**

Create `src/experience/EnsaioScreen.test.ts`:

```ts
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('Ensaio saves with a type prefix and keeps the conversation', () => {
  const source = readFileSync(new URL('./EnsaioScreen.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/prefixedUserName/);
  expect(source).toMatch(/ensaio\.kindSong/);
  expect(source).toMatch(/maxLength=\{14\}/);
  expect(source).toMatch(/ConversationPanel/);
  expect(source).toMatch(/beforeSave/);
  expect(source).not.toMatch(/nylon-harmonica-exp/);
});

test('SomScreen is gone', () => {
  expect(() => readFileSync(new URL('./SomScreen.tsx', import.meta.url), 'utf8')).toThrow();
});
```

Point `rooms.test.ts` recipes assertion at `EnsaioScreen.tsx`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/experience/EnsaioScreen.test.ts src/devices/gr55/rooms.test.ts`

Expected: FAIL because `EnsaioScreen.tsx` does not exist.

- [ ] **Step 3: Write minimal implementation**

Copy `SomScreen.tsx` to `EnsaioScreen.tsx`. Rename the export to `EnsaioScreen`. Change `onSave` to `(prefixedName: string) => void`.

Add state:

```ts
const [kind, setKind] = useState<SoundKind | null>(
  confirmed ? soundKindFromName(confirmed.patchName) : null,
);
const displayName = displaySoundName(confirmed?.patchName ?? '');
```

When `confirmed.userSlot` or `confirmed.patchName` changes, reset `kind` from `soundKindFromName(confirmed.patchName)`.

Render three type buttons using `t('ensaio.kindSong')`, `t('ensaio.kindSolo')`, `t('ensaio.kindClear')`. Mark the active kind with `aria-pressed`.

New-sound input: `maxLength={14}`. `onNewSound(slot, name)` still writes the unprefixed temporary name.

Save button:

```tsx
<button
  type="button"
  className="primary"
  disabled={busy || confirmed?.userSlot == null || kind == null || displayName.trim().length === 0}
  onClick={() => {
    if (kind == null) return;
    props.onSave(prefixedUserName(kind, displayName));
  }}
>
```

If `kind == null`, show `t('ensaio.needKind')`.

Pass to `ConversationPanel`:

```tsx
beforeSave={async () => {
  if (kind == null) return { ok: false, code: 'failed' };
  return props.session.writePatchName(prefixedUserName(kind, displayName));
}}
```

In `ConversationPanel.tsx`, add `beforeSave?: () => Promise<OperationResult>`. In `confirm()`, after a successful `applyCatalogChanges` and before `session.save`:

```ts
if (proposal.saveSlot != null) {
  if (props.beforeSave) {
    const named = await props.beforeSave();
    if (!named.ok) {
      setError(t('intention.failed'));
      return;
    }
  }
  const saved = await props.session.save(proposal.saveSlot);
  ...
}
```

Instrumento does not pass `beforeSave`.

In `Gr55ShowWorkspace.tsx`, mount `EnsaioScreen`. Replace `onSave` with:

```ts
onSave: (prefixedName: string) => {
  const slot = session.getState().confirmed?.userSlot;
  if (slot == null) return;
  void session.writePatchName(prefixedName).then((named) => {
    if (!named.ok) return;
    void session.save(slot).then((result) => {
      if (result.ok) void refreshCatalog();
    });
  });
},
```

Delete `SomScreen.tsx`. Remove `som` from both dictionaries. Run `npm run check:copy`.

Catalog buttons in Ensaio show `displaySoundName(entry.name)`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/experience/EnsaioScreen.test.ts src/devices/gr55/rooms.test.ts src/ai/validateProposal.test.ts && npm run check:copy`

Expected: PASS. Existing wrong-room tests still pass: patch room refuses `system.common.gkSetSelect`; system room refuses saveSlot.

- [ ] **Step 5: Commit**

```bash
git add src/experience/EnsaioScreen.tsx src/experience/EnsaioScreen.test.ts src/experience/SomScreen.tsx src/experience/ConversationPanel.tsx src/devices/gr55/Gr55ShowWorkspace.tsx src/devices/gr55/rooms.test.ts src/copy/en.ts src/copy/pt-BR.ts
git commit -m "Save Ensaio USER names with M, S, or C prefixes."
```

---

### Task 6: Mix still leaves guitar on Show

**Files:**
- Modify: `src/experience/ShowScreen.test.ts`
- Test: `src/experience/ShowScreen.test.ts`
- Existing mix implementation stays in `ShowScreen.tsx` and `session.setEffectsOn`

**Interfaces:**
- Consumes: Show mix from Task 4; `session.setEffectsOn(on: boolean)`
- Produces: a source test that Show still renders the Effects switch and guitar fader after Save is removed

- [ ] **Step 1: Write the failing test**

Add to `src/experience/ShowScreen.test.ts`:

```ts
test('Show still offers guitar and effects mix', () => {
  const source = readFileSync(new URL('./ShowScreen.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/onEffectsOn/);
  expect(source).toMatch(/onGuitarOn/);
  expect(source).toMatch(/show\.effectsOn/);
  expect(source).toMatch(/show\.guitarOn/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/experience/ShowScreen.test.ts`

Expected: PASS already if Task 4 kept the mix. If it fails, restore the mix block from the pre-Task-4 `ShowScreen.tsx` without restoring Save.

- [ ] **Step 3: Write minimal implementation**

If Step 2 failed, put back the existing `show-mix` section: guitar switch + level, effects switch + fader, `silentMix` hint. Do not put Save back.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/experience/ShowScreen.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/experience/ShowScreen.tsx src/experience/ShowScreen.test.ts
git commit -m "Keep the Show guitar and effects mix after removing Save."
```

---

### Task 7: Live docs and agent rules

**Files:**
- Modify: `docs/current/show-setup.md`
- Modify: `docs/current/README.md`
- Modify: `docs/current/glossary.md`
- Modify: `docs/current/connection-resume.md`
- Modify: `docs/current/ui-guidelines.md`
- Modify: `docs/current/recipes.md`
- Modify: `docs/current/gr55-config-scope.md`
- Modify: `docs/current/mobile-live-control.md`
- Modify: `docs/current/intention-workbench.md`
- Modify: `docs/current/bank-patch-config.md`
- Modify: `docs/README.md`
- Modify: `README.md`
- Modify: `AGENTS.md`
- Modify: `.cursor/rules/rigbench-core.mdc`
- Modify: `.cursor/rules/gr55-device.mdc`
- Modify: `.cursor/rules/copy-i18n.mdc` only if room names appear there

**Interfaces:**
- Consumes: implemented routes and rooms from Tasks 2–6
- Produces: one SoT in `docs/current/show-setup.md` for Show / Ensaio / Instrumento. Other docs get a one-line pointer.

- [ ] **Step 1: Rewrite `show-setup.md`**

Replace Palco/Som wording with the spec flow:

```
Sign in → Connect → Show
                      Ensaio
                      Instrumento
```

Document:
- `#/show` Show: four bands, mix, no Save, no conversation
- `#/ensaio` Ensaio: whole patch, type, prefix Save, conversation
- `#/instrumento` Instrumento: whole system, conversation
- Prefix table `M ` / `S ` / `C ` / Other
- `#/som`, `#/setup`, `#/preparar` → Ensaio; `#/palco` → Show

- [ ] **Step 2: Point every live doc at that SoT**

Replace remaining Palco/Som room names in the files listed above. Keep historical capability-matrix notes that describe the 27 Dec Palco session; add no new hardware claim.

- [ ] **Step 3: Run verification**

Run: `npm run check:copy && npm run typecheck && npm run lint`

Expected: all three exit 0.

- [ ] **Step 4: Commit**

```bash
git add docs/current README.md AGENTS.md .cursor/rules docs/README.md
git commit -m "Document Show, Ensaio, and Instrumento."
```

---

### Task 8: Local simulated check

**Files:**
- None, unless a bug appears

**Interfaces:**
- Consumes: completed Tasks 1–7
- Produces: a written note of what the simulated pedal showed. Do not claim hardware.

- [ ] **Step 1: Start the local stack**

Run: `npm run dev` and `npm run dev:api`

Expected: Vite origin serves the app; `/api/session` returns 401 without a cookie.

- [ ] **Step 2: Simulated path**

Sign in, connect the simulated pedal, land on Show. Confirm Save is absent. Open Ensaio, set type Song, save a name, return to Show, and confirm the sound appears under Songs with the prefix hidden. Turn Effects off and confirm the guitar switch stays available. Load a second named sound, then tap the song name again.

- [ ] **Step 3: Record the result in the task report**

Write what passed. Leave hardware Delay / AI / mix rows unchanged in the capability matrix unless a later hardware session measures them.

---

## Spec coverage

| Spec section | Task |
| --- | --- |
| Rooms Show / Ensaio / Instrumento | 2, 3, 5, 7 |
| Land on Show | 2 |
| Prefix bands and display names | 1, 4 |
| Show mix, no Save, no conversation | 4, 6 |
| Return by tapping the song name | 4 |
| Ensaio whole patch, type, Save prefix | 5 |
| AI save writes prefix | 5 |
| Instrumento unchanged role | 5, 7 |
| Redirects | 2 |
| Browser storage unchanged | 1, 7 |
| Docs SoT | 7 |
| Simulated check | 8 |
| Setlist / hardware claims | Out of scope |

## Out of scope (do not do in this plan)

Setlist order, browser storage of bands, Palco conversation, recipes on the default path, Android USB claims, protocol/MIDI rewrites, collection import, Hostinger redeploy.
