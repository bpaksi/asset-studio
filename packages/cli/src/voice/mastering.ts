// Pure TypeScript PCM16 audio measurement, silence trimming, and LUFS
// normalization (P3 #48). Zero native dependencies; deterministic in CI.
import type { AudioMetrics } from "@asset-studio/formats";

const MAX_I16 = 32767;
const MIN_DB = -96;

const linearToDb = (v: number): number =>
  v <= 0 ? MIN_DB : Math.max(MIN_DB, 20 * Math.log10(v));

const dbToLinear = (db: number): number => 10 ** (db / 20);

export type MeasuredAudio = AudioMetrics & {
  isSilence: boolean;
};

/**
 * Measure integrated loudness (RMS/LUFS approximation), true peak in dBFS,
 * clipping (`>= -0.1 dBFS`), and silence (`< -60 LUFS`) on signed 16-bit LE PCM.
 */
export function measurePcm16(pcm16: Uint8Array): MeasuredAudio {
  const samples = Math.floor(pcm16.byteLength / 2);
  if (samples === 0) {
    return {
      lufs: MIN_DB,
      truePeakDb: MIN_DB,
      clipped: false,
      isSilence: true,
    };
  }
  const view = new DataView(pcm16.buffer, pcm16.byteOffset, samples * 2);
  let sumSq = 0;
  let peak = 0;
  for (let i = 0; i < samples; i += 1) {
    const s = Math.abs(view.getInt16(i * 2, true)) / 32768;
    sumSq += s * s;
    if (s > peak) peak = s;
  }
  const rms = Math.sqrt(sumSq / samples);
  // ITU-R BS.1770 reference offset (-0.691 dB for full-scale sine ≈ -3.01 dB RMS).
  const lufs = rms <= 0 ? MIN_DB : Number((linearToDb(rms) - 0.691).toFixed(2));
  const truePeakDb = Number(linearToDb(peak).toFixed(2));
  return {
    lufs,
    truePeakDb,
    clipped: truePeakDb >= -0.1,
    isSilence: lufs < -60,
  };
}

/** Trim leading and trailing silence below `thresholdDb`, keeping `padMs` breath pad. */
export function trimSilencePcm16(
  pcm16: Uint8Array,
  sampleRate: number,
  channels: number,
  thresholdDb = -48,
  padMs = 40,
): Uint8Array {
  const frameBytes = 2 * channels;
  const frames = Math.floor(pcm16.byteLength / frameBytes);
  if (frames === 0) return pcm16;
  const view = new DataView(
    pcm16.buffer,
    pcm16.byteOffset,
    frames * frameBytes,
  );
  const threshold = dbToLinear(thresholdDb);

  const frameActive = (f: number): boolean => {
    for (let c = 0; c < channels; c += 1) {
      const s = Math.abs(view.getInt16((f * channels + c) * 2, true)) / 32768;
      if (s >= threshold) return true;
    }
    return false;
  };

  let first = -1;
  let last = -1;
  for (let f = 0; f < frames; f += 1) {
    if (frameActive(f)) {
      first = f;
      break;
    }
  }
  if (first === -1) return pcm16;
  for (let f = frames - 1; f >= first; f -= 1) {
    if (frameActive(f)) {
      last = f;
      break;
    }
  }
  const padFrames = Math.round((padMs / 1000) * sampleRate);
  const start = Math.max(0, first - padFrames);
  const end = Math.min(frames, last + 1 + padFrames);
  return pcm16.slice(start * frameBytes, end * frameBytes);
}

/**
 * Normalize PCM16 loudness to `targetLufs` while capping peak at `truePeakDb`
 * (default -1.0 dBFS) so output never clips.
 */
export function normalizePcm16(
  pcm16: Uint8Array,
  targetLufs: number,
  truePeakDb = -1.0,
): Uint8Array {
  const before = measurePcm16(pcm16);
  if (before.isSilence) return pcm16;

  const desiredGainDb = targetLufs - before.lufs;
  const maxSafeGainDb = truePeakDb - before.truePeakDb;
  const gain = dbToLinear(Math.min(desiredGainDb, maxSafeGainDb));

  const samples = Math.floor(pcm16.byteLength / 2);
  const src = new DataView(pcm16.buffer, pcm16.byteOffset, samples * 2);
  const out = new Uint8Array(samples * 2);
  const dst = new DataView(out.buffer);
  for (let i = 0; i < samples; i += 1) {
    const scaled = Math.round(src.getInt16(i * 2, true) * gain);
    dst.setInt16(i * 2, Math.max(-32768, Math.min(MAX_I16, scaled)), true);
  }
  return out;
}
