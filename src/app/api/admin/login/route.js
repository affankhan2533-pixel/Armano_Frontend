import { NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/server/mongodb';
import {
  findAdminByEmail,
  incrementAdminFailedLogin,
  resetAdminLoginState,
} from '@/lib/server/repositories';
import {
  verifyPassword,
  createAdminSession,
  createSessionCookieOptions,
  verifySameOrigin,
  logAdminAuditEvent,
} from '@/lib/server/adminAuth';
import { checkRateLimit } from '@/lib/server/rateLimiter';
import { sanitizeString } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: 'Invalid request origin.' }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const email = sanitizeString(body?.email || '', 255).toLowerCase();
    const password = typeof body?.password === 'string' ? body.password : '';

    const rateLimit = await checkRateLimit(request, {
      namespace: 'admin_login',
      maxRequests: 10,
      windowSeconds: 600,
      extraKey: email,
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many login attempts. Please wait before trying again.' },
        { status: 429, headers: { 'Retry-After': String(rateLimit.resetInSeconds) } }
      );
    }

    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const db = await getMongoDb();
    if (!db) {
      return NextResponse.json(
        { success: false, error: 'Authentication database is not configured.' },
        { status: 503 }
      );
    }

    const admin = await findAdminByEmail(db, email);
    if (!admin || !admin.is_active) {
      await logAdminAuditEvent({
        adminEmail: email,
        action: 'LOGIN_FAILED',
        resourceType: 'admin_session',
        details: { reason: 'unknown_or_inactive_account' },
        request,
      });
      return NextResponse.json(
        { success: false, error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    if (admin.locked_until && new Date(admin.locked_until) > new Date()) {
      await logAdminAuditEvent({
        adminId: admin.id,
        adminEmail: admin.email,
        action: 'LOGIN_BLOCKED_LOCKOUT',
        resourceType: 'admin_session',
        request,
      });
      return NextResponse.json(
        { success: false, error: 'Account temporarily locked due to repeated failed attempts. Try again in 15 minutes.' },
        { status: 423 }
      );
    }

    const passwordValid = verifyPassword(password, admin.password_hash);
    if (!passwordValid) {
      const updated = await incrementAdminFailedLogin(db, admin.id, 5, 15);
      await logAdminAuditEvent({
        adminId: admin.id,
        adminEmail: admin.email,
        action: 'LOGIN_FAILED',
        resourceType: 'admin_session',
        details: { attempts: updated?.failed_attempts || 1 },
        request,
      });
      return NextResponse.json(
        { success: false, error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    await resetAdminLoginState(db, admin.id);
    const { rawToken, expiresAt } = await createAdminSession(admin.id, request);

    await logAdminAuditEvent({
      adminId: admin.id,
      adminEmail: admin.email,
      action: 'LOGIN_SUCCESS',
      resourceType: 'admin_session',
      request,
    });

    const response = NextResponse.json({
      success: true,
      admin: {
        id: admin.id,
        email: admin.email,
        full_name: admin.full_name,
        role: admin.role,
      },
    });

    response.cookies.set({
      ...createSessionCookieOptions(expiresAt),
      value: rawToken,
    });

    return response;
  } catch (err) {
    console.error('[ADMIN_LOGIN_ERROR]', err.message);
    return NextResponse.json({ success: false, error: 'Authentication service error.' }, { status: 500 });
  }
}
