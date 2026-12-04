import { z } from "zod";

import { cameraSchema } from "./camera.js";
import { assetIdSchema } from "./job.js";

export const ASSET_STATUSES = [
  "missing",
  "draft",
  "final",
  "rejected",
] as const;
export const assetStatusSchema = z.enum(ASSET_STATUSES);
export type AssetStatus = z.infer<typeof assetStatusSchema>;

/** Production stages (P3 #45); additive alongside `status` for backward compatibility. */
export const ASSET_STAGES = [
  "concept",
  "greybox",
  "draft",
  "in-review",
  "final",
  "archived",
] as const;
export const assetStageSchema = z.enum(ASSET_STAGES);
export type AssetStage = z.infer<typeof assetStageSchema>;

export const audioMetricsSchema = z.strictObject({
  lufs: z.number().finite(),
  truePeakDb: z.number().finite(),
  clipped: z.boolean(),
});
export type AudioMetrics = z.infer<typeof audioMetricsSchema>;

const notes = z.array(z.string().min(1));

/** Pixel size of a picture or still, or the length of audio in seconds. */
export const assetSizeSchema = z.union([
  z.strictObject({
    width: z.number().int().positive(),
    height: z.number().int().positive(),
  }),
  z.strictObject({ seconds: z.number().nonnegative() }),
]);

const storeFileNameSchema = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, {
  error: "file must be a bare file name in store/",
});
const inputsHashSchema = z.string().regex(/^sha256:[0-9a-f]{64}$/, {
  error: "inputsHash must be sha256:<64 lowercase hex digits>",
});

/** One rendered take preserved in the content-addressed store (P3 #45). */
export const assetTakeSchema = z.strictObject({
  take: z.number().int().positive(),
  file: storeFileNameSchema,
  size: assetSizeSchema,
  inputsHash: inputsHashSchema,
  createdAt: z.string().min(1),
  provider: z.string().min(1).optional(),
  model: z.string().min(1).optional(),
  stage: assetStageSchema.optional(),
  notes: z.array(z.string().min(1)).optional(),
});
export type AssetTake = z.infer<typeof assetTakeSchema>;

export const indexEntrySchema = z
  .strictObject({
    kind: z.string().min(1),
    /** File name in `store/` (`<hash>.<ext>`); null while missing. */
    file: storeFileNameSchema.nullable(),
    size: assetSizeSchema.nullable(),
    /** Hash of the inputs that made the file; null while missing. */
    inputsHash: inputsHashSchema.nullable(),
    status: assetStatusSchema,
    notes,
    /** Asset contract v3 (P2 S10): optional chin height (0..1 from top) on portraits/avatars. */
    chin: z.number().min(0).max(1).optional(),
    /** Production stage (P3 #45). */
    stage: assetStageSchema.optional(),
    /** Preserved take history (P3 #45). */
    takes: z.array(assetTakeSchema).optional(),
    /** Measured audio loudness/peak metrics (P3 #48). */
    audioMetrics: audioMetricsSchema.optional(),
  })
  .superRefine((entry, ctx) => {
    const expectEmpty = entry.status === "missing";
    const fields = {
      file: entry.file,
      size: entry.size,
      inputsHash: entry.inputsHash,
    };
    for (const [field, value] of Object.entries(fields)) {
      if ((value === null) !== expectEmpty) {
        ctx.addIssue({
          code: "custom",
          message: expectEmpty
            ? `${field} must be null while the asset is missing`
            : `${field} is required once the asset is ${entry.status}`,
          path: [field],
        });
      }
    }
  });

/** `index.json`: one entry per asset ID. */
export const indexSchema = z.record(assetIdSchema, indexEntrySchema);

/** `notes.json`: "redo <ID>: <note>" entries, per asset ID. */
export const notesSchema = z.record(assetIdSchema, notes.min(1));

/** `camera.json`: the camera set in the studio, keyed by moment ID. */
export const cameraEditsSchema = z.record(assetIdSchema, cameraSchema);

/** Structured visual redline or timestamped audio annotation (P3 #47). */
export const annotationSchema = z.strictObject({
  text: z.string().min(1),
  box: z
    .strictObject({
      x: z.number().min(0).max(1),
      y: z.number().min(0).max(1),
      w: z.number().gt(0).max(1),
      h: z.number().gt(0).max(1),
    })
    .optional(),
  timeRange: z
    .strictObject({
      start: z.number().min(0),
      end: z.number().min(0),
    })
    .refine((r) => r.end >= r.start, {
      message: "timeRange.end must be >= start",
    })
    .optional(),
  createdAt: z.string().min(1).optional(),
});
export const annotationsSchema = z.record(
  assetIdSchema,
  z.array(annotationSchema),
);

export type IndexEntry = z.infer<typeof indexEntrySchema>;
export type AssetIndex = z.infer<typeof indexSchema>;
export type Notes = z.infer<typeof notesSchema>;
export type CameraEdits = z.infer<typeof cameraEditsSchema>;
export type Annotation = z.infer<typeof annotationSchema>;
export type Annotations = z.infer<typeof annotationsSchema>;
