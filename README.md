# asset-studio

A story-neutral CLI and local web studio that turn a job (a cast, lines, pictures, moments and sounds) into finished media files: voice, pictures, glow masks, AI-drafted art, camera moves for paintings, and talking avatars. The CLI does the work headless, so an agent can drive it. The studio is for looking, listening and approving drafts. Talking avatars (`line.json` played live with `<TalkingAvatar>`) are one part of it.

This repo was `talking-avatar`. From 0.2.0 the packages are published under `@asset-studio`; `@talking-avatar/*` 0.1.0 is deprecated. See [plans/P2-asset-studio.md](plans/P2-asset-studio.md) for the 0.2/0.3 roadmap, [docs/studio-workflow.md](docs/studio-workflow.md) for the asset creation and iteration workflow, and [plans/P3-studio-workflow.md](plans/P3-studio-workflow.md) for the 0.2.x hardening and 0.4 studio-workflow plan.

Status: **0.5.0** published for all four packages — [`@asset-studio/formats`](packages/formats/README.md), [`@asset-studio/player`](packages/player/README.md) (`<TalkingAvatar>` and `<Painting>`, built on [asset contract v3](docs/asset-contract.md)), [`@asset-studio/cli`](packages/cli/README.md), and [`@asset-studio/studio`](packages/studio/README.md). See `docs/sdlc.md`, `docs/lip-sync-best-practices.md`, `plans/` and [CHANGELOG.md](CHANGELOG.md).

```sh
pnpm add @asset-studio/formats@0.5.0 @asset-studio/player@0.5.0
pnpm add -D @asset-studio/cli@0.5.0 @asset-studio/studio@0.5.0
```

Package manager: pnpm. `pnpm check` runs lint, typecheck, and tests. To release: bump all four packages to the same version, merge to `main`, and run the Release workflow. See [docs/releasing.md](docs/releasing.md).

## Agent skill

Install the standalone `asset-studio` skill from [skills/asset-studio/SKILL.md](skills/asset-studio/SKILL.md) by copying or symlinking `skills/asset-studio/` into your repo's `.claude/skills/asset-studio/` (or user skills directory).

License: MIT.
