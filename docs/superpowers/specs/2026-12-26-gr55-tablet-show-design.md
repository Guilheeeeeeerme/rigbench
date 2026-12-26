# GR-55 tablet show control — design

**Date:** 2026-12-26  
**Status:** Approved design, pending implementation plan  
**Scope:** Replace the multi-device intention workspace with a GR-55-only tablet app: Setup at home, Show on stage. Served from GitHub Pages.

This spec supersedes [intention-workbench.md](../../current/intention-workbench.md) as the product direction. Until implementation lands, the live SoT remains the current code and `docs/current/`. The collection-library spec ([2026-12-26-gr55-collection-library-design.md](./2026-12-26-gr55-collection-library-design.md)) is paused and is not part of this work.

## Goal

Connect an Android tablet to the Roland GR-55 over USB, open Rigbench from GitHub Pages, set the instrument, prepare named sounds, and run the show from the tablet: switch sounds, turn guitar and effects on or off, and balance guitar volume against effects without walking to the pedal.

Success on hardware: connect, calibrate, save a USER sound in Setup, load it from the Show grid, move the two faders, and mute Effects while the normal pickup keeps sounding.

## Decisions (locked)

- GR-55 only. No multi-device Home, no VG-99, no GT-10 placeholders.
- Two rooms after connect: **Setup** and **Show**.
- After connect, land on **Show**. Setup is one tap away.
- Show tablet: Android Chrome + USB-C/OTG. GitHub Pages HTTPS.
- iPad stays blocked: no Web MIDI.
- Desktop Chrome/Edge remains valid for Setup at home.
- Guitar in the mix is the **normal pickup**.
- Effects in the mix are PCM 1, PCM 2, and modeling together, one fader.
- Live toggles and faders write the temporary patch only.
- Save is explicit.
- Prepare sounds with the three existing recipes, then the two faders.
- Browser stores only `rigbench.locale`. The pedal is the authority.
- Android + GR-55 USB is unmeasured. Do not claim it as supported until the capability matrix records a pass.

## Product flow

```
Open GitHub Pages (Chrome on Android tablet)
  → Connect (USB gesture, confirmed read, no silent resume)
  → Show
       Setup
```

| Room | When | Job |
| --- | --- | --- |
| **Setup** | Home / before the show | Instrument, GK calibration, recipes, guitar/effects mix, save USER |
| **Show** | On stage | Named grid, guitar/effects on/off, two faders, optional save |

The current intention workspace stops being the main screen. Protocol, MIDI, the serial queue, confirmed readback, instrument profiles, and the three recipes stay underneath.

## Routes

| Route | Role |
| --- | --- |
| `#/conectar` | Connect. First screen. |
| `#/show` | Show. Default after a confirmed connect. |
| `#/setup` | Setup. |

Legacy hashes (`#/`, `#/gr55/*`, `bank`, `patch`, …) redirect to `#/conectar` when disconnected and to `#/show` when connected.

Exit disconnects MIDI and returns to Connect. Ports are not remembered.

## Connect

Same authority as today:

- Connect is a gesture.
- Ready only after identity, system, temporary patch, and patch position have been read.
- Connect does not change the sounding patch.
- One writer tab (`rigbench-writer`).
- No silent resume.
- Simulated pedal only in `npm run dev`.

Browser gate: Web MIDI + secure context. iPhone/iPad/Safari get the existing hard block. Android Chrome is allowed through the gate; support stays unclaimed.

## Setup

One scrolling room, two blocks, top to bottom. Every system control carries the 🔵 chip. Every patch control carries the 🟠 chip.

### Block 1 — Instrument

Reuse `instrumentProfiles.ts`.

- Pick the instrument profile.
- PU TYPE when that profile asks.
- Scale, per-string SENS, Play Feel, Low Velocity Cut, Velocity Dynamics.
- **Activate** lists the pending system writes, confirms, writes, reads back.
- GUITAR↔BASS, if a bass profile needs it, warns that the change is pedal-wide.

There is no string meter in the app. The screen tells the musician to play each string and watch the GR-55’s own meter.

Audio output, global EXP/CTL, and the rest of SYSTEM stay on the pedal in this MVP.

### Block 2 — Sounds

- List USER slots whose trimmed patch name is not empty.
- **New sound** offers the first USER slot whose trimmed name is empty, and asks for a name.
- Recipe buttons, existing ids only:
  - `nylon-harmonica-exp` — normal signal on, PCM harmonica, expression on that PCM’s level
  - `nylon-piano-strings-ctl` — normal signal on, piano and strings, CTL toggles only the strings
  - `solo-without-guitar` — normal signal out of the mix, one solo layer
- Choosing a recipe writes only its declared fields to the temporary patch, then reads back.
- If expression or CTL is already doing something else, the recipe is refused and nothing is written. Moving CTL/EXP from system to patch remains a pedal-wide warning.
- After the recipe, the same two faders as Show: Guitar and Effects.
- **Save** writes the chosen USER slot, reads it back, and says a verified save does not promise the sound survives power-off.

No parameter-by-parameter editor in this room. No factory-bank writes. No automatic USER write.

## Show

Full window, large targets, no page scroll.

**Top:** sounding patch name and USER slot from the last confirmed reading. One phase word: Confirmed, Applying, Uncertain.

**Grid:** large buttons labeled with the USER patch name. One tap loads that slot. The title changes only when the readback returns. A panel program change updates the same title.

Grid membership: USER slots whose trimmed name is not empty, read from the pedal. The tablet does not store a setlist. An empty grid tells the musician to go to Setup.

**Layer switches:**

- **Guitar** — normal pickup on/off
- **Effects** — off removes PCM 1, PCM 2, and modeling from the mix; guitar may keep sounding

**Two faders:**

- **Guitar** — normal pickup level
- **Effects** — one control. The app scales PCM 1, PCM 2, and modeling by the same ratio, relative to the levels last confirmed on the sounding patch. A layer whose confirmed level is 0 stays at 0.

If every effects level on the sounding patch is 0, the Effects fader stays at 0 and the screen says there is no effects mix to scale. The Effects switch and the Effects fader are separate: off mutes the three layers; the fader sets their relative level while they are on.

Toggles and faders write the temporary patch. The saved USER slot does not change until Save.

**Save** stays visible and quiet. It writes only when pressed, then reads back.

Faders send on release, then verify once. While a command is on the wire, the tablet waits. Timeout or mismatch blocks the next edit until **Read again**.

Guitar off, or Effects at 0, is allowed.

## Writes and storage

- One operation at a time.
- Verified DT1, then readback. Send acknowledgement is not enough.
- Temporary-patch edits vanish when another patch is loaded. That is why Save exists.
- Save never targets factory banks.
- Automatic save stays off.
- `rigbench.locale` is the only browser key.
- `src/protocol/**` and `src/midi/**` stay frozen unless a protocol/MIDI fix is required.

## Failures

| Case | Screen |
| --- | --- |
| No Web MIDI | Say why (browser, iPad, insecure context) |
| Cable dropped | Ask to connect again |
| Recipe refused | Say nothing was written |
| Empty Show grid | Point to Setup |
| Write timeout or mismatch | Block edits until Read again |
| Effects mix all zero | Effects fader stays at 0 |

## What leaves

- Multi-device Home and device placeholders
- Intention workspace as the main screen
- Dense current sheets as the default path

## What stays

- Protocol, MIDI, queue, address map, system map
- Instrument profiles and the three recipes
- Confirmed-write authority
- App opens in pt-BR; EN switch remains
- GitHub Pages publish from `main`

## Language and docs

UI strings through `t()` / `useT()` in both dictionaries. Code and docs in English.

After implementation, update live docs so there is one SoT: this product replaces the intention-workbench IA. Point archive copies at the new SoT. Do not leave two homes.

## Verification

App: `npm run check:copy`, `npm run typecheck`, focused tests for queue, recipes, two-fader scaling, and Show grid membership.

Hardware, recorded in the capability matrix before Android is called supported:

1. Chrome on the Android tablet, USB to the GR-55, page on GitHub Pages.
2. Connect and reach Show.
3. Setup: activate an instrument profile and read GK values back.
4. Setup: apply a recipe, set the two faders, save USER, read back.
5. Show: load that sound from the named grid.
6. Show: mute Effects; normal pickup keeps sounding.
7. Show: Save only when pressed.

Simulated pedal covers the same path in development, without claiming hardware.

## Out of scope

- Collection library import
- iPad / native MIDI bridge
- Setlist order
- String meters
- SYSTEM pages beyond instrument/GK
- New recipes beyond the three existing ids
- Advanced parameter editor
- Multi-device support
- Storing setup or setlists in the browser
