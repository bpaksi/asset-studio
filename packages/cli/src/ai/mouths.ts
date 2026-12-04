// P2 S12: AI mode for avatar mouth frames (8 edits pasted strictly inside the
// anchor box so every pixel outside is identical to the base portrait) and
// AI-proposed draft chin line.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
  type Anchor,
  type Job,
  mouthFileName,
  talkingAvatarSpecs,
} from "@asset-studio/formats";
import sharp from "sharp";

import {
  avatarMastersDir,
  createAvatarRenderer,
  REQUIRED_MOUTH_SHAPES,
} from "../avatar/render.js";
import { CliError } from "../config/errors.js";
import {
  type Renderer,
  type RenderOutcome,
  registerRenderer,
} from "../render/registry.js";
import {
  readIndex,
  readNotes,
  setChin,
  type WorkPaths,
} from "../store/store.js";
import { announceFake, fakeProvidersOn } from "../tts/fake.js";
import type { ImageProvider } from "./provider.js";
import { type AiDeps, defaultAiDeps } from "./render.js";

export const DEFAULT_MOUTH_ANCHOR: Anchor = {
  x: 0.35,
  y: 0.62,
  w: 0.3,
  h: 0.14,
};

/** Default draft chin proposal (0..1 from top); stays draft until human approval. */
export const DEFAULT_PROPOSED_CHIN = 0.7;

/**
 * Paste `editedMouthBytes` onto `basePortraitBytes` strictly inside `anchor`,
 * guaranteeing every pixel outside the anchor box is byte-for-byte identical
 * to the base portrait (DEC-392, P2 S12).
 */
export async function pasteMouthIntoAnchor(
  basePortraitBytes: Uint8Array,
  editedMouthBytes: Uint8Array,
  anchor: Anchor,
): Promise<Buffer> {
  const base = await sharp(basePortraitBytes)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = base.info;
  const edited = await sharp(editedMouthBytes)
    .resize(width, height, { fit: "fill" })
    .ensureAlpha()
    .raw()
    .toBuffer();

  const out = Buffer.from(base.data);
  const x0 = Math.max(0, Math.floor(anchor.x * width));
  const y0 = Math.max(0, Math.floor(anchor.y * height));
  const x1 = Math.min(width, Math.ceil((anchor.x + anchor.w) * width));
  const y1 = Math.min(height, Math.ceil((anchor.y + anchor.h) * height));

  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const idx = (y * width + x) * 4;
      out[idx] = edited[idx] as number;
      out[idx + 1] = edited[idx + 1] as number;
      out[idx + 2] = edited[idx + 2] as number;
      out[idx + 3] = edited[idx + 3] as number;
    }
  }

  return sharp(out, { raw: { width, height, channels: 4 } })
    .webp({ lossless: true })
    .toBuffer();
}

export async function generateAiMouthsForAvatar(options: {
  job: Job;
  paths: WorkPaths;
  provider: ImageProvider;
  folder: string;
  portraitId: string;
  speaker: string;
  mood: string;
  notes?: string[];
  anchor?: Anchor;
}): Promise<{ anchor: Anchor; chin: number }> {
  const index = readIndex(options.paths);
  const portraitEntry = index[options.portraitId];
  if (
    portraitEntry === undefined ||
    portraitEntry.file === null ||
    portraitEntry.size === null ||
    !("width" in portraitEntry.size)
  ) {
    throw new CliError(
      "AS-AI-4",
      `avatar.${options.folder}: portrait "${options.portraitId}" must be rendered before AI mouth generation.`,
    );
  }
  const baseBytes = readFileSync(join(options.paths.store, portraitEntry.file));
  const size = portraitEntry.size;
  const anchor = options.anchor ?? DEFAULT_MOUTH_ANCHOR;
  const outDir = avatarMastersDir(options.paths, options.folder);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(
    join(outDir, "anchor.json"),
    `${JSON.stringify(anchor, null, 2)}\n`,
  );

  const member = options.job.cast.find((m) => m.id === options.speaker);
  let proposedChin = portraitEntry.chin ?? DEFAULT_PROPOSED_CHIN;

  for (const shape of REQUIRED_MOUTH_SHAPES) {
    const reply = await options.provider.generate({
      kind: "mouth",
      id: `avatar.${options.folder}`,
      size,
      painting: baseBytes,
      mouthShape: shape,
      anchor,
      references: [],
      notes: options.notes ?? [],
      ...(options.job.style?.picture === undefined
        ? {}
        : { style: options.job.style.picture }),
      ...(member === undefined
        ? {}
        : { subject: { name: member.name, mood: options.mood } }),
    });
    if (
      reply.chin !== undefined &&
      Number.isFinite(reply.chin) &&
      reply.chin >= 0 &&
      reply.chin <= 1
    ) {
      proposedChin = reply.chin;
    }
    const composited = await pasteMouthIntoAnchor(
      baseBytes,
      reply.image,
      anchor,
    );
    writeFileSync(join(outDir, mouthFileName(shape, "webp")), composited);
  }

  if (portraitEntry.chin === undefined) {
    setChin(options.paths, options.portraitId, proposedChin);
  }
  return { anchor, chin: proposedChin };
}

export function createAiAvatarRenderer(fixedDeps?: AiDeps): Renderer {
  const assembler = createAvatarRenderer();
  return {
    kind: "avatar",
    ai: true,
    async render(ctx, job, paths, where): Promise<RenderOutcome> {
      const specs = talkingAvatarSpecs(job);
      if (specs.length === 0) return { rendered: 0, failed: 0 };
      const deps = fixedDeps ?? defaultAiDeps();
      const index = readIndex(paths);
      const pending = readNotes(paths);
      const needMouths = specs.filter((spec) => {
        const status = index[spec.id]?.status ?? "missing";
        if (status === "final") return false;
        const dir = avatarMastersDir(paths, spec.folder);
        const hasAll =
          existsSync(join(dir, "anchor.json")) &&
          REQUIRED_MOUTH_SHAPES.every(
            (s) =>
              existsSync(join(dir, mouthFileName(s, "webp"))) ||
              existsSync(join(dir, mouthFileName(s, "png"))),
          );
        return (
          !hasAll ||
          (status === "rejected" && (pending[spec.id]?.length ?? 0) > 0)
        );
      });

      let failed = 0;
      if (needMouths.length > 0) {
        const provider = deps.provider(ctx.env);
        if (fixedDeps === undefined && fakeProvidersOn(ctx.env)) {
          announceFake(ctx);
        }
        for (const spec of needMouths) {
          try {
            await generateAiMouthsForAvatar({
              job,
              paths,
              provider,
              folder: spec.folder,
              portraitId: spec.portraitId,
              speaker: spec.speaker,
              mood: spec.mood,
              notes: pending[spec.id] ?? [],
            });
          } catch (error) {
            failed += 1;
            const code = error instanceof CliError ? error.code : "AS-AI-9";
            ctx.stderr(
              `${code}: ${spec.id}: ${error instanceof Error ? error.message : String(error)}\n`,
            );
          }
        }
      }

      const assembled = await assembler.render(ctx, job, paths, where);
      return {
        rendered: assembled?.rendered ?? 0,
        failed: failed + (assembled?.failed ?? 0),
      };
    },
  };
}

registerRenderer(createAiAvatarRenderer());
