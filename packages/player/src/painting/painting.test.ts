import { CAMERA_MOVES, type CameraTrack } from "@asset-studio/formats";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  applyEase,
  FULL_FRAME,
  frameToCssTransform,
  glowOpacityAt,
  namedMoveDuration,
  namedMoveEndpoints,
  Painting,
  sampleNamedMove,
  sampleTrackFrame,
} from "../index.js";

describe("<Painting> and camera clock (P2 S13)", () => {
  it("computes valid in-bounds start and end frames for all 7 named moves", () => {
    for (const move of CAMERA_MOVES) {
      const camera = {
        move,
        speed: "fast" as const,
        focus: { x: 0.2, y: 0.2, w: 0.5, h: 0.5 },
      };
      const start = sampleNamedMove(camera, 0);
      const end = sampleNamedMove(camera, namedMoveDuration(camera));
      const endpoints = namedMoveEndpoints(camera);
      expect(start).toEqual(endpoints.from);
      expect(end).toEqual(endpoints.to);
      for (const f of [start, end]) {
        expect(f.x - f.w / 2).toBeGreaterThanOrEqual(-1e-9);
        expect(f.x + f.w / 2).toBeLessThanOrEqual(1 + 1e-9);
        expect(f.y - f.h / 2).toBeGreaterThanOrEqual(-1e-9);
        expect(f.y + f.h / 2).toBeLessThanOrEqual(1 + 1e-9);
      }
      // Reduced motion shows the end frame immediately as a still
      expect(sampleNamedMove(camera, 0, true)).toEqual(endpoints.to);
    }
  });

  it("samples drawn camera tracks with holds, eases, letterbox-hold-push prelude, and reduced-motion cuts", () => {
    const track: CameraTrack = {
      still: "painting.webp",
      opening: "letterbox-hold-push",
      cues: [
        {
          start: 2,
          end: 4,
          from: { x: 0.5, y: 0.5, w: 0.8, h: 0.8 },
          to: { x: 0.6, y: 0.4, w: 0.5, h: 0.5 },
          ease: "linear",
        },
        {
          start: 4,
          end: 5,
          from: { x: 0.6, y: 0.4, w: 0.5, h: 0.5 },
          to: { x: 0.6, y: 0.4, w: 0.5, h: 0.5 },
        },
      ],
    };

    // Prelude hold at t=0.5
    expect(sampleTrackFrame(track, 0.5)).toEqual(FULL_FRAME);
    // Mid-cue linear interpolation at t=3
    const mid = sampleTrackFrame(track, 3);
    expect(mid.x).toBeCloseTo(0.55, 3);
    expect(mid.y).toBeCloseTo(0.45, 3);
    expect(mid.w).toBeCloseTo(0.65, 3);
    // Reduced-motion cut jumps straight to cue.to
    expect(sampleTrackFrame(track, 2.1, true)).toEqual(track.cues[0]?.to);
    // Hold cue stays steady
    expect(sampleTrackFrame(track, 4.5)).toEqual(track.cues[1]?.to);
    // All four eases map 0->0, 1->1
    for (const ease of [
      "linear",
      "ease-in",
      "ease-out",
      "ease-in-out",
    ] as const) {
      expect(applyEase(0, ease)).toBe(0);
      expect(applyEase(1, ease)).toBe(1);
    }
  });

  it("glowOpacityAt stays bounded (no strobe) and steady 1 under reduced motion", () => {
    for (let t = 0; t < 5; t += 0.1) {
      const v = glowOpacityAt(t, false);
      expect(v).toBeGreaterThanOrEqual(0.75);
      expect(v).toBeLessThanOrEqual(1);
    }
    expect(glowOpacityAt(1.23, true)).toBe(1);
  });

  it("renders <Painting> with CSS transform and optional screen-blended glow mask", () => {
    const html = renderToStaticMarkup(
      createElement(Painting, {
        src: "/art/keep.webp",
        alt: "The Ruined Keep",
        glowSrc: "/art/glow.webp",
        camera: { move: "push-in", speed: "medium" },
        timeSeconds: 6,
        reducedMotion: true,
      }),
    );
    expect(html).toContain('data-asset-studio="painting"');
    expect(html).toContain('data-asset-studio="painting-glow"');
    expect(html).toContain("mix-blend-mode:screen");
    expect(html).toContain(
      frameToCssTransform(
        sampleNamedMove({ move: "push-in", speed: "medium" }, 6, true),
      ),
    );
  });
});
