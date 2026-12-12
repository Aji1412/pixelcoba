import './styles.css';
import { STYLE_CONFIG } from './config/styleConfig';
import { Engine } from './engine/Engine';

declare global {
  interface Window {
    __ZE_RENDER_FRAME__?: (frame: number) => void;
    __ZE_TOTAL_FRAMES__?: number;
  }
}

const root = document.getElementById('app');
if (!root) throw new Error('Missing #app mount point');

const engine = new Engine(root);
window.__ZE_TOTAL_FRAMES__ = STYLE_CONFIG.totalFrames;
window.__ZE_RENDER_FRAME__ = (frame: number) => {
  engine.renderFrame(frame);
};

const params = new URLSearchParams(window.location.search);
const frameParam = params.get('frame');

if (frameParam !== null) {
  const frame = Number.parseInt(frameParam, 10);
  engine.renderFrame(Number.isFinite(frame) ? frame : 0);
} else {
  let startMs: number | null = null;
  const tick = (nowMs: number): void => {
    if (startMs === null) startMs = nowMs;
    const elapsedSec = (nowMs - startMs) / 1000;
    const frame = Math.floor(elapsedSec * STYLE_CONFIG.fps) % STYLE_CONFIG.totalFrames;
    engine.renderFrame(frame);
    window.requestAnimationFrame(tick);
  };
  window.requestAnimationFrame(tick);
}
