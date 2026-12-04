# Studio Asset Creation & Iteration Workflow

This document defines how `asset-studio` adapts professional game-studio asset production practices—covering 2D art, voice-over (VO), and sound effects (SFX)—into its story-neutral CLI, work-folder store, and local web studio.

Professional studios treat asset pipelines as **repeatable infrastructure**, not ad-hoc file copying: every asset starts from a structured brief and art bible, moves through explicit creative stages with preserved take history, is reviewed in context (on contact sheets, side-by-side comparisons, and with pinned redlines), passes automated technical QA (dimensions, file budgets, LUFS loudness), and ships through an immutable export gate.

---

## 1. End-to-End Lifecycle

```text
1. Brief & Art Bible   (asset-job.json: style, negative rules, safe zones, referenceAssets, LUFS targets)
        │
        ▼
2. Needs & Dry-Run     (asset-studio needs / render --dry-run --max-cost)
        │
        ▼
3. Generate / Ingest   (Concept / Greybox -> Draft, single or --takes N; studio masters or AI providers)
        │
        ▼
4. Automated Tech QA   (dimensions, aspect ratio, file-size budget, grayscale/alpha, LUFS, true-peak)
        │
        ▼
5. Studio Review       (Contact sheet -> A/B take compare -> Safe-zone overlays -> Visual/Audio redlines)
        │
        ├── Reject / Redo ──► notes.json (structured text + bounding box / timestamp) ──► back to step 3
        │
        ▼ Approve (human-only gate)
6. Immutable Publish   (asset-studio export -> content-hashed files + export-index.json + camera.json)
```

### Production Stages

Instead of collapsing every unfinished asset into a single flat `draft` state, the studio workflow distinguishes:

| Stage | Meaning | Allowed in `--drafts` export? | Allowed in release export? |
| --- | --- | --- | --- |
| `missing` | Declared in job, no take rendered or supplied yet | No | No |
| `concept` / `greybox` | Rough blockout, placeholder, or early composition exploration to validate framing, timing, or scale in-engine | Yes (flagged) | No |
| `draft` | Full-detail candidate take (AI-generated or artist-supplied) awaiting review | Yes | No |
| `in-review` | Candidate queued for director review (e.g., after batch generation or artist drop) | Yes | No |
| `rejected` | Failed creative or technical review; carries structured feedback in `notes.json` | No | No |
| `final` | Human-approved, QA-passing asset locked for shipping | Yes | Yes |
| `archived` | Superseded take retained in the content-addressed store for rollback/provenance | No | No |

*Rule preserved from DEC-384:* **Only a human** (in `@asset-studio/studio` or explicit `asset-studio approve`) promotes a take to `final`. Automation may produce `concept`, `greybox`, `draft`, or `in-review` takes, never `final`.

---

## 2. 2D Art Creation & Iteration Workflow

1. **Art Bible & Structured Briefing (`asset-job.json`):**
   - `style` carries positive art direction (`picture`), explicit exclusions (`negative`), palette/lighting rules, per-kind overrides, and reference sheets (`references`).
   - `profiles` declare exact pixel targets and optional **safe-zone overlays** (e.g., 16:9 TV title-safe margin, 8:9 split-screen center crop, lower-third caption band).
   - **Cross-asset reference chaining (`referenceAssets`):** Derived or multi-phase assets (such as `foe.boss~phase-2` referencing `foe.boss~phase-1`, or matching architectural silhouettes across chapters) declare upstream asset IDs. `render --ai` resolves dependencies in topological order and attaches the approved (or latest) upstream store image automatically.
2. **Multi-Take Exploration (`--takes N`):**
   - For high-visibility assets, generate `N` candidate takes into `takes[]` (backed by the content-addressed `store/`) rather than regenerating serially one blind guess at a time.
3. **Contact-Sheet & In-Context Review (Studio):**
   - **Contact Sheet Grid:** Group thumbnails by `kind`, `speaker`, or tag to spot visual drift, repeated silhouettes, or palette clashes across a set (e.g., comparing all foe tiers or all 5 character moods side by side).
   - **A/B Take Comparison:** Compare any two takes side-by-side or with a swipe slider alongside the redo notes that produced the new take. Pick and promote the winning take without losing older bytes.
   - **In-Context Safe-Zone Overlays:** Toggle framing guides (safe margins, split crops, caption bands, glow-mask screen blend) directly over the preview.
4. **Visual Redlining:**
   - Pin bounding boxes or point markers directly on the image in Studio with specific feedback (e.g., *"crop top of lantern inside safe zone"*, *"remove green tint from cracks"*). Redlines persist in `notes.json` and feed directly into the next AI redo prompt or artist handoff.
5. **Automated Image QA:**
   - Before export (and surfaced in Studio), validate exact profile dimensions, aspect ratio, max byte budget, and strict R=G=B grayscale + aligned dimensions for glow masks.

---

## 3. Voice & Audio Creation & Iteration Workflow

1. **Master Script & Deterministic IDs:**
   - Every voiced line enters `asset-job.json` with a stable ID (`<scene>.<moment>~<variant>`), speaker, mood, and exact text (with `[pause N]` markers). Unvoiced/dynamic lines stay silent captions in the consumer.
2. **Cross-Platform Rendering & Cache-First Execution:**
   - Check `tts-cache/` before initializing remote TTS providers so 100%-cached or imported sessions run offline with zero API keys or spend.
   - Convert PCM WAV masters to shipped `.m4a` (AAC) via macOS `afconvert` **or** cross-platform `ffmpeg`/`ffprobe`, removing the macOS-only bottleneck for Linux workers and CI.
3. **Automated Audio Mastering & QA:**
   - Apply configurable per-kind loudness normalization (e.g., **−18 LUFS** for narration/VO, **−20 LUFS** for SFX/ambience, true peak ≤ −1.0 dBTP) and optional leading/trailing silence trimming.
   - Measure and store duration, integrated LUFS, and true peak in `index.json`; fail QA on clipping, truncated WAVs, or silence-only takes.
4. **Waveform Review, Multi-Take Auditions & Timestamped Notes:**
   - Review lines in Studio with a waveform scrubber, exact caption display, LUFS/peak readout, and multi-take A/B auditioning.
   - Flag retakes with `[startSec, endSec]` timestamped notes in `notes.json` so only the affected line is re-rendered without disturbing approved lines.

---

## 4. Cost Guardrails & Immutable Export

- **Dry-Run & Spend Caps:** `render --dry-run` reports cache hits vs. remote API calls and estimated cost before spending money; `--max-cost <usd>` halts a batch before exceeding a budget.
- **Technical QA Gate:** `asset-studio qa <job>` (and `export --strict`) verifies every shippable asset passes image and audio QA checks before writing the export folder.
- **Atomic Publish:** `export` builds into a sibling staging folder and swaps atomically, shipping only `final` assets (plus `draft`/`concept` when explicitly requested via `--drafts`), never masters, raw WAVs, rejected takes, or credentials.

---

## Related Documents

- [P2 Plan](../plans/P2-asset-studio.md) — 0.2 (shipped) and 0.3 (avatars, `<Painting>`, skill)
- [P3 Plan](../plans/P3-studio-workflow.md) — Implementation roadmap for the studio workflow capabilities above
- [Job Contract](job-contract.md) & [Export Contract](export-contract.md)
