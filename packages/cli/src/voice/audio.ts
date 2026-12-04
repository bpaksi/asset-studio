import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import { CliError } from "../config/errors.js";

const execFileAsync = promisify(execFile);

export type ExecRunner = (
  file: string,
  args: readonly string[],
) => Promise<{ stdout: string; stderr: string }>;

/** Turns a WAV master into the m4a draft, and measures other audio files. */
export interface AudioConverter {
  /** WAV PCM bytes in, m4a (AAC) bytes out. */
  wavToM4a(wav: Uint8Array): Promise<Uint8Array>;
  /** Length in seconds of an audio file that is not a WAV. */
  durationSeconds(file: Uint8Array, ext: string): Promise<number>;
}

const isMissingBinary = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  (error as NodeJS.ErrnoException).code === "ENOENT";

function needConverter(): never {
  throw new CliError(
    "AS-VOICE-7",
    "Audio conversion needs macOS afconvert or ffmpeg/ffprobe, neither of which is available on this system.",
  );
}

async function runAfconvert(
  run: ExecRunner,
  wav: Uint8Array,
): Promise<Uint8Array> {
  const dir = await mkdtemp(join(tmpdir(), "as-voice-"));
  try {
    const input = join(dir, "in.wav");
    const output = join(dir, "out.m4a");
    await writeFile(input, wav);
    await run("afconvert", ["-f", "m4af", "-d", "aac", input, output]);
    return new Uint8Array(await readFile(output));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function runAfinfo(
  run: ExecRunner,
  file: Uint8Array,
  ext: string,
): Promise<number> {
  const dir = await mkdtemp(join(tmpdir(), "as-voice-"));
  try {
    const input = join(dir, `in.${ext}`);
    await writeFile(input, file);
    const { stdout } = await run("afinfo", [input]);
    const match = /estimated duration:\s*([0-9.]+)\s*sec/.exec(stdout);
    if (match?.[1] === undefined) {
      throw new Error("afinfo gave no duration");
    }
    return Number(match[1]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function runFfmpeg(
  run: ExecRunner,
  wav: Uint8Array,
): Promise<Uint8Array> {
  const dir = await mkdtemp(join(tmpdir(), "as-voice-"));
  try {
    const input = join(dir, "in.wav");
    const output = join(dir, "out.m4a");
    await writeFile(input, wav);
    await run("ffmpeg", [
      "-y",
      "-v",
      "error",
      "-i",
      input,
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      output,
    ]);
    return new Uint8Array(await readFile(output));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function runFfprobe(
  run: ExecRunner,
  file: Uint8Array,
  ext: string,
): Promise<number> {
  const dir = await mkdtemp(join(tmpdir(), "as-voice-"));
  try {
    const input = join(dir, `in.${ext}`);
    await writeFile(input, file);
    const { stdout } = await run("ffprobe", [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      input,
    ]);
    const seconds = Number(stdout.trim());
    if (!Number.isFinite(seconds) || seconds < 0) {
      throw new Error(`ffprobe gave no valid duration (${stdout.trim()})`);
    }
    return seconds;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const defaultRun: ExecRunner = (file, args) => execFileAsync(file, [...args]);

/** macOS `afconvert` / `afinfo` only. */
export const afconvertConverter: AudioConverter = {
  async wavToM4a(wav) {
    if (process.platform !== "darwin") needConverter();
    return runAfconvert(defaultRun, wav);
  },
  async durationSeconds(file, ext) {
    if (process.platform !== "darwin") needConverter();
    return runAfinfo(defaultRun, file, ext);
  },
};

/** Cross-platform `ffmpeg` / `ffprobe` converter. */
export function createFfmpegConverter(
  run: ExecRunner = defaultRun,
): AudioConverter {
  return {
    async wavToM4a(wav) {
      try {
        return await runFfmpeg(run, wav);
      } catch (error) {
        if (isMissingBinary(error)) needConverter();
        throw error;
      }
    },
    async durationSeconds(file, ext) {
      try {
        return await runFfprobe(run, file, ext);
      } catch (error) {
        if (isMissingBinary(error)) needConverter();
        throw error;
      }
    },
  };
}

export const ffmpegConverter: AudioConverter = createFfmpegConverter();

/**
 * Cross-platform converter: prefers `afconvert`/`afinfo` on macOS and falls
 * back to `ffmpeg`/`ffprobe` on Linux, Windows, or macOS without afconvert.
 * Throws `AS-VOICE-7` only when neither backend is available.
 */
export function createAudioConverter(options?: {
  platform?: NodeJS.Platform;
  run?: ExecRunner;
}): AudioConverter {
  const platform = options?.platform ?? process.platform;
  const run = options?.run ?? defaultRun;
  return {
    async wavToM4a(wav) {
      if (platform === "darwin") {
        try {
          return await runAfconvert(run, wav);
        } catch (error) {
          if (!isMissingBinary(error)) throw error;
        }
      }
      try {
        return await runFfmpeg(run, wav);
      } catch (error) {
        if (isMissingBinary(error)) needConverter();
        throw error;
      }
    },
    async durationSeconds(file, ext) {
      if (platform === "darwin") {
        try {
          return await runAfinfo(run, file, ext);
        } catch (error) {
          if (!isMissingBinary(error)) throw error;
        }
      }
      try {
        return await runFfprobe(run, file, ext);
      } catch (error) {
        if (isMissingBinary(error)) needConverter();
        throw error;
      }
    },
  };
}

export const defaultAudioConverter: AudioConverter = createAudioConverter();
