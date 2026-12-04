import { dirname, resolve } from "node:path";

import {
  type Command,
  type CommandContext,
  registerCommand,
  usageError,
} from "../bin/registry.js";
import { CliError, EXIT_FAILURE } from "../config/errors.js";
import { loadJob } from "../needs/needs.js";
import { readIndex, readNotes, workPaths } from "../store/store.js";
import { fakeProvidersOn } from "../tts/fake.js";
import { beginFakeRun, dropFakeEntries, endFakeRun } from "./fake-ledger.js";
import {
  type Renderer,
  type RenderKind,
  type RenderOutcome,
  registeredRenderers,
} from "./registry.js";

const DEFAULT_KINDS: readonly RenderKind[] = ["voice", "picture"];
const ALL_KINDS: readonly RenderKind[] = ["voice", "picture", "avatar"];

export type RenderJobOptions = {
  jobPath: string;
  workFolder: string;
  cwd?: string;
  env?: Readonly<Record<string, string | undefined>>;
  only?: RenderKind;
  ai?: boolean;
  skipMissingMasters?: boolean;
  /** Candidate takes per asset in AI mode (P3 #50, default 1). */
  takes?: number;
  /** Estimate remote API calls & cost without calling providers (P3 #50). */
  dryRun?: boolean;
  /** Abort with AS-BUDGET-1 before calling providers if estimated USD exceeds this cap (P3 #50). */
  maxCostUsd?: number;
  stdout?: (text: string) => void;
  stderr?: (text: string) => void;
  /** Override the renderer list (internal/tests). Defaults to built-in renderers. */
  renderers?: readonly Renderer[];
};

const EST_VOICE_USD = 0.01;
const EST_IMAGE_USD = 0.04;

export function estimateRenderCost(
  job: ReturnType<typeof loadJob>,
  paths: ReturnType<typeof workPaths>,
  wanted: readonly RenderKind[],
  ai: boolean,
  takes: number,
): { voiceCalls: number; imageCalls: number; estimatedUsd: number } {
  const index = readIndex(paths);
  const notes = readNotes(paths);
  let voiceCalls = 0;
  let imageCalls = 0;
  if (wanted.includes("voice")) {
    for (const line of job.lines) {
      const status = index[line.id]?.status ?? "missing";
      if (
        status === "missing" ||
        (status === "rejected" && (notes[line.id]?.length ?? 0) > 0)
      ) {
        voiceCalls += 1;
      }
    }
  }
  if (ai && wanted.includes("picture")) {
    for (const pic of job.pictures) {
      if (pic.source !== undefined) continue;
      const status = index[pic.id]?.status ?? "missing";
      if (
        status === "missing" ||
        (status === "rejected" && (notes[pic.id]?.length ?? 0) > 0)
      ) {
        imageCalls += takes;
      }
    }
    for (const member of job.cast) {
      for (const mood of new Set(member.moods)) {
        const id =
          mood === "neutral"
            ? `portrait.${member.id}`
            : `portrait.${member.id}~${mood}`;
        const hasSource = member.portraits?.some(
          (p) => p.mood === mood && p.source !== undefined,
        );
        if (hasSource) continue;
        const status = index[id]?.status ?? "missing";
        if (
          status === "missing" ||
          (status === "rejected" && (notes[id]?.length ?? 0) > 0)
        ) {
          imageCalls += takes;
        }
      }
    }
  }
  const estimatedUsd = Number(
    (voiceCalls * EST_VOICE_USD + imageCalls * EST_IMAGE_USD).toFixed(2),
  );
  return { voiceCalls, imageCalls, estimatedUsd };
}

export async function renderJob(
  options: RenderJobOptions,
): Promise<RenderOutcome> {
  const cwd = options.cwd ?? process.cwd();
  const env = options.env ?? process.env;
  const stdout = options.stdout ?? ((t: string) => process.stdout.write(t));
  const stderr = options.stderr ?? ((t: string) => process.stderr.write(t));
  const ai = options.ai === true;
  const skipMissingMasters = options.skipMissingMasters === true;
  const wanted = options.only === undefined ? DEFAULT_KINDS : [options.only];

  let all = options.renderers ?? registeredRenderers();
  if (options.renderers === undefined && all.length === 0) {
    await import("../picture/render.js");
    await import("../voice/render.js");
    await import("../ai/render.js");
    await import("../avatar/render.js");
    await import("../ai/mouths.js");
    all = registeredRenderers();
  }
  if (all.length === 0) {
    throw new CliError("AS-RENDER-0", "render is not built yet.", EXIT_FAILURE);
  }

  // Source renderers first; AI renderers then fill what is still missing.
  const selected = all
    .filter((r) => wanted.includes(r.kind) && (ai || r.ai !== true))
    .sort((a, b) => Number(a.ai === true) - Number(b.ai === true));
  if (selected.length === 0) {
    const missing = wanted.map((k) => `${k}`).join(" and ");
    throw new CliError(
      "AS-RENDER-3",
      `No ${missing} renderer is registered.`,
      EXIT_FAILURE,
    );
  }
  if (ai && !all.some((r) => r.ai === true)) {
    throw new CliError(
      "AS-RENDER-3",
      "No AI renderer is registered, so --ai cannot run.",
      EXIT_FAILURE,
    );
  }

  const absJobPath = resolve(cwd, options.jobPath);
  const takes = options.takes ?? 1;
  if (!Number.isInteger(takes) || takes < 1) {
    throw usageError(
      `--takes must be a positive integer, not "${String(options.takes)}".`,
    );
  }
  const where = {
    jobPath: absJobPath,
    jobDir: dirname(absJobPath),
    ai,
    ...(skipMissingMasters ? { skipMissingMasters: true } : {}),
    ...(takes > 1 ? { takes } : {}),
  };
  const job = loadJob(absJobPath);
  const paths = workPaths(options.workFolder, job.story);
  if (options.dryRun === true || options.maxCostUsd !== undefined) {
    const est = estimateRenderCost(job, paths, wanted, ai, takes);
    if (options.dryRun === true) {
      stdout(
        `dry-run: estimated $${est.estimatedUsd.toFixed(2)} (${est.voiceCalls} voice, ${est.imageCalls} image call(s), takes=${takes})\n`,
      );
      return { rendered: 0, failed: 0 };
    }
    if (
      options.maxCostUsd !== undefined &&
      est.estimatedUsd > options.maxCostUsd
    ) {
      throw new CliError(
        "AS-BUDGET-1",
        `Estimated spend $${est.estimatedUsd.toFixed(2)} (${est.voiceCalls} voice, ${est.imageCalls} image call(s)) exceeds --max-cost $${options.maxCostUsd.toFixed(2)}. Nothing was called.`,
        EXIT_FAILURE,
      );
    }
  }
  const ctx: CommandContext = {
    workFolder: options.workFolder,
    env,
    cwd,
    stdout,
    stderr,
  };

  let rendered = 0;
  let failed = 0;
  const runOne = async (renderer: Renderer) => {
    try {
      const outcome = await renderer.render(ctx, job, paths, where);
      rendered += outcome?.rendered ?? 0;
      failed += outcome?.failed ?? 0;
    } catch (error) {
      failed += 1;
      if (error instanceof CliError) {
        stderr(`${error.code}: ${error.message}\n`);
        for (const line of error.extraLines) stderr(`${line}\n`);
      } else {
        const text = error instanceof Error ? error.message : String(error);
        stderr(
          `AS-RENDER-1: ${renderer.ai === true ? "AI " : ""}${renderer.kind} renderer failed: ${text}\n`,
        );
      }
    }
  };

  const fakes = fakeProvidersOn(env);
  let before: Record<string, string> = {};
  if (fakes) {
    before = beginFakeRun(paths, job.story);
  } else {
    const dropped = dropFakeEntries(paths);
    if (dropped.length > 0) {
      stderr(
        `AS-FAKE-4: dropped ${dropped.length} placeholder asset(s) from an earlier fake run; they are rendered again for real.\n`,
      );
    }
  }
  try {
    for (const renderer of selected) await runOne(renderer);
  } finally {
    if (fakes) endFakeRun(paths, before);
  }
  return { rendered, failed };
}

export const renderCommand: Command = {
  name: "render",
  usage:
    "render <job> [--only voice|picture|avatar] [--ai] [--skip-missing-masters] [--takes <n>] [--dry-run] [--max-cost <usd>]",
  summary: "Make draft voices, pictures and avatars for the job",
  options: {
    "--only": { value: true },
    "--ai": { value: false },
    "--skip-missing-masters": { value: false },
    "--takes": { value: true },
    "--dry-run": { value: false },
    "--max-cost": { value: true },
  },
  async run(ctx, args) {
    const [jobPath, ...extra] = args.positionals;
    if (jobPath === undefined || extra.length > 0) {
      throw usageError(
        "Use: render <asset-job.json> [--only voice|picture|avatar] [--ai] [--skip-missing-masters] [--takes <n>] [--dry-run] [--max-cost <usd>].",
      );
    }
    const only = args.options["--only"];
    if (only !== undefined && !ALL_KINDS.includes(only as RenderKind)) {
      throw usageError(
        `--only must be voice, picture or avatar, not "${String(only)}".`,
      );
    }
    const rawTakes = args.options["--takes"];
    const takes = rawTakes === undefined ? undefined : Number(rawTakes);
    const rawMaxCost = args.options["--max-cost"];
    const maxCostUsd =
      rawMaxCost === undefined ? undefined : Number(rawMaxCost);
    if (
      maxCostUsd !== undefined &&
      (!Number.isFinite(maxCostUsd) || maxCostUsd < 0)
    ) {
      throw usageError(
        `--max-cost must be a non-negative number, not "${String(rawMaxCost)}".`,
      );
    }
    const { rendered, failed } = await renderJob({
      jobPath,
      workFolder: ctx.workFolder,
      cwd: ctx.cwd,
      env: ctx.env,
      ...(only === undefined ? {} : { only: only as RenderKind }),
      ai: args.options["--ai"] === true,
      skipMissingMasters: args.options["--skip-missing-masters"] === true,
      ...(takes === undefined ? {} : { takes }),
      dryRun: args.options["--dry-run"] === true,
      ...(maxCostUsd === undefined ? {} : { maxCostUsd }),
      stdout: ctx.stdout,
      stderr: ctx.stderr,
      renderers: registeredRenderers(),
    });

    ctx.stdout(`rendered ${rendered}, failed ${failed}\n`);
    if (failed > 0) {
      throw new CliError("AS-RENDER-2", `${failed} failed.`, EXIT_FAILURE);
    }
  },
};

registerCommand(renderCommand);
