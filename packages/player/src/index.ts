"use client";

export {
  sampleAudioClock,
  shapeAt,
  visibleShape,
} from "@asset-studio/formats";
export { assetUrl, captionFor, mouthFiles } from "./assets.js";
export {
  type ClockAudio,
  createMouthClock,
  type FrameScheduler,
  letterAt,
  type MouthCue,
  REST_LETTER,
} from "./cues.js";
export {
  applyEase,
  clampFrame,
  FULL_FRAME,
  frameToCssTransform,
  glowOpacityAt,
  NAMED_MOVE_DURATION,
  namedMoveDuration,
  namedMoveEndpoints,
  sampleCamera,
  sampleNamedMove,
  sampleTrackFrame,
} from "./painting/camera-clock.js";
export { Painting, type PaintingProps } from "./painting/Painting.js";
export { TalkingAvatar, type TalkingAvatarProps } from "./talking-avatar.js";
