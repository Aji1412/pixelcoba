import './styles.css';
import { DEFAULT_STORY, type StoryConfig } from './config/storyConfig';
import { STYLE_CONFIG } from './config/styleConfig';
import { ProceduralAudio } from './engine/audioSynth';
import { Engine } from './engine/Engine';
import { getFrameState } from './engine/timeline';

declare global {
  interface Window {
    __ZE_RENDER_FRAME__?: (frame: number) => void;
    __ZE_TOTAL_FRAMES__?: number;
    __ZE_STORY__?: StoryConfig;
  }
}

const root = document.getElementById('app');
if (!root) throw new Error('Missing #app mount point');

const story: StoryConfig = window.__ZE_STORY__ ?? DEFAULT_STORY;
const engine = new Engine(root, story);
const audio = new ProceduralAudio();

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
  // Interactive browser / Colab player with Play/Pause, Restart, and Procedural Web Audio toggle
  const bar = document.createElement('div');
  bar.className = 'player-bar';

  const playBtn = document.createElement('button');
  playBtn.type = 'button';
  playBtn.textContent = 'PAUSE';

  const restartBtn = document.createElement('button');
  restartBtn.type = 'button';
  restartBtn.textContent = 'REPLAY';

  const audioBtn = document.createElement('button');
  audioBtn.type = 'button';
  audioBtn.textContent = 'AUDIO: OFF';

  bar.append(playBtn, restartBtn, audioBtn);
  root.appendChild(bar);

  let playing = true;
  let elapsedSec = 0;
  let lastMs: number | null = null;

  playBtn.addEventListener('click', () => {
    playing = !playing;
    playBtn.textContent = playing ? 'PAUSE' : 'PLAY';
    lastMs = null;
  });

  restartBtn.addEventListener('click', () => {
    elapsedSec = 0;
    lastMs = null;
    if (!playing) {
      playing = true;
      playBtn.textContent = 'PAUSE';
    }
  });

  audioBtn.addEventListener('click', () => {
    const on = audio.toggle();
    audioBtn.textContent = on ? 'AUDIO: ON' : 'AUDIO: OFF';
    audioBtn.classList.toggle('active', on);
  });

  const tick = (nowMs: number): void => {
    if (playing) {
      if (lastMs !== null) {
        elapsedSec = (elapsedSec + (nowMs - lastMs) / 1000) % (STYLE_CONFIG.totalFrames / STYLE_CONFIG.fps);
      }
      lastMs = nowMs;
      const frame = Math.floor(elapsedSec * STYLE_CONFIG.fps) % STYLE_CONFIG.totalFrames;
      engine.renderFrame(frame);
      audio.update(getFrameState(frame));
    }
    window.requestAnimationFrame(tick);
  };
  window.requestAnimationFrame(tick);
}
