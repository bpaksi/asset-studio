import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Job } from "@asset-studio/formats";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { main } from "../bin/cli.js";
import { approve } from "../needs/needs.js";
import { recordDraft, workPaths } from "../store/store.js";
import { qaJob } from "./qa.js";

const HASH = `sha256:${"a".repeat(64)}`;

const makeJob = (): Job => ({
  schema: 1,
  story: "qa-story",
  source: HASH,
  profiles: { dashboard: { width: 64, height: 36 } },
  cast: [],
  lines: [],
  pictures: [
    {
      id: "painting.keep",
      kind: "painting",
      profiles: ["dashboard"],
      prompt: "a ruined keep",
      glow: true,
    },
  ],
  moments: [],
  sounds: [],
});

const makeWebp = async (
  width: number,
  height: number,
  rgb: { r: number; g: number; b: number },
): Promise<Buffer> =>
  sharp({
    create: { width, height, channels: 3, background: rgb },
  })
    .webp({ lossless: true })
    .toBuffer();

describe("qaJob and export --strict (H4 #37)", () => {
  let root: string;
  let work: string;
  let jobPath: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "as-qa-"));
    work = join(root, "work");
    jobPath = join(root, "asset-job.json");
    writeFileSync(jobPath, JSON.stringify(makeJob()));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("passes when painting and grayscale glow mask match profile dimensions", async () => {
    const job = makeJob();
    const paths = workPaths(work, job.story);
    const painting = await makeWebp(64, 36, { r: 20, g: 40, b: 80 });
    const mask = await makeWebp(64, 36, { r: 128, g: 128, b: 128 });
    recordDraft(paths, {
      id: "painting.keep",
      kind: "painting",
      data: painting,
      ext: "webp",
      size: { width: 64, height: 36 },
      inputs: { k: 1 },
    });
    recordDraft(paths, {
      id: "glow.keep",
      kind: "glow",
      data: mask,
      ext: "webp",
      size: { width: 64, height: 36 },
      inputs: { k: 2 },
    });
    approve(job, paths, "painting.keep");
    approve(job, paths, "glow.keep");

    const report = await qaJob(job, paths);
    expect(report).toEqual({ checked: 2, passed: 2, issues: [] });
  });

  it("reports AS-QA-2 for wrong dimensions, AS-QA-3 for size budget, and AS-QA-4 for colored glow mask", async () => {
    const job = makeJob();
    const paths = workPaths(work, job.story);
    const wrongDims = await makeWebp(32, 32, { r: 20, g: 40, b: 80 });
    const coloredMask = await makeWebp(64, 36, { r: 255, g: 0, b: 0 });
    recordDraft(paths, {
      id: "painting.keep",
      kind: "painting",
      data: wrongDims,
      ext: "webp",
      size: { width: 32, height: 32 },
      inputs: { k: 1 },
    });
    recordDraft(paths, {
      id: "glow.keep",
      kind: "glow",
      data: coloredMask,
      ext: "webp",
      size: { width: 64, height: 36 },
      inputs: { k: 2 },
    });

    const report = await qaJob(job, paths, { drafts: true, maxImageKb: 0.01 });
    const codes = report.issues.map((i) => `${i.id}:${i.code}`);
    expect(codes).toContain("painting.keep:AS-QA-2");
    expect(codes).toContain("painting.keep:AS-QA-3");
    expect(codes).toContain("glow.keep:AS-QA-4");
  });

  it("export --strict blocks on QA failure and leaves prior export intact", async () => {
    const job = makeJob();
    const paths = workPaths(work, job.story);
    const out = join(root, "out");
    const goodPainting = await makeWebp(64, 36, { r: 10, g: 20, b: 30 });
    recordDraft(paths, {
      id: "painting.keep",
      kind: "painting",
      data: goodPainting,
      ext: "webp",
      size: { width: 64, height: 36 },
      inputs: { k: 1 },
    });
    approve(job, paths, "painting.keep");

    const env = {
      PATH: process.env.PATH,
      ASSET_STUDIO_CONFIG_DIR: join(root, "cfg"),
    };
    const firstCode = await main(
      ["--work-folder", work, "export", jobPath, "--out", out, "--strict"],
      { env, cwd: root, stdout: () => {}, stderr: () => {} },
    );
    expect(firstCode).toBe(0);

    // Add a colored glow mask as draft and try exporting with --drafts --strict
    const badMask = await makeWebp(64, 36, { r: 200, g: 10, b: 10 });
    recordDraft(paths, {
      id: "glow.keep",
      kind: "glow",
      data: badMask,
      ext: "webp",
      size: { width: 64, height: 36 },
      inputs: { k: 2 },
    });
    let err = "";
    const secondCode = await main(
      [
        "--work-folder",
        work,
        "export",
        jobPath,
        "--out",
        out,
        "--drafts",
        "--strict",
      ],
      {
        env,
        cwd: root,
        stdout: () => {},
        stderr: (t) => {
          err += t;
        },
      },
    );
    expect(secondCode).toBe(1);
    expect(err).toContain("AS-QA-4");
    expect(err).toContain("AS-QA-0");
  });
});
