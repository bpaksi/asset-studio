import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Job } from "@asset-studio/formats";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { main } from "../bin/cli.js";
import {
  addAnnotation,
  readAnnotations,
  readIndex,
  readNotes,
  workPaths,
} from "../store/store.js";

const makeJob = (): Job => ({
  schema: 1,
  story: "p2b-story",
  source: `sha256:${"e".repeat(64)}`,
  style: { picture: "oil painting" },
  profiles: { dashboard: { width: 32, height: 32 } },
  cast: [],
  lines: [],
  pictures: [
    {
      id: "painting.hall",
      kind: "painting",
      profiles: ["dashboard"],
      prompt: "dark hall",
    },
  ],
  moments: [],
  sounds: [],
});

describe("Phase 2B: redlines (#47), --takes N, --dry-run, --max-cost (#50)", () => {
  let root: string;
  let work: string;
  let jobPath: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "as-p2b-"));
    work = join(root, "work");
    jobPath = join(root, "asset-job.json");
    writeFileSync(jobPath, JSON.stringify(makeJob()));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("records visual and audio annotations into annotations.json and notes.json (#47)", () => {
    const paths = workPaths(work, "p2b-story");
    addAnnotation(paths, "painting.hall", {
      text: "add warm torchlight",
      box: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 },
    });
    addAnnotation(paths, "scene.01~vo-01", {
      text: "trim breath",
      timeRange: { start: 1.2, end: 1.8 },
    });
    expect(readAnnotations(paths)["painting.hall"]).toHaveLength(1);
    expect(readNotes(paths)["painting.hall"]?.[0]).toContain(
      "[region x=0.10,y=0.20,w=0.30,h=0.40] add warm torchlight",
    );
    expect(readNotes(paths)["scene.01~vo-01"]?.[0]).toContain(
      "[audio 1.20s-1.80s] trim breath",
    );
  });

  it("supports --dry-run, --max-cost (AS-BUDGET-1), and --takes N candidate generation (#50)", async () => {
    const env = {
      PATH: process.env.PATH,
      ASSET_STUDIO_CONFIG_DIR: join(root, "cfg"),
      ASSET_STUDIO_FAKE_PROVIDERS: "1",
    };
    const runCli = async (args: string[]) => {
      let out = "";
      let err = "";
      const code = await main(["--work-folder", work, ...args], {
        env,
        cwd: root,
        stdout: (t) => {
          out += t;
        },
        stderr: (t) => {
          err += t;
        },
      });
      return { code, out, err };
    };

    // 1. --dry-run estimates without rendering anything
    const dry = await runCli([
      "render",
      jobPath,
      "--ai",
      "--takes",
      "3",
      "--dry-run",
    ]);
    expect(dry.code).toBe(0);
    expect(dry.out).toContain("dry-run: estimated $0.12");
    expect(
      readIndex(workPaths(work, "p2b-story"))["painting.hall"],
    ).toBeUndefined();

    // 2. --max-cost blocks before spending
    const over = await runCli([
      "render",
      jobPath,
      "--ai",
      "--takes",
      "3",
      "--max-cost",
      "0.05",
    ]);
    expect(over.code).toBe(1);
    expect(over.err).toContain("AS-BUDGET-1");

    // 3. --takes 3 generates 3 distinct candidate takes in takes[]
    const real = await runCli([
      "render",
      jobPath,
      "--ai",
      "--takes",
      "3",
      "--max-cost",
      "1.00",
    ]);
    expect(real.code, real.err).toBe(0);
    const entry = readIndex(workPaths(work, "p2b-story"))["painting.hall"];
    expect(entry?.takes).toHaveLength(3);
    expect(new Set(entry?.takes?.map((t) => t.file)).size).toBe(3);
  });
});
