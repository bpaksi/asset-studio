import { statSync } from "node:fs";
import { join } from "node:path";

import type {
  Annotation,
  AssetStage,
  AssetStatus,
  AudioMetrics,
  Camera,
  IndexEntry,
  Job,
} from "@asset-studio/formats";

import {
  type AssetKey,
  assetKeys,
  type Library,
  profileKey,
} from "./library.js";

export type Size = { width: number; height: number } | { seconds: number };

export type ReviewRow = {
  key: string;
  id: string;
  /** The job's asset ID without any `~profile`. */
  assetId: string;
  kind: string;
  profile: string | null;
  status: AssetStatus;
  /** Store file name; null while missing. */
  file: string | null;
  /** What the index records; null when unavailable (never shown as zero). */
  size: Size | null;
  /** The size the job declares for this picture or still; null when none. */
  declared: { width: number; height: number } | null;
  notes: string[];
  speaker: string | null;
  /** The line's text exactly as the job has it. */
  caption: string | null;
  media: "image" | "audio" | null;
  mediaUrl: string | null;
  /** The store file is missing from disk. */
  mediaError: { code: string; message: string } | null;
  /** For a glow mask: the painting it overlays. */
  overlay: { key: string; mediaUrl: string | null } | null;
  /** Contract v3 (P2 S10/S13): optional chin line 0..1 on portraits. */
  chin: number | null;
  /** Production stage (P3 #45). */
  stage: AssetStage | null;
  /** Preserved take history with playable/viewable URLs (P3 #45/#46). */
  takes: {
    take: number;
    file: string;
    mediaUrl: string;
    createdAt: string;
    stage: AssetStage | null;
  }[];
  /** Measured audio loudness/peak (P3 #48). */
  audioMetrics: AudioMetrics | null;
  /** Optional profile safe-zone rectangles (P3 #46). */
  safeZones: { label: string; x: number; y: number; w: number; h: number }[];
  /** Structured visual/audio redline annotations (P3 #47). */
  annotations: Annotation[];
};

export type MomentRow = {
  id: string;
  picture: string;
  camera: Camera | null;
  mediaUrl: string | null;
};

export type Review = {
  story: string;
  jobPath: string;
  statuses: readonly AssetStatus[];
  rows: ReviewRow[];
  moments: MomentRow[];
};

const IMAGE = new Set(["webp", "png", "jpg", "jpeg"]);
const AUDIO = new Set(["m4a", "wav", "mp3"]);

export const mediaType = (file: string): "image" | "audio" | null => {
  const ext = file.slice(file.lastIndexOf(".") + 1).toLowerCase();
  return IMAGE.has(ext) ? "image" : AUDIO.has(ext) ? "audio" : null;
};

/** `painting.stair` -> `glow.stair`. */
const glowOf = (pictureId: string): string | undefined => {
  const dot = pictureId.indexOf(".");
  return dot === -1 ? undefined : `glow.${pictureId.slice(dot + 1)}`;
};

const MEDIA_FILE = /^[0-9a-f]{64}\.[a-z0-9]+$/;

export const mediaUrl = (story: string, file: string): string =>
  `/media/${story}/${file}`;

export function buildReview(
  lib: Library,
  workFolder: string,
  job: Job,
  jobPath: string,
): Review {
  const paths = lib.workPaths(workFolder, job.story);
  const index = lib.readIndex(paths);
  const annotationsMap = lib.readAnnotations?.(paths) ?? {};
  const keys = assetKeys(job);
  const lines = new Map(job.lines.map((l) => [l.id, l]));
  const rowsByKey = new Map<string, ReviewRow>();
  const rows = keys.map((k) => {
    const row = buildRow(
      job,
      k,
      index[k.key],
      lines,
      paths.store,
      annotationsMap[k.key] ?? [],
    );
    rowsByKey.set(k.key, row);
    return row;
  });
  for (const row of rows) {
    if (row.kind !== "glow") continue;
    const painting = job.pictures.find((p) => glowOf(p.id) === row.assetId);
    if (painting === undefined) continue;
    const owner =
      row.profile === null
        ? painting.id
        : profileKey(painting.id, [...new Set(painting.profiles)], row.profile);
    const target = rowsByKey.get(owner);
    row.overlay = { key: owner, mediaUrl: target?.mediaUrl ?? null };
  }
  const cameraEdits = lib.readCameraEdits?.(paths) ?? {};
  const moments: MomentRow[] = job.moments.map((m) => {
    const picRow =
      rowsByKey.get(m.picture) ??
      rows.find((r) => r.assetId === m.picture && r.mediaUrl !== null);
    return {
      id: m.id,
      picture: m.picture,
      camera: cameraEdits[m.id] ?? m.camera ?? null,
      mediaUrl: picRow?.mediaUrl ?? null,
    };
  });
  return {
    story: job.story,
    jobPath,
    statuses: ["missing", "draft", "final", "rejected"],
    rows,
    moments,
  };
}

function buildRow(
  job: Job,
  k: AssetKey,
  entry: IndexEntry | undefined,
  lines: Map<string, Job["lines"][number]>,
  storeDir: string,
  annotations: Annotation[],
): ReviewRow {
  const file = entry?.file ?? null;
  const line = k.kind === "line" ? lines.get(k.id) : undefined;
  const profileName = k.kind === "portrait" ? "portrait" : k.profile;
  const dims =
    profileName === undefined ? undefined : job.profiles[profileName];
  let media: ReviewRow["media"] = null;
  let url: string | null = null;
  let mediaError: ReviewRow["mediaError"] = null;
  if (file !== null) {
    media = mediaType(file);
    if (!MEDIA_FILE.test(file)) {
      mediaError = {
        code: "AS-STORE-1",
        message: `Index entry file "${file}" is not a store file name.`,
      };
    } else {
      url = mediaUrl(job.story, file);
      try {
        statSync(join(storeDir, file));
      } catch (error) {
        mediaError = {
          code: "AS-STUDIO-3",
          message: `Store file ${file} cannot be read: ${(error as Error).message}`,
        };
      }
    }
  }
  return {
    key: k.key,
    id: k.id,
    assetId: k.assetId,
    kind: k.kind,
    profile: k.profile ?? null,
    status: entry?.status ?? "missing",
    file,
    size: entry?.size ?? null,
    declared:
      dims === undefined ? null : { width: dims.width, height: dims.height },
    notes: entry?.notes ?? [],
    speaker: line?.speaker ?? null,
    caption: line?.text ?? null,
    media,
    mediaUrl: url,
    mediaError,
    overlay: null,
    chin: entry?.chin ?? null,
    stage: entry?.stage ?? null,
    takes: (entry?.takes ?? []).map((t) => ({
      take: t.take,
      file: t.file,
      mediaUrl: mediaUrl(job.story, t.file),
      createdAt: t.createdAt,
      stage: t.stage ?? null,
    })),
    audioMetrics: entry?.audioMetrics ?? null,
    safeZones: dims?.safeZones ?? [],
    annotations,
  };
}
