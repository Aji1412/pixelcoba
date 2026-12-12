export interface Resolution {
  readonly width: number;
  readonly height: number;
}

export interface StyleConfig {
  readonly internal: Resolution;
  readonly display: Resolution;
  readonly fps: number;
  readonly totalFrames: number;
  readonly sceneFrames: number;
  readonly dissolveFrames: number;
  readonly bayerColorSteps: number;
  readonly bayerDitherStrength: number;
  readonly outlineDepthThreshold: number;
  readonly outlineNormalThreshold: number;
  readonly bloomStrength: number;
  readonly bloomThreshold: number;
}

export const STYLE_CONFIG: StyleConfig = {
  // 9:16 vertical internal 3D buffer (4x integer upscale -> 720x1280)
  internal: { width: 180, height: 320 },
  display: { width: 720, height: 1280 },
  fps: 30,
  totalFrames: 450, // 15.0s @ 30fps
  sceneFrames: 150, // 5.0s per scene
  dissolveFrames: 12, // 0.4s chunky pixel-scatter transition
  bayerColorSteps: 13.0,
  bayerDitherStrength: 0.92,
  outlineDepthThreshold: 0.0028,
  outlineNormalThreshold: 0.48,
  bloomStrength: 0.58,
  bloomThreshold: 0.78,
};

export const PALETTE = {
  inkOutline: 0x09090d,
  nightIndigo: 0x121428,
  lanternWarm: 0xff8c24,
  lanternCore: 0xfff5c8,
  clinicalKey: 0xdce8f5,
  clinicalSlate: 0x242c38,
  alertRed: 0xff1e28,
  sonarTeal: 0x28d8d0,
  hazardYellow: 0xe8b824,
  abyssViolet: 0xb05cff,
  moonCore: 0xf4f6ff,
  moonAmber: 0xf5c868,
  silhouetteBlack: 0x050508,
} as const;
