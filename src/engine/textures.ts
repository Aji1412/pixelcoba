import * as THREE from 'three';
import { createSeededRng } from './timeline';

function finalizePixelTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to create 2D canvas context');
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

/** Running-bond weathered brick wall (64x32) with 1px dark mortar and pixel grime. */
export function createBrickTexture(
  repeatX = 3,
  repeatY = 3,
  tint: 'warm' | 'slate' = 'warm',
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64, 32);
  const rng = createSeededRng(tint === 'warm' ? 101 : 202);
  ctx.fillStyle = tint === 'warm' ? '#1c1412' : '#18181f';
  ctx.fillRect(0, 0, 64, 32);

  const warmTones = ['#5e3828', '#6e422e', '#7c4c34', '#4f2f22'];
  const slateTones = ['#48454f', '#58545f', '#65606b', '#3d3a44'];
  const tones = tint === 'warm' ? warmTones : slateTones;

  const rowH = 8;
  const brickW = 16;
  for (let row = 0; row < 4; row++) {
    const offset = (row % 2) * 8;
    for (let col = -1; col < 5; col++) {
      const x = col * brickW + offset;
      const y = row * rowH;
      const tone = tones[Math.floor(rng() * tones.length)] ?? tones[0]!;
      ctx.fillStyle = tone;
      ctx.fillRect(x + 1, y + 1, brickW - 1, rowH - 1);
      // 1px weathered highlight along top edge
      ctx.fillStyle = tint === 'warm' ? 'rgba(255,195,140,0.12)' : 'rgba(210,220,240,0.12)';
      ctx.fillRect(x + 1, y + 1, brickW - 1, 1);
    }
  }

  // Pixel speckle weathering
  for (let i = 0; i < 90; i++) {
    const px = Math.floor(rng() * 64);
    const py = Math.floor(rng() * 32);
    ctx.fillStyle = rng() > 0.5 ? 'rgba(12,10,14,0.45)' : 'rgba(220,210,200,0.15)';
    ctx.fillRect(px, py, 1, 1);
  }

  return finalizePixelTexture(canvas, repeatX, repeatY);
}

/** Clinical ceramic containment tiles (32x32) with crisp 1px grout and subtle grime. */
export function createTileTexture(repeatX = 4, repeatY = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(32, 32);
  const rng = createSeededRng(303);
  ctx.fillStyle = '#28303b';
  ctx.fillRect(0, 0, 32, 32);

  const tones = ['#6c7886', '#768290', '#636f7d', '#7f8c9a'];
  for (let gy = 0; gy < 2; gy++) {
    for (let gx = 0; gx < 2; gx++) {
      const tone = tones[Math.floor(rng() * tones.length)] ?? '#707c8a';
      ctx.fillStyle = tone;
      ctx.fillRect(gx * 16 + 1, gy * 16 + 1, 15, 15);
      // Subtle bottom edge grime
      ctx.fillStyle = 'rgba(24,30,38,0.22)';
      ctx.fillRect(gx * 16 + 1, gy * 16 + 14, 15, 2);
    }
  }

  for (let i = 0; i < 28; i++) {
    ctx.fillStyle = 'rgba(20,24,32,0.32)';
    ctx.fillRect(Math.floor(rng() * 32), Math.floor(rng() * 32), 1, 1);
  }

  return finalizePixelTexture(canvas, repeatX, repeatY);
}

/** Wet pier cobblestone texture (64x64) with irregular rounded stone blocks and dark crevices. */
export function createCobblestoneTexture(repeatX = 4, repeatY = 6): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64, 64);
  const rng = createSeededRng(404);
  ctx.fillStyle = '#12141c';
  ctx.fillRect(0, 0, 64, 64);

  const stones = ['#2e3342', '#3a3f50', '#252936', '#464a5c', '#33343f'];
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * 5;
    for (let col = -1; col < 7; col++) {
      const x = col * 10 + offset;
      const y = row * 8;
      const w = 8 + Math.floor(rng() * 2);
      const h = 6 + Math.floor(rng() * 2);
      ctx.fillStyle = stones[Math.floor(rng() * stones.length)] ?? '#343848';
      ctx.fillRect(x + 1, y + 1, w, h);
      // Wet specular highlight pixel
      if (rng() > 0.45) {
        ctx.fillStyle = 'rgba(170,185,220,0.22)';
        ctx.fillRect(x + 2, y + 1, Math.max(2, w - 3), 1);
      }
    }
  }

  return finalizePixelTexture(canvas, repeatX, repeatY);
}

/** Crisp 45-degree black & yellow industrial hazard caution stripe (32x32). */
export function createHazardStripeTexture(repeatX = 6, repeatY = 1): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(32, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const band = ((x + y) >> 3) & 1;
      ctx.fillStyle = band === 0 ? '#e8b824' : '#141418';
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return finalizePixelTexture(canvas, repeatX, repeatY);
}

/** Industrial steel floor grating (16x16). */
export function createGratingTexture(repeatX = 6, repeatY = 6): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(16, 16);
  ctx.fillStyle = '#181c24';
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = '#485060';
  for (let i = 0; i < 16; i += 4) {
    ctx.fillRect(i, 0, 1, 16);
    ctx.fillRect(0, i, 16, 1);
  }
  ctx.fillStyle = '#626c7e';
  ctx.fillRect(0, 0, 16, 1);
  return finalizePixelTexture(canvas, repeatX, repeatY);
}

/** Tactile PS1 fabric/rock pixel noise texture (32x32) so robes/props never look plastic. */
export function createNoiseTexture(
  baseHex: string,
  accentHex: string,
  seed = 505,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(32, 32);
  const rng = createSeededRng(seed);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 32, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const r = rng();
      if (r < 0.22) {
        ctx.fillStyle = accentHex;
        ctx.fillRect(x, y, 1, 1);
      } else if (r > 0.86) {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  return finalizePixelTexture(canvas, 2, 2);
}

export interface OscilloscopeScreen {
  readonly texture: THREE.CanvasTexture;
  readonly update: (localTime: number, isAlert: boolean) => void;
}

/** Live deterministic oscilloscope/sonar terminal display (64x40) for Scene 2. */
export function createOscilloscopeScreen(): OscilloscopeScreen {
  const [canvas, ctx] = makeCanvas(64, 40);
  const texture = finalizePixelTexture(canvas, 1, 1);

  const update = (localTime: number, isAlert: boolean): void => {
    ctx.fillStyle = isAlert ? '#1c0508' : '#051418';
    ctx.fillRect(0, 0, 64, 40);

    // Subtle grid lines
    ctx.fillStyle = isAlert ? '#420c12' : '#0c3038';
    for (let x = 8; x < 64; x += 8) ctx.fillRect(x, 0, 1, 40);
    for (let y = 8; y < 40; y += 8) ctx.fillRect(0, y, 64, 1);

    // Waveform
    const amp = isAlert ? 13 : 5;
    const freq = isAlert ? 0.52 : 0.24;
    ctx.fillStyle = isAlert ? '#ff303c' : '#32f0e6';
    for (let x = 2; x < 62; x++) {
      const phase = x * freq - localTime * (isAlert ? 18 : 7);
      const spike = isAlert && Math.abs(((x + Math.floor(localTime * 40)) % 19) - 9) < 2 ? 7 : 0;
      const y = Math.round(20 + Math.sin(phase) * amp + Math.sin(phase * 2.7) * (amp * 0.35) - spike);
      const clampedY = Math.max(3, Math.min(36, y));
      ctx.fillRect(x, clampedY, 1, 2);
    }

    // Corner telemetry bar
    ctx.fillStyle = isAlert ? '#ff8088' : '#a8fff8';
    ctx.fillRect(3, 3, isAlert ? 22 : 14, 2);
    texture.needsUpdate = true;
  };

  update(0, false);
  return { texture, update };
}
