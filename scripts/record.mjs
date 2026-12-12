import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const getArg = (flag, fallback) => {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
};

const startFrame = Number.parseInt(getArg('--start', '0'), 10);
const endFrame = Number.parseInt(getArg('--end', '449'), 10);
const fps = Number.parseInt(getArg('--fps', '30'), 10);
const outFile = path.resolve(getArg('--out', 'shots/unit09_15s.mp4'));

await fs.mkdir(path.dirname(outFile), { recursive: true });
const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ze-rec-'));

const server = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', '5180', '--strictPort'], {
  stdio: 'pipe',
});

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

try {
  await waitForServer('http://127.0.0.1:5180/?frame=0');
  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage({ viewport: { width: 720, height: 1280 } });
  await page.goto('http://127.0.0.1:5180/?frame=0', { waitUntil: 'networkidle' });
  const stage = page.locator('.stage-wrap');

  let seq = 0;
  for (let f = startFrame; f <= endFrame; f++) {
    await page.evaluate((frameIndex) => {
      globalThis.__ZE_RENDER_FRAME__?.(frameIndex);
    }, f);
    const framePath = path.join(tmpDir, `f_${String(seq).padStart(5, '0')}.png`);
    await stage.screenshot({ path: framePath });
    seq++;
  }

  await browser.close();

  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-framerate',
      String(fps),
      '-i',
      path.join(tmpDir, 'f_%05d.png'),
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '18',
      outFile,
    ],
    { stdio: 'inherit' },
  );
  console.log(`Recorded ${outFile}`);
} finally {
  server.kill('SIGKILL');
  await fs.rm(tmpDir, { recursive: true, force: true });
  process.exit(0);
}
