import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getMongoDb } from './mongodb.js';
import {
  createAdminSessionRecord,
  findActiveSessionWithAdmin,
  logAuditEvent,
} from './repositories.js';
import { extractClientIp, hashClientIdentifier } from './rateLimiter.js';

export const ADMIN_SESSION_COOKIE = 'armano_admin_session';
const SESSION_TTL_HOURS = 8;

export function hashPassword(password) {
  if (!password || typeof password !== 'string' || password.length < 12) {
    throw new Error('Password must be at least 12 characters.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!password || !storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const original = Buffer.from(originalHex, 'hex');
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
  } catch {
    return false;
  }
}

export function hashSessionToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export function createSessionCookieOptions(expiresAt) {
  return {
    name: ADMIN_SESSION_COOKIE,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  };
}

/**
 * Strict Origin/Host CSRF protection for mutating endpoints.
 */
export function verifySameOrigin(request) {
  if (process.env.NODE_ENV !== 'production') return true;
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (!origin || !host) return false;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    return originHost === host.toLowerCase();
  } catch {
    return false;
  }
}

export function hasAdminRole(admin, allowedRoles) {
  if (!admin || !admin.role) return false;
  if (!Array.isArray(allowedRoles) || allowedRoles.length === 0) return true;
  return allowedRoles.includes(admin.role);
}

export async function createAdminSession(adminId, request) {
  const db = await getMongoDb();
  if (!db) throw new Error('Database not configured.');

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 60 * 60 * 1000);
  const ipHash = hashClientIdentifier(extractClientIp(request));
  const userAgent = (request.headers.get('user-agent') || '').slice(0, 280);

  await createAdminSessionRecord(db, { adminId, tokenHash, expiresAt, ipHash, userAgent });
  return { rawToken, expiresAt };
}

export async function getAuthenticatedAdmin() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
    if (!token) return null;

    const db = await getMongoDb();
    if (!db) return null;

    return await findActiveSessionWithAdmin(db, hashSessionToken(token));
  } catch {
    return null;
  }
}

export async function logAdminAuditEvent({
  adminId = null,
  adminEmail = null,
  action,
  resourceType,
  resourceId = null,
  details = {},
  request = null,
}) {
  try {
    const db = await getMongoDb();
    if (!db) return;
    const ipHash = request ? hashClientIdentifier(extractClientIp(request)) : null;

    await logAuditEvent(db, {
      adminId,
      adminEmail,
      action,
      resourceType,
      resourceId,
      details,
      ipHash,
    });
  } catch (err) {
    console.warn('[AUDIT_LOG_WARN]', err.message);
  }
}

/**
 * Enforce server-side authentication and least-privilege RBAC.
 * Never trusts role values supplied by the client.
 * Returns HTTP 401 if unauthenticated, HTTP 403 if role is not permitted.
 */
export async function requireAdminRole(allowedRoles = ['super_admin', 'admin', 'operations'], request = null) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return {
      admin: null,
      errorResponse: NextResponse.json(
        { success: false, error: 'Unauthorized. Please sign in.' },
        { status: 401 }
      ),
    };
  }

  const normalizedRole = String(admin.role || '').toLowerCase();
  if (!allowedRoles.includes(normalizedRole)) {
    await logAdminAuditEvent({
      adminId: admin.id,
      adminEmail: admin.email,
      action: 'FORBIDDEN_ROLE_ACCESS',
      resourceType: 'rbac_guard',
      details: { role: normalizedRole, requiredRoles: allowedRoles },
      request,
    });
    return {
      admin: null,
      errorResponse: NextResponse.json(
        { success: false, error: 'Forbidden. Insufficient administrative permissions.' },
        { status: 403 }
      ),
    };
  }

  return { admin, errorResponse: null };
}
