import { resolve } from "node:path";

import { type Command, registerCommand, usageError } from "../bin/registry.js";
import { CliError, EXIT_FAILURE } from "../config/errors.js";
import { loadJob } from "../needs/needs.js";
import { workPaths } from "../store/store.js";
import { qaJob } from "./qa.js";

export function parseMaxKb(
  raw: string | boolean | undefined,
): number | undefined {
  if (raw === undefined) return undefined;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) {
    throw usageError(
      `--max-kb must be a positive number, not "${String(raw)}".`,
    );
  }
  return n;
}

export const qaCommand: Command = {
  name: "qa",
  usage: "qa <job> [--drafts] [--max-kb <n>] [--json]",
  summary: "Validate shippable assets against technical QA rules",
  options: {
    "--drafts": { value: false },
    "--max-kb": { value: true },
    "--json": { value: false },
  },
  async run(ctx, args) {
    const [jobPath, ...extra] = args.positionals;
    if (jobPath === undefined || extra.length > 0) {
      throw usageError(
        "Use: qa <asset-job.json> [--drafts] [--max-kb <n>] [--json].",
      );
    }
    const maxImageKb = parseMaxKb(args.options["--max-kb"]);
    const drafts = args.options["--drafts"] === true;
    const asJson = args.options["--json"] === true;
    const absJob = resolve(ctx.cwd, jobPath);
    const job = loadJob(absJob);
    const paths = workPaths(ctx.workFolder, job.story);
    const report = await qaJob(job, paths, {
      drafts,
      ...(maxImageKb === undefined ? {} : { maxImageKb }),
    });
    if (asJson) {
      ctx.stdout(`${JSON.stringify(report, null, 2)}\n`);
    } else {
      ctx.stdout(
        `qa: checked ${report.checked}, passed ${report.passed}, issues ${report.issues.length}\n`,
      );
      for (const issue of report.issues) {
        ctx.stderr(`${issue.code}: ${issue.id}: ${issue.message}\n`);
      }
    }
    if (report.issues.length > 0) {
      throw new CliError(
        "AS-QA-0",
        `QA failed with ${report.issues.length} issue(s).`,
        EXIT_FAILURE,
      );
    }
  },
};

registerCommand(qaCommand);
