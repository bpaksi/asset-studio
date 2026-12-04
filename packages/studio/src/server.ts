import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import { dirname, join, resolve } from "node:path";

import { assetKeys, CliError, type Library, realLibrary } from "./library.js";
import { pageHtml } from "./page.js";
import { buildReview } from "./review.js";

/** The only address the studio ever listens on. */
export const LOOPBACK = "127.0.0.1";

export type PackSummary = {
  id: string;
  label?: string;
  jobPath?: string;
  packDir?: string;
  description?: string;
};

export type StudioActionResult = {
  ok: boolean;
  summary: string;
  lines?: string[];
  data?: unknown;
};

export type StudioHost = {
  /** Discover available story packs (e.g. from a game repo's packs/ directory). */
  listPacks?: () => Promise<PackSummary[]> | PackSummary[];
  /** Refresh or build a pack's asset-job.json (like `assets:studio <story>`). */
  preparePack?: (
    storyId: string,
  ) => Promise<{ jobPath: string; summary?: string; lines?: string[] }>;
  /** Pack assets into the host's pack folder (like `assets:pack <story>`). */
  packStory?: (
    storyId: string,
    options: { drafts?: boolean },
  ) => Promise<StudioActionResult>;
};

export type StudioOptions = {
  env: Readonly<Record<string, string | undefined>>;
  cwd: string;
  /** Pins the work folder for this run (only a real `--work-folder`); leave unset to follow the saved setting. */
  workFolder?: string | undefined;
  /** A job file to open first (`--job`). */
  job?: string | undefined;
  /** 0 picks a free port. */
  port?: number;
  stdout?: (text: string) => void;
  /** Every error is logged here with its code. */
  stderr?: (text: string) => void;
  library?: Library;
  /** Optional host integration for pack discovery, job preparation, and packing. */
  host?: StudioHost;
};

export type StudioServer = {
  url: string;
  address: string;
  port: number;
  close(): Promise<void>;
};

const STATUS_BY_CODE: Record<string, number> = {
  "AS-STUDIO-4": 400,
  "AS-USAGE-1": 400,
  "AS-STUDIO-7": 403,
  "AS-STUDIO-8": 404,
  "AS-STUDIO-6": 409,
};

const TYPES: Record<string, string> = {
  webp: "image/webp",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  m4a: "audio/mp4",
  wav: "audio/wav",
  mp3: "audio/mpeg",
};

const MAX_BODY = 64 * 1024;
const MAX_MASK_BODY = 4 * 1024 * 1024;
const STORE_FILE = /^([0-9a-f]{64})\.([a-z0-9]+)$/;
const STORY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const studioError = (code: string, message: string) =>
  new CliError(code, message, 1);

type Handler = (
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
) => Promise<void> | void;

const sendJson = (res: ServerResponse, status: number, body: unknown) => {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(body));
};

async function readBody(
  req: IncomingMessage,
  limit = MAX_BODY,
): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > limit) {
      throw studioError("AS-STUDIO-4", "The request body is too large.");
    }
    chunks.push(chunk as Buffer);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw studioError("AS-STUDIO-4", "The request body is not valid JSON.");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw studioError("AS-STUDIO-4", "The request body is not a JSON object.");
  }
  return parsed as Record<string, unknown>;
}

function text(body: Record<string, unknown>, name: string): string {
  const value = body[name];
  if (typeof value !== "string") {
    throw studioError("AS-STUDIO-4", `"${name}" must be text.`);
  }
  return value;
}

/** True when the store file exists and its bytes match its name. */
function requireHealthyFile(storeDir: string, file: string): Buffer {
  const match = STORE_FILE.exec(file);
  if (match === null) {
    throw studioError(
      "AS-STORE-1",
      `Index entry file "${file}" is not a store file name.`,
    );
  }
  let bytes: Buffer;
  try {
    bytes = readFileSync(join(storeDir, file));
  } catch (error) {
    throw studioError(
      "AS-STUDIO-3",
      `Store file ${file} cannot be read: ${(error as Error).message}`,
    );
  }
  if (createHash("sha256").update(bytes).digest("hex") !== match[1]) {
    throw studioError(
      "AS-STORE-1",
      `Store file ${file} exists but its content does not match its name.`,
    );
  }
  return bytes;
}

function sendMedia(
  req: IncomingMessage,
  res: ServerResponse,
  bytes: Buffer,
  ext: string,
): void {
  const headers = {
    "content-type": TYPES[ext] ?? "application/octet-stream",
    "accept-ranges": "bytes",
    "cache-control": "no-store",
  };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
  if (range === null) {
    res.writeHead(200, { ...headers, "content-length": bytes.length });
    res.end(bytes);
    return;
  }
  const start = range[1] === "" ? 0 : Number(range[1]);
  const end =
    range[2] === ""
      ? bytes.length - 1
      : Math.min(Number(range[2]), bytes.length - 1);
  if (start > end || start >= bytes.length) {
    res.writeHead(416, { "content-range": `bytes */${bytes.length}` });
    res.end();
    return;
  }
  res.writeHead(206, {
    ...headers,
    "content-range": `bytes ${start}-${end}/${bytes.length}`,
    "content-length": end - start + 1,
  });
  res.end(bytes.subarray(start, end + 1));
}

export async function startStudio(
  options: StudioOptions,
): Promise<StudioServer> {
  const lib = options.library ?? realLibrary;
  const stderr = options.stderr ?? ((t: string) => process.stderr.write(t));
  const log = (code: string, message: string) =>
    stderr(`${code}: ${message}\n`);

  const effectiveFolder = (): string =>
    lib.resolveWorkFolder(options.env, options.cwd, options.workFolder);

  const readJob = (jobPath: unknown) => {
    if (typeof jobPath !== "string" || jobPath.trim() === "") {
      throw studioError("AS-STUDIO-4", "A job file path is needed.");
    }
    const path = resolve(options.cwd, jobPath);
    return { path, job: lib.loadJob(path) };
  };

  const state: Handler = (_req, res) => {
    const saved = lib.savedWorkFolder(options.env);
    sendJson(res, 200, {
      workFolder: options.workFolder ?? saved ?? null,
      saved: saved ?? null,
      fromFlag: options.workFolder !== undefined,
      job: options.job ?? null,
      capabilities: {
        hostPacks: typeof options.host?.listPacks === "function",
        hostPrepare: typeof options.host?.preparePack === "function",
        hostPack: typeof options.host?.packStory === "function",
        render: typeof lib.renderJob === "function",
        qa: typeof lib.qaJob === "function",
        export: typeof lib.exportJob === "function",
      },
    });
  };

  const config: Handler = async (req, res) => {
    const value = text(await readBody(req), "workFolder");
    if (value.trim() !== "") {
      // The library only resolves the path; the studio makes sure it is a folder.
      const absolute = resolve(options.cwd, value);
      let isDir = false;
      try {
        isDir = statSync(absolute).isDirectory();
      } catch (error) {
        throw studioError(
          "AS-STUDIO-2",
          `${absolute} cannot be used as the work folder: ${(error as Error).message}`,
        );
      }
      if (!isDir) {
        throw studioError(
          "AS-STUDIO-2",
          `${absolute} is not a folder, so it cannot be the work folder.`,
        );
      }
    }
    let saved: string;
    try {
      saved = lib.setWorkFolder(options.env, value, options.cwd);
    } catch (error) {
      if (error instanceof CliError) throw error;
      throw studioError(
        "AS-STUDIO-10",
        `The setting could not be saved: ${(error as Error).message}`,
      );
    }
    sendJson(res, 200, { workFolder: saved });
  };

  const review: Handler = (_req, res, url) => {
    const folder = effectiveFolder();
    const { path, job } = readJob(url.searchParams.get("job"));
    sendJson(res, 200, buildReview(lib, folder, job, path));
  };

  const decide = async (
    req: IncomingMessage,
    res: ServerResponse,
    action: "approve" | "reject",
  ) => {
    const body = await readBody(req);
    const folder = effectiveFolder();
    const { job } = readJob(body.job);
    const key = text(body, "id");
    const file = body.file === null ? null : text(body, "file");
    const status = text(body, "status");
    const note = action === "reject" ? text(body, "note") : "";
    const paths = lib.workPaths(folder, job.story);
    const before = lib.readIndex(paths)[key];
    // What the person looked at must still be what is stored: a re-render, or
    // an earlier click since then, makes this review stale (D5).
    if (
      before !== undefined &&
      (before.file !== file || before.status !== status)
    ) {
      throw studioError(
        "AS-STUDIO-6",
        `"${key}" changed since you opened it (now ${before.status}, file ${before.file ?? "none"}). Nothing was saved; look at it again first.`,
      );
    }
    if (action === "approve" && before?.file != null) {
      requireHealthyFile(paths.store, before.file);
    }
    if (action === "approve") lib.approve(job, paths, key);
    else lib.reject(job, paths, key, note);
    const want = action === "approve" ? "final" : "rejected";
    const after = lib.readIndex(paths)[key];
    if (after === undefined || after.status !== want || after.file !== file) {
      throw studioError(
        "AS-STUDIO-6",
        `"${key}" changed while it was being saved; check it and try again.`,
      );
    }
    let warning: { code: string; message: string } | undefined;
    if (action === "approve" && lib.readLedger?.(paths).includes(key)) {
      const message = `${key} is placeholder media from a fake run (ASSET_STUDIO_FAKE_PROVIDERS=1); do not ship it.`;
      log("AS-FAKE-3", message);
      warning = { code: "AS-FAKE-3", message };
    }
    sendJson(res, 200, {
      ok: true,
      id: key,
      status: want,
      ...(warning === undefined ? {} : { warning }),
    });
  };

  const media: Handler = (req, res, url) => {
    const [, , story, file] = url.pathname.split("/");
    if (story === undefined || file === undefined || !STORY.test(story)) {
      throw studioError("AS-STUDIO-8", "No such media file.");
    }
    const paths = lib.workPaths(effectiveFolder(), story);
    const bytes = requireHealthyFile(paths.store, file);
    sendMedia(
      req,
      res,
      bytes,
      (STORE_FILE.exec(file) as RegExpExecArray)[2] ?? "",
    );
  };

  const saveCamera: Handler = async (req, res) => {
    const body = await readBody(req);
    const folder = effectiveFolder();
    const { job } = readJob(body.job);
    const momentId = text(body, "momentId");
    if (!job.moments.some((m) => m.id === momentId)) {
      throw studioError(
        "AS-ID-1",
        `"${momentId}" is not a moment in this job.`,
      );
    }
    if (typeof body.camera !== "object" || body.camera === null) {
      throw studioError("AS-STUDIO-4", `"camera" must be an object.`);
    }
    const paths = lib.workPaths(folder, job.story);
    if (lib.setCameraEdit === undefined) {
      throw studioError("AS-STUDIO-10", "Camera editing is not available.");
    }
    const edits = lib.setCameraEdit(
      paths,
      momentId,
      body.camera as Parameters<NonNullable<Library["setCameraEdit"]>>[2],
    );
    sendJson(res, 200, { ok: true, momentId, camera: edits[momentId] });
  };

  const saveChin: Handler = async (req, res) => {
    const body = await readBody(req);
    const folder = effectiveFolder();
    const { job } = readJob(body.job);
    const key = text(body, "id");
    const chin = body.chin;
    if (typeof chin !== "number" || !Number.isFinite(chin)) {
      throw studioError(
        "AS-STUDIO-4",
        `"chin" must be a number between 0 and 1.`,
      );
    }
    const paths = lib.workPaths(folder, job.story);
    if (lib.setChin === undefined) {
      throw studioError("AS-STUDIO-10", "Chin editing is not available.");
    }
    const updated = lib.setChin(paths, key, chin);
    sendJson(res, 200, { ok: true, id: key, chin: updated.chin });
  };

  const saveGlow: Handler = async (req, res) => {
    const body = await readBody(req, MAX_MASK_BODY);
    const folder = effectiveFolder();
    const { job } = readJob(body.job);
    const key = text(body, "id");
    const pngBase64 = text(body, "pngBase64");
    const width = body.width;
    const height = body.height;
    if (
      typeof width !== "number" ||
      typeof height !== "number" ||
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width <= 0 ||
      height <= 0
    ) {
      throw studioError(
        "AS-STUDIO-4",
        "width and height must be positive integers.",
      );
    }
    if (lib.saveGlowMask === undefined) {
      throw studioError("AS-STUDIO-10", "Glow mask saving is not available.");
    }
    const paths = lib.workPaths(folder, job.story);
    const bytes = Buffer.from(pngBase64, "base64");
    const entry = await lib.saveGlowMask(paths, key, bytes, { width, height });
    sendJson(res, 200, {
      ok: true,
      id: key,
      file: entry.file,
      status: entry.status,
    });
  };

  const pick: Handler = async (req, res) => {
    const body = await readBody(req);
    const folder = effectiveFolder();
    const { job } = readJob(body.job);
    const key = text(body, "id");
    const take = body.take;
    if (typeof take !== "number" || !Number.isInteger(take) || take <= 0) {
      throw studioError("AS-STUDIO-4", `"take" must be a positive integer.`);
    }
    if (lib.pickTake === undefined) {
      throw studioError("AS-STUDIO-10", "Take picking is not available.");
    }
    const entry = lib.pickTake(lib.workPaths(folder, job.story), key, take);
    sendJson(res, 200, {
      ok: true,
      id: key,
      file: entry.file,
      status: entry.status,
    });
  };

  const stageHandler: Handler = async (req, res) => {
    const body = await readBody(req);
    const folder = effectiveFolder();
    const { job } = readJob(body.job);
    const key = text(body, "id");
    const stage = text(body, "stage");
    if (lib.setStage === undefined) {
      throw studioError("AS-STUDIO-10", "Stage editing is not available.");
    }
    const entry = lib.setStage(
      lib.workPaths(folder, job.story),
      key,
      stage as Parameters<NonNullable<Library["setStage"]>>[2],
    );
    sendJson(res, 200, { ok: true, id: key, stage: entry.stage });
  };

  const annotate: Handler = async (req, res) => {
    const body = await readBody(req);
    const folder = effectiveFolder();
    const { job } = readJob(body.job);
    const key = text(body, "id");
    const noteText = text(body, "text");
    if (lib.addAnnotation === undefined) {
      throw studioError("AS-STUDIO-10", "Annotations are not available.");
    }
    const annotation = lib.addAnnotation(
      lib.workPaths(folder, job.story),
      key,
      {
        text: noteText,
        ...(typeof body.box === "object" && body.box !== null
          ? { box: body.box as { x: number; y: number; w: number; h: number } }
          : {}),
        ...(typeof body.timeRange === "object" && body.timeRange !== null
          ? { timeRange: body.timeRange as { start: number; end: number } }
          : {}),
      },
    );
    sendJson(res, 200, { ok: true, id: key, annotation });
  };

  const batch: Handler = async (req, res) => {
    const body = await readBody(req);
    const folder = effectiveFolder();
    const { job } = readJob(body.job);
    const action = text(body, "action");
    if (
      !Array.isArray(body.ids) ||
      !body.ids.every((x) => typeof x === "string")
    ) {
      throw studioError("AS-STUDIO-4", `"ids" must be an array of asset IDs.`);
    }
    const paths = lib.workPaths(folder, job.story);
    const results: { id: string; ok: boolean; error?: string }[] = [];
    for (const id of body.ids as string[]) {
      try {
        if (action === "approve") {
          const entry = lib.readIndex(paths)[id];
          if (entry?.file != null) requireHealthyFile(paths.store, entry.file);
          lib.approve(job, paths, id);
        } else if (action === "reject") {
          lib.reject(job, paths, id, text(body, "note"));
        } else if (action === "stage") {
          if (lib.setStage === undefined)
            throw studioError("AS-STUDIO-10", "Stage editing unavailable.");
          lib.setStage(
            paths,
            id,
            text(body, "stage") as Parameters<
              NonNullable<Library["setStage"]>
            >[2],
          );
        } else {
          throw studioError("AS-STUDIO-4", `Unknown batch action "${action}".`);
        }
        results.push({ id, ok: true });
      } catch (error) {
        results.push({
          id,
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
    sendJson(res, 200, { ok: true, results });
  };

  const listPacks: Handler = async (_req, res) => {
    const folder = effectiveFolder();
    const byId = new Map<
      string,
      {
        id: string;
        label: string;
        description: string | null;
        packDir: string | null;
        jobPath: string | null;
        hasJob: boolean;
        source: "host" | "work-folder";
        counts: {
          total: number;
          missing: number;
          draft: number;
          final: number;
          rejected: number;
        } | null;
      }
    >();

    if (options.host?.listPacks !== undefined) {
      const hostPacks = await options.host.listPacks();
      for (const p of hostPacks) {
        const defaultJob = join(
          lib.workPaths(folder, p.id).root,
          "asset-job.json",
        );
        const jobPath =
          p.jobPath ?? (existsSync(defaultJob) ? defaultJob : null);
        byId.set(p.id, {
          id: p.id,
          label: p.label ?? p.id,
          description: p.description ?? null,
          packDir: p.packDir ?? null,
          jobPath,
          hasJob: jobPath !== null && existsSync(jobPath),
          source: "host",
          counts: null,
        });
      }
    }

    try {
      for (const entry of readdirSync(folder, { withFileTypes: true })) {
        if (!entry.isDirectory() || !STORY.test(entry.name)) continue;
        const jobFile = join(folder, entry.name, "asset-job.json");
        if (!existsSync(jobFile)) continue;
        const existing = byId.get(entry.name);
        if (existing !== undefined) {
          if (existing.jobPath === null) {
            existing.jobPath = jobFile;
            existing.hasJob = true;
          }
        } else {
          byId.set(entry.name, {
            id: entry.name,
            label: entry.name,
            description: null,
            packDir: null,
            jobPath: jobFile,
            hasJob: true,
            source: "work-folder",
            counts: null,
          });
        }
      }
    } catch {
      // Work folder may be empty or newly created; host packs still show.
    }

    for (const pack of byId.values()) {
      if (pack.jobPath === null || !pack.hasJob) continue;
      try {
        const job = lib.loadJob(pack.jobPath);
        const paths = lib.workPaths(folder, job.story);
        const index = lib.readIndex(paths);
        const keys = assetKeys(job);
        const counts = {
          total: keys.length,
          missing: 0,
          draft: 0,
          final: 0,
          rejected: 0,
        };
        for (const k of keys) {
          const st = index[k.key]?.status ?? "missing";
          counts[st] += 1;
        }
        pack.counts = counts;
      } catch {
        // Leave counts null if a job file cannot be parsed yet.
      }
    }

    const packs = [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
    sendJson(res, 200, { packs });
  };

  const openPack: Handler = async (req, res) => {
    const body = await readBody(req);
    const folder = effectiveFolder();
    const story = text(body, "story");
    if (!STORY.test(story)) {
      throw studioError(
        "AS-STUDIO-4",
        `"${story}" is not a valid story id (lowercase kebab-case).`,
      );
    }
    let jobPath: string;
    let summary = `Opened pack "${story}".`;
    let lines: string[] = [];
    if (options.host?.preparePack !== undefined) {
      const prepared = await options.host.preparePack(story);
      jobPath = prepared.jobPath;
      if (prepared.summary) summary = prepared.summary;
      if (prepared.lines) lines = prepared.lines;
    } else {
      jobPath = join(lib.workPaths(folder, story).root, "asset-job.json");
    }
    const { path, job } = readJob(jobPath);
    sendJson(res, 200, {
      ok: true,
      jobPath: path,
      summary,
      lines,
      review: buildReview(lib, folder, job, path),
    });
  };

  const workflowRender: Handler = async (req, res) => {
    const body = await readBody(req);
    const folder = effectiveFolder();
    const { path, job } = readJob(body.job);
    if (lib.renderJob === undefined) {
      throw studioError("AS-STUDIO-10", "Rendering is not available.");
    }
    const ai = body.ai === true;
    const dryRun = body.dryRun === true;
    const only =
      body.only === undefined || body.only === null || body.only === ""
        ? undefined
        : text(body, "only");
    if (
      only !== undefined &&
      only !== "voice" &&
      only !== "picture" &&
      only !== "avatar"
    ) {
      throw studioError(
        "AS-STUDIO-4",
        `"only" must be "voice", "picture", or "avatar".`,
      );
    }
    let maxCostUsd: number | undefined;
    if (body.maxCostUsd !== undefined && body.maxCostUsd !== null) {
      if (
        typeof body.maxCostUsd !== "number" ||
        !Number.isFinite(body.maxCostUsd) ||
        body.maxCostUsd < 0
      ) {
        throw studioError(
          "AS-STUDIO-4",
          `"maxCostUsd" must be a non-negative number.`,
        );
      }
      maxCostUsd = body.maxCostUsd;
    }
    let takes: number | undefined;
    if (body.takes !== undefined && body.takes !== null) {
      if (
        typeof body.takes !== "number" ||
        !Number.isInteger(body.takes) ||
        body.takes < 1
      ) {
        throw studioError("AS-STUDIO-4", `"takes" must be a positive integer.`);
      }
      takes = body.takes;
    }
    const wanted =
      only === undefined ? (["voice", "picture"] as const) : ([only] as const);
    const paths = lib.workPaths(folder, job.story);
    const estimate =
      lib.estimateRenderCost !== undefined
        ? lib.estimateRenderCost(job, paths, wanted, ai, takes ?? 1)
        : null;
    const logLines: string[] = [];
    const pushLines = (chunk: string) => {
      for (const line of chunk.split(/\r?\n/)) {
        if (line.trim() !== "") logLines.push(line);
      }
    };
    const outcome = await lib.renderJob({
      jobPath: path,
      workFolder: folder,
      cwd: options.cwd,
      env: options.env,
      ai,
      dryRun,
      ...(only === undefined ? {} : { only }),
      ...(maxCostUsd === undefined ? {} : { maxCostUsd }),
      ...(takes === undefined ? {} : { takes }),
      stdout: pushLines,
      stderr: pushLines,
    });
    sendJson(res, 200, {
      ok: outcome.failed === 0,
      dryRun,
      ai,
      outcome,
      estimate,
      log: logLines,
      review: buildReview(lib, folder, job, path),
    });
  };

  const workflowQa: Handler = async (req, res) => {
    const body = await readBody(req);
    const folder = effectiveFolder();
    const { job } = readJob(body.job);
    if (lib.qaJob === undefined) {
      throw studioError("AS-STUDIO-10", "QA checking is not available.");
    }
    const drafts = body.drafts === true;
    let maxImageKb: number | undefined;
    if (body.maxImageKb !== undefined && body.maxImageKb !== null) {
      if (
        typeof body.maxImageKb !== "number" ||
        !Number.isFinite(body.maxImageKb) ||
        body.maxImageKb <= 0
      ) {
        throw studioError(
          "AS-STUDIO-4",
          `"maxImageKb" must be a positive number.`,
        );
      }
      maxImageKb = body.maxImageKb;
    }
    const paths = lib.workPaths(folder, job.story);
    const report = await lib.qaJob(job, paths, {
      drafts,
      ...(maxImageKb === undefined ? {} : { maxImageKb }),
    });
    const logLines = [
      `QA (${drafts ? "finals + drafts" : "finals only"}): checked ${report.checked}, passed ${report.passed}, issues ${report.issues.length}`,
      ...report.issues.map((i) => `${i.code} [${i.id}]: ${i.message}`),
    ];
    sendJson(res, 200, {
      ok: report.issues.length === 0,
      drafts,
      report,
      log: logLines,
    });
  };

  const workflowPack: Handler = async (req, res) => {
    const body = await readBody(req);
    const folder = effectiveFolder();
    const { path, job } = readJob(body.job);
    const drafts = body.drafts === true;
    if (options.host?.packStory !== undefined) {
      const result = await options.host.packStory(job.story, { drafts });
      sendJson(res, 200, {
        ok: result.ok,
        mode: "host-pack",
        summary: result.summary,
        lines: result.lines ?? [],
        data: result.data ?? null,
      });
      return;
    }
    if (lib.exportJob === undefined) {
      throw studioError("AS-STUDIO-10", "Exporting is not available.");
    }
    const paths = lib.workPaths(folder, job.story);
    const outDir =
      typeof body.outDir === "string" && body.outDir.trim() !== ""
        ? resolve(options.cwd, body.outDir)
        : resolve(dirname(folder), `${job.story}-export`);
    const result = lib.exportJob(job, paths, path, outDir, { drafts });
    const lines = [
      `Exported ${result.exported} asset(s) (${result.files} file(s)) to ${result.out}`,
    ];
    sendJson(res, 200, {
      ok: true,
      mode: "export",
      summary: lines[0] ?? "Export complete.",
      lines,
      data: result,
    });
  };

  const clientError: Handler = async (req, res) => {
    const body = await readBody(req);
    // One log line, no control characters: the page's text must not forge log lines.
    const clean = (value: string) =>
      // biome-ignore lint/suspicious/noControlCharactersInRegex: this strips them
      value.replace(/[\u0000-\u001f\u007f-\u009f]+/g, " ").slice(0, 500);
    log(
      clean(text(body, "code")),
      `(shown in the page) ${clean(text(body, "message"))}`,
    );
    sendJson(res, 200, { ok: true });
  };

  let port = 0;
  const hostAllowed = (host: string | undefined): boolean =>
    host === `${LOOPBACK}:${port}` || host === `localhost:${port}`;

  const route = async (req: IncomingMessage, res: ServerResponse) => {
    if (!hostAllowed(req.headers.host)) {
      throw studioError(
        "AS-STUDIO-7",
        `Host "${req.headers.host ?? ""}" is not allowed; the studio answers only on ${LOOPBACK}.`,
      );
    }
    const url = new URL(req.url ?? "/", `http://${LOOPBACK}:${port}`);
    const method = req.method ?? "GET";
    const where = `${method} ${url.pathname}`;
    if (method === "POST") {
      const origin = req.headers.origin;
      if (
        origin !== undefined &&
        !hostAllowed(origin.replace(/^http:\/\//, ""))
      ) {
        throw studioError("AS-STUDIO-7", `Origin "${origin}" is not allowed.`);
      }
      if (!(req.headers["content-type"] ?? "").startsWith("application/json")) {
        throw studioError(
          "AS-STUDIO-4",
          "POST needs content-type application/json.",
        );
      }
    }
    if (where === "GET /") {
      res.writeHead(200, {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
      });
      res.end(pageHtml);
    } else if (where === "GET /api/state") await state(req, res, url);
    else if (where === "POST /api/config") await config(req, res, url);
    else if (where === "GET /api/review") await review(req, res, url);
    else if (where === "POST /api/approve") await decide(req, res, "approve");
    else if (where === "POST /api/reject") await decide(req, res, "reject");
    else if (where === "POST /api/camera") await saveCamera(req, res, url);
    else if (where === "POST /api/chin") await saveChin(req, res, url);
    else if (where === "POST /api/glow-mask") await saveGlow(req, res, url);
    else if (where === "POST /api/pick") await pick(req, res, url);
    else if (where === "POST /api/stage") await stageHandler(req, res, url);
    else if (where === "POST /api/annotate") await annotate(req, res, url);
    else if (where === "POST /api/batch") await batch(req, res, url);
    else if (where === "GET /api/packs") await listPacks(req, res, url);
    else if (where === "POST /api/packs/open") await openPack(req, res, url);
    else if (where === "POST /api/workflow/render")
      await workflowRender(req, res, url);
    else if (where === "POST /api/workflow/qa") await workflowQa(req, res, url);
    else if (where === "POST /api/workflow/pack")
      await workflowPack(req, res, url);
    else if (where === "POST /api/client-error")
      await clientError(req, res, url);
    else if (method === "GET" && url.pathname.startsWith("/media/")) {
      await media(req, res, url);
    } else throw studioError("AS-STUDIO-8", `No such page: ${where}`);
  };

  const server: Server = createServer((req, res) => {
    route(req, res).catch((error: unknown) => {
      const known = error instanceof CliError;
      const code = known ? error.code : "AS-INTERNAL-1";
      const message = (error as Error).message;
      log(code, message);
      if (res.headersSent) {
        res.destroy();
        return;
      }
      sendJson(res, known ? (STATUS_BY_CODE[code] ?? 422) : 500, {
        error: { code, message, lines: known ? [...error.extraLines] : [] },
      });
    });
  });

  await new Promise<void>((done, fail) => {
    server.once("error", (error) => {
      fail(
        studioError(
          "AS-STUDIO-9",
          `The studio could not listen on ${LOOPBACK}:${options.port ?? 0}: ${error.message}`,
        ),
      );
    });
    server.listen(options.port ?? 0, LOOPBACK, () => done());
  });
  const bound = server.address();
  if (bound === null || typeof bound === "string") {
    server.close();
    throw studioError("AS-STUDIO-9", "The studio has no network address.");
  }
  port = bound.port;
  // A later socket error must not vanish.
  server.on("error", (error) => log("AS-STUDIO-9", error.message));
  return {
    url: `http://${LOOPBACK}:${port}/`,
    address: bound.address,
    port,
    close: () =>
      new Promise<void>((done, fail) => {
        server.close((error) => (error ? fail(error) : done()));
        server.closeAllConnections();
      }),
  };
}

/** Run until SIGINT/SIGTERM (or `signal`), as `asset-studio studio` does. */
export async function runStudio(
  options: StudioOptions & { signal?: AbortSignal },
): Promise<void> {
  const studio = await startStudio(options);
  const stdout = options.stdout ?? ((t: string) => process.stdout.write(t));
  stdout(
    `Studio listening on ${studio.url} (127.0.0.1 only). Press Ctrl+C to stop.\n`,
  );
  await new Promise<void>((done) => {
    const stop = () => {
      process.off("SIGINT", stop);
      process.off("SIGTERM", stop);
      done();
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
    options.signal?.addEventListener("abort", stop, { once: true });
  });
  await studio.close();
}
