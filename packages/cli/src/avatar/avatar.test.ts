import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  type Job,
  mouthFileName,
  talkingAvatarSpecs,
} from "@asset-studio/formats";
import { validateAvatar } from "@asset-studio/formats/node";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { DEFAULT_MOUTH_ANCHOR, pasteMouthIntoAnchor } from "../ai/mouths.js";
import { createRhubarbAligner } from "../align/rhubarb.js";
import { main } from "../bin/cli.js";
import { exportJob } from "../export/export.js";
import { approve, loadJob } from "../needs/needs.js";
import { readIndex, workPaths } from "../store/store.js";
import { REQUIRED_MOUTH_SHAPES } from "./render.js";

const makeJob = (): Job => ({
  schema: 1,
  story: "avatar-story",
  source: `sha256:${"c".repeat(64)}`,
  style: { picture: "oil portrait, candlelit" },
  profiles: {
    portrait: { width: 64, height: 80 },
    dashboard: { width: 64, height: 36 },
  },
  cast: [
    {
      id: "keeper",
      name: "The Keeper",
      voice: { provider: "gemini-tts", voiceId: "Charon", style: "calm" },
      captionTheme: "parchment",
      moods: ["neutral", "angry", "scared"],
    },
    {
      id: "bystander",
      name: "Bystander",
      moods: ["neutral", "scared"],
    },
  ],
  lines: [
    { id: "scene.01~vo-01", speaker: "keeper", text: "Welcome." },
    {
      id: "scene.02~vo-01",
      speaker: "keeper",
      mood: "angry",
      text: "Stay back.",
    },
  ],
  pictures: [],
  moments: [],
  sounds: [],
});

describe("S10-S12 talking avatars, Rhubarb, AI mouths and chin", () => {
  let root: string;
  let work: string;
  let jobPath: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "as-avatar-"));
    work = join(root, "work");
    jobPath = join(root, "asset-job.json");
    writeFileSync(jobPath, JSON.stringify(makeJob()));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("talkingAvatarSpecs derives avatars only for voiced speaker+mood pairs (DEC-842)", () => {
    const specs = talkingAvatarSpecs(makeJob());
    expect(specs.map((s) => s.id)).toEqual([
      "avatar.keeper",
      "avatar.keeper~angry",
    ]);
    // scared mood has no voiced line; bystander has no voice
    expect(specs.find((s) => s.id.includes("scared"))).toBeUndefined();
    expect(specs.find((s) => s.id.includes("bystander"))).toBeUndefined();
  });

  it("missing Rhubarb binary fails with AS-ALIGN-1 and install instructions", async () => {
    const enoent = Object.assign(new Error("spawn ENOENT"), { code: "ENOENT" });
    const aligner = createRhubarbAligner({
      env: { RHUBARB_PATH: "/nonexistent/rhubarb" },
      run: async () => {
        throw enoent;
      },
    });
    await expect(
      aligner.align(join(root, "in.wav"), "Welcome."),
    ).rejects.toMatchObject({ code: "AS-ALIGN-1" });
  });

  it("pasteMouthIntoAnchor keeps every pixel outside the anchor box byte-identical (P2 S12)", async () => {
    const width = 64;
    const height = 80;
    const base = await sharp({
      create: {
        width,
        height,
        channels: 4,
        background: { r: 10, g: 20, b: 30, alpha: 1 },
      },
    })
      .webp({ lossless: true })
      .toBuffer();
    const edited = await sharp({
      create: {
        width,
        height,
        channels: 4,
        background: { r: 220, g: 50, b: 80, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    const composited = await pasteMouthIntoAnchor(
      base,
      edited,
      DEFAULT_MOUTH_ANCHOR,
    );
    const baseRaw = await sharp(base).ensureAlpha().raw().toBuffer();
    const outRaw = await sharp(composited).ensureAlpha().raw().toBuffer();

    const x0 = Math.floor(DEFAULT_MOUTH_ANCHOR.x * width);
    const y0 = Math.floor(DEFAULT_MOUTH_ANCHOR.y * height);
    const x1 = Math.ceil(
      (DEFAULT_MOUTH_ANCHOR.x + DEFAULT_MOUTH_ANCHOR.w) * width,
    );
    const y1 = Math.ceil(
      (DEFAULT_MOUTH_ANCHOR.y + DEFAULT_MOUTH_ANCHOR.h) * height,
    );

    let insideChanged = 0;
    let outsideChanged = 0;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const idx = (y * width + x) * 4;
        const same =
          baseRaw[idx] === outRaw[idx] &&
          baseRaw[idx + 1] === outRaw[idx + 1] &&
          baseRaw[idx + 2] === outRaw[idx + 2] &&
          baseRaw[idx + 3] === outRaw[idx + 3];
        const inside = x >= x0 && x < x1 && y >= y0 && y < y1;
        if (inside && !same) insideChanged += 1;
        if (!inside && !same) outsideChanged += 1;
      }
    }
    expect(insideChanged).toBeGreaterThan(0);
    expect(outsideChanged).toBe(0);
  });

  it("renders voice, AI stills (with draft chin), AI mouths and contract v3 avatars, then exports valid avatars", async () => {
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

    // 1. Render voice + AI portrait stills
    const r1 = await runCli(["render", jobPath, "--ai"]);
    expect(r1.code, r1.err).toBe(0);

    const job = loadJob(jobPath);
    const paths = workPaths(work, job.story);
    const idxAfterStills = readIndex(paths);
    expect(idxAfterStills["portrait.keeper"]?.chin).toBe(0.7);
    expect(idxAfterStills["portrait.keeper"]?.status).toBe("draft");

    // 2. Render talking avatars in AI mode (generates 8 anchor-masked mouths + Rhubarb timing + manifest v3)
    const r2 = await runCli(["render", jobPath, "--only", "avatar", "--ai"]);
    expect(r2.code, r2.err).toBe(0);
    expect(r2.err).toContain("AS-ALIGN-2");

    const idxAfterAvatars = readIndex(paths);
    expect(idxAfterAvatars["avatar.keeper"]?.status).toBe("draft");
    expect(idxAfterAvatars["avatar.keeper"]?.chin).toBe(0.7);
    expect(idxAfterAvatars["avatar.keeper~angry"]?.status).toBe("draft");

    // Every mouth frame exists and avatar folders pass validateAvatar
    for (const folder of ["keeper", "keeper~angry"]) {
      const dir = join(paths.root, "avatars", folder);
      expect(await validateAvatar(dir)).toEqual([]);
      for (const shape of REQUIRED_MOUTH_SHAPES) {
        expect(
          existsSync(join(dir, "mouths", mouthFileName(shape, "webp"))),
        ).toBe(true);
      }
    }

    // 3. Approve portrait + avatar and export
    approve(job, paths, "portrait.keeper");
    approve(job, paths, "avatar.keeper");
    const outDir = join(root, "export");
    const exported = exportJob(job, paths, jobPath, outDir, { drafts: false });
    expect(exported.exported).toBe(2);

    const exportIndex = JSON.parse(
      readFileSync(join(outDir, "export-index.json"), "utf8"),
    );
    expect(exportIndex.assets["portrait.keeper"]?.chin).toBe(0.7);
    expect(exportIndex.assets["avatar.keeper"]?.avatar).toBe("avatars/keeper");
    expect(exportIndex.assets["avatar.keeper"]?.chin).toBe(0.7);
    expect(await validateAvatar(join(outDir, "avatars", "keeper"))).toEqual([]);
  });
});
