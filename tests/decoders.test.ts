import { describe, expect, test } from 'bun:test';
import { decodeJwt, inspectValue, maskSecretValue, reencodeJwt, scanForTokens } from '../src/core/decoders';

function makeJwt(header: object, payload: object, sig = 'sig12345678'): string {
  const b64u = (obj: object) =>
    Buffer.from(JSON.stringify(obj))
      .toString('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
  return `${b64u(header)}.${b64u(payload)}.${sig}`;
}

describe('decoders & token scanner', () => {
  test('decodes valid and expired JWT with accurate expiry flags', () => {
    const nowMs = 1_700_000_000_000;
    const activeToken = makeJwt({ alg: 'HS256', typ: 'JWT' }, { sub: 'u1', exp: 1_700_003_600 });
    const expiredToken = makeJwt({ alg: 'RS256', typ: 'JWT' }, { sub: 'u2', exp: 1_699_999_000 });

    const decodedActive = decodeJwt(activeToken, nowMs);
    expect(decodedActive).not.toBeNull();
    expect(decodedActive!.header.alg).toBe('HS256');
    expect(decodedActive!.payload.sub).toBe('u1');
    expect(decodedActive!.isExpired).toBe(false);
    expect(decodedActive!.expiresInText).toContain('Expires in');

    const decodedExpired = decodeJwt(`Bearer ${expiredToken}`, nowMs);
    expect(decodedExpired).not.toBeNull();
    expect(decodedExpired!.isExpired).toBe(true);
    expect(decodedExpired!.expiresInText).toContain('Expired');
  });

  test('inspectValue decodes JSON, URL-encoded JSON, and Base64 JSON', () => {
    const urlEncoded = encodeURIComponent(JSON.stringify({ a: 1 }));
    const resUrl = inspectValue(urlEncoded);
    expect(resUrl.urlDecodedJson).toContain('"a": 1');

    const b64 = Buffer.from(JSON.stringify({ pookie: true })).toString('base64');
    const resB64 = inspectValue(b64);
    expect(resB64.base64DecodedJson).toContain('"pookie": true');

    // Plain API keys / tokens must not produce false-positive Base64 mojibake
    const resApiKey = inspectValue('pk_demo_998877665544332211');
    expect(resApiKey.base64Decoded).toBeNull();
  });

  test('scanForTokens finds JWTs, Bearer, CSRF and API keys across sources', () => {
    const jwt = makeJwt({ alg: 'HS256' }, { sub: 'user', exp: 2_000_000_000 });
    const findings = scanForTokens({
      cookies: [
        { name: 'auth_token', value: jwt, domain: 'example.com', path: '/' },
        { name: 'csrf_token', value: 'csrf_abcdef123456', domain: 'example.com', path: '/' },
      ],
      localStorage: [{ key: 'my_api_key', value: 'sk_test_1234567890', size: 28 }],
      sessionStorage: [],
      network: [
        {
          id: 'n1',
          timestamp: Date.now(),
          kind: 'fetch',
          method: 'GET',
          url: 'https://api.example.com/me',
          status: 200,
          statusText: 'OK',
          durationMs: 12,
          requestHeaders: { Authorization: 'Bearer opaque_token_xyz987654' },
          requestBody: null,
          responseHeaders: {},
          responseBody: null,
        },
      ],
    });

    expect(findings.some((f) => f.kind === 'jwt' && f.source === 'cookie')).toBe(true);
    expect(findings.some((f) => f.kind === 'csrf' && f.source === 'cookie')).toBe(true);
    expect(findings.some((f) => f.kind === 'api-key' && f.source === 'localStorage')).toBe(true);
    expect(findings.some((f) => f.kind === 'bearer' && f.source === 'network')).toBe(true);
  });

  test('maskSecretValue redacts short and long secret values cleanly', () => {
    expect(maskSecretValue('')).toBe('');
    expect(maskSecretValue('abc')).toBe('•••');
    expect(maskSecretValue('123456')).toBe('••••••');
    expect(maskSecretValue('eyJhbGciOiJIUzI1NiJ9')).toBe('eyJh…•••• (20)');
  });

  test('reencodeJwt roundtrips UTF-8 claims and strips signature for alg:none', () => {
    const token = reencodeJwt({ alg: 'HS256', typ: 'JWT' }, { sub: 'pookie', role: 'admin', note: 'héllo' }, 'origSig');
    const decoded = decodeJwt(token);
    expect(decoded).not.toBeNull();
    expect(decoded!.payload.role).toBe('admin');
    expect(decoded!.payload.note).toBe('héllo');
    expect(decoded!.signature).toBe('origSig');

    const unsigned = reencodeJwt({ alg: 'none', typ: 'JWT' }, { sub: 'local-test' }, 'ignoredSig');
    expect(unsigned.endsWith('.')).toBe(true);
    expect(decodeJwt(unsigned)?.header.alg).toBe('none');
  });
});
