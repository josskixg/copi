import { describe, expect, test } from 'bun:test';
import { diffSessions } from '../src/core/diff';

describe('session diff engine', () => {
  test('detects added, removed, and changed cookies and storage keys', () => {
    const report = diffSessions(
      {
        cookies: [
          { name: 'sid', value: 'old', domain: 'example.com', path: '/' },
          { name: 'gone', value: '1', domain: 'example.com', path: '/' },
        ],
        localStorage: { theme: 'dark', oldKey: 'x' },
        sessionStorage: { step: '1' },
      },
      {
        cookies: [
          { name: 'sid', value: 'new', domain: 'example.com', path: '/' },
          { name: 'fresh', value: '2', domain: 'example.com', path: '/' },
        ],
        localStorage: { theme: 'light', newKey: 'y' },
        sessionStorage: { step: '1' },
      },
    );

    expect(report.cookies.find((d) => d.status === 'changed')?.after).toBe('new');
    expect(report.cookies.some((d) => d.status === 'removed' && d.key.startsWith('gone'))).toBe(true);
    expect(report.cookies.some((d) => d.status === 'added' && d.key.startsWith('fresh'))).toBe(true);
    expect(report.localStorage).toHaveLength(3);
    expect(report.sessionStorage).toHaveLength(0);
    expect(report.totalChanges).toBe(6);
  });
});
