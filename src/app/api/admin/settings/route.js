import { NextResponse } from 'next/server';
import {
  requireAdminRole,
  logAdminAuditEvent,
  verifySameOrigin,
} from '@/lib/server/adminAuth';
import {
  getAdminDataProviderName,
  getSettingDocument,
  upsertSettingDocument,
} from '@/lib/server/adminRepository';
import {
  DEFAULT_EMAIL_AUTOMATION,
  sanitizeEmailAutomation,
} from '@/lib/server/emailAutomation';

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

function getEmailConfigStatus() {
  const resendApiKeySet = Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim());
  const fromEmailSet = Boolean(process.env.RFQ_FROM_EMAIL && process.env.RFQ_FROM_EMAIL.trim());
  const recipientEmailSet = Boolean(process.env.RFQ_RECIPIENT_EMAIL && process.env.RFQ_RECIPIENT_EMAIL.trim());
  const productionSendingEnabled = process.env.ENABLE_PRODUCTION_EMAIL === 'true';
  return {
    resendApiKeySet,
    fromEmailSet,
    recipientEmailSet,
    productionSendingEnabled,
    ready: resendApiKeySet && fromEmailSet && recipientEmailSet && productionSendingEnabled,
  };
}

export async function GET(request) {
  const { errorResponse } = await requireAdminRole(['super_admin'], request);
  if (errorResponse) return errorResponse;

  const emailConfigStatus = getEmailConfigStatus();
  const provider = getAdminDataProviderName();
  if (provider === 'none') {
    return NextResponse.json({
      success: true,
      provider: 'none',
      settings: DEFAULT_SETTINGS,
      emailAutomation: DEFAULT_EMAIL_AUTOMATION,
      emailConfigStatus,
    });
  }

  const [profileDoc, autoDoc] = await Promise.all([
    getSettingDocument('company_profile'),
    getSettingDocument('email_automation'),
  ]);

  const emailAutomation = autoDoc.value
    ? sanitizeEmailAutomation(autoDoc.value)
    : DEFAULT_EMAIL_AUTOMATION;

  return NextResponse.json({
    success: true,
    provider,
    settings: profileDoc.value ? { ...DEFAULT_SETTINGS, ...profileDoc.value } : DEFAULT_SETTINGS,
    emailAutomation,
    emailConfigStatus,
  });
}

export async function PUT(request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: 'Invalid origin' }, { status: 403 });
  }

  const { admin, errorResponse } = await requireAdminRole(['super_admin'], request);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ success: false, error: 'Invalid payload' }, { status: 400 });
  }

  const provider = getAdminDataProviderName();
  if (provider === 'none') {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const updatedBy = admin.full_name || admin.email;
  const updatedAt = new Date().toISOString();

  // Save emailAutomation only
  if (body.emailAutomation && typeof body.emailAutomation === 'object' && !body.business_name) {
    const cleanAutomation = sanitizeEmailAutomation(body.emailAutomation);
    const { error: autoErr } = await upsertSettingDocument({
      settingKey: 'email_automation',
      settingValue: cleanAutomation,
      updatedBy,
      updatedAt,
    });
    if (autoErr) {
      return NextResponse.json({ success: false, error: autoErr.message }, { status: 500 });
    }
    await logAdminAuditEvent({
      adminId: admin.id,
      adminEmail: admin.email,
      action: 'EMAIL_AUTOMATION_UPDATED',
      resourceType: 'business_settings',
      resourceId: 'email_automation',
      request,
    });
    return NextResponse.json({ success: true, provider, emailAutomation: cleanAutomation });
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

  const { error } = await upsertSettingDocument({
    settingKey: 'company_profile',
    settingValue: sanitized,
    updatedBy,
    updatedAt,
  });

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  let savedAutomation = null;
  if (body.emailAutomation && typeof body.emailAutomation === 'object') {
    savedAutomation = sanitizeEmailAutomation(body.emailAutomation);
    await upsertSettingDocument({
      settingKey: 'email_automation',
      settingValue: savedAutomation,
      updatedBy,
      updatedAt,
    });
  }

  await logAdminAuditEvent({
    adminId: admin.id,
    adminEmail: admin.email,
    action: 'SETTINGS_UPDATED',
    resourceType: 'business_settings',
    resourceId: 'company_profile',
    request,
  });

  return NextResponse.json({
    success: true,
    provider,
    settings: sanitized,
    ...(savedAutomation ? { emailAutomation: savedAutomation } : {}),
  });
}
