import type {
  Camera,
  CameraCue,
  CameraFrame,
  CameraTrack,
} from "@asset-studio/formats";

export const FULL_FRAME: CameraFrame = { x: 0.5, y: 0.5, w: 1, h: 1 };

export const NAMED_MOVE_DURATION = {
  slow: 20,
  medium: 12,
  fast: 6,
} as const;

export const PRELUDE_HOLD_SECONDS = 1.2;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** Clamp a frame so its crop window never leaves the 0..1 picture bounds. */
export function clampFrame(frame: CameraFrame): CameraFrame {
  const w = Math.min(1, Math.max(0.05, frame.w));
  const h = Math.min(1, Math.max(0.05, frame.h));
  const x = Math.min(1 - w / 2, Math.max(w / 2, frame.x));
  const y = Math.min(1 - h / 2, Math.max(h / 2, frame.y));
  return { x, y, w, h };
}

export function applyEase(
  t: number,
  ease: CameraCue["ease"] = "ease-in-out",
): number {
  const u = clamp01(t);
  if (ease === "linear") return u;
  if (ease === "ease-in") return u * u;
  if (ease === "ease-out") return 1 - (1 - u) * (1 - u);
  return u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
}

function lerpFrame(a: CameraFrame, b: CameraFrame, t: number): CameraFrame {
  return clampFrame({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    w: a.w + (b.w - a.w) * t,
    h: a.h + (b.h - a.h) * t,
  });
}

export function namedMoveDuration(camera?: Camera): number {
  const speed = camera?.speed ?? "slow";
  return NAMED_MOVE_DURATION[speed];
}

/**
 * Start and end frames for each of the seven named moves (DEC-578, P2 S13).
 * Never exceeds the picture's edges; defaults to `drift`.
 */
export function namedMoveEndpoints(camera?: Camera): {
  from: CameraFrame;
  to: CameraFrame;
} {
  const move = camera?.move ?? "drift";
  const focus = camera?.focus;
  const fx = focus ? focus.x + focus.w / 2 : 0.5;
  const fy = focus ? focus.y + focus.h / 2 : 0.5;
  const fw = focus ? Math.min(0.95, Math.max(0.4, focus.w)) : 0.72;
  const fh = focus ? Math.min(0.95, Math.max(0.4, focus.h)) : 0.72;
  const zoomBox = clampFrame({ x: fx, y: fy, w: fw, h: fh });
  const panW = Math.min(0.85, fw);
  const panH = Math.min(0.85, fh);

  switch (move) {
    case "push-in":
      return { from: FULL_FRAME, to: zoomBox };
    case "pull-out":
      return { from: zoomBox, to: FULL_FRAME };
    case "pan-left":
      return {
        from: clampFrame({ x: 1 - panW / 2, y: fy, w: panW, h: panH }),
        to: clampFrame({ x: panW / 2, y: fy, w: panW, h: panH }),
      };
    case "pan-right":
      return {
        from: clampFrame({ x: panW / 2, y: fy, w: panW, h: panH }),
        to: clampFrame({ x: 1 - panW / 2, y: fy, w: panW, h: panH }),
      };
    case "tilt-up":
      return {
        from: clampFrame({ x: fx, y: 1 - panH / 2, w: panW, h: panH }),
        to: clampFrame({ x: fx, y: panH / 2, w: panW, h: panH }),
      };
    case "tilt-down":
      return {
        from: clampFrame({ x: fx, y: panH / 2, w: panW, h: panH }),
        to: clampFrame({ x: fx, y: 1 - panH / 2, w: panW, h: panH }),
      };
    case "drift":
      return {
        from: clampFrame({ x: 0.48, y: 0.5, w: 0.92, h: 0.92 }),
        to: clampFrame({ x: 0.52, y: 0.5, w: 0.88, h: 0.88 }),
      };
  }
}

export function sampleNamedMove(
  camera: Camera | undefined,
  timeSeconds: number,
  reducedMotion = false,
): CameraFrame {
  const { from, to } = namedMoveEndpoints(camera);
  if (reducedMotion) return to;
  const duration = namedMoveDuration(camera);
  const t = applyEase(
    Number.isFinite(timeSeconds) ? timeSeconds / duration : 0,
    "ease-in-out",
  );
  return lerpFrame(from, to, t);
}

/**
 * Camera-track contract v1 clock (P2 S13): returns the frame at `timeSeconds`,
 * honoring holds, the four ease curves, `letterbox-hold-push` prelude, and
 * reduced-motion cuts (jumping straight to each cue's target frame).
 */
export function sampleTrackFrame(
  track: CameraTrack,
  timeSeconds: number,
  reducedMotion = false,
): CameraFrame {
  const t = Number.isFinite(timeSeconds) ? Math.max(0, timeSeconds) : 0;
  if (track.cues.length === 0) return FULL_FRAME;

  const first = track.cues[0] as CameraCue;
  if (t < first.start) {
    if (track.opening === "letterbox-hold-push") {
      if (reducedMotion) return clampFrame(first.from);
      if (t <= PRELUDE_HOLD_SECONDS) return FULL_FRAME;
      const span = Math.max(0.001, first.start - PRELUDE_HOLD_SECONDS);
      return lerpFrame(
        FULL_FRAME,
        first.from,
        applyEase((t - PRELUDE_HOLD_SECONDS) / span, "ease-in-out"),
      );
    }
    return clampFrame(first.from);
  }

  let lastTo = first.from;
  for (const cue of track.cues) {
    if (t < cue.start) return clampFrame(lastTo);
    if (t <= cue.end) {
      if (reducedMotion || cue.end === cue.start) return clampFrame(cue.to);
      const frac = (t - cue.start) / (cue.end - cue.start);
      return lerpFrame(
        cue.from,
        cue.to,
        applyEase(frac, cue.ease ?? "ease-in-out"),
      );
    }
    lastTo = cue.to;
  }
  return clampFrame(lastTo);
}

export function sampleCamera(
  camera: Camera | undefined,
  timeSeconds: number,
  reducedMotion = false,
): CameraFrame {
  if (camera === undefined) return FULL_FRAME;
  if (camera.track !== undefined) {
    return sampleTrackFrame(camera.track, timeSeconds, reducedMotion);
  }
  return sampleNamedMove(camera, timeSeconds, reducedMotion);
}

/** CSS transform only (`translate3d` + `scale`), never layout reflow. */
export function frameToCssTransform(frame: CameraFrame): string {
  const clamped = clampFrame(frame);
  const scale = 1 / Math.min(clamped.w, clamped.h);
  const tx = (0.5 - clamped.x) * 100;
  const ty = (0.5 - clamped.y) * 100;
  return `scale(${scale.toFixed(4)}) translate3d(${tx.toFixed(3)}%, ${ty.toFixed(3)}%, 0)`;
}

/**
 * Glow mask flicker: 1–2 Hz organic candle/ember shimmer with gentle jitter,
 * never a strobe (bounded in 0.78..1.0); steady 1.0 under reduced motion.
 */
export function glowOpacityAt(
  timeSeconds: number,
  reducedMotion = false,
): number {
  if (reducedMotion || !Number.isFinite(timeSeconds)) return 1;
  const wave =
    0.65 * Math.sin(timeSeconds * 1.45 * Math.PI * 2) +
    0.35 * Math.sin(timeSeconds * 2.13 * Math.PI * 2 + 1.1);
  return Number((0.89 + 0.11 * wave).toFixed(4));
}
