import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const getArg = (flag, fallback) => {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
};

const framesArg = getArg('--frames', '36,96,144,185,245,293,345,425');
const outDir = path.resolve(getArg('--out', 'shots'));
const frames = framesArg.split(',').map((s) => Number.parseInt(s.trim(), 10));

await fs.mkdir(outDir, { recursive: true });

const server = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', '5179', '--strictPort'], {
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
  await waitForServer('http://127.0.0.1:5179/?frame=0');
  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage({ viewport: { width: 720, height: 1280 } });
  await page.goto('http://127.0.0.1:5179/?frame=0', { waitUntil: 'networkidle' });
  const stage = page.locator('.stage-wrap');

  for (const f of frames) {
    await page.evaluate((frameIndex) => {
      globalThis.__ZE_RENDER_FRAME__?.(frameIndex);
    }, f);
    const outPath = path.join(outDir, `frame_${String(f).padStart(4, '0')}.png`);
    await stage.screenshot({ path: outPath });
    console.log(`Captured ${outPath}`);
  }

  await browser.close();
} finally {
  server.kill('SIGKILL');
  process.exit(0);
}
