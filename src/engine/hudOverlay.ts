import { STYLE_CONFIG } from '../config/styleConfig';
import { clamp, type FrameState } from './timeline';

export interface HudState {
  readonly frameState: FrameState;
  readonly calloutScreenPos: { readonly x: number; readonly y: number } | null;
}

interface CaptionSpan {
  readonly text: string;
  readonly color: string;
}

function drawOutlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fill: string,
  outlineWidth = 4,
): void {
  ctx.lineJoin = 'miter';
  ctx.strokeStyle = '#050508';
  ctx.lineWidth = outlineWidth;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

function drawTypewriterLine(
  ctx: CanvasRenderingContext2D,
  spans: readonly CaptionSpan[],
  y: number,
  revealedChars: number,
  width: number,
): void {
  if (revealedChars <= 0) return;

  const fullText = spans.map((s) => s.text).join('');
  const totalWidth = ctx.measureText(fullText).width;
  let cursorX = Math.round((width - totalWidth) / 2);
  let remaining = revealedChars;

  ctx.textAlign = 'left';
  for (const span of spans) {
    if (remaining <= 0) break;
    const slice = span.text.slice(0, remaining);
    drawOutlinedText(ctx, slice, cursorX, y, span.color, 5);
    cursorX += ctx.measureText(slice).width;
    remaining -= slice.length;
  }
}

/** Crisp 2-segment angled elbow leader-line callout anchored to 3D projected screen coords. */
function drawLeaderCallout(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  line1: string,
  line2: string,
  boxX: number,
  boxY: number,
): void {
  const boxW = 300;
  const boxH = 66;
  const ax = Math.round(anchorX);
  const ay = Math.round(anchorY);
  const targetX = Math.round(boxX + boxW * 0.42);
  const targetY = Math.round(boxY > ay ? boxY : boxY + boxH);
  // 45-degree knee followed by vertical stem into callout box
  const kneeX = targetX;
  const kneeY = Math.round(ay + Math.sign(targetY - ay) * Math.min(Math.abs(targetY - ay) * 0.45, Math.abs(targetX - ax)));

  ctx.save();
  ctx.lineJoin = 'miter';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#050508';
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(kneeX, kneeY);
  ctx.lineTo(targetX, targetY);
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.strokeStyle = '#f4f6fa';
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(kneeX, kneeY);
  ctx.lineTo(targetX, targetY);
  ctx.stroke();

  // 4x4 white square anchor dot with black border
  ctx.fillStyle = '#050508';
  ctx.fillRect(ax - 5, ay - 5, 10, 10);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ax - 3, ay - 3, 6, 6);

  // Black callout box with crisp white 2px border
  ctx.fillStyle = 'rgba(10, 10, 14, 0.94)';
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = '#f4f6fa';
  ctx.lineWidth = 2;
  ctx.strokeRect(boxX + 1, boxY + 1, boxW - 2, boxH - 2);

  ctx.font = 'bold 17px ui-monospace, "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4f6fa';
  ctx.fillText(line1, boxX + 14, boxY + 27);
  ctx.fillStyle = '#cfd6e4';
  ctx.fillText(line2, boxX + 14, boxY + 51);
  ctx.restore();
}

function drawConstellation(
  ctx: CanvasRenderingContext2D,
  progress: number,
  width: number,
  height: number,
): void {
  const cx = width * 0.5;
  const cy = height * 0.62;
  const nodes: ReadonlyArray<readonly [number, number]> = [
    [cx - 110, cy + 10],
    [cx - 48, cy - 34],
    [cx, cy - 48],
    [cx + 48, cy - 34],
    [cx + 110, cy + 10],
    [cx + 48, cy + 48],
    [cx, cy + 58],
    [cx - 48, cy + 48],
    [cx - 110, cy + 10],
  ];

  const totalSegs = nodes.length - 1;
  const active = clamp(progress * totalSegs, 0, totalSegs);

  ctx.save();
  ctx.strokeStyle = 'rgba(180, 200, 240, 0.78)';
  ctx.lineWidth = 2;
  for (let i = 0; i < totalSegs; i++) {
    const segT = clamp(active - i, 0, 1);
    if (segT <= 0) break;
    const [x1, y1] = nodes[i]!;
    const [x2, y2] = nodes[i + 1]!;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + (x2 - x1) * segT, y1 + (y2 - y1) * segT);
    ctx.stroke();
  }

  for (let i = 0; i < nodes.length - 1; i++) {
    if (active < i) break;
    const [nx, ny] = nodes[i]!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(nx) - 3, Math.round(ny) - 3, 6, 6);
  }

  if (progress > 0.6) {
    ctx.fillStyle = '#b05cff';
    ctx.fillRect(Math.round(cx) - 6, Math.round(cy) - 6, 12, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(cx) - 2, Math.round(cy) - 2, 4, 4);
  }
  ctx.restore();
}

export class HudOverlay {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = STYLE_CONFIG.display.width;
    this.canvas.height = STYLE_CONFIG.display.height;
    this.canvas.className = 'hud-canvas';
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Failed to acquire HUD 2D context');
    this.ctx = ctx;
  }

  render(state: HudState): void {
    const { ctx } = this;
    const { width, height } = STYLE_CONFIG.display;
    const { sceneIndex, localTime, dissolveProgress } = state.frameState;

    ctx.clearRect(0, 0, width, height);
    if (dissolveProgress > 0.05) return;

    // 1. Top-Left Metadata + Top-Right Tally Counter
    const metaLabels = ['1984 · NORTH REEF', 'ALERT · FREQ 44.8', 'TODAY · NO RESPONSE'] as const;
    const counterVals = ['0', '1', 'ALL'] as const;
    const isRedBar = sceneIndex === 1;

    ctx.save();
    ctx.font = 'bold 18px ui-monospace, "Courier New", monospace';
    ctx.textAlign = 'left';
    if (isRedBar) {
      ctx.fillStyle = '#e82832';
      ctx.fillRect(46, 118, 6, 20);
      drawOutlinedText(ctx, metaLabels[sceneIndex], 60, 134, '#e6eaf2', 4);
    } else {
      drawOutlinedText(ctx, metaLabels[sceneIndex], 46, 134, '#dce2ec', 4);
    }

    const cardX = width - 178;
    const cardY = 108;
    ctx.fillStyle = sceneIndex === 1 && localTime >= 2.5 ? '#26080c' : '#14161e';
    ctx.fillRect(cardX, cardY, 132, 54);
    ctx.strokeStyle = sceneIndex === 1 && localTime >= 2.5 ? '#e82832' : '#d6dce8';
    ctx.lineWidth = 2;
    ctx.strokeRect(cardX + 1, cardY + 1, 130, 52);

    ctx.font = 'bold 13px ui-monospace, "Courier New", monospace';
    ctx.fillStyle = '#9aa6bc';
    ctx.textAlign = 'center';
    ctx.fillText('SIGNALS', cardX + 66, cardY + 20);
    ctx.font = 'bold 21px ui-monospace, "Courier New", monospace';
    ctx.fillStyle = sceneIndex === 2 ? '#f5b82e' : '#ffffff';
    ctx.fillText(counterVals[sceneIndex], cardX + 66, cardY + 45);
    ctx.restore();

    // 2. Scene-Specific Captions (52 chars/s snappy typewriter), Title Card & 3D-Anchored Callouts
    ctx.save();
    ctx.font = 'bold 28px ui-monospace, "Courier New", monospace';

    if (sceneIndex === 0) {
      if (localTime >= 0.15 && localTime < 2.35) {
        const chars = Math.floor((localTime - 0.15) * 56);
        drawTypewriterLine(
          ctx,
          [{ text: 'Every night you guard the beam.', color: '#ffffff' }],
          292,
          chars,
          width,
        );
        drawTypewriterLine(
          ctx,
          [
            { text: 'Tonight it answers ', color: '#ffffff' },
            { text: 'back.', color: '#e83038' },
          ],
          332,
          Math.max(0, chars - 31),
          width,
        );
      } else if (localTime >= 2.4 && localTime <= 4.45) {
        // Positioned cleanly in upper sky above Keeper's hood/eyes
        ctx.textAlign = 'center';
        ctx.font = 'bold 24px ui-monospace, "Courier New", monospace';
        drawOutlinedText(ctx, 'YOUR LIFE AS', width * 0.5, 290, '#e8ecf4', 5);
        ctx.font = 'bold 78px ui-monospace, "Courier New", monospace';
        drawOutlinedText(ctx, 'UNIT-09', width * 0.5, 370, '#ffffff', 8);
        ctx.font = 'bold 18px ui-monospace, "Courier New", monospace';
        drawOutlinedText(ctx, 'THE SIGNAL KEEPER · SECTOR 04', width * 0.5, 412, '#f5c868', 4);
      }

      if (state.calloutScreenPos) {
        drawLeaderCallout(
          ctx,
          state.calloutScreenPos.x,
          state.calloutScreenPos.y,
          'BRASS LANTERN:',
          'LAST POWER SOURCE',
          360,
          895,
        );
      }
    } else if (sceneIndex === 1) {
      if (localTime >= 0.15) {
        const chars = Math.floor((localTime - 0.15) * 56);
        drawTypewriterLine(
          ctx,
          [{ text: 'The ocean floor is silent.', color: '#ffffff' }],
          278,
          chars,
          width,
        );
        drawTypewriterLine(
          ctx,
          [
            { text: 'Something underneath is ', color: '#ffffff' },
            { text: 'calling.', color: '#e83038' },
          ],
          318,
          Math.max(0, chars - 26),
          width,
        );
      }

      if (state.calloutScreenPos) {
        drawLeaderCallout(
          ctx,
          state.calloutScreenPos.x,
          state.calloutScreenPos.y,
          'RECEIVER MK-IV:',
          'UNKNOWN ORIGIN',
          368,
          895,
        );
      }
    } else if (sceneIndex === 2) {
      if (localTime >= 0.15 && localTime < 2.45) {
        const chars = Math.floor((localTime - 0.15) * 54);
        drawTypewriterLine(
          ctx,
          [{ text: 'It rose from the trench.', color: '#ffffff' }],
          286,
          chars,
          width,
        );
        drawTypewriterLine(
          ctx,
          [
            { text: 'Now it knows your ', color: '#ffffff' },
            { text: 'name.', color: '#b05cff' },
          ],
          326,
          Math.max(0, chars - 24),
          width,
        );
      } else if (localTime >= 2.7) {
        const chars = Math.floor((localTime - 2.7) * 44);
        drawTypewriterLine(
          ctx,
          [{ text: 'Which life would you', color: '#ffffff' }],
          465,
          chars,
          width,
        );
        drawTypewriterLine(
          ctx,
          [{ text: 'live next?', color: '#f5b82e' }],
          508,
          Math.max(0, chars - 20),
          width,
        );
        drawConstellation(ctx, (localTime - 2.7) / 1.1, width, height);
      }

      if (state.calloutScreenPos) {
        drawLeaderCallout(
          ctx,
          state.calloutScreenPos.x,
          state.calloutScreenPos.y,
          'SIGNAL SOURCE:',
          'DEPTH 4,200 M',
          375,
          885,
        );
      }
    }
    ctx.restore();
  }
}
