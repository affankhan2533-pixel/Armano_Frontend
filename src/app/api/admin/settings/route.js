import { NextResponse } from 'next/server';
import {
  getAuthenticatedAdmin,
  logAdminAuditEvent,
  verifySameOrigin,
} from '@/lib/server/adminAuth';
import { getSupabaseServiceClient } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const DEFAULT_SETTINGS = {
  business_name: 'ARMANO',
  legal_entity_name: '[VERIFIED LEGAL ENTITY NAME — OWNER CONFIRMATION REQUIRED]',
  contact_phone: '+91 8591897469',
  contact_email: 'armanoindustries@gmail.com',
  address: 'Sion-Dharavi Industrial Facility, Mumbai, Maharashtra, India',
  operating_hours: 'Monday – Saturday, 10:00 AM – 7:00 PM IST',
  gstin: '[GSTIN — OWNER CONFIRMATION REQUIRED]',
  policy_status: 'Draft — Pending Legal & Owner Sign-Off',
  notifications_enabled: false,
};

export async function GET() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json({ success: true, settings: DEFAULT_SETTINGS });
  }

  const { data } = await supabase
    .from('business_settings')
    .select('setting_value')
    .eq('setting_key', 'company_profile')
    .single();

  return NextResponse.json({
    success: true,
    settings: data?.setting_value ? { ...DEFAULT_SETTINGS, ...data.setting_value } : DEFAULT_SETTINGS,
  });
}

export async function PUT(request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: 'Invalid origin' }, { status: 403 });
  }

  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ success: false, error: 'Invalid payload' }, { status: 400 });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const sanitized = {
    business_name: String(body.business_name || DEFAULT_SETTINGS.business_name).slice(0, 150),
    legal_entity_name: String(body.legal_entity_name || DEFAULT_SETTINGS.legal_entity_name).slice(0, 200),
    contact_phone: String(body.contact_phone || DEFAULT_SETTINGS.contact_phone).slice(0, 40),
    contact_email: String(body.contact_email || DEFAULT_SETTINGS.contact_email).slice(0, 150),
    address: String(body.address || DEFAULT_SETTINGS.address).slice(0, 300),
    operating_hours: String(body.operating_hours || DEFAULT_SETTINGS.operating_hours).slice(0, 150),
    gstin: String(body.gstin || DEFAULT_SETTINGS.gstin).slice(0, 60),
    policy_status: String(body.policy_status || DEFAULT_SETTINGS.policy_status).slice(0, 120),
    notifications_enabled: Boolean(body.notifications_enabled),
  };

  const { error } = await supabase
    .from('business_settings')
    .upsert(
      {
        setting_key: 'company_profile',
        setting_value: sanitized,
        updated_by: admin.full_name || admin.email,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'setting_key' }
    );

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  await logAdminAuditEvent({
    adminId: admin.id,
    adminEmail: admin.email,
    action: 'SETTINGS_UPDATED',
    resourceType: 'business_settings',
    resourceId: 'company_profile',
    request,
  });

  return NextResponse.json({ success: true, settings: sanitized });
}
