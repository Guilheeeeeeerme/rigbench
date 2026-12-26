# GR-55 Show and Setup

> **Status:** Live. Source of truth for product IA on the GR-55.
> **Precedence:** code (`src/experience/ShowScreen.tsx`, `SetupScreen.tsx`, `src/devices/gr55/`, `src/session/`) → this file → [AGENTS.md](../../AGENTS.md).
> Connect: [connection-resume.md](./connection-resume.md).
> What hardware has not confirmed: [capability-matrix.md](./capability-matrix.md).
> Parameter scopes: [gr55-config-scope.md](./gr55-config-scope.md).

Musical intentions still map to verified fields on the address map. The musician-facing shell is **Show** (play named sounds and mix) and **Setup** (instrument, sounds, recipes, mix, save). No SysEx addresses in the experience layer.

```
Experience (src/experience)
  → intentions (src/intentions)
  → serial queue and confirmed mirror (src/session)
  → GR-55 adapter (src/devices/gr55/intentions)
  → Web MIDI (src/midi)
```

The pedal is the authority. RAM holds the last confirmed reading, the operation in flight, and the previous bytes of this session. The only browser key is `rigbench.locale`.

## Product flow

```
#/conectar          Connect (gesture, then confirmed read; no silent resume)
       ↓ connected
#/show              Show — named USER sounds, guitar/effects mix, save
#/setup             Setup — instrument/GK, sounds, recipes, mix, save
```

- **`/`** and **`#/gr55/*`** redirect to Connect. There is no device Home in the live routes.
- After a successful connect, the app lands on **Show**. Show and Setup share one connected session: mix snapshot, queue, and catalog survive room nav.
- **Exit** disconnects MIDI and returns to **Connect** (`#/conectar`). Ports are not remembered.
- **Sync** re-reads system, the sounding patch, and position without copying a USER slot over the temporary patch.

Top bar while connected: **Exit** · **Show | Setup** · language switch · authority hint · **Read again** (sync).

One word shows the phase on Show: Confirmed, Checking, Applying, Saved, Uncertain.

## Show (`#/show`)

The sounding patch is the title: patch name, USER slot label, and phase. A 🟠 working-copy chip marks the temporary buffer.

- **Named sounds grid.** Buttons are USER slots that have a non-empty name in the catalog scan. Tap one to load that USER patch on the pedal; selection follows the readback. An empty catalog prompts **Open Setup** to prepare a named sound.
- **Mix.** **Guitar** is the normal pickup: on/off and level. **Effects** are PCM 1, PCM 2, and modeling together—one on/off switch and one fader. Turning effects off mutes those three layers; guitar can keep sounding. The switch and the fader are independent. The fader scales PCM 1, PCM 2, and modeling by the same ratio relative to the last confirmed sounding-patch levels; a layer already at 0 stays 0. If every effects level is 0, the fader stays at 0 and there is nothing to scale—the fader is disabled with a hint. Sliders send on release, then verify once.
- **Save.** Primary action writes the current USER slot with a verified PATCH WRITE + readback. A dot means the temporary patch differs from that slot. Copy warns that a verified save does not promise the sound survives power-off.

No string meter. No per-PCM cards, EXP/CTL cards, or patch previous/next on this screen.

## Setup (`#/setup`)

Two blocks. Scope chips are required on each block.

### Instrument (🔵 system)

Choose instrument profile, optional PU TYPE when the profile requires it, calibration preset when available, scale length, per-string SENS, Play Feel, Low Velocity Cut, and Velocity Dynamics. **Activate** previews scope and affected groups, then applies instrument + calibration as verified writes. Bass mode shows the pedal-wide warning. A hint explains there is no live string-level meter.

### Sounds (🟠 working copy)

- **Catalog** — same named USER slots as Show; tap to load.
- **New sound** — names the temporary patch on the first empty USER slot (up to 16 characters). The USER catalog updates after **Save**. Save stays explicit; New sound does not write the USER slot. On the simulated pedal, selecting an empty slot can show `User N` until Save.
- **Recipes** — three reference recipes (`nylon-harmonica-exp`, `nylon-piano-strings-ctl`, `solo-without-guitar`). Refusal when EXP or CTL is already in use; nothing is written.
- **Mix** and **Save** — same guitar/effects mix rules and save as Show for the current sounding patch.

Advanced patch editor is not on this path.

## Language

Code, comments, and these docs are English. The app opens in Brazilian Portuguese. With no `rigbench.locale` stored, the screen is `pt-BR`. A stored `en` or `pt-BR` wins. The EN | PT-BR switch changes it without a reload.

`src/copy/en.ts` is the key schema (`Copy = typeof en`). `src/copy/pt-BR.ts` mirrors every key. A missing Portuguese string falls back to English, so both files stay complete. `npm run check:copy`.

These stay English in both dictionaries: patch names and USER slots as read; PCM tone names; PCM 1, PCM 2, EXP, CTL, GK, USER, PU TYPE, SENS; Play Feel, Low Velocity Cut, Velocity Dynamics; Natural, Anti-Ghost; instrument product names; Reverb, Delay, Chorus, Pad.

## Confirmed writes

One operation at a time. The mirror updates from the readback, not from the send. `MIDIOutput.send` succeeding does not finish the operation. A timeout or a mismatch blocks further edits until the next reading. Cancel does not undo a command already sent. **Restore previous values** is another verified write, and only while this session still has those bytes.

Slider and text fields send the latest value when the control is released, then verify once. They do not send a USER write on every step.

Automatic saving after each gesture stays off until [capability-matrix.md](./capability-matrix.md) records a hardware pass. Save triggers a verified USER write. “Saved” appears only after that slot is read back. Save copy says the sound is not promised after the pedal is switched off.

## Reference recipes

Grade `implemented` until the matrix says `hardware-tested`. Each recipe writes only its declared fields. If expression or CTL is already doing something else, the whole intention is refused.

| Id | Sound |
| --- | --- |
| `nylon-harmonica-exp` | Normal signal on, PCM harmonica, expression on that PCM’s level |
| `nylon-piano-strings-ctl` | Normal signal on, piano and strings, CTL toggles only the strings |
| `solo-without-guitar` | Normal signal out of the mix, one solo layer |

Moving CTL/EXP from system to patch setting, when a recipe needs it, stays a pedal-wide warning.

## What left the experience

- **Device Home** and `#/gr55/patch` (intention patch board): cards for PCM, EXP, CTL, reverb, recipes on one board; Save and Guitar sheets; patch previous/next on the main screen.
- The rhythm → role → sound generator and its full-patch replace are not the product. The rhythm catalog modules were removed. Recipe PCM names live in `intentions/translate.ts` (`LAYER_PCM`). GK starting points remain in `instrumentProfiles.ts`.
- **Advanced** remains in the codebase (`AdvancedPatchEditor.tsx`) but is not linked from Show or Setup.

Legacy hash segments (`bank`, `global`, `maestro`, `palco`, `estudio`, `configuracao`, `dispositivo`, …) are not live routes; `/gr55/*` redirects to Connect.