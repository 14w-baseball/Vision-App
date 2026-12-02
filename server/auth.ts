import crypto from 'node:crypto';
import type { Request } from 'express';
import {
  claimFacilitatorAuthHashAtomic,
  getFacilitatorAuthHash,
  getOrCreateStoredSigningSecret,
} from './db.ts';
import type { AuthBootstrapStatus } from '../src/shared/types.ts';

// Prefer SESSION_SECRET from env. Otherwise use a secret generated once and stored in the
// database, so a server restart doesn't sign everyone out (as long as the data dir persists).
const envSecret = process.env.SESSION_SECRET?.trim() ?? '';
if (envSecret && envSecret.length < 16) {
  console.warn('SESSION_SECRET is shorter than 16 characters and will be ignored.');
}
export const usingEnvSessionSecret = envSecret.length >= 16;
const loadSigningSecret = () =>
  usingEnvSessionSecret ? envSecret : getOrCreateStoredSigningSecret(() => crypto.randomBytes(32).toString('hex'));
let SIGNING_SECRET = loadSigningSecret();

/** After a backup restore puts the old stored secret back, sign and verify with it again. */
export function reloadSigningSecret(): void {
  SIGNING_SECRET = loadSigningSecret();
}

// 30 days, renewed every time the app loads, so people can do pre-work over several days.
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 30;

export interface SessionClaims {
  memberId: string | null;
  isFacilitator: boolean;
  exp: number;
}

function getEnvPasscode(): string | null {
  const raw = process.env.FACILITATOR_PASSCODE;
  if (!raw || !raw.trim()) return null;
  return raw.trim();
}

export function getAuthBootstrapStatus(): AuthBootstrapStatus {
  const hasEnvPasscode = getEnvPasscode() !== null;
  const isClaimed = hasEnvPasscode || getFacilitatorAuthHash() !== null;
  return { hasEnvPasscode, isClaimed };
}

function hashPasscodeWithSalt(passcode: string, saltHex: string): string {
  const derived = crypto.scryptSync(passcode, saltHex, 64);
  return `${saltHex}:${derived.toString('hex')}`;
}

export function claimFirstRunPasscode(passcode: string): { ok: boolean; error?: string } {
  if (getEnvPasscode() !== null) {
    return { ok: false, error: 'Facilitator passcode is already configured on the server.' };
  }
  const trimmed = passcode.trim();
  if (trimmed.length < 4 || trimmed.length > 100) {
    return { ok: false, error: 'Passcode must be between 4 and 100 characters.' };
  }
  const saltHex = crypto.randomBytes(16).toString('hex');
  const stored = hashPasscodeWithSalt(trimmed, saltHex);
  const claimed = claimFacilitatorAuthHashAtomic(stored);
  if (!claimed) {
    return { ok: false, error: 'A facilitator passcode has already been claimed for this session.' };
  }
  return { ok: true };
}

export function verifyFacilitatorPasscode(passcode: string): boolean {
  const candidate = passcode.trim();
  if (!candidate) return false;

  const envPass = getEnvPasscode();
  if (envPass !== null) {
    // Timing-safe comparison on fixed-length SHA-256 digests
    const a = crypto.createHash('sha256').update(candidate).digest();
    const b = crypto.createHash('sha256').update(envPass).digest();
    return crypto.timingSafeEqual(a, b);
  }

  const stored = getFacilitatorAuthHash();
  if (!stored) return false;
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [saltHex, expectedHex] = parts;
  const computed = crypto.scryptSync(candidate, saltHex, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

export function signSessionToken(claims: Omit<SessionClaims, 'exp'>): string {
  const payload: SessionClaims = {
    ...claims,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SIGNING_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | null | undefined): SessionClaims | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionClaims;
    if (typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return {
      memberId: typeof parsed.memberId === 'string' ? parsed.memberId : null,
      isFacilitator: parsed.isFacilitator === true,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  if (!header.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length).trim() || null;
}

export function getClaimsFromRequest(req: Request): SessionClaims {
  const token = extractBearerToken(req);
  const verified = verifySessionToken(token);
  if (!verified) {
    return { memberId: null, isFacilitator: false, exp: 0 };
  }
  return verified;
}
