import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import {
  approve,
  dialogFileText,
  exportJob,
  loadJob,
  qaJob,
  renderJob,
  ttsRequests,
  workPaths,
} from "./index.js";

describe("@asset-studio/cli", () => {
  it("asks TTS for spoken segments and strips pause markup from the dialog file", () => {
    const line = "Welcome. [pause 0.5] Follow me.";
    expect(
      ttsRequests(line, { voiceId: "voice-1", style: "calm, warm" }).map(
        (request) => request.text,
      ),
    ).toEqual(["Welcome.", "Follow me."]);
    expect(dialogFileText(line)).toBe("Welcome. Follow me.");
  });

  it("exposes programmatic renderJob, qaJob, exportJob and --skip-missing-masters (H6 #39)", async () => {
    const root = mkdtempSync(join(tmpdir(), "as-lib-"));
    try {
      const work = join(root, "work");
      const out = join(root, "out");
      const art = join(root, "keep.png");
      const png = await sharp({
        create: {
          width: 64,
          height: 36,
          channels: 3,
          background: { r: 10, g: 20, b: 30 },
        },
      })
        .png()
        .toBuffer();
      writeFileSync(art, png);
      const jobPath = join(root, "asset-job.json");
      writeFileSync(
        jobPath,
        JSON.stringify({
          schema: 1,
          story: "lib-story",
          source: `sha256:${"b".repeat(64)}`,
          profiles: { dashboard: { width: 64, height: 36 } },
          cast: [],
          lines: [],
          pictures: [
            {
              id: "painting.keep",
              kind: "painting",
              profiles: ["dashboard"],
              source: "keep.png",
              glow: true,
            },
          ],
          moments: [],
          sounds: [],
        }),
      );

      let err = "";
      const outcome = await renderJob({
        jobPath,
        workFolder: work,
        cwd: root,
        only: "picture",
        skipMissingMasters: true,
        stdout: () => {},
        stderr: (t) => {
          err += t;
        },
      });
      expect(outcome).toEqual({ rendered: 1, failed: 0 });
      expect(err).toContain("AS-GLOW-2 (skipped)");

      const job = loadJob(jobPath);
      const paths = workPaths(work, job.story);
      approve(job, paths, "painting.keep");

      const report = await qaJob(job, paths);
      expect(report).toEqual({ checked: 1, passed: 1, issues: [] });

      const exported = exportJob(job, paths, jobPath, out, { drafts: false });
      expect(exported.exported).toBe(1);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
