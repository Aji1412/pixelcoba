import { STYLE_CONFIG } from '../config/styleConfig';

export interface FrameState {
  readonly frame: number;
  readonly time: number;
  readonly sceneIndex: 0 | 1 | 2;
  readonly localTime: number;
  readonly dissolveProgress: number; // 0 = no dissolve, (0..1] = dissolving to nextSceneIndex
  readonly nextSceneIndex: 0 | 1 | 2 | null;
  readonly nextLocalTime: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Snappy underdamped spring curve (~4% overshoot) for impact camera punches. */
export function springEase(t: number): number {
  const x = clamp(t, 0, 1);
  if (x === 0 || x === 1) return x;
  const decay = Math.exp(-7.2 * x);
  const osc = Math.cos(11.5 * x);
  return clamp(1 - decay * osc, 0, 1.06);
}

/** Quantizes time to a retro stepped animation cadence (e.g. 12fps puppetry). */
export function stepTime(t: number, stepsPerSecond = 12): number {
  return Math.floor(t * stepsPerSecond) / stepsPerSecond;
}

/** Deterministic Mulberry32 PRNG (no Math.random allowed). */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Resolves deterministic scene index, local time, and 0.4s pixel-scatter dissolve state. */
export function getFrameState(rawFrame: number): FrameState {
  const frame = clamp(Math.floor(rawFrame), 0, STYLE_CONFIG.totalFrames - 1);
  const time = frame / STYLE_CONFIG.fps;
  const { sceneFrames, dissolveFrames, fps } = STYLE_CONFIG;

  const rawScene = Math.min(2, Math.floor(frame / sceneFrames)) as 0 | 1 | 2;
  const frameInScene = frame - rawScene * sceneFrames;
  const localTime = frameInScene / fps;

  const dissolveStart = sceneFrames - dissolveFrames;
  if (rawScene < 2 && frameInScene >= dissolveStart) {
    const progress = (frameInScene - dissolveStart + 1) / dissolveFrames;
    const nextSceneIndex = (rawScene + 1) as 1 | 2;
    const nextLocalTime = (frameInScene - dissolveStart) / fps;
    return {
      frame,
      time,
      sceneIndex: rawScene,
      localTime,
      dissolveProgress: clamp(progress, 0, 1),
      nextSceneIndex,
      nextLocalTime,
    };
  }

  return {
    frame,
    time,
    sceneIndex: rawScene,
    localTime,
    dissolveProgress: 0,
    nextSceneIndex: null,
    nextLocalTime: 0,
  };
}
