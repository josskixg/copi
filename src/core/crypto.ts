import type { EncryptedCopiPayload } from '../types';

const PBKDF2_ITERATIONS = 150_000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(passphrase: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('WebCrypto API is unavailable in this context (requires HTTPS or localhost).');
  }
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptBundleText(plaintext: string, passphrase: string): Promise<EncryptedCopiPayload> {
  if (!passphrase || passphrase.length < 4) {
    throw new Error('Passphrase minimal 4 karakter.');
  }
  const salt = new Uint8Array(new ArrayBuffer(16));
  const iv = new Uint8Array(new ArrayBuffer(12));
  crypto.getRandomValues(salt);
  crypto.getRandomValues(iv);

  const key = await deriveAesKey(passphrase, salt, PBKDF2_ITERATIONS);
  const encoded = new TextEncoder().encode(plaintext);
  const cipherBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);

  return {
    format: 'copi-encrypted-bundle',
    version: 1,
    alg: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
}

export async function decryptBundlePayload(payload: EncryptedCopiPayload, passphrase: string): Promise<string> {
  if (payload.format !== 'copi-encrypted-bundle' || payload.version !== 1) {
    throw new Error('Format bundle terenkripsi Copi tidak valid.');
  }
  if (!passphrase) {
    throw new Error('Passphrase wajib diisi untuk dekripsi.');
  }
  const salt = base64ToBytes(payload.salt);
  const iv = base64ToBytes(payload.iv);
  const ciphertext = base64ToBytes(payload.ciphertext);
  const iterations = Number.isFinite(payload.iterations) && payload.iterations >= 10_000
    ? payload.iterations
    : PBKDF2_ITERATIONS;

  const key = await deriveAesKey(passphrase, salt, iterations);
  try {
    const plainBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
    return new TextDecoder().decode(plainBuffer);
  } catch {
    throw new Error('Dekripsi gagal: passphrase salah atau data rusak.');
  }
}

export function isEncryptedPayload(obj: unknown): obj is EncryptedCopiPayload {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    (obj as Record<string, unknown>).format === 'copi-encrypted-bundle' &&
    typeof (obj as Record<string, unknown>).ciphertext === 'string'
  );
}
