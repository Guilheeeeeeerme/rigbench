# GR-55 Som, Instrumento, and owner AI — design

**Date:** 2026-12-26  
**Status:** Historical. Superseded for room names. Palco / Som became Show / Ensaio in [2026-12-27-gr55-instrumento-ensaio-show-design.md](./2026-12-27-gr55-instrumento-ensaio-show-design.md). Live SoT is `docs/current/show-setup.md`. Public origin is `https://rigbench.gflab.dev`; `ferredemo.dev` is retired.  
**Scope:** Replace Setup with two rooms (Som and Instrumento), keep Palco as the live show surface, host the whole app on Hostinger, and let the single owner configure the GR-55 with a scoped AI conversation.

The Public URL lines below are historical. They are not the live origin.

This spec supersedes the Setup half of [2026-12-26-gr55-tablet-show-design.md](./2026-12-26-gr55-tablet-show-design.md) and the live “No AI” MVP shell. Until implementation lands, code and `docs/current/` remain the live SoT.

## Goal

The owner opens Rigbench on Hostinger, signs in, connects the GR-55 over Web MIDI in Chrome, plays from Palco, and prepares the full patch or the full system from Som or Instrumento. In those two rooms the owner can type what they want, ask how things stand, or compare patches. The AI lists every change; nothing is written until the owner confirms.

Success: sign in, connect, load a named USER sound on Palco, open Som, change a delay field by hand, ask the AI how the patch stands, confirm an AI proposal, save the USER slot, open Instrumento, and confirm that a Som request cannot write system fields.

## Decisions (locked)

- One owner. No public signup. No other accounts.
- Hostinger serves the app and the AI API. GitHub Pages is no longer the product host.
- Public URL: `https://rigbench.ferredemo.dev`.
- Sign-in is a password. Session cookie `rigbench_session`, HttpOnly, Secure, SameSite=Strict, 8 hours.
- OpenRouter key lives only on the server. Default model: `google/gemini-2.5-flash`, overridable by `OPENROUTER_MODEL`.
- Web MIDI stays in the browser. The server never talks to the pedal.
- After connect, land on Palco (`#/show`).
- Rooms after connect: Palco, Som, Instrumento.
- Palco stays the current Show room: named grid, Guitar/Effects mix, save. No AI.
- Som is the whole patch. Instrumento is the whole mapped system.
- Som and Instrumento share one layout: long page, groups in order, conversation on the right. Groups start collapsed.
- AI is only in Som and Instrumento. Som AI may touch patch fields only. Instrumento AI may touch system fields only.
- Questions and comparisons only read. A change request produces a card in the conversation with the list, Confirm, and Cancel. Confirm uses the existing verified queue and readback.
- Manual field edits still write immediately through the verified queue. System manual edits still require a pedal-wide impact confirm.
- AI may save a USER slot when the owner asks, and only after Confirm.
- Compare is free: two USER slots, a recommendation with a reason, or the sounding patch against a USER slot. Comparison reads slot images and does not load them over the sounding patch.
- The three recipes leave the default path.
- App opens in pt-BR. EN | PT-BR switch remains. In pt-BR, pedal names are translated. In English, pedal names stay as the pedal prints them.
- Browser storage remains `rigbench.locale` only. Session cookie is not `localStorage`.
- `src/protocol/**` and `src/midi/**` stay frozen unless a protocol/MIDI fix is required.
- Never invent SysEx addresses. Never commit API keys, passwords, or tokens.
- Android USB stays unclaimed until the capability matrix records a pass.

## Product flow

```
Open https://rigbench.ferredemo.dev
  → Sign in
  → Connect (gesture, confirmed read, no silent resume)
  → Palco
       Som
       Instrumento
```

| Room | Route | Job | AI |
| --- | --- | --- | --- |
| Palco | `#/show` | Named USER sounds, Guitar/Effects mix, save | No |
| Som | `#/som` | Full patch, grouped | Yes, patch only |
| Instrumento | `#/instrumento` | Full mapped system, grouped | Yes, system only |

Top bar while connected: **Exit** · **Palco | Som | Instrumento** · language switch · authority hint · **Read again**.

`#/setup` and `#/preparar` redirect to `#/som`. Legacy hashes still redirect to Connect when disconnected.

## Sign-in

Unauthenticated visits see only the sign-in form. Connect, Palco, Som, Instrumento, and `/api/ai/*` require a valid session. Failed sign-in does not reveal whether the password or the account is wrong. Sign-out clears the cookie and returns to the form.

## Connect

Same authority as today: gesture, identity, system, temporary patch, position, writer lock, no silent resume. Simulated pedal remains `npm run dev` only.

## Palco

Unchanged from the live Show room: sounding name, USER label, phase, named grid, Guitar and Effects switches and faders, save, power-off hint. Empty grid points to Som.

## Som

Long page. Top: named catalog, new sound, Guitar/Effects mix, save. Then collapsed groups, in this order:

1. Patch name  
2. PCM 1  
3. PCM 2  
4. Modeling  
5. Normal pickup  
6. Amp and noise suppressor  
7. MOD  
8. MFX  
9. Delay  
10. Chorus  
11. Reverb  
12. EQ  
13. Assigns 1–8  
14. Pedal/GK controls on the patch  
15. Master (output, tuning, V-LINK, EZ)

Each group, when opened, shows every mapped parameter of that block. Type-gated effect fields stay hidden until that type is selected. Scope chip: 🟠 working copy.

The conversation sits on the right. It can ask how the patch stands, compare patches, or propose patch writes and a USER save.

## Instrumento

Same layout. Groups start collapsed and cover every mapped system block: common (including GK set select, output, MIDI/USB, guitar/bass where mapped), pedal-wide pedals, and GK sets 1–10. The current instrument/GK starting points remain available inside the first groups. Scope chip: 🔵 system.

A manual system write shows a pedal-wide confirm that names the field. Guitar/Bass keeps the high-impact warning. The AI uses the conversation card instead of a second dialog.

LCD contrast and auto power off stay unmapped.

## AI conversation

Available only after sign-in, connect, and a confirmed reading.

Owner can type:

- a request (“more delay, leave the amp”)
- a question (“how are we”)
- a comparison (“compare this sound with USER 12”, “USER 3 or USER 8”, “what is the difference between USER 1 and USER 4”)

The browser sends the room scope, the owner text, the UI language, and a snapshot built from confirmed reads. For a comparison, the browser reads the needed USER slot images first and adds those snapshots. Slot reads do not change the sounding patch.

The Hostinger API calls OpenRouter and returns either plain text or a proposal:

```ts
type AiReply =
  | { kind: 'text'; text: string }
  | {
      kind: 'proposal';
      text: string;
      changes: Array<{ fieldId: string; value: string | number | boolean }>;
      saveSlot?: number;
    };
```

`fieldId` is a stable id from the device-layer catalog (`patch.delay.delayEffectLevel`, `system.common.gkSetSelect`). The API rejects unknown ids. The browser also rejects a proposal whose fields are outside the open room.

The conversation card lists each change in the UI language, with old and new values. Confirm writes through the session queue, then reads back. Cancel drops the proposal. A save, when present, runs only after the field writes succeed.

The AI never sends raw SysEx. The AI never writes while a queue operation is in flight or the session is blocked.

## Writes and storage

- One operation at a time.
- Verified DT1, then readback.
- Temporary-patch edits vanish when another patch is loaded.
- Save never targets factory banks.
- Manual save on Palco and Som stays explicit.
- AI save still needs Confirm.
- Timeout or mismatch blocks edits until Read again.
- Chat text leaves the computer: browser → Hostinger → OpenRouter. Pedal edits stay on the browser and the pedal.

## Failures

| Case | Screen |
| --- | --- |
| Not signed in | Sign-in form |
| No Web MIDI | Existing browser gate |
| Cable dropped | Ask to connect again |
| Empty Palco grid | Point to Som |
| Write timeout or mismatch | Block edits until Read again |
| AI field unknown or out of room | Refuse; write nothing |
| Hostinger or OpenRouter down | Conversation error; MIDI rooms keep working |
| Effects mix all zero | Effects fader stays at 0 |

## Secrets

- OpenRouter key: server env / protected file only.
- Owner password: stored as a hash on the server. Recoverable copy only in the owner’s protected local store, never in git, chat, Markdown, or OneDrive plaintext.
- Vault notes record secret ids and storage references, not values.
- Local development may read the same protected files. The SPA never receives the OpenRouter key.

## Language and docs

UI strings through `t()` / `useT()`. Code, comments, and docs in English. After implementation, `docs/current/show-setup.md` becomes the SoT for Palco / Som / Instrumento. README, AGENTS.md, glossary, recipes, and `.cursor/rules/` drop “No AI” and GitHub Pages as the product host.

## Verification

App: `npm run check:copy`, `npm run typecheck`, focused tests for routes, room scope, proposal validation, compare-without-load, auth rejection, and copy.

Hardware, on the owner’s Windows PC with the GR-55 plugged in, Chrome, this plan’s Hostinger or local HTTPS/localhost origin:

1. Sign in, connect, land on Palco.
2. Som: open Delay, change level by hand, hear/read back.
3. Som: ask how the patch stands; no write.
4. Som: request a delay change, Confirm, readback.
5. Som: compare sounding patch with another USER slot; sounding slot stays put.
6. Instrumento: a Som-scoped proposal cannot write a system field.
7. Palco: load the named sound, move faders, mute Effects.

Simulated pedal covers the same path in development. Hardware rows stay open until recorded in the capability matrix.

## Out of scope

- Collection library import
- iPad / native MIDI bridge
- Setlist order
- String meters
- New recipes
- Multi-device support
- Storing setup, chat history, or setlists in the browser
- Public multi-user billing
- Palco conversation
