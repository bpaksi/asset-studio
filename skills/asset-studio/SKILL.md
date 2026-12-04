---
name: asset-studio
description: Drive the story-neutral asset-studio CLI and local review studio: set the work folder, inspect needs, render voice/pictures/avatars in studio or AI mode, send redo notes, run technical QA, export finished assets, and audition voices.
---

# asset-studio

Drives `@asset-studio/cli` (`npx asset-studio` or `pnpm exec asset-studio`) against any `asset-job.json`. Never read, copy, or log `GEMINI_API_KEY`—rely only on keys already present in the user's environment.

## 1. Set or verify the work folder

Every command except `config` and `studio` requires a work folder (`AS-CONFIG-1` otherwise):

```sh
asset-studio config get workFolder
asset-studio config set workFolder <path>
```

You can also override for a single run with `--work-folder <path>`.

## 2. Inspect needs

```sh
asset-studio needs <asset-job.json> [--json]
```

## 3. Render assets (studio or AI mode)

1. **Ask once:** studio mode (hand-supplied masters, no `--ai`) or AI mode (`--ai`).
2. **Spend notice before paid calls:** tell the user *"Rendering can spend real API quota on Gemini"* and wait for confirmation (skip notice when `ASSET_STUDIO_FAKE_PROVIDERS=1`).
3. Run:
   - Voices & pictures: `asset-studio render <asset-job.json> [--only voice|picture] [--ai] [--skip-missing-masters]`
   - Talking avatars (contract v3, requires Rhubarb Lip Sync): `asset-studio render <asset-job.json> --only avatar [--ai]`
4. **Stop on the first non-zero exit** and show the exact error code (`AS-*`). Never retry silently or fall back between modes.

## 4. Redo an asset

When the user says `"redo <ID>: <note>"`:

```sh
asset-studio reject <asset-job.json> <ID> --note "<note>"
```

Then offer to re-render in the same mode the asset came from (after the spend notice). The note stays in `notes.json` until a new draft replaces it.

## 5. Review in Studio (human approval only)

```sh
asset-studio studio --job <asset-job.json>
```

Opens the `127.0.0.1` review studio (needs list, audio/caption playback, glow mask soft-brush editor, portrait chin-line editor, and Painting camera editor). **Never** call `asset-studio approve` on the user's behalf unless they explicitly instruct you to approve a specific ID.

## 6. Technical QA & Export

```sh
asset-studio qa <asset-job.json> [--drafts] [--max-kb <n>] [--json]
asset-studio export <asset-job.json> --out <folder> [--drafts] [--strict] [--max-kb <n>]
```

Only `final` assets export by default (`--drafts` includes drafts for playtesting). `camera.json` and contract v3 `avatars/<id>/` folders are exported alongside `export-index.json`.

## 7. Audition a voice

To audition a speaker/voice/style on a single short line without touching a real story's work folder:

1. Write a minimal 1-line `asset-job.json` in a temp folder with the desired `voice.provider` (`gemini-tts`), `voice.voiceId`, `voice.style`, and sample line text (`moods: []`).
2. Confirm spend with the user, then run `asset-studio render <tmp-job.json> --only voice --work-folder <tmp-work>`.
3. Open or play the resulting `.m4a` draft from `<tmp-work>/<story>/store/`.
