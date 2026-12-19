import type { UpdateCheckResult } from '../types';
import { COPI_VERSION } from '../version';

export const RELEASES_API_URL = 'https://api.github.com/repos/josskixg/copi/releases/latest';
export const RELEASES_PAGE_URL = 'https://github.com/josskixg/copi/releases/latest';
export const UPDATE_CHECK_TTL_MS = 6 * 60 * 60 * 1000;

function parseSemverParts(raw: string): [number, number, number] | null {
  const cleaned = raw.trim().replace(/^v/i, '').split('-')[0];
  const parts = cleaned.split('.');
  if (parts.length < 2 || parts.length > 3) return null;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isInteger(n) || n < 0)) return null;
  return [nums[0], nums[1], nums[2] ?? 0];
}

export function compareSemver(a: string, b: string): number {
  const pa = parseSemverParts(a);
  const pb = parseSemverParts(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

export function isNewerVersion(latestTag: string, currentVersion = COPI_VERSION): boolean {
  return compareSemver(latestTag, currentVersion) > 0;
}

export async function fetchLatestReleaseInfo(currentVersion = COPI_VERSION): Promise<UpdateCheckResult> {
  const checkedAt = Date.now();
  try {
    const res = await fetch(RELEASES_API_URL, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
    });
    if (!res.ok) {
      return {
        hasUpdate: false,
        currentVersion,
        latestVersion: currentVersion,
        releaseUrl: RELEASES_PAGE_URL,
        checkedAt,
        error: `GitHub API HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as { tag_name?: string; html_url?: string };
    const latestRaw = typeof data.tag_name === 'string' ? data.tag_name.trim() : '';
    const latestClean = latestRaw.replace(/^v/i, '') || currentVersion;
    const releaseUrl =
      typeof data.html_url === 'string' && data.html_url.startsWith('https://github.com/')
        ? data.html_url
        : RELEASES_PAGE_URL;
    return {
      hasUpdate: Boolean(latestRaw && isNewerVersion(latestRaw, currentVersion)),
      currentVersion,
      latestVersion: latestClean,
      releaseUrl,
      checkedAt,
    };
  } catch (err) {
    return {
      hasUpdate: false,
      currentVersion,
      latestVersion: currentVersion,
      releaseUrl: RELEASES_PAGE_URL,
      checkedAt,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
