# GR-55 collection library — design

**Date:** 2026-12-26  
**Status:** Approved design, pending implementation  
**Scope:** Import the GR-55 reference pack into the repo as an agent-readable library. No app behavior change.

## Goal

A clean clone of Rigbench must contain the full context of the nine source files currently outside the repo, in a form coding agents can read. The OneDrive folder is the import source only.

Source folder: `C:\Users\ferre\OneDrive\Documents\GR55`

| Source file | Kind |
| --- | --- |
| `GR-55_OM.pdf` | Roland Owner’s Manual, English |
| `GR-55_PT.pdf` | Roland Owner’s Manual, Portuguese |
| `GR-55_PA.pdf` | Roland patch list |
| `GR-55_PCM_Tone_List.pdf` | Roland PCM tone list |
| `GR-55_Additional_PatchList.pdf` | Roland additional patch list |
| `ENCICLOPÉDIA DEFINITIVA ROLAND GR-55 — Centro de Conhecimento Técnico, Comunidade & 10 Tutoriais.txt` | Community notes, Portuguese |
| `Guia Avançado de Palco & Estúdio — Roland GR-55 (Roteamento, Piezo_Nylon e Uso Real).txt` | Community notes, Portuguese |
| `Guia Completo Online — Roland GR-55 (Manuais, Softwares, Blogs e Dicas).txt` | Community notes, Portuguese |
| `Resumos Estruturados — Vídeos Populares do YouTube (Roland GR-55).txt` | Community notes, Portuguese |

Success: an agent on a clean clone can open the collection index and read the context of all nine files without the OneDrive folder.

## Decisions (locked)

- Public Git, plain Git objects, no Git LFS.
- Restore `docs/gr55-collection/` and track it.
- Library only: pointers from live docs; do not update product SoT from this pack.
- PDF filenames match the long names already cited in `docs/current/gr55-config-scope.md`.
- Full-text transcripts of all five PDFs.
- Community notes translated to English; Portuguese originals kept beside them.
- The app must not read PDFs, transcripts, or notes at runtime.

## Layout

```
docs/gr55-collection/
  README.md
  AGENTS.md
  manuals/
    GR-55 Owner's Manual (EN).pdf
    GR-55 Owner's Manual (PT-BR).pdf
    GR-55 Patch List (PA).pdf
    GR-55 Tone List (PCM).pdf
    GR-55 Additional Patch List.pdf
  transcripts/
    manuals/
      owners-manual-en.md
      owners-manual-pt-br.md
      patch-list-pa.md
      tone-list-pcm.md
      additional-patch-list.md
    notes/
      encyclopedia.md
      stage-studio-guide.md
      online-guide.md
      youtube-summaries.md
      pt/
        encyclopedia.txt
        stage-studio-guide.txt
        online-guide.txt
        youtube-summaries.txt
```

Filename map, manuals:

| Source | Tracked PDF | Transcript |
| --- | --- | --- |
| `GR-55_OM.pdf` | `manuals/GR-55 Owner's Manual (EN).pdf` | `transcripts/manuals/owners-manual-en.md` |
| `GR-55_PT.pdf` | `manuals/GR-55 Owner's Manual (PT-BR).pdf` | `transcripts/manuals/owners-manual-pt-br.md` |
| `GR-55_PA.pdf` | `manuals/GR-55 Patch List (PA).pdf` | `transcripts/manuals/patch-list-pa.md` |
| `GR-55_PCM_Tone_List.pdf` | `manuals/GR-55 Tone List (PCM).pdf` | `transcripts/manuals/tone-list-pcm.md` |
| `GR-55_Additional_PatchList.pdf` | `manuals/GR-55 Additional Patch List.pdf` | `transcripts/manuals/additional-patch-list.md` |

Filename map, notes:

| Source | English transcript | Portuguese original |
| --- | --- | --- |
| `ENCICLOPÉDIA DEFINITIVA ROLAND GR-55 — Centro de Conhecimento Técnico, Comunidade & 10 Tutoriais.txt` | `transcripts/notes/encyclopedia.md` | `transcripts/notes/pt/encyclopedia.txt` |
| `Guia Avançado de Palco & Estúdio — Roland GR-55 (Roteamento, Piezo_Nylon e Uso Real).txt` | `transcripts/notes/stage-studio-guide.md` | `transcripts/notes/pt/stage-studio-guide.txt` |
| `Guia Completo Online — Roland GR-55 (Manuais, Softwares, Blogs e Dicas).txt` | `transcripts/notes/online-guide.md` | `transcripts/notes/pt/online-guide.txt` |
| `Resumos Estruturados — Vídeos Populares do YouTube (Roland GR-55).txt` | `transcripts/notes/youtube-summaries.md` | `transcripts/notes/pt/youtube-summaries.txt` |

## Roles

| Layer | Role |
| --- | --- |
| PDF | Visual source of truth for the official manuals |
| Manual transcript | Agent-readable extract, original language of the PDF |
| English note | Agent-readable community context |
| Portuguese note | Source of the translation; kept for fidelity checks |
| Collection `README.md` | Index: what to read first |
| Collection `AGENTS.md` | Rules for this subtree |

## Precedence

Highest wins. If two layers disagree, stop and use the higher one.

1. Code, `docs/current/`, root `AGENTS.md`
2. English Owner’s Manual PDF and its transcript
3. Other official manual PDFs and transcripts
4. Community notes (unverified)

Community notes are not hardware evidence. Open rows in `docs/current/capability-matrix.md` stay open. Instrument profiles, recipes, and product copy stay unchanged.

## Transcript rules

### Official manuals

- Extract the full text of each PDF into one Markdown file.
- Keep the PDF’s original language. Do not translate the Portuguese Owner’s Manual.
- Mechanical extraction only (`pdftotext` or equivalent). Do not rewrite, summarize, or “correct” the manual.
- Header on every manual transcript:
  - source PDF path
  - language
  - extraction date
  - “If this transcript disagrees with the PDF, the PDF wins.”
  - “Tables and multi-column layout may be imperfect.”
- Mark PDF page boundaries in the transcript (`## Page N`).
- A page with no extractable text becomes the single line `[no extractable text on this page]`. Do not invent content.
- If mechanical extraction fails for a whole PDF, still create the transcript with the header and the failure reason. OCR only if mechanical extraction truly fails.
- If a table is unreadable, leave the extract as-is. The PDF in `manuals/` is the tie-breaker.

### Community notes

- Copy each original `.txt` unchanged into `transcripts/notes/pt/`.
- Translate each note to English in the matching `.md`.
- Translation stays faithful. Do not add facts, recipes, or SysEx addresses.
- Keep panel terms as the pedal shows them: `SYSTEM`, `GK SETTING`, `Play Feel`, `PU TYPE`, and the same class of labels.
- If a phrase is ambiguous, translate literally. The Portuguese original resolves it.
- Header on every English note:
  - source filename
  - “Unverified community notes.”
  - “Not product SoT. Not capability-matrix evidence.”
- Mentions of GR-55 FloorBoard stay as historical community-tool references. Do not add FloorBoard XML, skins, or GPL text.

## Collection docs

`docs/gr55-collection/README.md` (English) lists every file, the reading order, and the precedence above.

`docs/gr55-collection/AGENTS.md` (English) states:

- The app never reads this tree.
- Agents read transcripts; PDFs are the visual source.
- Community notes are unverified.
- Hardware claims still go through `docs/current/capability-matrix.md`.
- Do not invent SysEx addresses from these files.
- Future `.g5l` / `.mid` pairs, if added later, still must not be renamed without their name-paired partner.
- No GPL FloorBoard material.

Root agent docs currently point at `docs/gr55-collection/AGENTS.md`. That file does not exist on disk today. This work creates it.

## Repository policy

Remove `docs/gr55-collection/` from `.gitignore`. Track PDFs, transcripts, notes, `README.md`, and `AGENTS.md`.

Rules that stay:

- The library is not application code.
- The app does not import or fetch these files.

Rules that change:

- Drop “Never `git add` it” and “gitignored binary library”.
- The collection is versioned and present on a clean clone.
- Agents use the transcripts as reference context.

Update these live docs so they match (English, one pointer per topic, no second story):

- `.gitignore`
- root `AGENTS.md` (data-library hard rule, Where to work, Documentation index)
- `README.md` (the “it is not in git” sentence)
- `docs/README.md`
- `docs/current/README.md` (Roland manuals now exist in the clone)
- `docs/current/gr55-config-scope.md` only if a cited filename would otherwise drift. The long PDF names already match this design.
- `.cursor/rules/` if any rule still says the collection is gitignored or absent from git

Credits, in `README.md` and the collection `README.md`:

- Official PDFs are Roland manuals. Rigbench is not affiliated with Roland.
- Community notes are third-party unverified material.

Out of scope for this change:

- `docs/current/` product facts, capability-matrix rows, `instrumentProfiles.ts`
- App UI, routes, MIDI, protocol
- A distilled digest of the four notes
- Patch or MIDI binary libraries (`.g5l`, `.mid`)
- Translating the Portuguese Owner’s Manual into English

## Verification

- Five PDFs exist under `manuals/` with the long names.
- Five manual transcripts exist and are non-empty.
- Four English notes and four Portuguese originals exist.
- `.gitignore` no longer ignores the collection.
- Live docs no longer say the collection is gitignored or “not in git”.
- `git check-ignore` does not match a collection PDF.
- No new app import of collection files.
- No UI test: the screen does not change.
- `npm run check:copy` and `npm run typecheck` only if an app file is touched. The plan is not to touch app files.

## Done

A clean clone contains the collection index, the five PDFs, the five manual transcripts, the four English notes, and the four Portuguese originals. An agent can read that context without the OneDrive folder.
