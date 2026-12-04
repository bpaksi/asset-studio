# P3 Plan: Hardening 0.2.x, Shipping 0.3, and Folding Studio Workflows into asset-studio

Status: **Proposed (2026-12-04)**. Consolidates all open gaps from `0.2.2`, the remaining `0.3` milestones from [P2](P2-asset-studio.md), and the professional game-studio creation & iteration workflow defined in [docs/studio-workflow.md](../docs/studio-workflow.md).

## Why this plan exists

`asset-studio` `0.2.2` shipped the core pipeline (job contract, content-addressed store, CLI, Gemini voice/image adapters, basic Studio review page, atomic export). During real production use (Bloodtower 1.0 art run), several practical gaps forced workarounds outside `asset-studio`:

1. **Platform & pipeline blockers:** macOS-only `afconvert` blocked Linux workers (`#34`); cache-only voice renders still required `GEMINI_API_KEY` (`#35`); no programmatic `render`/`export` library API and rigid `AS-GLOW-2`/`AS-ID-3` failures (`#39`); missing output QA and `AS-FAKE-3` Studio warning (`#36`, `#37`).
2. **Missing studio iteration ergonomics:** No take/version history UI (`#45`), no contact sheet or A/B comparison to catch cross-asset drift (`#46`), no visual redlining or audio timestamp notes (`#47`), no LUFS mastering/waveform QA (`#48`), no structured art bible or cross-asset reference chaining (`#49`), and no multi-candidate `--takes` or `--dry-run` spend guardrails (`#50`).

---

## Phase 0 — 0.2.x Hardening & Platform Parity

Fixes every known bug and operational blocker from `0.2.2` before expanding contracts.

| Step | Issue | Scope | Key Acceptance |
| --- | --- | --- | --- |
| **H1** | [#34](https://github.com/bpaksi/asset-studio/issues/34) | Cross-platform audio conversion (`ffmpeg`/`ffprobe` fallback) | Voice render and duration measurement succeed on Linux/macOS/Windows when `ffmpeg` or `afconvert` is present; `AS-VOICE-7` only when neither exists. |
| **H2** | [#35](https://github.com/bpaksi/asset-studio/issues/35) | Cache-first voice render | 100% `tts-cache/` hits succeed without `GEMINI_API_KEY` or remote calls. |
| **H3** | [#36](https://github.com/bpaksi/asset-studio/issues/36) | Studio `AS-FAKE-3` warning | Approving fake-provider assets in Studio displays and logs `AS-FAKE-3`. |
| **H4** | [#37](https://github.com/bpaksi/asset-studio/issues/37) | Automated technical QA gate (`asset-studio qa` / `export --strict`) | Validates dimensions, aspect ratio, file-size budgets, and glow-mask grayscale/alignment; blocks strict export on violation. |
| **H5** | [#38](https://github.com/bpaksi/asset-studio/issues/38) | Protected release environment + manual live Gemini smoke | `release.yml` uses a reviewer-gated GitHub environment; `pnpm smoke:live` verifies real Gemini TTS & Image endpoints on demand. |
| **H6** | [#39](https://github.com/bpaksi/asset-studio/issues/39) | Programmatic `renderJob`/`exportJob` API + `AS-GLOW-2`/`AS-ID-3` handling | Typed library exports in `@asset-studio/cli`; `--skip-missing-masters` option for studio mode; documented multi-profile variant export keys. |

---

## Phase 1 — Release 0.3 (P2 S10–S15)

Completes the talking-avatar and `<Painting>` roadmap from [P2](P2-asset-studio.md).

| Step | Issue | Scope |
| --- | --- | --- |
| **S10** | [#40](https://github.com/bpaksi/asset-studio/issues/40) | Asset contract v3 (`chin` line in avatar manifest & export index) |
| **S11** | [#41](https://github.com/bpaksi/asset-studio/issues/41) | Talking avatars (`render --only avatar`, Rhubarb lip-sync alignment, contract v3 export) |
| **S12** | [#42](https://github.com/bpaksi/asset-studio/issues/42) | AI mode for 8 anchor-masked mouth frames + AI-proposed `chin` |
| **S13** | [#43](https://github.com/bpaksi/asset-studio/issues/43) | `<Painting>` player (7 named moves, drawn camera track v1, glow flicker) + Studio Painting/Glow/Chin editor |
| **S14–S15** | [#44](https://github.com/bpaksi/asset-studio/issues/44) | Standalone `asset-studio` agent skill, voice auditioning, and `0.3.x` npm release |

---

## Phase 2 — Release 0.4: Studio Production Workflow (P3)

Folds professional game-studio creation, iteration, review, and QA practices ([docs/studio-workflow.md](../docs/studio-workflow.md)) directly into `asset-studio`.

| Step | Issue | Scope | Contract / Package Touches |
| --- | --- | --- | --- |
| **W1** | [#45](https://github.com/bpaksi/asset-studio/issues/45) | Multi-stage lifecycle (`concept`/`greybox` → `draft` → `in-review` → `final` / `archived`) & `takes[]` version history + `asset-studio pick` | `packages/formats` (`indexSchema` additive v2), `packages/cli` (`store`, `needs`, `pick`), `packages/studio` |
| **W2** | [#49](https://github.com/bpaksi/asset-studio/issues/49) | Structured Art Bible (`style.negative`, `palette`, `lighting`, `safeZones`, per-kind overrides) & cross-asset `referenceAssets` dependency chaining | `packages/formats` (`jobSchema` additive), `packages/cli/src/ai/**` |
| **W3** | [#48](https://github.com/bpaksi/asset-studio/issues/48) | Audio mastering & QA pipeline (per-kind LUFS normalization, true-peak/clipping check, silence trimming, Studio waveform player) | `packages/formats`, `packages/cli/src/voice/**`, `packages/studio` |
| **W4** | [#46](https://github.com/bpaksi/asset-studio/issues/46) | Studio visual review: Contact sheet grid, side-by-side / swipe A/B take compare, and toggleable in-context safe-zone overlays | `packages/studio/**` |
| **W5** | [#47](https://github.com/bpaksi/asset-studio/issues/47) | Visual redlining (pinned image bounding boxes/markers) & timestamped audio annotations in `notes.json` + AI prompt injection | `packages/formats` (`notesSchema`), `packages/cli/src/ai/**`, `packages/studio/**` |
| **W6** | [#50](https://github.com/bpaksi/asset-studio/issues/50) | Multi-candidate `--takes N`, batch review actions in Studio/CLI, and `--dry-run` / `--max-cost` spend guardrails | `packages/cli/src/render/**`, `packages/studio/**` |

### Compatibility & Non-Negotiables

- **Additive contracts:** All `asset-job.json`, `index.json`, and `notes.json` additions remain backward-compatible with `0.2.x` jobs and work folders.
- **Human-only final gate:** Automation never promotes an asset to `final`.
- **Story-neutral & offline-testable:** Every new feature ships with deterministic fake-provider unit tests and zero paid API calls in CI.
