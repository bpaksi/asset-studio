#!/usr/bin/env node
// Opt-in manual live smoke test against real Gemini TTS and Image APIs (H5 #38).
// Never run in CI. Requires GEMINI_API_KEY and explicit --confirm-spend.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

if (!process.argv.includes("--confirm-spend")) {
  console.error(
    "Refusing to call live Gemini APIs without --confirm-spend (this spends real API quota).",
  );
  console.error("Usage: GEMINI_API_KEY=... pnpm smoke:live -- --confirm-spend");
  process.exit(2);
}

if (!process.env.GEMINI_API_KEY?.trim()) {
  console.error("AS-VOICE-1: GEMINI_API_KEY is not set in the environment.");
  process.exit(1);
}

const bin = resolve(import.meta.dirname, "../packages/cli/dist/bin/main.js");
const root = mkdtempSync(join(tmpdir(), "as-smoke-live-"));
const work = join(root, "work");
const jobPath = join(root, "asset-job.json");

const job = {
  schema: 1,
  story: "smoke-live",
  source: `sha256:${"0".repeat(64)}`,
  style: { picture: "muted oil painting, lantern light, simple silhouette" },
  profiles: { card: { width: 512, height: 512 } },
  cast: [
    {
      id: "narrator",
      name: "Narrator",
      voice: {
        provider: "gemini-tts",
        voiceId: "Charon",
        style: "calm storyteller",
      },
      moods: [],
    },
  ],
  lines: [
    { id: "smoke.01~vo-01", speaker: "narrator", text: "The lantern holds." },
  ],
  pictures: [
    {
      id: "painting.lantern",
      kind: "painting",
      profiles: ["card"],
      prompt: "an iron lantern on a wet stone wall at dusk",
    },
  ],
  moments: [],
  sounds: [],
};

try {
  writeFileSync(jobPath, JSON.stringify(job, null, 2));
  const env = { ...process.env };
  delete env.ASSET_STUDIO_FAKE_PROVIDERS;

  const render = spawnSync(
    process.execPath,
    [bin, "--work-folder", work, "render", jobPath, "--ai"],
    { env, stdio: "inherit" },
  );
  if (render.status !== 0) process.exit(render.status ?? 1);

  const qa = spawnSync(
    process.execPath,
    [bin, "--work-folder", work, "qa", jobPath, "--drafts"],
    { env, stdio: "inherit" },
  );
  if (qa.status !== 0) process.exit(qa.status ?? 1);

  console.log("Live Gemini TTS + Image smoke passed.");
} finally {
  rmSync(root, { recursive: true, force: true });
}
