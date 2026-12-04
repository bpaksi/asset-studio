"use client";

import type { Camera } from "@asset-studio/formats";
import { type CSSProperties, useEffect, useState } from "react";

import {
  frameToCssTransform,
  glowOpacityAt,
  sampleCamera,
} from "./camera-clock.js";

export type PaintingProps = {
  /** URL of the painting still. */
  src: string;
  alt: string;
  /** Named move or drawn camera track (optional; still when omitted). */
  camera?: Camera;
  /** Optional aligned grayscale glow mask URL. */
  glowSrc?: string;
  /** Controlled clock time in seconds (for previews/tests). Omit for live rAF playback. */
  timeSeconds?: number;
  /** Override prefers-reduced-motion. */
  reducedMotion?: boolean;
  className?: string;
  style?: CSSProperties;
};

/**
 * `<Painting>` (P2 S13): sibling of `<TalkingAvatar>`. Plays a painting with a
 * named camera move or drawn camera track using CSS transforms only, plus an
 * optional flickering glow mask (steady under reduced motion).
 */
export function Painting({
  src,
  alt,
  camera,
  glowSrc,
  timeSeconds,
  reducedMotion,
  className,
  style,
}: PaintingProps) {
  const [liveTime, setLiveTime] = useState(0);
  const [prefersReduced, setPrefersReduced] = useState(false);

  useEffect(() => {
    if (reducedMotion !== undefined || typeof window === "undefined") return;
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    setPrefersReduced(mq.matches);
    const onChange = (ev: MediaQueryListEvent) => setPrefersReduced(ev.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [reducedMotion]);

  // Preload stills up front (P2 S13).
  useEffect(() => {
    if (typeof Image === "undefined") return;
    for (const url of [src, glowSrc]) {
      if (!url) continue;
      const img = new Image();
      img.src = url;
    }
  }, [src, glowSrc]);

  const effectiveReduced = reducedMotion ?? prefersReduced;

  useEffect(() => {
    if (
      timeSeconds !== undefined ||
      effectiveReduced ||
      (camera === undefined && glowSrc === undefined)
    ) {
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setLiveTime((now - start) / 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [timeSeconds, effectiveReduced, camera, glowSrc]);

  const t = timeSeconds ?? liveTime;
  const frame = sampleCamera(camera, t, effectiveReduced);
  const transform = frameToCssTransform(frame);
  const glowOpacity = glowOpacityAt(t, effectiveReduced);

  return (
    <div
      className={className}
      data-asset-studio="painting"
      style={{
        position: "relative",
        overflow: "hidden",
        ...style,
      }}
    >
      <div
        data-asset-studio="painting-stage"
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          transform,
          transformOrigin: "50% 50%",
          willChange: "transform",
        }}
      >
        <img
          src={src}
          alt={alt}
          style={{
            display: "block",
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
        />
        {glowSrc !== undefined ? (
          <img
            src={glowSrc}
            alt=""
            aria-hidden="true"
            data-asset-studio="painting-glow"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              mixBlendMode: "screen",
              opacity: glowOpacity,
              pointerEvents: "none",
            }}
          />
        ) : null}
      </div>
    </div>
  );
}
