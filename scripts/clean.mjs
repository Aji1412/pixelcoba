import fs from 'node:fs/promises';

for (const dir of ['dist', 'shots']) {
  await fs.rm(dir, { recursive: true, force: true });
}
console.log('Cleaned dist/ and shots/.');
