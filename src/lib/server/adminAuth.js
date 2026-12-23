import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/server/supabase';
import { extractClientIp, hashClientIdentifier } from '@/lib/server/rateLimiter';

export const ADMIN_SESSION_COOKIE = 'armano_admin_session';
const SESSION_TTL_HOURS = 8;

/**
 * Hash a password using Node's built-in crypto.scryptSync with a random 16-byte salt.
 * Format: scrypt$<saltHex>$<hashHex>
 */
export function hashPassword(password) {
  if (!password || typeof password !== 'string' || password.length < 10) {
    throw new Error('Password must be at least 10 characters.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

/**
 * Verify password against stored scrypt hash using constant-time comparison.
 */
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
 * Verify Origin/Host on mutating admin requests (CSRF protection).
 */
export function verifySameOrigin(request) {
  if (process.env.NODE_ENV !== 'production') return true;
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (!origin || !host) return true;
  try {
    const originHost = new URL(origin).host;
    return originHost === host || originHost.endsWith(host);
  } catch {
    return false;
  }
}

/**
 * Create a server-side session for an authenticated administrator.
 */
export async function createAdminSession(adminId, request) {
  const supabase = getSupabaseServiceClient();
  if (!supabase) throw new Error('Database not configured.');

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 60 * 60 * 1000);
  const ipHash = hashClientIdentifier(extractClientIp(request));
  const userAgent = (request.headers.get('user-agent') || '').slice(0, 280);

  const { error } = await supabase.from('admin_sessions').insert({
    admin_id: adminId,
    token_hash: tokenHash,
    expires_at: expiresAt.toISOString(),
    ip_hash: ipHash,
    user_agent: userAgent,
  });

  if (error) {
    throw new Error('Failed to create admin session.');
  }

  return { rawToken, expiresAt };
}

/**
 * Read and validate the current authenticated administrator from HTTP-only cookie.
 * Returns null if unauthenticated or expired.
 */
export async function getAuthenticatedAdmin() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
    if (!token) return null;

    const supabase = getSupabaseServiceClient();
    if (!supabase) return null;

    const tokenHash = hashSessionToken(token);
    const { data: session, error: sessErr } = await supabase
      .from('admin_sessions')
      .select('id, admin_id, expires_at')
      .eq('token_hash', tokenHash)
      .single();

    if (sessErr || !session) return null;
    if (new Date(session.expires_at) <= new Date()) {
      await supabase.from('admin_sessions').delete().eq('id', session.id);
      return null;
    }

    const { data: admin, error: adminErr } = await supabase
      .from('admins')
      .select('id, email, full_name, role, is_active, last_login_at')
      .eq('id', session.admin_id)
      .single();

    if (adminErr || !admin || !admin.is_active) return null;

    return { ...admin, sessionId: session.id };
  } catch {
    return null;
  }
}

/**
 * Record an administrative audit event.
 */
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
    const supabase = getSupabaseServiceClient();
    if (!supabase) return;
    const ipHash = request ? hashClientIdentifier(extractClientIp(request)) : null;

    await supabase.from('admin_audit_events').insert({
      admin_id: adminId,
      admin_email: adminEmail,
      action,
      resource_type: resourceType,
      resource_id: resourceId ? String(resourceId) : null,
      details,
      ip_hash: ipHash,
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
