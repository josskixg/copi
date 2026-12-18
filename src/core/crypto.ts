import type { EncryptedCopiPayload } from '../types';
import { COPI_SCHEMA_VERSION } from '../version';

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
    version: COPI_SCHEMA_VERSION,
    alg: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
}

export async function decryptBundlePayload(payload: EncryptedCopiPayload, passphrase: string): Promise<string> {
  if (payload.format !== 'copi-encrypted-bundle' || payload.version !== COPI_SCHEMA_VERSION) {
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

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64u: string): Uint8Array<ArrayBuffer> {
  const std = b64u.replace(/-/g, '+').replace(/_/g, '/');
  const pad = std.length % 4 === 0 ? '' : '='.repeat(4 - (std.length % 4));
  return base64ToBytes(std + pad);
}

async function streamBytes(input: Uint8Array<ArrayBuffer>, transform: GenericTransformStream): Promise<Uint8Array<ArrayBuffer>> {
  const blobStream = new Blob([input]).stream().pipeThrough(transform);
  const ab = await new Response(blobStream).arrayBuffer();
  return new Uint8Array(ab);
}

export function inspectShareString(raw: string): { encrypted: boolean } | null {
  const t = raw.trim();
  if (/^copi1e:[A-Za-z0-9_-]{8,}$/.test(t)) return { encrypted: true };
  if (/^copi1u?:[A-Za-z0-9_-]{8,}$/.test(t)) return { encrypted: false };
  return null;
}

export async function encodeShareString(plaintext: string, passphrase?: string): Promise<string> {
  const rawBytes = new Uint8Array(new TextEncoder().encode(plaintext));
  let innerToken: string;
  if (typeof CompressionStream !== 'undefined') {
    const gz = await streamBytes(rawBytes, new CompressionStream('gzip'));
    innerToken = `copi1:${bytesToBase64Url(gz)}`;
  } else {
    innerToken = `copi1u:${bytesToBase64Url(rawBytes)}`;
  }
  const pass = passphrase?.trim() ?? '';
  if (pass.length > 0) {
    const enc = await encryptBundleText(innerToken, pass);
    const encBytes = new TextEncoder().encode(JSON.stringify(enc));
    return `copi1e:${bytesToBase64Url(encBytes)}`;
  }
  return innerToken;
}

export async function decodeShareString(token: string, passphrase?: string): Promise<string> {
  const t = token.trim();
  if (t.startsWith('copi1e:')) {
    const encJson = new TextDecoder().decode(base64UrlToBytes(t.slice('copi1e:'.length)));
    const payload = JSON.parse(encJson) as EncryptedCopiPayload;
    const inner = await decryptBundlePayload(payload, passphrase ?? '');
    return decodeShareString(inner);
  }
  if (t.startsWith('copi1u:')) {
    return new TextDecoder().decode(base64UrlToBytes(t.slice('copi1u:'.length)));
  }
  if (t.startsWith('copi1:')) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('DecompressionStream (gzip) tidak didukung di browser ini.');
    }
    const gz = base64UrlToBytes(t.slice('copi1:'.length));
    const out = await streamBytes(gz, new DecompressionStream('gzip'));
    return new TextDecoder().decode(out);
  }
  throw new Error('Format share string Copi tidak dikenali.');
}
