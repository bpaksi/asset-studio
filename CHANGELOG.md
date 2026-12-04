# Changelog

## 0.5.0

Studio UI makeover and end-to-end workflow release across `@asset-studio/formats`, `@asset-studio/player`, `@asset-studio/cli` and `@asset-studio/studio` (PR #61):

- **Pro Dark Creative Suite Studio UI:** redesigned `@asset-studio/studio` with a 5-step guided workflow progress meter (Pack & Needs, Render, Review, QA Gate, Pack / Export), live completion bars, and a collapsible workflow output console.
- **Pack Finder & Host Hooks:** added `GET /api/packs`, `POST /api/packs/open`, and optional `StudioHost` (`listPacks`, `preparePack`, `packStory`) on `StudioOptions` so host repos (like Bloodtower) can plug in pack discovery, job refresh, and packing directly inside Studio.
- **In-UI Workflow Actions & Spend Guardrails:** added `POST /api/workflow/render`, `POST /api/workflow/qa`, `POST /api/workflow/pack`, and exported `estimateRenderCost` from `@asset-studio/cli`. Paid AI renders automatically run a free dry-run cost estimate and require explicit confirmation with an editable `--max-cost` cap.
- **Responsive Aspect-Ratio-Locked Inspect/Preview Stage:** added a viewport preset selector with Fit to Window (default), 1:1 Native, Samsung TV (1024×600), iPad Landscape (1024×768), Desktop HD (1280×720), Full HD (1920×1080), Mobile Portrait (390×844), and Custom W×H, keeping overlays aligned at every scale.

## 0.4.0

Phase 2 studio production workflow release across `@asset-studio/formats`, `@asset-studio/player`, `@asset-studio/cli` and `@asset-studio/studio` (P3 W1–W6; PRs #51, #58, #59; closes #45–#50):

- **Multi-stage lifecycle & `takes[]` version history (W1 / #45):** additive `stage` (`concept`, `greybox`, `draft`, `in-review`, `final`, `archived`) and preserved `takes[]` history on `index.json`; added `pickTake`, `setStage`, and `asset-studio pick <job> <id> --take <n>`.
- **Structured Art Bible & cross-asset `referenceAssets` chaining (W2 / #49):** extended `job.style` (`negative`, `palette`, `lighting`, `framing`, `byKind`), `profiles[].safeZones`, and cycle-checked `referenceAssets[]` with topological AI rendering and automatic upstream image attachment.
- **Audio LUFS mastering & QA (W3 / #48):** pure-TS PCM16 `measurePcm16`, `trimSilencePcm16`, and `normalizePcm16` wired into voice rendering (`job.audio` targets + `audioMetrics`), plus `AS-QA-6` (clipping) and `AS-QA-7` (LUFS deviation > 3 LU) checks in `asset-studio qa`.
- **Studio visual review upgrade (W4 / #46):** Contact Sheet grid with multi-select batch actions, A/B take comparison & take picker, toggleable safe-zone overlays (TV 90%, 8:9 center crop, lower-third caption band, custom profile zones), and audio LUFS/peak readout.
- **Visual redlining & timestamped audio annotations (W5 / #47):** `annotations.json` (`annotationSchema`), `addAnnotation` / `readAnnotations`, Studio redline bounding-box overlays, and automatic formatted redo notes in `notes.json`.
- **Multi-candidate generation, spend guardrails & batch review (W6 / #50):** `--takes <n>`, `--dry-run`, and `--max-cost <usd>` (`AS-BUDGET-1`) on `render`, plus `POST /api/batch` and `POST /api/stage` in Studio.
- **Workflow documentation:** added `docs/studio-workflow.md` and `plans/P3-studio-workflow.md`.

## 0.3.0

Phase 1 release across `@asset-studio/formats`, `@asset-studio/player`, `@asset-studio/cli` and `@asset-studio/studio` (P2 S10–S15; PRs #55, #56; closes #40–#44):

- **Asset contract v3 (`chin`, S10 / #40):** optional `chin` (`0..1` from top) on `avatarManifestSchema` and `indexEntrySchema` (backwards-compatible with v1/v2 folders), `setChin` CLI library helper, and `chin` exported in `export-index.json`.
- **Talking avatars & Rhubarb alignment (S11 / #41):** `talkingAvatarSpecs(job)` derives talking avatars only for voiced speaker+mood pairs; Rhubarb aligner (`RHUBARB_PATH` / `PATH`, `AS-ALIGN-1` when missing, fake aligner under `ASSET_STUDIO_FAKE_PROVIDERS=1`); `render --only avatar` builds contract v3 folders validated by `validateAvatar`; `export` copies `avatars/<folder>/`.
- **AI mouth frames & proposed `chin` (S12 / #42):** `render --only avatar --ai` generates 8 mouth edits composited strictly inside the anchor box (`pasteMouthIntoAnchor`, byte-for-byte identical outside) and proposes a draft `chin` on portraits and avatars.
- **`<Painting>` player & Studio editors (S13 / #43):** `<Painting>` component and camera clock in `@asset-studio/player` (7 named moves, drawn camera-track contract v1, CSS transforms only, 1–2 Hz organic glow flicker with reduced-motion support); Studio Painting Camera Editor (`camera.json`, exported by `export`), portrait Chin Line editor, and soft-brush canvas Glow Mask painter.
- **Standalone `asset-studio` agent skill (S14 / #44):** added `skills/asset-studio/SKILL.md` with installation instructions in `README.md`.
- **CI Node 24 actions:** upgraded `actions/checkout@v7`, `pnpm/action-setup@v6`, and `actions/setup-node@v6`.

## 0.2.3

Phase 0 hardening release across `@asset-studio/formats`, `@asset-studio/player`, `@asset-studio/cli` and `@asset-studio/studio` (PR #52; closes #34–#39):

- **Cross-platform audio conversion (#34):** prefers macOS `afconvert`/`afinfo` and falls back to `ffmpeg`/`ffprobe` on Linux and Windows (or macOS without `afconvert`), throwing `AS-VOICE-7` only when neither backend is installed.
- **Cache-first voice render (#35):** checks `tts-cache/` before instantiating the remote TTS provider, so 100% cached voice renders succeed without `GEMINI_API_KEY`.
- **Studio `AS-FAKE-3` warning (#36):** approving an asset from `fake.json` in `@asset-studio/studio` logs `AS-FAKE-3` and displays a warning banner in the UI.
- **Technical QA gate (#37):** new `asset-studio qa <job> [--drafts] [--max-kb <n>] [--json]` command and `export --strict [--max-kb <n>]` flag validating store hashes (`AS-QA-1`), profile/index pixel dimensions (`AS-QA-2`), optional image byte budgets (`AS-QA-3`), glow-mask grayscale (`AS-QA-4`), and glow/painting size alignment (`AS-QA-5`).
- **Release environment gate & live smoke (#38):** `release.yml` runs in the reviewer-gated `release` GitHub environment (`main` only); added opt-in manual `pnpm smoke:live -- --confirm-spend`.
- **Programmatic library APIs & studio-mode flags (#39):** exported `renderJob`, `exportJob`, `qaJob`, and `readLedger` from `@asset-studio/cli`; added `--skip-missing-masters` to `render` for graceful studio-mode `AS-GLOW-2` handling; documented multi-profile variant ID guidance in `docs/export-contract.md`.

## 0.2.2

First full release of all four packages together: `@asset-studio/formats`, `@asset-studio/player`, `@asset-studio/cli` and `@asset-studio/studio`, all at `0.2.2`, published by the release workflow with provenance. The 0.2.1 run published only formats and player; npm refused cli (a trusted-publisher setting did not match) and studio was never attempted. So the first real release of `@asset-studio/cli` and `@asset-studio/studio` is 0.2.2, and formats and player 0.2.2 are unchanged from 0.2.1. The content below is the same as 0.2.1.

### For consumers (P2 S2 to S8)

- **Job contract v1** (`@asset-studio/formats`): one `asset-job.json` per story with cast, lines, pictures, moments and sounds, `jobSchema`, `derivedIds` (every asset the job implies, with built ids such as `portrait.<speaker>`), the export index schema, notes and camera-edit schemas. See `docs/job-contract.md` and `docs/export-contract.md`.
- **CLI** (`@asset-studio/cli`, bin `asset-studio`): `config`, `needs`, `render`, `approve`, `reject`, `export` and `studio`. Work happens in a work folder you choose (`config set workFolder <path>` or `--work-folder`): a content-addressed store, an `index.json` with a status per asset id (`missing`, `draft`, `final`, `rejected`) and `notes.json` for "redo" notes. The store is safe against two processes at once.
- **Voice**: lines are rendered through a TTS provider (Gemini first) into a WAV master and an m4a draft, with pause markers such as `[pause 0.4]`. Needs `GEMINI_API_KEY`, and macOS `afconvert` for the m4a. Failed lines are logged with their id and an `AS-VOICE-*` code.
- **Pictures and glow masks**: a source image is kept as a master and sized per profile into WebP; glow masks are checked and sized to match their picture; mood stills are built from cast portraits.
- **AI mode** (`render --ai`): fills missing pictures, mood stills and glow masks as drafts through an image provider (Gemini first). It never makes a final, never regenerates a final asset, and remakes a rejected asset only when it has a redo note. Errors log `AS-AI-*` with the id and the run continues.
- **Studio review** (`@asset-studio/studio`): a local web page on 127.0.0.1 to look, listen, approve and reject. It changes the work folder only through the CLI library. Start it with `asset-studio studio` (install both packages).
- **Export**: `export <job> --out <folder>` copies final assets (drafts with `--drafts`) under content-hashed names with an `export-index.json` carrying each asset's kind, size and status.
- **Fake providers**: `ASSET_STUDIO_FAKE_PROVIDERS=1` renders voice and `--ai` media with no key, network or `afconvert`, for CI and install checks. Output is placeholder media (`AS-FAKE-1`); use a separate work folder for it.
- Install: `npm install --save-dev @asset-studio/cli` (add `@asset-studio/studio` for the review page). Node 22 or later. Try it on `examples/lantern-tale/asset-job.json`.

## 0.2.1 (partial: formats and player only)

Intended as the first release of all four packages together: `@asset-studio/formats`, `@asset-studio/player`, `@asset-studio/cli` and `@asset-studio/studio`, all at `0.2.1`, published by the release workflow with provenance. `@asset-studio/cli` and `@asset-studio/studio` first went public at 0.2.2; only `0.2.1-bootstrap.0` throwaways exist for 0.2.1. Formats and player 0.2.0 were published by hand and stay on npm. Player is unchanged in 0.2.1. Formats adds the job contract schemas (`jobSchema`, `derivedIds`, the index, notes and camera-edit schemas), additively; nothing existing changes.

Only formats and player 0.2.1 were published; cli and studio 0.2.1 never reached npm (see 0.2.2).

(The 0.2.1 notes for consumers are the same as 0.2.2 above.)

### For Bob: first publish of cli and studio

Done 2026-11-09: both bootstrap versions published and trusted publishers added.

npm trusted publishers can only be added to a package that exists, and cli and studio are not on npm yet. Do this once, in order:

1. Merge the release-prep PR. On an up-to-date `main`, with an npm login that can publish to `@asset-studio`:
   ```sh
   pnpm install --frozen-lockfile
   ```
2. Set the two packages to a throwaway version, without committing it, and hand-publish them:
   ```sh
   for p in cli studio; do (cd packages/$p && npm version 0.2.1-bootstrap.0 --no-git-tag-version); done
   pnpm --filter ./packages/cli pack --pack-destination /tmp/boot
   pnpm --filter ./packages/studio pack --pack-destination /tmp/boot
   npm publish /tmp/boot/asset-studio-cli-0.2.1-bootstrap.0.tgz --access public --tag bootstrap
   npm publish /tmp/boot/asset-studio-studio-0.2.1-bootstrap.0.tgz --access public --tag bootstrap
   git checkout packages/cli/package.json packages/studio/package.json
   ```
   `pnpm pack` rewrites `workspace:*` to the versions in the tree, so the studio bootstrap tarball depends on `@asset-studio/cli@0.2.1-bootstrap.0`. Nobody should install these two. npm set `latest` to the bootstrap version anyway (a package's first publish gets `latest`); 0.2.2 moved it.
3. On npmjs.com add a Trusted Publisher to `@asset-studio/cli` and `@asset-studio/studio` (user `bpaksi`, repository `asset-studio`, workflow `release.yml`, no environment, allow `npm publish`). Formats and player already have theirs.
4. Run the **release** workflow on `main` (the 0.2.1 run was partial; 0.2.2 published all four). It refuses to run if any of the four versions is already on npm, then publishes formats, player, cli, studio with provenance.
5. Optionally `npm deprecate '@asset-studio/cli@0.2.1-bootstrap.0' 'bootstrap only'` (same for studio).

See `docs/releasing.md`.

## 0.2.0 — released (formats and player, by hand)

### Renamed to asset-studio

- The packages are now `@asset-studio/formats`, `@asset-studio/player` and `@asset-studio/cli`. Exports, schemas and behaviour are the same as 0.1.0. The asset contract keeps its name and its v2 number.
- The repo moved from `bpaksi/talking-avatar` to [`bpaksi/asset-studio`](https://github.com/bpaksi/asset-studio). GitHub redirects the old URL.
- Migrating: replace `@talking-avatar/` with `@asset-studio/` in `package.json` and imports, and pin `0.2.0`. Nothing else changes.

### For Bob: deprecate the old names

Run once `@asset-studio/formats@0.2.0` and `@asset-studio/player@0.2.0` are on npm (needs an npm login with publish rights on `@talking-avatar`):

```sh
npm deprecate '@talking-avatar/formats@*' "Renamed to @asset-studio/formats. Install @asset-studio/formats@0.2.0 or later; the API is unchanged."
npm deprecate '@talking-avatar/player@*' "Renamed to @asset-studio/player. Install @asset-studio/player@0.2.0 or later; the API is unchanged."
```

Check with `npm view @talking-avatar/formats deprecated` and `npm view @talking-avatar/player deprecated`.

## 0.1.0

### Contract v2: WebP portrait and mouths

- `portrait` and `mouths/*` may be `.webp` or `.png` (WebP preferred for shipped art; it keeps transparency for overlay mode). PNG masters stay in git-ignored `masters/`.
- `@talking-avatar/formats`: `validateAvatar` size and alpha checks accept WebP; new `readWebpInfo` and `readImageInfo` (PNG or WebP); `mouthFileName(shape, extension = "webp")`.
- `@talking-avatar/player`: no loader change; paths are used as given, so `.webp` works.

First release of `@talking-avatar/formats` and `@talking-avatar/player`, for the first consumer (Bloodtower). Follows [asset contract v2](docs/asset-contract.md). `@talking-avatar/cli` is not published yet (`"private": true`).

### Docs

- Camera-track contract v1 **draft** ([issue #7](https://github.com/bpaksi/talking-avatar/issues/7)): optional pan/zoom over a still (`docs/camera-track-contract.md`, JSON Schema, examples). Additive; asset contract v1 stays locked. Not implemented in formats or player. Awaits Bob's approval.
- Camera-track contract v1 **locked** (2026-11-07): moment clock, closed `ease` set, fixed `letterbox-hold-push` prelude, reduced-motion cuts, objects inline on the consumer's moment (no sidecar, no `id` field), shape rules in formats and file rules in the host loader. Built in P2 S9 inside `<Painting>`.

### @talking-avatar/formats

- Zod schemas and types for a character folder: `avatarManifestSchema` (`manifest.json`, with optional `mouthMode`, default `"frame"`), `anchorSchema` (`anchor.json`), and `rhubarbJsonSchema` (Rhubarb timing, now also checking cue order and overlap).
- `validateAvatar(dir)` from `@talking-avatar/formats/node` checks contract rules 1–10 and returns every problem with its rule, file and `line_id`.
- Rhubarb `H` maps to `CONS/EE` when the kit has no `L` (was `EH/AE`), as in the contract.

### @talking-avatar/player

- `<TalkingAvatar manifest lineId baseUrl onEnd />`: plays a line's `.m4a`, samples `audio.currentTime` every animation frame and shows the mouth for the cue at that time (`frame` mode). Captions show the line text without `[pause N]` markup. All mouth frames and timing files load up front. If the browser blocks autoplay, a "Tap to play" button starts the audio.
- `letterAt` and `createMouthClock`, the cue lookup and frame loop behind the component.
- `react` is a peer dependency (`^18.0.0 || ^19.0.0`).
