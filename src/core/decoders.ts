import type { CookieItem, DecodedJwt, NetworkEntry, StorageEntry, TokenFinding } from '../types';

const JWT_SEGMENT = '[A-Za-z0-9_-]{4,}';
const JWT_REGEX = new RegExp(`^(${JWT_SEGMENT})\\.(${JWT_SEGMENT})\\.([A-Za-z0-9_-]*)$`);
const JWT_EMBEDDED_REGEX = new RegExp(`(${JWT_SEGMENT}\\.${JWT_SEGMENT}\\.[A-Za-z0-9_-]{8,})`, 'g');

const SENSITIVE_KEY_HINTS =
  /(token|auth|jwt|bearer|session|sess|csrf|xsrf|api[_-]?key|secret|access|refresh|sid|credential)/i;

export function decodeBase64Url(input: string): string | null {
  try {
    let normalized = input.replace(/-/g, '+').replace(/_/g, '/').trim();
    if (!normalized || normalized.length < 4 || /[^A-Za-z0-9+/=]/.test(normalized)) {
      return null;
    }
    const pad = normalized.length % 4;
    if (pad === 1) return null;
    if (pad > 0) normalized += '='.repeat(4 - pad);

    const binary = atob(normalized);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    if (!decoded || decoded.includes('\uFFFD')) return null;
    // Reject non-printable control characters & binary gibberish
    let printable = 0;
    for (let i = 0; i < decoded.length; i++) {
      const code = decoded.charCodeAt(i);
      if (code === 9 || code === 10 || code === 13 || (code >= 32 && code <= 126) || (code >= 160 && code <= 0x2fff)) {
        printable++;
      } else {
        return null;
      }
    }
    if (printable / decoded.length < 0.95) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function tryParseJson(input: string): { ok: true; value: unknown; formatted: string } | { ok: false } {
  const trimmed = input.trim();
  if (!trimmed || (trimmed[0] !== '{' && trimmed[0] !== '[' && trimmed[0] !== '"')) {
    return { ok: false };
  }
  try {
    const parsed = JSON.parse(trimmed);
    if (typeof parsed === 'object' && parsed !== null) {
      return { ok: true, value: parsed, formatted: JSON.stringify(parsed, null, 2) };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

export function tryUrlDecode(input: string): string | null {
  if (!/%[0-9A-Fa-f]{2}/.test(input)) return null;
  try {
    const decoded = decodeURIComponent(input);
    return decoded !== input ? decoded : null;
  } catch {
    return null;
  }
}

export function formatRelativeExpiry(expUnixSeconds: number, nowMs = Date.now()): { isExpired: boolean; text: string } {
  const diffSec = Math.round(expUnixSeconds - nowMs / 1000);
  const isExpired = diffSec <= 0;
  const abs = Math.abs(diffSec);

  let unitText: string;
  if (abs < 60) {
    unitText = `${abs}s`;
  } else if (abs < 3600) {
    const m = Math.floor(abs / 60);
    const s = abs % 60;
    unitText = s > 0 ? `${m}m ${s}s` : `${m}m`;
  } else if (abs < 86400) {
    const h = Math.floor(abs / 3600);
    const m = Math.floor((abs % 3600) / 60);
    unitText = m > 0 ? `${h}h ${m}m` : `${h}h`;
  } else {
    const d = Math.floor(abs / 86400);
    const h = Math.floor((abs % 86400) / 3600);
    unitText = h > 0 ? `${d}d ${h}h` : `${d}d`;
  }

  return {
    isExpired,
    text: isExpired ? `Expired ${unitText} ago` : `Expires in ${unitText}`,
  };
}

export function decodeJwt(rawInput: string, nowMs = Date.now()): DecodedJwt | null {
  const cleaned = rawInput.trim().replace(/^Bearer\s+/i, '').replace(/^"|"$/g, '');
  const match = JWT_REGEX.exec(cleaned);
  if (!match) return null;

  const headerStr = decodeBase64Url(match[1]);
  const payloadStr = decodeBase64Url(match[2]);
  if (!headerStr || !payloadStr) return null;

  try {
    const header = JSON.parse(headerStr);
    const payload = JSON.parse(payloadStr);
    if (!header || typeof header !== 'object' || Array.isArray(header)) return null;
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;

    const result: DecodedJwt = {
      header: header as Record<string, unknown>,
      payload: payload as Record<string, unknown>,
      signature: match[3],
      raw: cleaned,
    };

    if (typeof (payload as Record<string, unknown>).iat === 'number') {
      result.issuedAt = (payload as Record<string, unknown>).iat as number;
    }
    if (typeof (payload as Record<string, unknown>).exp === 'number') {
      const exp = (payload as Record<string, unknown>).exp as number;
      result.expiresAt = exp;
      const rel = formatRelativeExpiry(exp, nowMs);
      result.isExpired = rel.isExpired;
      result.expiresInText = rel.text;
    }

    return result;
  } catch {
    return null;
  }
}

export interface DecodedValueSummary {
  jwt: DecodedJwt | null;
  jsonFormatted: string | null;
  urlDecoded: string | null;
  urlDecodedJson: string | null;
  base64Decoded: string | null;
  base64DecodedJson: string | null;
}

export function inspectValue(raw: string): DecodedValueSummary {
  const jwt = decodeJwt(raw);
  const json = tryParseJson(raw);
  const urlDecoded = tryUrlDecode(raw);
  const urlJsonRes = urlDecoded ? tryParseJson(urlDecoded) : { ok: false as const };
  const base64Decoded = !jwt && !json.ok ? decodeBase64Url(raw) : null;
  const base64JsonRes = base64Decoded ? tryParseJson(base64Decoded) : { ok: false as const };

  return {
    jwt,
    jsonFormatted: json.ok ? json.formatted : null,
    urlDecoded,
    urlDecodedJson: urlJsonRes.ok ? urlJsonRes.formatted : null,
    base64Decoded,
    base64DecodedJson: base64JsonRes.ok ? base64JsonRes.formatted : null,
  };
}

function truncatePreview(val: string, max = 72): string {
  if (val.length <= max) return val;
  return `${val.slice(0, max - 1)}…`;
}

function base64UrlEncodeUtf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

export function reencodeJwt(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  signature = '',
): string {
  const h = base64UrlEncodeUtf8(JSON.stringify(header));
  const p = base64UrlEncodeUtf8(JSON.stringify(payload));
  const isNone = String(header.alg ?? '').toLowerCase() === 'none';
  return `${h}.${p}.${isNone ? '' : signature}`;
}

export function maskSecretValue(val: string): string {
  if (!val) return '';
  if (val.length <= 6) return '•'.repeat(val.length);
  return `${val.slice(0, 4)}…•••• (${val.length})`;
}

function classifyByKeyAndValue(
  key: string,
  value: string,
): { kind: TokenFinding['kind']; jwt?: DecodedJwt; matchedValue: string } | null {
  const directJwt = decodeJwt(value);
  if (directJwt) {
    return { kind: 'jwt', jwt: directJwt, matchedValue: directJwt.raw };
  }

  // Check for embedded JWT inside JSON or compound strings
  const embedded = value.match(JWT_EMBEDDED_REGEX);
  if (embedded) {
    for (const candidate of embedded) {
      const parsed = decodeJwt(candidate);
      if (parsed) {
        return { kind: 'jwt', jwt: parsed, matchedValue: parsed.raw };
      }
    }
  }

  if (/^Bearer\s+\S{8,}/i.test(value.trim())) {
    return { kind: 'bearer', matchedValue: value.trim() };
  }

  if (/(csrf|xsrf)/i.test(key) && value.length >= 8) {
    return { kind: 'csrf', matchedValue: value };
  }

  if (/api[_-]?key/i.test(key) && value.length >= 8) {
    return { kind: 'api-key', matchedValue: value };
  }

  if (SENSITIVE_KEY_HINTS.test(key) && value.length >= 12) {
    return { kind: 'session-token', matchedValue: value };
  }

  return null;
}

export function scanForTokens(input: {
  cookies: CookieItem[];
  localStorage: StorageEntry[];
  sessionStorage: StorageEntry[];
  network: NetworkEntry[];
}): TokenFinding[] {
  const findings: TokenFinding[] = [];
  const seen = new Set<string>();

  const pushFinding = (
    source: TokenFinding['source'],
    location: string,
    key: string,
    rawVal: string,
  ) => {
    if (!rawVal || rawVal.length < 8) return;
    const match = classifyByKeyAndValue(key, rawVal);
    if (!match) return;
    const dedupKey = `${source}:${location}:${match.matchedValue.slice(0, 64)}`;
    if (seen.has(dedupKey)) return;
    seen.add(dedupKey);
    findings.push({
      id: `${source}-${findings.length}-${location}`,
      source,
      location,
      kind: match.kind,
      value: match.matchedValue,
      preview: truncatePreview(match.matchedValue),
      jwt: match.jwt,
    });
  };

  for (const c of input.cookies) {
    pushFinding('cookie', `${c.name} (${c.domain})`, c.name, c.value);
  }
  for (const s of input.localStorage) {
    pushFinding('localStorage', s.key, s.key, s.value);
  }
  for (const s of input.sessionStorage) {
    pushFinding('sessionStorage', s.key, s.key, s.value);
  }
  for (const req of input.network) {
    for (const [hk, hv] of Object.entries(req.requestHeaders)) {
      pushFinding('network', `${req.method} ${req.url} [${hk}]`, hk, hv);
    }
  }

  // Sort JWTs first, then bearer/api-key/csrf/session-token
  const rank: Record<TokenFinding['kind'], number> = {
    jwt: 0,
    bearer: 1,
    'api-key': 2,
    csrf: 3,
    'session-token': 4,
  };
  return findings.sort((a, b) => rank[a.kind] - rank[b.kind]);
}
