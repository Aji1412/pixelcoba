import type { FrameState } from './timeline';

/**
 * 100% procedural Web Audio API sound engine synced to the 15s Three.js timeline:
 * - Scene 1: deep ocean drone + filtered rain noise + title bass hit
 * - Scene 2: clinical hum + rhythmic sonar ping -> red alert klaxon pulse at t >= 2.5s
 * - Scene 3: sub-bass trench rumble + eerie minor pad + constellation chimes
 * - Transitions: chunky static crackle burst on pixel-scatter dissolves
 */
export class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private noiseGain: GainNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;

  private enabled = false;
  private lastScene = -1;
  private lastPingStep = -1;
  private lastAlertStep = -1;
  private lastChimeStep = -1;
  private titleHitFired = false;
  private dissolveFired = -1;

  get isEnabled(): boolean {
    return this.enabled;
  }

  toggle(): boolean {
    if (!this.ctx) {
      this.initContext();
    }
    this.enabled = !this.enabled;
    if (this.ctx && this.masterGain) {
      if (this.enabled && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.35 : 0.0, this.ctx.currentTime, 0.04);
    }
    return this.enabled;
  }

  private initContext(): void {
    const AudioCtx = window.AudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.masterGain = master;

    // Continuous low atmospheric drone
    const drone = ctx.createOscillator();
    drone.type = 'sawtooth';
    drone.frequency.value = 55;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 140;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.22;
    drone.connect(droneFilter).connect(droneGain).connect(master);
    drone.start();
    this.droneOsc = drone;
    this.droneGain = droneGain;

    // Seeded deterministic noise buffer for rain / static dissolves
    const bufLen = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 424242;
    for (let i = 0; i < bufLen; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = (seed / 4294967296) * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 1800;
    noiseFilter.Q.value = 0.7;

    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.0;
    noise.connect(noiseFilter).connect(noiseGain).connect(master);
    noise.start();
    this.noiseFilter = noiseFilter;
    this.noiseGain = noiseGain;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    endFreq?: number,
  ): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  update(state: FrameState): void {
    if (!this.ctx || !this.enabled || !this.droneOsc || !this.droneGain || !this.noiseGain || !this.noiseFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    const { sceneIndex, localTime, dissolveProgress } = state;

    // Reset per-loop triggers when looping back to Scene 0
    if (sceneIndex !== this.lastScene) {
      if (sceneIndex === 0) {
        this.titleHitFired = false;
        this.lastPingStep = -1;
        this.lastAlertStep = -1;
        this.lastChimeStep = -1;
        this.dissolveFired = -1;
      }
      this.lastScene = sceneIndex;
    }

    // Dissolve static burst
    if (dissolveProgress > 0.05 && this.dissolveFired !== sceneIndex) {
      this.dissolveFired = sceneIndex;
      this.noiseFilter.frequency.setTargetAtTime(2800, now, 0.02);
      this.noiseGain.gain.setTargetAtTime(0.28, now, 0.02);
      this.playTone(140, 0.32, 'square', 0.14, 48);
      return;
    }

    if (sceneIndex === 0) {
      // Scene 1: Rain + deep lighthouse drone + title card sub-bass hit
      this.droneOsc.frequency.setTargetAtTime(55, now, 0.15);
      this.droneGain.gain.setTargetAtTime(0.24, now, 0.15);
      this.noiseFilter.frequency.setTargetAtTime(1600, now, 0.1);
      this.noiseGain.gain.setTargetAtTime(0.11, now, 0.1);

      if (localTime >= 2.4 && !this.titleHitFired) {
        this.titleHitFired = true;
        this.playTone(110, 0.65, 'sine', 0.45, 36);
        this.playTone(220, 0.28, 'triangle', 0.16, 110);
      }
    } else if (sceneIndex === 1) {
      // Scene 2: Clinical hum + sonar pings -> Red Alert klaxon at t >= 2.5s
      const isAlert = localTime >= 2.5;
      this.droneOsc.frequency.setTargetAtTime(isAlert ? 68 : 60, now, 0.08);
      this.droneGain.gain.setTargetAtTime(isAlert ? 0.3 : 0.18, now, 0.08);
      this.noiseGain.gain.setTargetAtTime(0.02, now, 0.1);

      if (!isAlert) {
        const pingStep = Math.floor(localTime / 0.85);
        if (pingStep !== this.lastPingStep) {
          this.lastPingStep = pingStep;
          this.playTone(880, 0.24, 'sine', 0.14, 860);
        }
      } else {
        const alertStep = Math.floor((localTime - 2.5) / 0.42);
        if (alertStep !== this.lastAlertStep) {
          this.lastAlertStep = alertStep;
          this.playTone(540, 0.22, 'sawtooth', 0.15, 360);
          this.playTone(95, 0.2, 'sine', 0.28, 42);
        }
      }
    } else {
      // Scene 3: Deep abyssal rumble + outro constellation chimes
      this.droneOsc.frequency.setTargetAtTime(38, now, 0.2);
      this.droneGain.gain.setTargetAtTime(0.32, now, 0.15);
      this.noiseGain.gain.setTargetAtTime(0.03, now, 0.15);

      if (localTime >= 2.75) {
        const chimeNotes = [523.25, 659.25, 783.99, 987.77, 1046.5];
        const chimeStep = Math.floor((localTime - 2.75) / 0.28);
        if (chimeStep !== this.lastChimeStep && chimeStep < chimeNotes.length) {
          this.lastChimeStep = chimeStep;
          const note = chimeNotes[chimeStep] ?? 659.25;
          this.playTone(note, 0.55, 'triangle', 0.14);
        }
      }
    }
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
