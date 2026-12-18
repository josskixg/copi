import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { runBuild } from './build';

const ROOT = process.cwd();
const DIST = join(ROOT, 'dist');
const RELEASE = join(ROOT, 'release');

const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { version: string };
const tag = process.env.RELEASE_TAG || `v${pkg.version}`;

function zipDirectory(sourceDir: string, outZipPath: string): void {
  const isWin = process.platform === 'win32';
  const cmd = isWin
    ? ['pwsh', '-NoProfile', '-Command', `Compress-Archive -Path '${sourceDir}\\*' -DestinationPath '${outZipPath}' -Force`]
    : ['zip', '-r', '-q', outZipPath, '.'];

  const proc = Bun.spawnSync(cmd, {
    cwd: isWin ? ROOT : sourceDir,
    stdout: 'inherit',
    stderr: 'inherit',
  });
  if (proc.exitCode !== 0) {
    throw new Error(`Failed creating zip archive: ${outZipPath}`);
  }
}

async function main() {
  await runBuild();
  rmSync(RELEASE, { recursive: true, force: true });
  mkdirSync(RELEASE, { recursive: true });

  cpSync(join(DIST, 'standalone/copi.min.js'), join(RELEASE, 'copi.min.js'));
  cpSync(join(DIST, 'userscript/copi.user.js'), join(RELEASE, 'copi.user.js'));
  cpSync(join(DIST, 'userscript/copi.via.user.js'), join(RELEASE, 'copi.via.user.js'));
  cpSync(join(DIST, 'userscript/copi.via-loader.user.js'), join(RELEASE, 'copi.via-loader.user.js'));
  cpSync(join(DIST, 'bookmarklet/bookmarklet.html'), join(RELEASE, 'bookmarklet.html'));

  const chromeZip = join(RELEASE, `copi-extension-chrome-${tag}.zip`);
  const firefoxZip = join(RELEASE, `copi-extension-firefox-${tag}.zip`);
  zipDirectory(join(DIST, 'extension-chrome'), chromeZip);
  zipDirectory(join(DIST, 'extension-firefox'), firefoxZip);

  console.log(`\nRelease assets packaged for ${tag} in release/:`);
  console.log(`  - release/copi.min.js`);
  console.log(`  - release/copi.user.js`);
  console.log(`  - release/copi.via.user.js`);
  console.log(`  - release/copi.via-loader.user.js`);
  console.log(`  - release/bookmarklet.html`);
  console.log(`  - release/copi-extension-chrome-${tag}.zip`);
  console.log(`  - release/copi-extension-firefox-${tag}.zip\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
