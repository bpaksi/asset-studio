import { resolve } from "node:path";

import { type Command, registerCommand, usageError } from "../bin/registry.js";
import { loadJob } from "../needs/needs.js";
import { pickTake, workPaths } from "../store/store.js";

export const pickCommand: Command = {
  name: "pick",
  usage: "pick <job> <id> --take <n>",
  summary: "Switch an asset to an earlier rendered take as its active draft",
  options: { "--take": { value: true } },
  run(ctx, args) {
    const [jobPath, id, ...extra] = args.positionals;
    const rawTake = args.options["--take"];
    if (
      jobPath === undefined ||
      id === undefined ||
      extra.length > 0 ||
      typeof rawTake !== "string"
    ) {
      throw usageError("Use: pick <asset-job.json> <id> --take <n>.");
    }
    const take = Number(rawTake);
    if (!Number.isInteger(take) || take <= 0) {
      throw usageError(`--take must be a positive integer, not "${rawTake}".`);
    }
    const job = loadJob(resolve(ctx.cwd, jobPath));
    const paths = workPaths(ctx.workFolder, job.story);
    const entry = pickTake(paths, id, take);
    ctx.stdout(`${id}: picked take #${take} (${entry.file})\n`);
  },
};

registerCommand(pickCommand);
