// Access control: owner code (never expires) + revocable guest codes (30-day offline grace).
// Codes are stored only as SHA-256 hashes in access.json; the GitHub token stays only on the owner's device.
import { prefs, setPref } from './core.js';

export const DEFAULT_OFFLINE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const REPO_API = 'https://api.github.com/repos/josesergios/soldapro/contents/access.json';
const SITE_URL = 'https://josesergios.github.io/soldapro/';

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (s) => new Uint8Array((s.match(/.{2}/g) || []).map((b) => parseInt(b, 16)));
const PBKDF2_ITERS = 200000;

export const normalizeCode = (code) => String(code ?? '').trim().toUpperCase();

async function sha256Legacy(clean) {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(`soldapro:${clean}`)));
}

async function pbkdf2(clean, saltBytes, iters = PBKDF2_ITERS) {
  const key = await crypto.subtle.importKey('raw', enc.encode(`soldapro:${clean}`), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: iters }, key, 256);
  return hex(bits);
}

/** Hashes a code with PBKDF2-HMAC-SHA256 (200,000 iterations + random 16-byte salt). */
export async function hashCode(code) {
  const clean = normalizeCode(code);
  if (!clean) return '';
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return `pbkdf2$${hex(salt)}$${await pbkdf2(clean, salt)}`;
}

/** Verifies a plain code against either a PBKDF2 hash or a legacy SHA-256 hash. */
export async function verifyCode(code, stored) {
  const clean = normalizeCode(code);
  if (!clean || !stored) return false;
  if (stored.startsWith('pbkdf2$')) {
    const [, saltHex, expected] = stored.split('$');
    if (!saltHex || !expected) return false;
    return (await pbkdf2(clean, fromHex(saltHex))) === expected;
  }
  return (await sha256Legacy(clean)) === stored;
}

/** Generates a readable invite code such as CARLOS-4829. */
export function generateInviteCode(name) {
  const prefix = String(name || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim().split(' ')[0]?.slice(0, 8) || 'CONVIDADO';
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const digits = [...bytes].map((b) => b % 10).join('');
  return `${prefix}-${digits}`;
}

export function inviteUrl(code, base = typeof location !== 'undefined' && location.protocol === 'https:' ? `${location.origin}${location.pathname}` : SITE_URL) {
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  return `${cleanBase}?convite=${encodeURIComponent(normalizeCode(code))}`;
}

/** Fetches the live access.json (always bypassing cache). Returns null if offline or unreachable. */
export async function fetchPolicy(fetcher = fetch) {
  try {
    const res = await fetcher(`./access.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

/**
 * Pure access decision (covered by unit tests).
 * - When policy.ownerHash is empty, lock is not yet active (status: 'open').
 * - Owner never expires offline.
 * - Guests stay unlocked up to `offlineDays` (default 30) since last online check.
 */
export function evaluateAccess({ session, policy, cachedDays = DEFAULT_OFFLINE_DAYS, now = Date.now() }) {
  const days = Number(policy?.offlineDays) || Number(cachedDays) || DEFAULT_OFFLINE_DAYS;
  if (policy && !policy.ownerHash) return { status: 'open', role: 'owner', offlineDays: days };
  if (!session?.hash) return { status: 'locked', reason: 'no_code', offlineDays: days };

  if (policy) {
    if (session.hash === policy.ownerHash) {
      return { status: 'ok', role: 'owner', verifiedAt: now, offlineDays: days };
    }
    const guest = (policy.guests || []).find((g) => g.hash === session.hash);
    if (guest) {
      return { status: 'ok', role: 'guest', name: guest.name, verifiedAt: now, offlineDays: days };
    }
    return { status: 'locked', reason: 'revoked', offlineDays: days };
  }

  // Offline path: rely on the last verified session.
  if (session.role === 'owner') {
    return { status: 'ok', role: 'owner', offline: true, offlineDays: days };
  }
  const elapsed = now - (Number(session.verifiedAt) || 0);
  if (elapsed >= 0 && elapsed <= days * DAY_MS) {
    const daysLeft = Math.max(1, Math.ceil((days * DAY_MS - elapsed) / DAY_MS));
    return { status: 'ok', role: 'guest', name: session.name, offline: true, daysLeft, offlineDays: days };
  }
  return { status: 'locked', reason: 'expired', offlineDays: days };
}

/** Validates a typed or invited code against the policy and persists the session on success. */
export async function loginWithCode(code, policy, now = Date.now()) {
  const clean = normalizeCode(code);
  if (!clean) return { ok: false, reason: 'empty' };
  const live = policy || await fetchPolicy();
  if (!live) return { ok: false, reason: 'offline' };
  if (!live.ownerHash) return { ok: true, role: 'owner' };

  if (await verifyCode(clean, live.ownerHash)) {
    setPref('access', { role: 'owner', hash: live.ownerHash, verifiedAt: now });
    setPref('accessDays', Number(live.offlineDays) || DEFAULT_OFFLINE_DAYS);
    return { ok: true, role: 'owner' };
  }
  for (const guest of live.guests || []) {
    if (await verifyCode(clean, guest.hash)) {
      setPref('access', { role: 'guest', hash: guest.hash, name: guest.name, verifiedAt: now });
      setPref('accessDays', Number(live.offlineDays) || DEFAULT_OFFLINE_DAYS);
      return { ok: true, role: 'guest', name: guest.name };
    }
  }
  return { ok: false, reason: 'invalid' };
}

export function logout() {
  setPref('access', null);
}

/** True when this device is unlocked as the owner (or lock is not yet configured). */
let lastStatus = { status: 'open', role: 'owner' };
export const accessState = () => lastStatus;
export const isOwner = () => lastStatus.role === 'owner' && (lastStatus.status === 'ok' || lastStatus.status === 'open');

/** Reads and removes `?convite=...` from the browser URL so the code does not stay in history. */
export function consumeInviteParam() {
  if (typeof location === 'undefined') return '';
  const params = new URLSearchParams(location.search);
  const code = params.get('convite') || params.get('code') || '';
  if (code) {
    params.delete('convite');
    params.delete('code');
    const qs = params.toString();
    history.replaceState({}, '', `${location.pathname}${qs ? `?${qs}` : ''}${location.hash}`);
  }
  return code;
}

/** Checks invite URL param and evaluates current access against live access.json (or offline grace). */
export async function checkAccess() {
  const invite = consumeInviteParam();
  const policy = await fetchPolicy();
  if (policy?.offlineDays) setPref('accessDays', Number(policy.offlineDays));

  if (invite) {
    const res = await loginWithCode(invite, policy);
    if (!res.ok && res.reason === 'invalid') {
      lastStatus = { status: 'locked', reason: 'invalid', offlineDays: Number(policy?.offlineDays) || DEFAULT_OFFLINE_DAYS };
      return lastStatus;
    }
  }

  const decision = evaluateAccess({
    session: prefs.access,
    policy,
    cachedDays: prefs.accessDays || DEFAULT_OFFLINE_DAYS,
  });

  if (decision.status === 'ok' && !decision.offline && prefs.access) {
    setPref('access', { ...prefs.access, role: decision.role, name: decision.name || prefs.access.name, verifiedAt: decision.verifiedAt });
  } else if (decision.status === 'locked' && decision.reason === 'revoked') {
    setPref('access', null);
  }
  lastStatus = decision;
  return decision;
}

// ---- GitHub API sync (owner-only, token stays only in localStorage on the owner's device) -------
const toBase64 = (text) => {
  const bytes = enc.encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
};
const fromBase64 = (b64) => {
  const bin = atob(b64.replace(/\s+/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
};

function ghHeaders(token) {
  return {
    authorization: `Bearer ${token}`,
    accept: 'application/vnd.github+json',
    'x-github-api-version': '2022-11-28',
  };
}

export async function readRemoteAccess(token, fetcher = fetch) {
  const res = await fetcher(`${REPO_API}?t=${Date.now()}`, { headers: ghHeaders(token), cache: 'no-store' });
  if (res.status === 401 || res.status === 403) throw new Error('auth');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return { policy: JSON.parse(fromBase64(data.content)), sha: data.sha };
}

export async function writeRemoteAccess(token, policy, sha, message, fetcher = fetch) {
  const content = toBase64(`${JSON.stringify(policy, null, 2)}\n`);
  const res = await fetcher(REPO_API, {
    method: 'PUT',
    headers: { ...ghHeaders(token), 'content-type': 'application/json' },
    body: JSON.stringify({ message, content, sha }),
  });
  if (res.status === 401 || res.status === 403) throw new Error('auth');
  if (res.status === 409) throw new Error('conflict');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return { sha: data.content.sha };
}
