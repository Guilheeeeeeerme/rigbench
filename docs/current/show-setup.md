# GR-55 Show, Ensaio, and Instrumento

> **Status:** Live. Source of truth for product IA on the GR-55.
> **Precedence:** code (`src/experience/ShowScreen.tsx`, `EnsaioScreen.tsx`, `InstrumentScreen.tsx`, `src/devices/gr55/`, `src/session/`) → this file → [AGENTS.md](../../AGENTS.md).
> Connect: [connection-resume.md](./connection-resume.md).
> What hardware has not confirmed: [capability-matrix.md](./capability-matrix.md).
> Parameter scopes: [gr55-config-scope.md](./gr55-config-scope.md).

Musical intentions still map to verified fields on the address map. The musician-facing shell after connect is **Show** (play named USER sounds and mix), **Ensaio** (the whole temporary patch, type, and Save), and **Instrumento** (the whole mapped system). No SysEx addresses in the experience layer. The owner signs in before Connect. Show has no conversation. Ensaio and Instrumento have a conversation that can propose changes; nothing from that conversation is written until Confirm.

```
Experience (src/experience)
  → intentions (src/intentions)
  → serial queue and confirmed mirror (src/session)
  → GR-55 adapter (src/devices/gr55/intentions)
  → Web MIDI (src/midi)
```

The pedal is the authority. RAM holds the last confirmed reading, the operation in flight, and the previous bytes of this session. The only browser key is `rigbench.locale`. Band membership is not stored in the browser. The session cookie is not `localStorage`.

## Product flow

```
Sign in
  → Connect
  → Show
       Ensaio
       Instrumento
```

| Route | Room |
| --- | --- |
| `#/conectar` | Connect (gesture, then confirmed read; no silent resume) |
| `#/show` | Show — default after connect |
| `#/ensaio` | Ensaio |
| `#/instrumento` | Instrumento |

- **`/`** and **`#/gr55/*`** redirect to Connect. There is no device Home in the live routes.
- **`#/som`**, **`#/setup`**, and **`#/preparar`** redirect to **Ensaio**. **`#/palco`** redirects to **Show**.
- **Unknown hashes** (for example `bank`, `global`, `maestro`, `estudio`, `configuracao`, `dispositivo`) are not live routes; the app shows **Not found**.
- After a successful connect, the app lands on **Show**. Show, Ensaio, and Instrumento share one connected session: mix snapshot, queue, and catalog survive room nav.
- **Exit** disconnects MIDI and returns to **Connect** (`#/conectar`). Ports are not remembered.
- **Sync** re-reads system, the sounding patch, and position without copying a USER slot over the temporary patch.
- Production origin: `https://rigbench.gflab.dev`. Local development uses Vite plus `npm run dev:api`.

Top bar while connected: **Exit** · **Show | Ensaio | Instrumento** · language switch · authority hint · **Read again** (sync).

One word shows the phase on the sounding patch: Confirmed, Checking, Applying, Saved, Uncertain.

## Show (`#/show`)

The sounding patch is the title: display name, USER slot label, and phase. A 🟠 working-copy chip marks the temporary buffer. Display names hide a leading `M `, `S `, or `C `.

- **Four bands.** Named USER slots from the catalog scan, grouped by prefix: Songs, Solos/complements, Clear modes, Other. Tap a name to load that USER patch. Selection follows the readback. Tapping the current song name again reloads that song.
- **Other.** Named USER slots whose names do not start with `M `, `S `, or `C `. Unprefixed names already on the pedal stay playable here until Ensaio saves them with a type. `MAsian` without a space is Other.
- **Empty catalog.** Prompt to open Ensaio.
- **Mix.** **Guitar** is the normal pickup: on/off and level. **Effects** are PCM 1, PCM 2, and modeling together—one on/off switch and one fader. Turning effects off mutes those three layers; guitar can keep sounding. This is the in-song clear path. The switch and the fader are independent. The fader scales PCM 1, PCM 2, and modeling by the same ratio relative to the last confirmed sounding-patch levels; a layer already at 0 stays 0. If every effects level is 0, the fader stays at 0 and there is nothing to scale—the fader is disabled with a hint. Sliders send on release, then verify once. Mix writes the temporary patch only.
- **No Save. No conversation.** Show does not write a USER slot and does not send AI requests.

No string meter. No per-PCM cards, EXP/CTL cards, or patch previous/next on this screen.

## Ensaio (`#/ensaio`)

Ensaio is the whole temporary patch. Scope chips stay on the block. Groups start collapsed.

- **Catalog** — same named USER slots as Show; tap to load. Labels hide the prefix, same as Show.
- **New sound** — names the temporary patch on the first empty USER slot. The name field accepts at most 14 characters so the saved name with prefix stays within 16. The USER catalog updates after **Save**. Save stays explicit; New sound does not write the USER slot.
- **Type** — Song, solo/complement, or clear mode. While editing, the temporary patch name may stay unprefixed. Save writes `M `, `S `, or `C ` plus the name.
- **Mix** and **Save** — same guitar/effects mix rules as Show for the current sounding patch. Save writes the current USER slot with a verified PATCH WRITE + readback, including the prefix. A dot means the temporary patch differs from that slot. Copy warns that a verified save does not promise the sound survives power-off.
- **Groups** — every mapped patch page from `pages.ts`, in order. Manual edits write immediately through the verified queue.
- **Conversation** — the owner may ask how the patch stands, compare USER slots, or request a change. A question or comparison only reads. A change request shows a card with the list, Confirm, and Cancel. Confirm uses the verified queue and readback. Ensaio may touch patch fields only. A system field is refused and nothing is written. AI may save a USER slot only when the owner asks, and only after Confirm. An AI save after Confirm also writes the prefix. Compare reads slot images and does not load them over the sounding patch.

The three reference recipes are not on this path.

## Instrumento (`#/instrumento`)

Instrumento is the whole mapped system. Scope chips stay on the block. Groups start collapsed.

- **Instrument** — profile, optional PU TYPE when the profile requires it, calibration preset when available, scale length, per-string SENS, Play Feel, Low Velocity Cut, and Velocity Dynamics. **Activate** previews scope and affected groups, then applies instrument + calibration as verified writes. Bass mode shows the pedal-wide warning. A hint explains there is no live string-level meter.
- **Groups** — every mapped system page. Manual system edits still require a pedal-wide impact confirm.
- **Conversation** — same confirm card as Ensaio. Instrumento may touch system fields only. A patch field is refused and nothing is written.

## Name prefix rules

| Prefix | Band | Meaning |
| --- | --- | --- |
| `M ` | Songs | Song sound |
| `S ` | Solos/complements | Solo or complement |
| `C ` | Clear modes | Pure violão, pure guitar, or another base with no effects as prepared |
| none of the above | Other | Named USER not yet classified |

Matching is exact on the first two characters: uppercase letter and space. `MAsian` without a space is Other. The stored pedal name keeps the prefix so a later catalog scan can band Show without extra storage.

The name field accepts at most 14 characters so the saved name with prefix stays within 16. While editing, the temporary patch name may stay unprefixed. Save, including an AI save after Confirm, writes the prefixed USER name.

## Language

Code, comments, and these docs are English. The app opens in Brazilian Portuguese. With no `rigbench.locale` stored, the screen is `pt-BR`. A stored `en` or `pt-BR` wins. The EN | PT-BR switch changes it without a reload.

`src/copy/en.ts` is the key schema (`Copy = typeof en`). `src/copy/pt-BR.ts` mirrors every key. A missing Portuguese string falls back to English, so both files stay complete. `npm run check:copy`.

In pt-BR, pedal page titles and parameter labels are translated. In English, those names stay as the pedal prints them. Patch names and USER slots stay as read. PCM tone names stay as the pedal prints them. PCM 1, PCM 2, EXP, CTL, GK, USER, PU TYPE, SENS, Play Feel, Low Velocity Cut, Velocity Dynamics, Natural, Anti-Ghost, and instrument product names stay English in both dictionaries.

## Confirmed writes

One operation at a time. The mirror updates from the readback, not from the send. `MIDIOutput.send` succeeding does not finish the operation. A timeout or a mismatch blocks further edits until the next reading. Cancel does not undo a command already sent. **Restore previous values** is another verified write, and only while this session still has those bytes.

Slider and text fields send the latest value when the control is released, then verify once. They do not send a USER write on every step.

Automatic saving after each gesture stays off until [capability-matrix.md](./capability-matrix.md) records a hardware pass. Save triggers a verified USER write. “Saved” appears only after that slot is read back. Save copy says the sound is not promised after the pedal is switched off. Save lives only in Ensaio. Show mix writes the temporary patch only.

The OpenRouter key stays on the server. The browser talks to `/api/*` on the same origin. The model reply must be the exact JSON shape the server prompt names.

## Reference recipes

Grade `implemented` until the matrix says `hardware-tested`. Each recipe writes only its declared fields. If expression or CTL is already doing something else, the whole intention is refused. They remain in the intention layer; they are not the default Ensaio path.

| Id | Sound |
| --- | --- |
| `nylon-harmonica-exp` | Normal signal on, PCM harmonica, expression on that PCM’s level |
| `nylon-piano-strings-ctl` | Normal signal on, piano and strings, CTL toggles only the strings |
| `solo-without-guitar` | Normal signal out of the mix, one solo layer |

Moving CTL/EXP from system to patch setting, when a recipe needs it, stays a pedal-wide warning.

## What left the experience

- **Device Home** and `#/gr55/patch` (intention patch board): cards for PCM, EXP, CTL, reverb, recipes on one board; Save and Guitar sheets; patch previous/next on the main screen.
- **Palco** and **Som** as live room names. `#/palco` redirects to Show. `#/som` redirects to Ensaio.
- **Setup** as the second room after Show. `#/setup` now redirects to Ensaio.
- **Save on Show.** Named sounds are prepared and written in Ensaio.
- The rhythm → role → sound generator and its full-patch replace are not the product. The rhythm catalog modules were removed. Recipe PCM names live in `intentions/translate.ts` (`LAYER_PCM`). GK starting points remain in `instrumentProfiles.ts`.
- **Advanced** remains in the codebase (`AdvancedPatchEditor.tsx`) but is not linked from Show, Ensaio, or Instrumento.
