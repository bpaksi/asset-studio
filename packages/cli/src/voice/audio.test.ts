import { writeFile } from "node:fs/promises";

import { describe, expect, it, vi } from "vitest";

import { CliError } from "../config/errors.js";
import { createAudioConverter, type ExecRunner } from "./audio.js";

const enoent = (cmd: string): NodeJS.ErrnoException => {
  const err = new Error(`spawn ${cmd} ENOENT`) as NodeJS.ErrnoException;
  err.code = "ENOENT";
  return err;
};

describe("createAudioConverter (H1 #34)", () => {
  it("uses ffmpeg and ffprobe on Linux without calling afconvert", async () => {
    const calls: { file: string; args: readonly string[] }[] = [];
    const run: ExecRunner = vi.fn(async (file, args) => {
      calls.push({ file, args });
      if (file === "ffmpeg") {
        const out = args[args.length - 1] as string;
        await writeFile(out, new Uint8Array([1, 2, 3, 4]));
        return { stdout: "", stderr: "" };
      }
      if (file === "ffprobe") {
        return { stdout: "3.456\n", stderr: "" };
      }
      throw new Error(`unexpected binary: ${file}`);
    });

    const conv = createAudioConverter({ platform: "linux", run });
    const m4a = await conv.wavToM4a(new Uint8Array([0x52, 0x49, 0x46, 0x46]));
    const dur = await conv.durationSeconds(new Uint8Array([9, 8, 7]), "m4a");

    expect(Array.from(m4a)).toEqual([1, 2, 3, 4]);
    expect(dur).toBeCloseTo(3.456, 3);
    expect(calls.map((c) => c.file)).toEqual(["ffmpeg", "ffprobe"]);
  });

  it("prefers afconvert/afinfo on darwin and falls back to ffmpeg/ffprobe on ENOENT", async () => {
    const calls: string[] = [];
    const run: ExecRunner = vi.fn(async (file, args) => {
      calls.push(file);
      if (file === "afconvert" || file === "afinfo") throw enoent(file);
      if (file === "ffmpeg") {
        await writeFile(
          args[args.length - 1] as string,
          new Uint8Array([7, 7]),
        );
        return { stdout: "", stderr: "" };
      }
      if (file === "ffprobe") return { stdout: "1.25\n", stderr: "" };
      throw new Error(`unexpected: ${file}`);
    });

    const conv = createAudioConverter({ platform: "darwin", run });
    const m4a = await conv.wavToM4a(new Uint8Array([1]));
    const dur = await conv.durationSeconds(new Uint8Array([1]), "m4a");

    expect(Array.from(m4a)).toEqual([7, 7]);
    expect(dur).toBe(1.25);
    expect(calls).toEqual(["afconvert", "ffmpeg", "afinfo", "ffprobe"]);
  });

  it("throws AS-VOICE-7 when neither afconvert nor ffmpeg is installed", async () => {
    const run: ExecRunner = vi.fn(async (file) => {
      throw enoent(file);
    });
    const conv = createAudioConverter({ platform: "linux", run });
    await expect(conv.wavToM4a(new Uint8Array([1]))).rejects.toMatchObject({
      code: "AS-VOICE-7",
    });
    await expect(
      conv.durationSeconds(new Uint8Array([1]), "m4a"),
    ).rejects.toBeInstanceOf(CliError);
  });
});
