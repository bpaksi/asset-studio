import { dirname, resolve } from "node:path";

import {
  type Command,
  type CommandContext,
  registerCommand,
  usageError,
} from "../bin/registry.js";
import { CliError, EXIT_FAILURE } from "../config/errors.js";
import { loadJob } from "../needs/needs.js";
import { workPaths } from "../store/store.js";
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
  stdout?: (text: string) => void;
  stderr?: (text: string) => void;
  /** Override the renderer list (internal/tests). Defaults to built-in renderers. */
  renderers?: readonly Renderer[];
};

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
  const where = {
    jobPath: absJobPath,
    jobDir: dirname(absJobPath),
    ai,
    ...(skipMissingMasters ? { skipMissingMasters: true } : {}),
  };
  const job = loadJob(absJobPath);
  const paths = workPaths(options.workFolder, job.story);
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
    "render <job> [--only voice|picture|avatar] [--ai] [--skip-missing-masters]",
  summary: "Make draft voices, pictures and avatars for the job",
  options: {
    "--only": { value: true },
    "--ai": { value: false },
    "--skip-missing-masters": { value: false },
  },
  async run(ctx, args) {
    const [jobPath, ...extra] = args.positionals;
    if (jobPath === undefined || extra.length > 0) {
      throw usageError(
        "Use: render <asset-job.json> [--only voice|picture|avatar] [--ai] [--skip-missing-masters].",
      );
    }
    const only = args.options["--only"];
    if (only !== undefined && !ALL_KINDS.includes(only as RenderKind)) {
      throw usageError(
        `--only must be voice, picture or avatar, not "${String(only)}".`,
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
