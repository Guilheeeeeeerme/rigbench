# GR-55 Instrumento, Ensaio, and Show — design

**Date:** 2026-12-27  
**Status:** Implemented. Live SoT is `docs/current/show-setup.md`.  
**Scope:** Rename and retarget the three connected rooms. Instrumento keeps every global setting. Ensaio builds the whole sound and saves it. Show plays what Ensaio saved, including a fast path to a clear sound.

This spec supersedes the room names and Show/Ensaio split in [2026-12-26-gr55-som-instrumento-ai-design.md](./2026-12-26-gr55-som-instrumento-ai-design.md). Live SoT is `docs/current/show-setup.md`. Production origin stays `https://rigbench.gflab.dev`.

## Goal

The owner signs in, connects the GR-55, lands on Show, and plays named USER sounds. During a song they can mute effects on the current sound, or load a saved clear mode, solo, or complement, then return by tapping the song name again. They prepare those sounds in Ensaio and the pedal-wide setup in Instrumento.

Success: after connect the app is on Show; a USER named `M Asian DADGAD` appears under Songs; turning Effects off leaves the guitar sounding; tapping `C Violao` loads that USER slot; tapping the song name loads the song again; Save is absent on Show; Ensaio can name, prefix, and save; Instrumento still refuses a patch field from its conversation.

## Decisions (locked)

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
| `#/conectar` | Connect |
| `#/show` | Show — default after connect |
| `#/ensaio` | Ensaio |
| `#/instrumento` | Instrumento |

Top bar while connected: **Exit** · **Show \| Ensaio \| Instrumento** · language switch · authority hint · **Read again**.

## Show (`#/show`)

The sounding patch is the title: display name, USER slot label, and phase. A 🟠 working-copy chip marks the temporary buffer.

- **Four bands.** Named USER slots from the catalog scan, grouped by prefix. Tap a name to load that USER patch. Selection follows the readback. Tapping the current song name again reloads that song.
- **Other.** Named USER slots whose names do not start with `M `, `S `, or `C `.
- **Empty catalog.** Prompt to open Ensaio.
- **Mix.** Guitar is the normal pickup: on/off and level. Effects are PCM 1, PCM 2, and modeling together: one on/off switch and one fader. Turning effects off mutes those three layers; guitar can keep sounding. This is the in-song clear path. The switch and the fader stay independent. Existing fader rules stay: scale from the last confirmed sounding-patch levels; a layer already at 0 stays 0; if every effects level is 0, the fader is disabled with a hint. Sliders send on release, then verify once.
- **No Save. No conversation.**

No string meter.

## Ensaio (`#/ensaio`)

Ensaio is the whole temporary patch. Scope chips stay on the block. Groups start collapsed.

- **Catalog.** Same named USER slots as Show; tap to load.
- **New sound.** Names the temporary patch. The USER catalog updates after Save. New sound does not write the USER slot.
- **Type.** Song, solo/complement, or clear mode. Save writes `M `, `S `, or `C ` plus the name.
- **Mix and Save.** Same mix rules as Show. Save writes the current USER slot with a verified PATCH WRITE + readback.
- **Groups.** Every mapped patch page from `pages.ts`, in order. Manual edits write immediately through the verified queue.
- **Conversation.** Ask how the patch stands, compare USER slots, or request a change. A question or comparison only reads. A change request shows Confirm and Cancel. Ensaio may touch patch fields only. A system field is refused and nothing is written. AI may save a USER slot only when the owner asks, and only after Confirm.

The three reference recipes stay off this path.

## Instrumento (`#/instrumento`)

Unchanged in role: the whole mapped system, collapsed groups, instrument activation, pedal-wide confirm on manual system writes, conversation limited to system fields.

## Name prefix rules

| Prefix | Band | Meaning |
| --- | --- | --- |
| `M ` | Songs | Song sound |
| `S ` | Solos/complements | Solo or complement |
| `C ` | Clear modes | Pure violão, pure guitar, or another base with no effects as prepared |
| none of the above | Other | Named USER not yet classified |

Matching is exact on the first two characters: uppercase letter and space. `MAsian` without a space is Other. The stored pedal name keeps the prefix so a later catalog scan can band the Show without extra storage.

The name field accepts at most 14 characters so the saved name with prefix stays within 16. While editing, the temporary patch name may stay unprefixed. Save, including an AI save after Confirm, writes the prefixed USER name.

## Confirmed writes

Same authority model as today: one operation at a time, readback updates the mirror, timeout or mismatch blocks the next edit, slider release then one verify. Automatic USER save stays off. Show mix writes the temporary patch only.

## Testing

- Routes: `#/ensaio` opens Ensaio; `#/som`, `#/setup`, and `#/preparar` redirect to Ensaio; `#/show` opens Show; connect lands on Show.
- Catalog banding from prefixes, including Other for unprefixed names.
- Ensaio Save writes the prefix and stays within 16 characters.
- Show has no Save control and does not import the conversation panel.
- Ensaio conversation refuses a system field. Instrumento conversation refuses a patch field.
- Mix: Effects off leaves guitar available on Show.

Hardware rows stay in [capability-matrix.md](../../current/capability-matrix.md). This spec does not claim a new hardware pass.

## Out of scope

Setlist order, browser storage of bands, Palco conversation, recipes on the default path, Android USB claims, protocol/MIDI rewrites, collection import.
