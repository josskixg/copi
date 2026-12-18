import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readPngSize } from '../scripts/build-social';
import { COPI_VERSION } from '../src/version';

const MAX_LINES_PER_FILE = 500;
const EMOJI_OR_SYMBOL_RE = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u25CF\u25BC\u2191\u2193]/u;

function walkSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('repository hygiene, version unity, max-lines, and social preview', () => {
  test(`keeps every TypeScript/TSX file <= ${MAX_LINES_PER_FILE} lines`, () => {
    const files = [...walkSourceFiles('src'), ...walkSourceFiles('scripts'), ...walkSourceFiles('tests')];
    const violations: string[] = [];
    for (const file of files) {
      const lineCount = readFileSync(file, 'utf8').split(/\r?\n/).length;
      if (lineCount > MAX_LINES_PER_FILE) {
        violations.push(`${file} (${lineCount} lines > ${MAX_LINES_PER_FILE})`);
      }
    }
    expect(violations).toEqual([]);
  });

  test('centralizes COPI_VERSION across package.json, manifests, and src/', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
    const chromeManifest = JSON.parse(readFileSync('extension/manifest.chrome.json', 'utf8')) as { version: string };
    const firefoxManifest = JSON.parse(readFileSync('extension/manifest.firefox.json', 'utf8')) as { version: string };

    expect(pkg.version).toBe(COPI_VERSION);
    expect(chromeManifest.version).toBe(COPI_VERSION);
    expect(firefoxManifest.version).toBe(COPI_VERSION);

    for (const file of walkSourceFiles('src')) {
      if (file.replace(/\\/g, '/').endsWith('src/version.ts')) continue;
      const content = readFileSync(file, 'utf8');
      expect(content.includes('__COPI_VERSION__')).toBe(false);
    }
  });

  test('contains zero em-dashes and zero emoji/Unicode icon glyphs in src/ and scripts/', () => {
    const files = [...walkSourceFiles('src'), ...walkSourceFiles('scripts')];
    const offenders: string[] = [];
    for (const file of files) {
      const content = readFileSync(file, 'utf8');
      if (content.includes('\u2014') || content.includes('&mdash;')) {
        offenders.push(`${file} (contains em-dash)`);
      }
      if (EMOJI_OR_SYMBOL_RE.test(content)) {
        offenders.push(`${file} (contains emoji or Unicode icon glyph)`);
      }
    }
    expect(offenders).toEqual([]);
  });

  test('builds brand/social/copi-social-preview.png at exact 1280x640 PNG dimensions', () => {
    const dims = readPngSize('brand/social/copi-social-preview.png');
    expect(dims).toEqual({ width: 1280, height: 640 });
  });
});
