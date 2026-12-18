import { describe, expect, test } from 'bun:test';
import { decryptBundlePayload, encryptBundleText, isEncryptedPayload } from '../src/core/crypto';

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
});
