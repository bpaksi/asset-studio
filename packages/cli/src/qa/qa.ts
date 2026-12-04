import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { Job } from "@asset-studio/formats";
import sharp from "sharp";

import { assetKeys } from "../needs/needs.js";
import { readIndex, sha256, type WorkPaths } from "../store/store.js";

export type QaIssue = {
  id: string;
  code: string;
  message: string;
};

export type QaOptions = {
  /** Also check `draft` assets (default checks `final` only). */
  drafts?: boolean;
  /** Optional max file size in kilobytes for image assets. */
  maxImageKb?: number;
};

export type QaReport = {
  checked: number;
  passed: number;
  issues: QaIssue[];
};

const STORE_NAME = /^([0-9a-f]{64})\.([a-z0-9]+)$/;
const IMAGE_EXTS = new Set(["webp", "png", "jpg", "jpeg"]);

async function isGrayscale(bytes: Buffer): Promise<boolean> {
  const { data, info } = await sharp(bytes)
    .removeAlpha()
    .toColorspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });
  const channels = info.channels;
  if (channels < 3) return true;
  for (let i = 0; i < data.length; i += channels) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    if (r !== g || g !== b) return false;
  }
  return true;
}

/**
 * Technical QA gate for shippable assets in the work folder:
 * - AS-QA-1: missing, unreadable, or hash-mismatched store file
 * - AS-QA-2: image pixel dimensions disagree with declared profile or index size
 * - AS-QA-3: image file exceeds maxImageKb budget
 * - AS-QA-4: glow mask is not strict grayscale (R=G=B)
 * - AS-QA-5: glow mask dimensions do not match its paired painting
 */
export async function qaJob(
  job: Job,
  paths: WorkPaths,
  options: QaOptions = {},
): Promise<QaReport> {
  const index = readIndex(paths);
  const wanted = options.drafts === true ? ["final", "draft"] : ["final"];
  const keys = assetKeys(job);
  const issues: QaIssue[] = [];
  let checked = 0;
  let passed = 0;

  const paintingDims = new Map<string, { width: number; height: number }>();

  for (const k of keys) {
    const entry = index[k.key];
    if (entry === undefined || !wanted.includes(entry.status)) continue;
    checked += 1;
    const beforeCount = issues.length;

    const match = entry.file === null ? null : STORE_NAME.exec(entry.file);
    if (entry.file === null || match === null || entry.size === null) {
      issues.push({
        id: k.key,
        code: "AS-QA-1",
        message: `"${k.key}" is ${entry.status} but has no valid store file or size.`,
      });
      continue;
    }

    let bytes: Buffer;
    try {
      bytes = readFileSync(join(paths.store, entry.file));
    } catch (error) {
      issues.push({
        id: k.key,
        code: "AS-QA-1",
        message: `cannot read store file ${entry.file}: ${(error as Error).message}`,
      });
      continue;
    }

    if (sha256(bytes) !== match[1]) {
      issues.push({
        id: k.key,
        code: "AS-QA-1",
        message: `store file ${entry.file} hash mismatch (corrupt bytes).`,
      });
      continue;
    }

    const ext = match[2] ?? "";
    if (IMAGE_EXTS.has(ext)) {
      let width: number | undefined;
      let height: number | undefined;
      try {
        const meta = await sharp(bytes).metadata();
        width = meta.width;
        height = meta.height;
      } catch (error) {
        issues.push({
          id: k.key,
          code: "AS-QA-1",
          message: `cannot decode image ${entry.file}: ${(error as Error).message}`,
        });
        continue;
      }

      if (width === undefined || height === undefined) {
        issues.push({
          id: k.key,
          code: "AS-QA-1",
          message: `image ${entry.file} reported no dimensions.`,
        });
        continue;
      }

      const profileName = k.kind === "portrait" ? "portrait" : k.profile;
      const declared =
        profileName === undefined ? undefined : job.profiles[profileName];
      if (
        declared !== undefined &&
        (width !== declared.width || height !== declared.height)
      ) {
        issues.push({
          id: k.key,
          code: "AS-QA-2",
          message: `actual size ${width}x${height} does not match profile "${profileName}" (${declared.width}x${declared.height}).`,
        });
      }
      if (
        "width" in entry.size &&
        (entry.size.width !== width || entry.size.height !== height)
      ) {
        issues.push({
          id: k.key,
          code: "AS-QA-2",
          message: `actual size ${width}x${height} disagrees with index size ${entry.size.width}x${entry.size.height}.`,
        });
      }

      if (
        options.maxImageKb !== undefined &&
        bytes.byteLength > options.maxImageKb * 1024
      ) {
        const kb = (bytes.byteLength / 1024).toFixed(1);
        issues.push({
          id: k.key,
          code: "AS-QA-3",
          message: `file size ${kb} KB exceeds budget of ${options.maxImageKb} KB.`,
        });
      }

      if (k.kind !== "glow") {
        paintingDims.set(k.key, { width, height });
      } else {
        if (!(await isGrayscale(bytes))) {
          issues.push({
            id: k.key,
            code: "AS-QA-4",
            message: `glow mask ${entry.file} contains non-grayscale pixels (R=G=B required).`,
          });
        }
        const suffix = k.assetId.startsWith("glow.")
          ? k.assetId.slice("glow.".length)
          : "";
        const owner = job.pictures.find(
          (p) =>
            p.glow === true &&
            p.id.includes(".") &&
            p.id.slice(p.id.indexOf(".") + 1) === suffix,
        );
        if (owner !== undefined) {
          const ownerKey =
            k.profile !== undefined && new Set(owner.profiles).size >= 2
              ? `${owner.id}~${k.profile}`
              : owner.id;
          const pDims = paintingDims.get(ownerKey);
          if (
            pDims !== undefined &&
            (pDims.width !== width || pDims.height !== height)
          ) {
            issues.push({
              id: k.key,
              code: "AS-QA-5",
              message: `glow mask ${width}x${height} does not match paired painting "${ownerKey}" (${pDims.width}x${pDims.height}).`,
            });
          }
        }
      }
    }

    if (entry.audioMetrics !== undefined) {
      if (entry.audioMetrics.clipped) {
        issues.push({
          id: k.key,
          code: "AS-QA-6",
          message: `audio is clipped (truePeakDb ${entry.audioMetrics.truePeakDb} dBFS).`,
        });
      }
      const targetLufs =
        job.audio?.byKind?.[k.kind]?.targetLufs ?? job.audio?.targetLufs;
      if (
        targetLufs !== undefined &&
        Math.abs(entry.audioMetrics.lufs - targetLufs) > 3
      ) {
        issues.push({
          id: k.key,
          code: "AS-QA-7",
          message: `audio loudness ${entry.audioMetrics.lufs} LUFS deviates from target ${targetLufs} LUFS by more than 3 LU.`,
        });
      }
    }

    if (issues.length === beforeCount) passed += 1;
  }

  return { checked, passed, issues };
}
