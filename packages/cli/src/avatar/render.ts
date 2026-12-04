import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import {
  type Anchor,
  type AvatarManifest,
  anchorSchema,
  dialogFileText,
  type Job,
  mouthFileName,
  type RhubarbLetter,
  type TalkingAvatarSpec,
  talkingAvatarSpecs,
} from "@asset-studio/formats";
import { validateAvatar } from "@asset-studio/formats/node";

import {
  createFakeRhubarbAligner,
  createRhubarbAligner,
  type RhubarbAligner,
} from "../align/rhubarb.js";
import { CliError } from "../config/errors.js";
import {
  type Renderer,
  type RenderOutcome,
  registerRenderer,
} from "../render/registry.js";
import {
  readIndex,
  recordDraft,
  sha256,
  type WorkPaths,
} from "../store/store.js";
import { announceFake, fakeProvidersOn } from "../tts/fake.js";

/** The 8 required mouth shapes in asset contract v2/v3 (Rhubarb H maps to CONS/EE). */
export const REQUIRED_MOUTH_SHAPES = [
  "REST",
  "MBP",
  "CONS/EE",
  "EH/AE",
  "AH",
  "OH/ER",
  "OO/W",
  "FV",
] as const;

export const RHUBARB_TO_SHAPE: Record<
  RhubarbLetter,
  (typeof REQUIRED_MOUTH_SHAPES)[number]
> = {
  A: "MBP",
  B: "CONS/EE",
  C: "EH/AE",
  D: "AH",
  E: "OH/ER",
  F: "OO/W",
  G: "FV",
  H: "CONS/EE",
  X: "REST",
};

export const avatarMastersDir = (paths: WorkPaths, folder: string): string =>
  join(paths.root, "masters", "mouths", folder);

export const avatarWorkDir = (paths: WorkPaths, folder: string): string =>
  join(paths.root, "avatars", folder);

export type AvatarDeps = {
  aligner(env: Readonly<Record<string, string | undefined>>): RhubarbAligner;
};

export const defaultAvatarDeps = (): AvatarDeps => ({
  aligner: (env) =>
    fakeProvidersOn(env)
      ? createFakeRhubarbAligner()
      : createRhubarbAligner({ env }),
});

async function buildOneAvatar(
  spec: TalkingAvatarSpec,
  job: Job,
  paths: WorkPaths,
  aligner: RhubarbAligner,
): Promise<void> {
  const index = readIndex(paths);
  const portraitEntry = index[spec.portraitId];
  if (
    portraitEntry === undefined ||
    portraitEntry.file === null ||
    portraitEntry.size === null ||
    !("width" in portraitEntry.size)
  ) {
    throw new CliError(
      "AS-AVATAR-1",
      `${spec.id}: portrait "${spec.portraitId}" is not rendered yet; render pictures first.`,
    );
  }
  const portraitBytes = readFileSync(join(paths.store, portraitEntry.file));

  const mouthsDir = avatarMastersDir(paths, spec.folder);
  const anchorPath = join(mouthsDir, "anchor.json");
  if (!existsSync(anchorPath)) {
    throw new CliError(
      "AS-AVATAR-1",
      `${spec.id}: missing anchor.json in ${mouthsDir}; place mouth masters or run render --ai.`,
    );
  }
  let anchor: Anchor;
  try {
    anchor = anchorSchema.parse(JSON.parse(readFileSync(anchorPath, "utf8")));
  } catch (error) {
    throw new CliError(
      "AS-AVATAR-1",
      `${spec.id}: invalid anchor.json: ${(error as Error).message}`,
    );
  }

  const mouthFiles = new Map<string, { src: string; name: string }>();
  for (const shape of REQUIRED_MOUTH_SHAPES) {
    const webp = mouthFileName(shape, "webp");
    const png = mouthFileName(shape, "png");
    const webpPath = join(mouthsDir, webp);
    const pngPath = join(mouthsDir, png);
    if (existsSync(webpPath)) {
      mouthFiles.set(shape, { src: webpPath, name: webp });
    } else if (existsSync(pngPath)) {
      mouthFiles.set(shape, { src: pngPath, name: png });
    } else {
      throw new CliError(
        "AS-AVATAR-1",
        `${spec.id}: missing mouth frame ${webp} (or ${png}) in ${mouthsDir}.`,
      );
    }
  }

  const member = job.cast.find((m) => m.id === spec.speaker);
  if (member === undefined) {
    throw new CliError(
      "AS-AVATAR-1",
      `${spec.id}: cast member "${spec.speaker}" not found.`,
    );
  }

  const outDir = avatarWorkDir(paths, spec.folder);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(join(outDir, "mouths"), { recursive: true });
  mkdirSync(join(outDir, "lines"), { recursive: true });

  const portraitExt = portraitEntry.file.endsWith(".png") ? "png" : "webp";
  const portraitName = `portrait.${portraitExt}`;
  writeFileSync(join(outDir, portraitName), portraitBytes);
  writeFileSync(
    join(outDir, "anchor.json"),
    `${JSON.stringify(anchor, null, 2)}\n`,
  );

  const mouthHashes: Record<string, string> = {};
  for (const [shape, info] of mouthFiles) {
    copyFileSync(info.src, join(outDir, "mouths", info.name));
    mouthHashes[shape] = sha256(readFileSync(info.src));
  }

  const mouthsMap = Object.fromEntries(
    (Object.keys(RHUBARB_TO_SHAPE) as RhubarbLetter[]).map((letter) => {
      const shape = RHUBARB_TO_SHAPE[letter];
      const info = mouthFiles.get(shape);
      return [letter, `mouths/${info?.name ?? mouthFileName(shape)}`];
    }),
  ) as AvatarManifest["mouths"];

  const manifestLines: AvatarManifest["lines"] = [];
  const lineHashes: Record<string, string> = {};
  for (const lineId of spec.lineIds) {
    const line = job.lines.find((l) => l.id === lineId);
    if (line === undefined) continue;
    const lineEntry = index[lineId];
    if (lineEntry === undefined || lineEntry.file === null) {
      throw new CliError(
        "AS-AVATAR-1",
        `${spec.id}: voiced line "${lineId}" is not rendered yet; render voice first.`,
      );
    }
    const wavMaster = join(paths.root, "masters", `${lineId}.wav`);
    if (!existsSync(wavMaster)) {
      throw new CliError(
        "AS-AVATAR-1",
        `${spec.id}: WAV master for "${lineId}" is missing (${wavMaster}).`,
      );
    }
    const audioName = `lines/${lineId}.m4a`;
    const timingName = `lines/${lineId}.json`;
    copyFileSync(join(paths.store, lineEntry.file), join(outDir, audioName));
    const timing = await aligner.align(wavMaster, dialogFileText(line.text));
    writeFileSync(
      join(outDir, timingName),
      `${JSON.stringify(timing, null, 2)}\n`,
    );
    manifestLines.push({
      line_id: lineId,
      audio: audioName,
      timing: timingName,
      text: line.text,
    });
    lineHashes[lineId] = `${lineEntry.file}:${sha256(JSON.stringify(timing))}`;
  }

  const manifest: AvatarManifest = {
    id: spec.folder,
    name: member.name,
    portrait: portraitName,
    anchor: "anchor.json",
    mouths: mouthsMap,
    mouthMode: "frame",
    ...(member.captionTheme === undefined
      ? {}
      : { captionTheme: member.captionTheme }),
    ...(portraitEntry.chin === undefined ? {} : { chin: portraitEntry.chin }),
    lines: manifestLines,
  };
  const manifestBytes = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(join(outDir, "manifest.json"), manifestBytes);

  const issues = await validateAvatar(outDir);
  if (issues.length > 0) {
    throw new CliError(
      "AS-AVATAR-2",
      `${spec.id}: generated avatar failed contract validation (${issues.length} issue(s)).`,
      1,
      issues.map((i) => `  rule ${i.rule} (${i.file}): ${i.message}`),
    );
  }

  recordDraft(paths, {
    id: spec.id,
    kind: "avatar",
    data: manifestBytes,
    ext: "json",
    size: portraitEntry.size,
    inputs: {
      renderer: "avatar",
      version: 1,
      portrait: portraitEntry.file,
      anchor,
      mouthHashes,
      lineHashes,
      chin: portraitEntry.chin ?? null,
    },
    ...(portraitEntry.chin === undefined ? {} : { chin: portraitEntry.chin }),
  });
}

export function createAvatarRenderer(fixedDeps?: AvatarDeps): Renderer {
  return {
    kind: "avatar",
    async render(ctx, job, paths, where): Promise<RenderOutcome> {
      const specs = talkingAvatarSpecs(job);
      if (specs.length === 0) return { rendered: 0, failed: 0 };
      const deps = fixedDeps ?? defaultAvatarDeps();
      const fakes = fixedDeps === undefined && fakeProvidersOn(ctx.env);
      if (fakes) announceFake(ctx);
      if (!ctx.env.WHISPER_PATH) {
        ctx.stderr(
          "AS-ALIGN-2: whisper is not configured; using fallback word timings.\n",
        );
      }
      const aligner = deps.aligner(ctx.env);
      let rendered = 0;
      let failed = 0;
      for (const spec of specs) {
        // Under `--ai`, missing mouth masters are left for the AI avatar renderer (S12).
        if (where.ai) {
          const dir = avatarMastersDir(paths, spec.folder);
          const hasAll =
            existsSync(join(dir, "anchor.json")) &&
            REQUIRED_MOUTH_SHAPES.every(
              (s) =>
                existsSync(join(dir, mouthFileName(s, "webp"))) ||
                existsSync(join(dir, mouthFileName(s, "png"))),
            );
          if (!hasAll) continue;
        }
        try {
          await buildOneAvatar(spec, job, paths, aligner);
          rendered += 1;
        } catch (error) {
          failed += 1;
          if (error instanceof CliError) {
            ctx.stderr(`${error.code}: ${error.message}\n`);
            for (const line of error.extraLines) ctx.stderr(`${line}\n`);
          } else {
            ctx.stderr(
              `AS-AVATAR-9: ${spec.id}: ${error instanceof Error ? error.message : String(error)}\n`,
            );
          }
        }
      }
      return { rendered, failed };
    },
  };
}

registerRenderer(createAvatarRenderer());
