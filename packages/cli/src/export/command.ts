import { resolve } from "node:path";

import { type Command, registerCommand, usageError } from "../bin/registry.js";
import { CliError, EXIT_FAILURE } from "../config/errors.js";
import { loadJob } from "../needs/needs.js";
import { parseMaxKb } from "../qa/command.js";
import { qaJob } from "../qa/qa.js";
import { workPaths } from "../store/store.js";
import { exportJob } from "./export.js";

export const exportCommand: Command = {
  name: "export",
  usage: "export <job> --out <folder> [--drafts] [--strict] [--max-kb <n>]",
  summary: "Copy final assets (and drafts with --drafts) into a folder",
  options: {
    "--out": { value: true },
    "--drafts": { value: false },
    "--strict": { value: false },
    "--max-kb": { value: true },
  },
  async run(ctx, args) {
    const [jobPath, ...extra] = args.positionals;
    const out = args.options["--out"];
    if (
      jobPath === undefined ||
      extra.length > 0 ||
      typeof out !== "string" ||
      out === ""
    ) {
      throw usageError(
        "Use: export <asset-job.json> --out <folder> [--drafts] [--strict] [--max-kb <n>].",
      );
    }
    const drafts = args.options["--drafts"] === true;
    const strict = args.options["--strict"] === true;
    const maxImageKb = parseMaxKb(args.options["--max-kb"]);
    const absJob = resolve(ctx.cwd, jobPath);
    const job = loadJob(absJob);
    const paths = workPaths(ctx.workFolder, job.story);
    if (strict || maxImageKb !== undefined) {
      const report = await qaJob(job, paths, {
        drafts,
        ...(maxImageKb === undefined ? {} : { maxImageKb }),
      });
      if (report.issues.length > 0) {
        for (const issue of report.issues) {
          ctx.stderr(`${issue.code}: ${issue.id}: ${issue.message}\n`);
        }
        throw new CliError(
          "AS-QA-0",
          `Export blocked: QA failed with ${report.issues.length} issue(s).`,
          EXIT_FAILURE,
        );
      }
    }
    const result = exportJob(job, paths, absJob, resolve(ctx.cwd, out), {
      drafts,
    });
    ctx.stdout(`exported ${result.exported} assets to ${result.out}\n`);
  },
};

registerCommand(exportCommand);
