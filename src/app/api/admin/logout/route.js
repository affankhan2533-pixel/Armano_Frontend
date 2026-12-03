import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/server/supabase';
import {
  ADMIN_SESSION_COOKIE,
  getAuthenticatedAdmin,
  logAdminAuditEvent,
  verifySameOrigin,
} from '@/lib/server/adminAuth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: 'Invalid request origin.' }, { status: 403 });
  }

  const admin = await getAuthenticatedAdmin();
  if (admin) {
    const supabase = getSupabaseServiceClient();
    if (supabase && admin.sessionId) {
      await supabase.from('admin_sessions').delete().eq('id', admin.sessionId);
    }
    await logAdminAuditEvent({
      adminId: admin.id,
      adminEmail: admin.email,
      action: 'LOGOUT',
      resourceType: 'admin_session',
      request,
    });
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set({
    name: ADMIN_SESSION_COOKIE,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: new Date(0),
  });
  return response;
}
