// Security & Cryptography utilities for D3 Amanah
// Salted SHA-256 hashing, HMAC-SHA256 webhook verification, and login rate limiting.

const RATE_LIMIT_KEY = 'd3_amanah_login_attempts_v1';
const MAX_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

export interface RateLimitState {
  attempts: number;
  lockedUntil: number | null;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Synchronous pure-JS SHA-256 fallback so hashing works reliably in all environments (HTTP, jsdom, browsers)
function sha256Fallback(message: string): string {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  const enc = new TextEncoder();
  const data = enc.encode(message);
  const bitLen = data.length * 8;
  const withOne = data.length + 1;
  const padLen = ((56 - (withOne % 64)) + 64) % 64;
  const totalLen = withOne + padLen + 8;
  const buf = new Uint8Array(totalLen);
  buf.set(data);
  buf[data.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(totalLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
      const s1 = rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  [h0, h1, h2, h3, h4, h5, h6, h7].forEach((val, idx) => outView.setUint32(idx * 4, val, false));
  return bytesToHex(out);
}

export async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const encoded = new TextEncoder().encode(input);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return bytesToHex(new Uint8Array(digest));
    } catch {
      return sha256Fallback(input);
    }
  }
  return sha256Fallback(input);
}

export async function hashPasswordSalted(password: string, salt: string): Promise<string> {
  return sha256Hex(`d3-amanah:${salt}:${password}`);
}

export async function verifySaltedPassword(
  password: string,
  salt: string,
  expectedHash: string
): Promise<boolean> {
  const actual = await hashPasswordSalted(password, salt);
  return timingSafeEqual(actual, expectedHash);
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function computeHmacSha256(secret: string, payload: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      );
      const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
      return bytesToHex(new Uint8Array(sig));
    } catch {
      // Fallback below
    }
  }
  // Deterministic HMAC-SHA256 fallback for environments without WebCrypto subtle
  const blockSize = 64;
  const enc = new TextEncoder();
  let keyBytes = enc.encode(secret);
  if (keyBytes.length > blockSize) {
    const hashed = sha256Fallback(secret);
    keyBytes = new Uint8Array(hashed.match(/.{2}/g)!.map((h) => parseInt(h, 16)));
  }
  const paddedKey = new Uint8Array(blockSize);
  paddedKey.set(keyBytes);
  const ipad = new Uint8Array(blockSize);
  const opad = new Uint8Array(blockSize);
  for (let i = 0; i < blockSize; i++) {
    ipad[i] = paddedKey[i] ^ 0x36;
    opad[i] = paddedKey[i] ^ 0x5c;
  }
  const dec = new TextDecoder('latin1');
  const inner = sha256Fallback(dec.decode(ipad) + payload);
  const innerBytes = new Uint8Array(inner.match(/.{2}/g)!.map((h) => parseInt(h, 16)));
  return sha256Fallback(dec.decode(opad) + dec.decode(innerBytes));
}

export async function verifyWebhookSignature(params: {
  secret: string;
  timestamp: string;
  rawBody: string;
  signatureHeader: string;
  maxAgeSeconds?: number;
  nowMs?: number;
}): Promise<{ valid: boolean; reason?: string }> {
  const { secret, timestamp, rawBody, signatureHeader, maxAgeSeconds = 300, nowMs = Date.now() } = params;
  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum)) {
    return { valid: false, reason: 'Invalid webhook timestamp header' };
  }
  const ageSeconds = Math.abs(Math.floor(nowMs / 1000) - tsNum);
  if (ageSeconds > maxAgeSeconds) {
    return { valid: false, reason: `Replay window exceeded (${ageSeconds}s > ${maxAgeSeconds}s)` };
  }
  const expected = await computeHmacSha256(secret, `${timestamp}.${rawBody}`);
  const provided = signatureHeader.replace(/^sha256=/i, '').trim();
  if (!timingSafeEqual(expected, provided)) {
    return { valid: false, reason: 'HMAC-SHA256 signature mismatch' };
  }
  return { valid: true };
}

export function getRateLimitState(identifier: string): RateLimitState {
  try {
    const raw = localStorage.getItem(RATE_LIMIT_KEY);
    if (!raw) return { attempts: 0, lockedUntil: null };
    const map = JSON.parse(raw) as Record<string, RateLimitState>;
    const entry = map[identifier.toLowerCase()];
    if (!entry) return { attempts: 0, lockedUntil: null };
    if (entry.lockedUntil && Date.now() > entry.lockedUntil) {
      return { attempts: 0, lockedUntil: null };
    }
    return entry;
  } catch {
    return { attempts: 0, lockedUntil: null };
  }
}

export function recordFailedLogin(identifier: string): RateLimitState {
  const key = identifier.toLowerCase();
  const current = getRateLimitState(key);
  const nextAttempts = current.attempts + 1;
  const nextState: RateLimitState = {
    attempts: nextAttempts,
    lockedUntil: nextAttempts >= MAX_ATTEMPTS ? Date.now() + LOCKOUT_WINDOW_MS : null,
  };
  try {
    const raw = localStorage.getItem(RATE_LIMIT_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, RateLimitState>) : {};
    map[key] = nextState;
    localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
  return nextState;
}

export function clearRateLimit(identifier: string): void {
  const key = identifier.toLowerCase();
  try {
    const raw = localStorage.getItem(RATE_LIMIT_KEY);
    if (!raw) return;
    const map = JSON.parse(raw) as Record<string, RateLimitState>;
    delete map[key];
    localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

export function getMaxLoginAttempts(): number {
  return MAX_ATTEMPTS;
}
