import type { Dimensions } from "../picture/images.js";

/** An image the job names (a style or cast reference), already read from disk. */
export type ImageInput = {
  /** The path as written in the job. */
  name: string;
  bytes: Uint8Array;
};

/** What the provider is asked to make. */
export type ImageRequest = {
  /** `picture` is a painting or other art, `still` a cast mood still, `mask` a glow mask, `mouth` an avatar mouth frame. */
  kind: "picture" | "still" | "mask" | "mouth";
  /** The job's asset ID (not the per-profile key). */
  id: string;
  /** The job's prompt for this asset, if it has one. */
  prompt?: string;
  /** The job's `style.picture` text. */
  style?: string;
  /** Structured Art Bible fields from `job.style` (P3 #49). */
  artBible?: {
    negative?: string;
    palette?: string;
    lighting?: string;
    framing?: string;
    kindStyle?: string;
  };
  /** Style references first, then (for a still) the cast member's references. */
  references: ImageInput[];
  /** Cast member name and mood, for a still or mouth frame. */
  subject?: { name: string; mood: string };
  /** Redo notes for this ID only. */
  notes: string[];
  /** The size to make. For a mask or mouth: the paired image's exact size. */
  size: Dimensions;
  /** For a mask or mouth: the paired painting or portrait. */
  painting?: Uint8Array;
  /** For a mouth frame (P2 S12): the target mouth shape (e.g. `AH`, `MBP`, `REST`). */
  mouthShape?: string;
  /** For a mouth frame (P2 S12): normalized mouth anchor box (0..1). */
  anchor?: { x: number; y: number; w: number; h: number };
  /** Candidate take number when `--takes N` > 1 (P3 #50). */
  take?: number;
};

export interface ImageProvider {
  /** The provider's id, part of the inputs hash. */
  id: string;
  /** The model behind it, part of the inputs hash. */
  model?: string;
  generate(request: ImageRequest): Promise<{
    image: Uint8Array;
    mimeType?: string;
    /** Optional AI-proposed chin line (0..1 from top) for portraits/avatars (P2 S12). */
    chin?: number;
  }>;
}
