import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import {
  type RhubarbJson,
  type RhubarbLetter,
  rhubarbJsonSchema,
} from "@asset-studio/formats";

import { CliError } from "../config/errors.js";
import { parseWav } from "../tts/wav.js";

const execFileAsync = promisify(execFile);

export type AlignExec = (
  file: string,
  args: readonly string[],
) => Promise<{ stdout: string; stderr: string }>;

export interface RhubarbAligner {
  align(wavPath: string, dialogText: string): Promise<RhubarbJson>;
}

const isMissingBinary = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  (error as NodeJS.ErrnoException).code === "ENOENT";

/**
 * Runs Rhubarb Lip Sync (`RHUBARB_PATH` or `rhubarb` on `PATH`).
 * Missing binary fails with `AS-ALIGN-1` and install instructions.
 */
export function createRhubarbAligner(options?: {
  env?: Readonly<Record<string, string | undefined>>;
  run?: AlignExec;
}): RhubarbAligner {
  const env = options?.env ?? process.env;
  const run: AlignExec =
    options?.run ?? ((file, args) => execFileAsync(file, [...args]));
  const bin = env.RHUBARB_PATH?.trim() || "rhubarb";

  return {
    async align(wavPath, dialogText) {
      const dir = await mkdtemp(join(tmpdir(), "as-rhubarb-"));
      try {
        const dialogFile = join(dir, "dialog.txt");
        const outFile = join(dir, "timing.json");
        await writeFile(dialogFile, dialogText, "utf8");
        try {
          await run(bin, [
            "-f",
            "json",
            "-o",
            outFile,
            "-d",
            dialogFile,
            wavPath,
          ]);
        } catch (error) {
          if (isMissingBinary(error)) {
            throw new CliError(
              "AS-ALIGN-1",
              `Rhubarb Lip Sync binary "${bin}" was not found. Install Rhubarb Lip Sync and set RHUBARB_PATH or add rhubarb to PATH.`,
            );
          }
          throw new CliError(
            "AS-ALIGN-3",
            `Rhubarb alignment failed for ${wavPath}: ${(error as Error).message}`,
          );
        }
        const raw = await readFile(outFile, "utf8");
        const parsed = rhubarbJsonSchema.safeParse(JSON.parse(raw));
        if (!parsed.success) {
          throw new CliError(
            "AS-ALIGN-3",
            `Rhubarb returned invalid JSON for ${wavPath}: ${parsed.error.issues[0]?.message ?? "schema error"}`,
          );
        }
        return parsed.data;
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    },
  };
}

const FAKE_CYCLE: readonly RhubarbLetter[] = ["X", "A", "B", "C", "D", "X"];

/**
 * Deterministic stub aligner for `ASSET_STUDIO_FAKE_PROVIDERS=1` and CI tests.
 * Reads the WAV header to match its duration and emits valid non-overlapping cues.
 */
export function createFakeRhubarbAligner(): RhubarbAligner {
  return {
    async align(wavPath) {
      let duration = 1.0;
      try {
        const wav = parseWav(await readFile(wavPath));
        duration = Math.max(0.1, wav.frames / wav.sampleRate);
      } catch {
        // Fallback duration if test passes a non-WAV stub file.
      }
      const step = duration / FAKE_CYCLE.length;
      const mouthCues = FAKE_CYCLE.map((value, i) => ({
        start: Number((i * step).toFixed(3)),
        end: Number(
          (i === FAKE_CYCLE.length - 1 ? duration : (i + 1) * step).toFixed(3),
        ),
        value,
      }));
      return {
        metadata: { soundFile: wavPath, duration: Number(duration.toFixed(3)) },
        mouthCues,
      };
    },
  };
}
