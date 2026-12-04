import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { type Job, jobSchema } from "@asset-studio/formats";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createFakeImageProvider } from "../ai/fake.js";
import { buildPrompt } from "../ai/gemini.js";
import { createAiRenderer } from "../ai/render.js";
import { main } from "../bin/cli.js";
import { qaJob } from "../qa/qa.js";
import {
  pickTake,
  readIndex,
  recordDraft,
  setStage,
  workPaths,
} from "../store/store.js";
import {
  measurePcm16,
  normalizePcm16,
  trimSilencePcm16,
} from "../voice/mastering.js";

function sinePcm16(
  seconds: number,
  sampleRate: number,
  amplitude: number,
): Uint8Array {
  const frames = Math.round(seconds * sampleRate);
  const buf = new Uint8Array(frames * 2);
  const view = new DataView(buf.buffer);
  for (let i = 0; i < frames; i += 1) {
    const sample = Math.round(
      Math.sin((2 * Math.PI * 440 * i) / sampleRate) * amplitude * 32767,
    );
    view.setInt16(i * 2, sample, true);
  }
  return buf;
}

describe("Phase 2A workflow core (W1 #45, W2 #49, W3 #48)", () => {
  let root: string;
  let work: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "as-p2a-"));
    work = join(root, "work");
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("W1 (#45): preserves takes[] history, switches active file via pickTake/CLI, and tracks stages", async () => {
    const job: Job = {
      schema: 1,
      story: "takes-story",
      source: `sha256:${"a".repeat(64)}`,
      profiles: { dashboard: { width: 16, height: 16 } },
      cast: [],
      lines: [],
      pictures: [
        {
          id: "painting.keep",
          kind: "painting",
          profiles: ["dashboard"],
          prompt: "keep",
        },
      ],
      moments: [],
      sounds: [],
    };
    const jobPath = join(root, "asset-job.json");
    writeFileSync(jobPath, JSON.stringify(job));
    const paths = workPaths(work, job.story);

    const t1 = recordDraft(paths, {
      id: "painting.keep",
      kind: "painting",
      data: new TextEncoder().encode("take-1-bytes"),
      ext: "webp",
      size: { width: 16, height: 16 },
      inputs: { v: 1 },
      stage: "concept",
      provider: "fake-image",
      model: "fake-1",
    });
    const t2 = recordDraft(paths, {
      id: "painting.keep",
      kind: "painting",
      data: new TextEncoder().encode("take-2-bytes"),
      ext: "webp",
      size: { width: 16, height: 16 },
      inputs: { v: 2 },
      stage: "draft",
      provider: "fake-image",
      model: "fake-1",
    });

    expect(t2.entry.takes?.map((t) => t.take)).toEqual([1, 2]);
    expect(t2.entry.file).not.toBe(t1.entry.file);

    setStage(paths, "painting.keep", "in-review");
    expect(readIndex(paths)["painting.keep"]?.stage).toBe("in-review");
    expect(() => setStage(paths, "painting.keep", "final")).toThrow(
      /Invalid stage/,
    );

    const picked = pickTake(paths, "painting.keep", 1);
    expect(picked.file).toBe(t1.entry.file);
    expect(picked.status).toBe("draft");

    // CLI pick back to take #2
    const code = await main(
      ["--work-folder", work, "pick", jobPath, "painting.keep", "--take", "2"],
      {
        env: {
          PATH: process.env.PATH,
          ASSET_STUDIO_CONFIG_DIR: join(root, "c"),
        },
        cwd: root,
        stdout: () => {},
        stderr: () => {},
      },
    );
    expect(code).toBe(0);
    expect(readIndex(paths)["painting.keep"]?.file).toBe(t2.entry.file);
  });

  it("W2 (#49): validates Art Bible + referenceAssets, rejects cycles, and chains upstream store files", async () => {
    // Cycle detection
    const cyclic = jobSchema.safeParse({
      schema: 1,
      story: "cycle-story",
      source: `sha256:${"b".repeat(64)}`,
      profiles: { dashboard: { width: 16, height: 16 } },
      cast: [],
      lines: [],
      pictures: [
        {
          id: "foe.a",
          kind: "foe",
          profiles: ["dashboard"],
          prompt: "a",
          referenceAssets: ["foe.b"],
        },
        {
          id: "foe.b",
          kind: "foe",
          profiles: ["dashboard"],
          prompt: "b",
          referenceAssets: ["foe.a"],
        },
      ],
      moments: [],
      sounds: [],
    });
    expect(cyclic.success).toBe(false);

    // Valid Art Bible + chained foe.warden~phase-2 -> foe.warden~phase-1 (listed out of order!)
    const job = jobSchema.parse({
      schema: 1,
      story: "chain-story",
      source: `sha256:${"c".repeat(64)}`,
      style: {
        picture: "oil painting",
        negative: "no neon, no modern text",
        palette: "soot and amber",
        lighting: "low firelight",
        framing: "center 50%",
        byKind: { foe: "stark dark silhouette" },
      },
      profiles: { dashboard: { width: 32, height: 32 } },
      cast: [],
      lines: [],
      pictures: [
        {
          id: "foe.warden~phase-2",
          kind: "foe",
          profiles: ["dashboard"],
          prompt: "warden phase 2",
          referenceAssets: ["foe.warden~phase-1"],
        },
        {
          id: "foe.warden~phase-1",
          kind: "foe",
          profiles: ["dashboard"],
          prompt: "warden phase 1",
        },
      ],
      moments: [],
      sounds: [],
    });

    const provider = createFakeImageProvider();
    const renderer = createAiRenderer({ provider: () => provider });
    const paths = workPaths(work, job.story);
    const outcome = await renderer.render(
      {
        workFolder: work,
        env: {},
        cwd: root,
        stdout: () => {},
        stderr: () => {},
      },
      job,
      paths,
      { jobPath: join(root, "asset-job.json"), jobDir: root, ai: true },
    );
    expect(outcome).toEqual({ rendered: 2, failed: 0 });
    // Topological order: phase-1 rendered BEFORE phase-2
    expect(provider.calls.map((c) => c.id)).toEqual([
      "foe.warden~phase-1",
      "foe.warden~phase-2",
    ]);
    // phase-2 received phase-1's rendered bytes as an attached reference
    expect(provider.calls[1]?.references.map((r) => r.name)).toContain(
      "foe.warden~phase-1",
    );
    // Art Bible fields appear in prompt text
    const firstCall = provider.calls[0];
    expect(firstCall).toBeDefined();
    const promptText = buildPrompt(firstCall as NonNullable<typeof firstCall>);
    expect(promptText).toContain("Avoid (negative): no neon, no modern text");
    expect(promptText).toContain("Kind direction: stark dark silhouette");
  });

  it("W3 (#48): normalizes PCM16 to target LUFS without clipping, trims silence, and flags QA violations", async () => {
    const quiet = sinePcm16(0.5, 22050, 0.05);
    const before = measurePcm16(quiet);
    expect(before.lufs).toBeLessThan(-25);

    const normalized = normalizePcm16(quiet, -18, -1.0);
    const after = measurePcm16(normalized);
    expect(after.lufs).toBeCloseTo(-18, 0);
    expect(after.truePeakDb).toBeLessThanOrEqual(-1.0 + 0.05);
    expect(after.clipped).toBe(false);

    // Leading/trailing silence trimming
    const silence = new Uint8Array(22050 * 2); // 1s silence
    const padded = new Uint8Array(silence.length * 2 + quiet.length);
    padded.set(quiet, silence.length);
    const trimmed = trimSilencePcm16(padded, 22050, 1);
    expect(trimmed.byteLength).toBeLessThan(padded.byteLength);
    expect(trimmed.byteLength).toBeGreaterThanOrEqual(quiet.byteLength);

    // QA catches clipped audio (AS-QA-6) and LUFS deviation (AS-QA-7)
    const job: Job = {
      schema: 1,
      story: "audio-qa",
      source: `sha256:${"d".repeat(64)}`,
      audio: { targetLufs: -18 },
      profiles: {},
      cast: [
        {
          id: "narrator",
          name: "Narrator",
          voice: { provider: "gemini-tts", voiceId: "Charon" },
          moods: [],
        },
      ],
      lines: [{ id: "scene.01~vo-01", speaker: "narrator", text: "Hello." }],
      pictures: [],
      moments: [],
      sounds: [],
    };
    const paths = workPaths(work, job.story);
    recordDraft(paths, {
      id: "scene.01~vo-01",
      kind: "line",
      data: new TextEncoder().encode("m4a-stub"),
      ext: "m4a",
      size: { seconds: 1 },
      inputs: { k: 1 },
      audioMetrics: { lufs: -8, truePeakDb: 0, clipped: true },
    });
    const report = await qaJob(job, paths, { drafts: true });
    expect(report.issues.map((i) => i.code)).toEqual(["AS-QA-6", "AS-QA-7"]);
  });
});
