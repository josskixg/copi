import { describe, expect, test } from 'bun:test';
import {
  decodeShareString,
  decryptBundlePayload,
  encodeShareString,
  encryptBundleText,
  inspectShareString,
  isEncryptedPayload,
} from '../src/core/crypto';

describe('AES-256-GCM session bundle encryption', () => {
  test('encrypts and decrypts roundtrip cleanly', async () => {
    const secret = JSON.stringify({ format: 'copi-session-bundle', cookies: [{ name: 'sid', value: 'xyz' }] });
    const encrypted = await encryptBundleText(secret, 'my-strong-pass');
    expect(isEncryptedPayload(encrypted)).toBe(true);
    expect(encrypted.ciphertext).not.toContain('xyz');

    const decrypted = await decryptBundlePayload(encrypted, 'my-strong-pass');
    expect(decrypted).toBe(secret);
  });

  test('rejects wrong passphrase', async () => {
    const encrypted = await encryptBundleText('sensitive-data', 'correct-pass');
    await expect(decryptBundlePayload(encrypted, 'wrong-pass')).rejects.toThrow();
  });

  test('encodes and decodes plain copi1: and encrypted copi1e: compact share strings', async () => {
    const bundleJson = JSON.stringify({
      format: 'copi-session-bundle',
      version: 1,
      origin: 'https://app.example.com',
      domain: 'app.example.com',
      cookies: Array.from({ length: 8 }, (_, i) => ({
        name: `cookie_${i}`,
        value: `repeated_token_payload_${i}_abcdef123456`,
        domain: 'app.example.com',
        path: '/',
      })),
      localStorage: { theme: 'dark', tenant: 'acme' },
      sessionStorage: { step: 'done' },
    });

    const plainShare = await encodeShareString(bundleJson);
    expect(plainShare.startsWith('copi1:') || plainShare.startsWith('copi1u:')).toBe(true);
    expect(plainShare).not.toContain('\n');
    expect(inspectShareString(plainShare)).toEqual({ encrypted: false });
    expect(inspectShareString('{"not":"share"}')).toBeNull();
    expect(await decodeShareString(plainShare)).toBe(bundleJson);

    const encShare = await encodeShareString(bundleJson, 'vault-secret-42');
    expect(encShare.startsWith('copi1e:')).toBe(true);
    expect(encShare).not.toContain('repeated_token_payload');
    expect(inspectShareString(encShare)).toEqual({ encrypted: true });
    expect(await decodeShareString(encShare, 'vault-secret-42')).toBe(bundleJson);

    await expect(decodeShareString(encShare)).rejects.toThrow();
    await expect(decodeShareString(encShare, 'wrong-pass')).rejects.toThrow();
  });
});
