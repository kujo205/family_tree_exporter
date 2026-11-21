import { execFileSync } from 'node:child_process';
import { mkdir, readFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';

const OUT_DIR = 'dist';
const RELEASE_DIR = 'release';

await main();

async function main() {
  const manifest = JSON.parse(await readFile(`${OUT_DIR}/manifest.json`, 'utf8'));
  const zipPath = resolve(RELEASE_DIR, `family-tree-exporter-${manifest.version}.zip`);
  await mkdir(RELEASE_DIR, { recursive: true });
  await rm(zipPath, { force: true });
  execFileSync('zip', ['-r', '-X', zipPath, '.'], { cwd: OUT_DIR, stdio: 'ignore' });
  console.log(`Created ${zipPath} - upload this file in the Chrome Web Store developer dashboard.`);
}
