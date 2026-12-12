import { describe, expect, it } from 'vitest';
import { createSeededRng, getFrameState, springEase, stepTime } from './timeline';

describe('timeline determinism', () => {
  it('maps 450 frames across 3 scenes with 12-frame pixel-scatter dissolves', () => {
    const s0 = getFrameState(0);
    expect(s0.sceneIndex).toBe(0);
    expect(s0.dissolveProgress).toBe(0);

    const d1 = getFrameState(144);
    expect(d1.sceneIndex).toBe(0);
    expect(d1.nextSceneIndex).toBe(1);
    expect(d1.dissolveProgress).toBeGreaterThan(0);
    expect(d1.dissolveProgress).toBeLessThanOrEqual(1);

    const s1 = getFrameState(150);
    expect(s1.sceneIndex).toBe(1);
    expect(s1.localTime).toBe(0);

    const s2 = getFrameState(449);
    expect(s2.sceneIndex).toBe(2);
    expect(s2.dissolveProgress).toBe(0);
  });

  it('produces identical sequences for seeded PRNG', () => {
    const a = createSeededRng(1337);
    const b = createSeededRng(1337);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('quantizes stepped animation time and overshoots slightly on springEase', () => {
    expect(stepTime(0.11, 12)).toBeCloseTo(1 / 12, 5);
    expect(springEase(0)).toBe(0);
    expect(springEase(1)).toBe(1);
    expect(springEase(0.28)).toBeGreaterThan(1.0);
  });
});
