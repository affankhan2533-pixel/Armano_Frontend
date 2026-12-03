import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/server/supabase';
import {
  verifyPassword,
  createAdminSession,
  createSessionCookieOptions,
  verifySameOrigin,
  logAdminAuditEvent,
} from '@/lib/server/adminAuth';
import { checkRfqRateLimit } from '@/lib/server/rateLimiter';
import { sanitizeString } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: 'Invalid request origin.' }, { status: 403 });
    }

    // Rate limit login attempts
    const rateLimit = await checkRfqRateLimit(request);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many login attempts. Please wait before trying again.' },
        { status: 429, headers: { 'Retry-After': String(rateLimit.resetInSeconds) } }
      );
    }

    const body = await request.json().catch(() => null);
    const email = sanitizeString(body?.email || '', 255).toLowerCase();
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServiceClient();
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: 'Authentication database is not configured.' },
        { status: 503 }
      );
    }

    const { data: admin, error } = await supabase
      .from('admins')
      .select('id, email, full_name, role, password_hash, is_active, failed_attempts, locked_until')
      .eq('email', email)
      .single();

    if (error || !admin || !admin.is_active) {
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
      const nextAttempts = (admin.failed_attempts || 0) + 1;
      const lockedUntil = nextAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null;

      await supabase
        .from('admins')
        .update({ failed_attempts: nextAttempts, locked_until: lockedUntil })
        .eq('id', admin.id);

      await logAdminAuditEvent({
        adminId: admin.id,
        adminEmail: admin.email,
        action: 'LOGIN_FAILED',
        resourceType: 'admin_session',
        details: { attempts: nextAttempts },
        request,
      });

      return NextResponse.json(
        { success: false, error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    // Reset failed attempts & update last_login_at
    await supabase
      .from('admins')
      .update({ failed_attempts: 0, locked_until: null, last_login_at: new Date().toISOString() })
      .eq('id', admin.id);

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
