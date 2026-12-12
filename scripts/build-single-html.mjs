import fs from 'node:fs/promises';
import path from 'node:path';

const args = process.argv.slice(2);
const getArg = (flag, fallback) => {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
};

const distDir = path.resolve('dist');
const storyPath = getArg('--story', '');
const outPath = path.resolve(getArg('--out', 'dist/standalone.html'));

let html = await fs.readFile(path.join(distDir, 'index.html'), 'utf8');
const assetsDir = path.join(distDir, 'assets');
const assetFiles = await fs.readdir(assetsDir);

const cssFile = assetFiles.find((f) => f.endsWith('.css'));
const jsFile = assetFiles.find((f) => f.endsWith('.js'));

if (!jsFile) throw new Error('Run `npm run build` first — missing dist/assets/*.js');

if (cssFile) {
  const css = await fs.readFile(path.join(assetsDir, cssFile), 'utf8');
  html = html.replace(/<link[^>]+rel="stylesheet"[^>]*>/, `<style>${css}</style>`);
}

let storyScript = '';
if (storyPath) {
  const storyJson = await fs.readFile(path.resolve(storyPath), 'utf8');
  // Validate JSON before embedding
  JSON.parse(storyJson);
  storyScript = `<script>window.__ZE_STORY__ = ${storyJson};</script>\n`;
}

const js = await fs.readFile(path.join(assetsDir, jsFile), 'utf8');
// Escape </script> inside bundle so inline script tag stays valid HTML
const safeJs = js.replace(/<\/script>/gi, '<\\/script>');
html = html.replace(
  /<script[^>]+type="module"[^>]*><\/script>/,
  `${storyScript}<script type="module">${safeJs}</script>`,
);

await fs.writeFile(outPath, html, 'utf8');
console.log(`Built standalone Three.js + Audio HTML -> ${outPath}`);
