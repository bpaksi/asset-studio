import { createHash, randomUUID } from "node:crypto";
import {
  linkSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

import {
  type Annotation,
  type Annotations,
  ASSET_STAGES,
  type AssetIndex,
  type AssetStage,
  type AssetTake,
  type AudioMetrics,
  annotationSchema,
  annotationsSchema,
  type Camera,
  type CameraEdits,
  cameraEditsSchema,
  cameraSchema,
  type IndexEntry,
  indexSchema,
  type Notes,
  notesSchema,
} from "@asset-studio/formats";
import sharp from "sharp";

import { CliError } from "../config/errors.js";

export const sha256 = (data: Uint8Array | string): string =>
  createHash("sha256").update(data).digest("hex");

/** Stable JSON: object keys sorted, so equal inputs always hash equal. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (typeof value === "object" && value !== null) {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`);
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/** `sha256:<hex>` of the inputs that make a file. */
export const inputsHash = (inputs: unknown): string =>
  `sha256:${sha256(canonicalJson(inputs))}`;

export type StoredFile = { file: string; hash: string; created: boolean };

/**
 * Write bytes to `<store>/<sha256>.<ext>` and never overwrite. The same bytes
 * give the same file; a second put is a no-op (`created: false`).
 */
export function putFile(
  storeDir: string,
  data: Uint8Array,
  ext: string,
): StoredFile {
  if (!/^[a-z0-9]+$/.test(ext)) {
    throw new CliError("AS-STORE-2", `Bad file extension "${ext}".`);
  }
  const hash = sha256(data);
  const file = `${hash}.${ext}`;
  const target = join(storeDir, file);
  mkdirSync(storeDir, { recursive: true });
  const tmp = join(storeDir, `.${randomUUID()}.tmp`);
  writeFileSync(tmp, data, { flag: "wx" });
  try {
    // link() fails if the target exists, so an existing file is never replaced.
    linkSync(tmp, target);
    return { file, hash, created: true };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    if (sha256(readFileSync(target)) !== hash) {
      throw new CliError(
        "AS-STORE-1",
        `Store file ${file} exists but its content does not match its name.`,
      );
    }
    return { file, hash, created: false };
  } finally {
    unlinkSync(tmp);
  }
}

export type WorkPaths = {
  root: string;
  store: string;
  index: string;
  notes: string;
};

export const workPaths = (workFolder: string, story: string): WorkPaths => {
  const root = join(workFolder, story);
  return {
    root,
    store: join(root, "store"),
    index: join(root, "index.json"),
    notes: join(root, "notes.json"),
  };
};

function readJsonFile<T>(
  path: string,
  parse: (data: unknown) => T,
  empty: T,
): T {
  let raw: string;
  try {
    raw = readFileSync(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return empty;
    throw new CliError(
      "AS-STORE-3",
      `Cannot read ${path}: ${(error as Error).message}`,
    );
  }
  try {
    return parse(JSON.parse(raw));
  } catch (error) {
    throw new CliError(
      "AS-STORE-3",
      `${path} is not a valid work folder file: ${(error as Error).message}`,
    );
  }
}

/**
 * Test seams. Production code never sets these. `beforeCommit` runs after a
 * JSON file is fully written to its temp name and before it replaces the real
 * file, so a throw there is a deterministic write/commit failure. `afterLock`
 * runs once a story lock is held, before the mutation body.
 */
export const storeTestHooks: {
  beforeCommit?: (path: string, purpose: "write" | "restore") => void;
  afterLock?: (lockPath: string) => void;
  releaseLock?: (lockPath: string) => void;
  lockTimeoutMs?: number;
} = {};

const DEFAULT_LOCK_TIMEOUT_MS = 5000;
const LOCK_POLL_MS = 10;

const sleepSync = (ms: number): void => {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
};

/**
 * Run `fn` while holding the story's exclusive lock (`<story>/.lock`, a
 * directory made atomically with mkdir, so it works across processes). A
 * contender polls until the holder is done; after the timeout it fails with
 * AS-STORE-4 and changes nothing. The lock is always released, including when
 * `fn` throws; a failed release never replaces `fn`'s own error (it is
 * logged as AS-STORE-7), and is thrown as AS-STORE-7 only if `fn` succeeded.
 * `fn` never runs unlocked. If the story folder does not exist: with `create`
 * it is made; otherwise `whenMissing` runs (it should throw, e.g. "no such
 * asset") and the lock is tried again.
 *
 * A process killed while holding the lock leaves `.lock` behind; the
 * AS-STORE-4 message names it. No automatic crash recovery is promised.
 */
export function withStoryLock<T>(
  paths: WorkPaths,
  fn: () => T,
  options: { create?: boolean; whenMissing?: () => void } = {},
): T {
  const lock = join(paths.root, ".lock");
  const timeout = storeTestHooks.lockTimeoutMs ?? DEFAULT_LOCK_TIMEOUT_MS;
  const deadline = Date.now() + timeout;
  if (options.create === true) mkdirSync(paths.root, { recursive: true });
  let missing = 0;
  for (;;) {
    try {
      mkdirSync(lock);
      break;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === "ENOENT") {
        options.whenMissing?.();
        if (options.whenMissing === undefined || ++missing > 3) {
          throw new CliError(
            "AS-STORE-5",
            `Cannot take the story lock ${lock}: the story folder does not exist.`,
          );
        }
        continue;
      }
      if (code !== "EEXIST") {
        throw new CliError(
          "AS-STORE-5",
          `Cannot take the story lock ${lock}: ${(error as Error).message}`,
        );
      }
      if (Date.now() >= deadline) {
        throw new CliError(
          "AS-STORE-4",
          `Another change to this story is in progress (lock ${lock} held for over ${timeout} ms). Nothing was changed; If no other asset-studio process is running, remove ${lock} and try again. Nothing deletes it automatically.`,
        );
      }
      sleepSync(LOCK_POLL_MS);
    }
  }
  let result: T;
  try {
    storeTestHooks.afterLock?.(lock);
    result = fn();
  } catch (error) {
    try {
      release(lock);
    } catch (releaseError) {
      process.stderr.write(
        `AS-STORE-7: could not release ${lock}: ${(releaseError as Error).message}\n`,
      );
    }
    throw error;
  }
  try {
    release(lock);
  } catch (releaseError) {
    throw new CliError(
      "AS-STORE-7",
      `The change was saved but the lock ${lock} could not be released: ${(releaseError as Error).message}`,
    );
  }
  return result;
}

function release(lock: string): void {
  if (storeTestHooks.releaseLock !== undefined) {
    storeTestHooks.releaseLock(lock);
    return;
  }
  rmSync(lock, { recursive: true, force: true });
}

function commitFile(
  path: string,
  text: string,
  purpose: "write" | "restore",
): void {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(tmp, text);
    storeTestHooks.beforeCommit?.(path, purpose);
    renameSync(tmp, path);
  } catch (error) {
    rmSync(tmp, { force: true });
    if (error instanceof CliError) throw error;
    throw new CliError(
      "AS-STORE-5",
      `Cannot write ${path}: ${(error as Error).message}`,
    );
  }
}

function writeJsonFile(path: string, data: unknown): void {
  commitFile(path, `${JSON.stringify(data, null, 2)}\n`, "write");
}

export const readIndex = (paths: WorkPaths): AssetIndex =>
  readJsonFile(paths.index, (d) => indexSchema.parse(d), {});

export const writeIndex = (paths: WorkPaths, index: AssetIndex): void =>
  writeJsonFile(paths.index, indexSchema.parse(index));

export const readNotes = (paths: WorkPaths): Notes =>
  readJsonFile(paths.notes, (d) => notesSchema.parse(d), {});

export const writeNotes = (paths: WorkPaths, notes: Notes): void =>
  writeJsonFile(paths.notes, notesSchema.parse(notes));

/**
 * Write the index and notes together (reject). If the second write fails the
 * first is put back from its previous bytes, so the pair never disagrees; if
 * that restore fails too, AS-STORE-6 says the pair needs a look.
 * Call inside `withStoryLock`.
 */
export function writeIndexAndNotes(
  paths: WorkPaths,
  index: AssetIndex,
  notes: Notes,
): void {
  const before = readFileOrNull(paths.index);
  writeIndex(paths, index);
  try {
    writeNotes(paths, notes);
  } catch (error) {
    try {
      if (before === null) rmSync(paths.index, { force: true });
      else commitFile(paths.index, before, "restore");
    } catch (restoreError) {
      throw new CliError(
        "AS-STORE-6",
        `Writing ${paths.notes} failed (${(error as Error).message}) and ${paths.index} could not be restored: ${(restoreError as Error).message}`,
      );
    }
    throw error;
  }
}

function readFileOrNull(path: string): string | null {
  try {
    return readFileSync(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw new CliError(
      "AS-STORE-3",
      `Cannot read ${path}: ${(error as Error).message}`,
    );
  }
}

export type DraftInput = {
  id: string;
  kind: string;
  data: Uint8Array;
  ext: string;
  size: NonNullable<IndexEntry["size"]>;
  /** What made the file (provider, prompt, source hashes...). */
  inputs: unknown;
  /** Optional chin height (0..1 from top) on portraits/avatars (contract v3, P2 S10). */
  chin?: number;
  /** Optional production stage (P3 #45); defaults to `draft`. */
  stage?: Exclude<AssetStage, "final">;
  /** Optional provider/model metadata for take history (P3 #45). */
  provider?: string;
  model?: string;
  /** Optional measured audio metrics (P3 #48). */
  audioMetrics?: AudioMetrics;
};

/**
 * True when the store file exists and its bytes match the hash in its name.
 * False when it is missing. Throws AS-STORE-1 (touching nothing) when it
 * exists but is corrupt, or when the name is not a store file name.
 */
function artifactIsHealthy(
  paths: WorkPaths,
  file: string | null | undefined,
): boolean {
  const match = file == null ? null : /^([0-9a-f]{64})\.[a-z0-9]+$/.exec(file);
  if (file == null || match === null) {
    throw new CliError(
      "AS-STORE-1",
      `Index entry file "${String(file)}" is not a store file name.`,
    );
  }
  let bytes: Buffer;
  try {
    bytes = readFileSync(join(paths.store, file));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw new CliError(
      "AS-STORE-1",
      `Cannot read store file ${file}: ${(error as Error).message}`,
    );
  }
  if (sha256(bytes) !== match[1]) {
    throw new CliError(
      "AS-STORE-1",
      `Store file ${file} exists but its content does not match its name.`,
    );
  }
  return true;
}

/**
 * Record a rendered file as the asset's draft. The same inputs reuse the
 * existing file (after checking it is present and intact) and leave the
 * status alone; a missing file is regenerated as a new draft; a corrupt file
 * is an error and is never overwritten. New inputs store a new file, keep
 * the old one on disk and put the entry back to `draft`.
 */
export function recordDraft(
  paths: WorkPaths,
  draft: DraftInput,
): { entry: IndexEntry; reused: boolean } {
  return withStoryLock(paths, () => recordDraftLocked(paths, draft), {
    create: true,
  });
}

function recordDraftLocked(
  paths: WorkPaths,
  draft: DraftInput,
): { entry: IndexEntry; reused: boolean } {
  const index = readIndex(paths);
  const hash = inputsHash(draft.inputs);
  const current = index[draft.id];
  if (
    current !== undefined &&
    current.inputsHash === hash &&
    artifactIsHealthy(paths, current.file)
  ) {
    return { entry: current, reused: true };
  }
  const stored = putFile(paths.store, draft.data, draft.ext);
  const chin = draft.chin ?? current?.chin;
  const stage: AssetStage = draft.stage ?? "draft";
  const prevTakes: AssetTake[] = current?.takes ? [...current.takes] : [];
  if (
    prevTakes.length === 0 &&
    current !== undefined &&
    current.file !== null &&
    current.size !== null &&
    current.inputsHash !== null
  ) {
    prevTakes.push({
      take: 1,
      file: current.file,
      size: current.size,
      inputsHash: current.inputsHash,
      createdAt: new Date(0).toISOString(),
      ...(current.stage === undefined ? {} : { stage: current.stage }),
    });
  }
  const nextTakeNum =
    prevTakes.reduce((max, t) => Math.max(max, t.take), 0) + 1;
  const newTake: AssetTake = {
    take: nextTakeNum,
    file: stored.file,
    size: draft.size,
    inputsHash: hash,
    createdAt: new Date().toISOString(),
    stage,
    ...(draft.provider === undefined ? {} : { provider: draft.provider }),
    ...(draft.model === undefined ? {} : { model: draft.model }),
  };
  const takes = [...prevTakes, newTake];
  const entry: IndexEntry = {
    kind: draft.kind,
    file: stored.file,
    size: draft.size,
    inputsHash: hash,
    status: "draft",
    notes: current?.notes ?? [],
    stage,
    takes,
    ...(chin === undefined ? {} : { chin }),
    ...(draft.audioMetrics === undefined
      ? {}
      : { audioMetrics: draft.audioMetrics }),
  };
  writeIndex(paths, { ...index, [draft.id]: entry });
  return { entry, reused: false };
}

/** Switch the active file of `id` to an earlier rendered take (P3 #45). Resets status to `draft`. */
export function pickTake(
  paths: WorkPaths,
  id: string,
  takeNumber: number,
): IndexEntry {
  if (!Number.isInteger(takeNumber) || takeNumber <= 0) {
    throw new CliError(
      "AS-TAKE-1",
      `take must be a positive integer, got ${takeNumber}.`,
    );
  }
  return withStoryLock(paths, () => {
    const index = readIndex(paths);
    const current = index[id];
    if (current === undefined) {
      throw new CliError("AS-ID-2", `"${id}" has no entry in the index yet.`);
    }
    const chosen = current.takes?.find((t) => t.take === takeNumber);
    if (chosen === undefined) {
      throw new CliError("AS-TAKE-2", `"${id}" has no take #${takeNumber}.`);
    }
    if (!artifactIsHealthy(paths, chosen.file)) {
      throw new CliError(
        "AS-STORE-1",
        `Take #${takeNumber} for "${id}" points to missing file ${chosen.file}.`,
      );
    }
    const updated: IndexEntry = {
      ...current,
      file: chosen.file,
      size: chosen.size,
      inputsHash: chosen.inputsHash,
      status: "draft",
      stage: chosen.stage ?? "draft",
    };
    writeIndex(paths, { ...index, [id]: updated });
    return updated;
  });
}

/** Update the production stage of `id` (P3 #45). Never sets `final` (use `approve`). */
export function setStage(
  paths: WorkPaths,
  id: string,
  stage: AssetStage,
): IndexEntry {
  if (!ASSET_STAGES.includes(stage) || stage === "final") {
    throw new CliError(
      "AS-STAGE-1",
      `Invalid stage "${String(stage)}". Use concept, greybox, draft, in-review, or archived (approve sets final).`,
    );
  }
  return withStoryLock(paths, () => {
    const index = readIndex(paths);
    const current = index[id];
    if (current === undefined) {
      throw new CliError("AS-ID-2", `"${id}" has no entry in the index yet.`);
    }
    const updated: IndexEntry = { ...current, stage };
    writeIndex(paths, { ...index, [id]: updated });
    return updated;
  });
}

/** Set or update the `chin` line (0..1 from top) on an existing index entry (P2 S10/S13). */
export function setChin(
  paths: WorkPaths,
  id: string,
  chin: number,
): IndexEntry {
  if (!Number.isFinite(chin) || chin < 0 || chin > 1) {
    throw new CliError(
      "AS-CHIN-1",
      `chin must be between 0 and 1, got ${chin}.`,
    );
  }
  return withStoryLock(paths, () => {
    const index = readIndex(paths);
    const current = index[id];
    if (current === undefined) {
      throw new CliError("AS-ID-2", `"${id}" has no entry in the index yet.`);
    }
    const updated: IndexEntry = { ...current, chin };
    writeIndex(paths, { ...index, [id]: updated });
    return updated;
  });
}

export const annotationsPath = (paths: WorkPaths): string =>
  join(paths.root, "annotations.json");

/** Read structured visual/audio redline annotations (P3 #47). */
export function readAnnotations(paths: WorkPaths): Annotations {
  return readJsonFile(
    annotationsPath(paths),
    (data) => annotationsSchema.parse(data),
    {},
  );
}

/** Format an annotation as a concise redo note for AI prompts / artist handoff. */
export function formatAnnotationNote(annotation: Annotation): string {
  const parts: string[] = [];
  if (annotation.box !== undefined) {
    const { x, y, w, h } = annotation.box;
    parts.push(
      `[region x=${x.toFixed(2)},y=${y.toFixed(2)},w=${w.toFixed(2)},h=${h.toFixed(2)}]`,
    );
  }
  if (annotation.timeRange !== undefined) {
    parts.push(
      `[audio ${annotation.timeRange.start.toFixed(2)}s-${annotation.timeRange.end.toFixed(2)}s]`,
    );
  }
  parts.push(annotation.text.trim());
  return parts.join(" ");
}

/**
 * Add a structured visual/audio redline annotation to `annotations.json` and
 * append its formatted summary into `notes.json` so the next redo render sees it.
 */
export function addAnnotation(
  paths: WorkPaths,
  id: string,
  annotation: Annotation,
): Annotation {
  const parsed = annotationSchema.safeParse({
    ...annotation,
    createdAt: annotation.createdAt ?? new Date().toISOString(),
  });
  if (!parsed.success) {
    throw new CliError(
      "AS-NOTE-1",
      `Invalid annotation for "${id}": ${parsed.error.issues[0]?.message ?? "schema error"}`,
    );
  }
  const summary = formatAnnotationNote(parsed.data);
  return withStoryLock(
    paths,
    () => {
      const current = readAnnotations(paths);
      const next: Annotations = {
        ...current,
        [id]: [...(current[id] ?? []), parsed.data],
      };
      const target = annotationsPath(paths);
      mkdirSync(dirname(target), { recursive: true });
      const tmp = `${target}.${randomUUID()}.tmp`;
      writeFileSync(tmp, `${JSON.stringify(next, null, 2)}\n`);
      renameSync(tmp, target);

      const notes = readNotes(paths);
      writeNotes(paths, { ...notes, [id]: [...(notes[id] ?? []), summary] });
      return parsed.data;
    },
    { create: true },
  );
}

export const cameraEditsPath = (paths: WorkPaths): string =>
  join(paths.root, "camera.json");

/** Read `camera.json` (studio camera edits keyed by moment ID; DEC-840, P2 S13). */
export function readCameraEdits(paths: WorkPaths): CameraEdits {
  return readJsonFile(
    cameraEditsPath(paths),
    (data) => cameraEditsSchema.parse(data),
    {},
  );
}

/** Save one moment's camera edit to `camera.json` without modifying `asset-job.json`. */
export function setCameraEdit(
  paths: WorkPaths,
  momentId: string,
  camera: Camera,
): CameraEdits {
  const parsed = cameraSchema.safeParse(camera);
  if (!parsed.success) {
    throw new CliError(
      "AS-CAMERA-1",
      `Invalid camera for moment "${momentId}": ${parsed.error.issues[0]?.message ?? "schema error"}`,
    );
  }
  return withStoryLock(
    paths,
    () => {
      const current = readCameraEdits(paths);
      const next: CameraEdits = { ...current, [momentId]: parsed.data };
      const checked = cameraEditsSchema.safeParse(next);
      if (!checked.success) {
        throw new CliError(
          "AS-CAMERA-1",
          `Invalid moment ID "${momentId}": ${checked.error.issues[0]?.message ?? "schema error"}`,
        );
      }
      const target = cameraEditsPath(paths);
      mkdirSync(dirname(target), { recursive: true });
      const tmp = `${target}.${randomUUID()}.tmp`;
      writeFileSync(tmp, `${JSON.stringify(checked.data, null, 2)}\n`);
      renameSync(tmp, target);
      return checked.data;
    },
    { create: true },
  );
}

/**
 * Save a browser-painted glow mask (P2 S13): converts to grayscale at `size`,
 * keeps the PNG master in `masters/<glowId>.png`, and records a lossless WebP draft.
 */
export async function saveGlowMask(
  paths: WorkPaths,
  glowId: string,
  pngBytes: Uint8Array,
  size: { width: number; height: number },
): Promise<IndexEntry> {
  const grayPng = await sharp(pngBytes)
    .resize(size.width, size.height, { fit: "fill" })
    .grayscale()
    .toColorspace("srgb")
    .png()
    .toBuffer();
  const grayWebp = await sharp(grayPng).webp({ lossless: true }).toBuffer();
  const masterPath = join(paths.root, "masters", `${glowId}.png`);
  mkdirSync(dirname(masterPath), { recursive: true });
  const tmp = `${masterPath}.${randomUUID()}.tmp`;
  writeFileSync(tmp, grayPng);
  renameSync(tmp, masterPath);
  const { entry } = recordDraft(paths, {
    id: glowId,
    kind: "glow",
    data: grayWebp,
    ext: "webp",
    size,
    inputs: {
      renderer: "studio-glow-brush",
      version: 1,
      mask: sha256(grayPng),
      width: size.width,
      height: size.height,
    },
  });
  return entry;
}
