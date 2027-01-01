import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import {
  requireAdminRole,
  logAdminAuditEvent,
  verifySameOrigin,
} from '@/lib/server/adminAuth';
import { getMongoDb } from '@/lib/server/mongodb';
import {
  getSettingDocument,
  upsertSettingDocument,
} from '@/lib/server/adminRepository';
import {
  DEFAULT_BUSINESS_SETTINGS,
  DEFAULT_RFQ_DROPDOWN_OPTIONS,
  getBusinessSettings,
  upsertBusinessSettings,
} from '@/lib/server/repositories';
import {
  DEFAULT_EMAIL_AUTOMATION,
  sanitizeEmailAutomation,
} from '@/lib/server/emailAutomation';
import { isValidEmail, sanitizeString } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function sanitizeOptionList(rawList, fallbackList, maxItems = 30, maxLen = 120) {
  if (!Array.isArray(rawList)) return fallbackList;
  const cleaned = rawList
    .map((item) => sanitizeString(String(item || ''), maxLen))
    .filter(Boolean);
  const unique = [...new Set(cleaned)].slice(0, maxItems);
  return unique.length > 0 ? unique : fallbackList;
}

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
  const db = await getMongoDb();

  if (!db) {
    return NextResponse.json({
      success: true,
      provider: 'none',
      settings: {
        ...DEFAULT_BUSINESS_SETTINGS,
        rfq_dropdown_options: { ...DEFAULT_RFQ_DROPDOWN_OPTIONS },
      },
      emailAutomation: DEFAULT_EMAIL_AUTOMATION,
      emailConfigStatus,
    });
  }

  const [settings, autoDoc] = await Promise.all([
    getBusinessSettings(db),
    getSettingDocument('email_automation'),
  ]);

  const emailAutomation = autoDoc.value
    ? sanitizeEmailAutomation(autoDoc.value)
    : DEFAULT_EMAIL_AUTOMATION;

  return NextResponse.json({
    success: true,
    provider: 'mongodb',
    settings,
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

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const updatedBy = admin.full_name || admin.email;
  const updatedAt = new Date().toISOString();

  // Save emailAutomation only when business_name is omitted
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
    return NextResponse.json({ success: true, provider: 'mongodb', emailAutomation: cleanAutomation });
  }

  const contactEmail = sanitizeString(
    body.contact_email || DEFAULT_BUSINESS_SETTINGS.contact_email,
    150
  ).toLowerCase();
  if (!isValidEmail(contactEmail)) {
    return NextResponse.json({ success: false, error: 'Invalid contact_email address.' }, { status: 400 });
  }

  const rawOptions =
    body.rfq_dropdown_options && typeof body.rfq_dropdown_options === 'object'
      ? body.rfq_dropdown_options
      : {};

  const rfq_dropdown_options = {
    divisions: sanitizeOptionList(rawOptions.divisions, DEFAULT_RFQ_DROPDOWN_OPTIONS.divisions),
    materials: sanitizeOptionList(rawOptions.materials, DEFAULT_RFQ_DROPDOWN_OPTIONS.materials),
    branding: sanitizeOptionList(rawOptions.branding, DEFAULT_RFQ_DROPDOWN_OPTIONS.branding),
    hardware: sanitizeOptionList(rawOptions.hardware, DEFAULT_RFQ_DROPDOWN_OPTIONS.hardware),
    quantities: sanitizeOptionList(rawOptions.quantities, DEFAULT_RFQ_DROPDOWN_OPTIONS.quantities, 15, 40),
  };

  const sanitized = {
    business_name: sanitizeString(body.business_name || DEFAULT_BUSINESS_SETTINGS.business_name, 150),
    legal_entity_name: sanitizeString(
      body.legal_entity_name || DEFAULT_BUSINESS_SETTINGS.legal_entity_name,
      200
    ),
    contact_phone: sanitizeString(body.contact_phone || DEFAULT_BUSINESS_SETTINGS.contact_phone, 40),
    contact_email: contactEmail,
    address: sanitizeString(body.address || DEFAULT_BUSINESS_SETTINGS.address, 300),
    operating_hours: sanitizeString(
      body.operating_hours || DEFAULT_BUSINESS_SETTINGS.operating_hours,
      150
    ),
    gstin: sanitizeString(body.gstin || DEFAULT_BUSINESS_SETTINGS.gstin, 60),
    policy_status: sanitizeString(body.policy_status || DEFAULT_BUSINESS_SETTINGS.policy_status, 120),
    notifications_enabled: Boolean(body.notifications_enabled),
    rfq_dropdown_options,
  };

  try {
    const settings = await upsertBusinessSettings(db, sanitized, updatedBy);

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

    try {
      revalidatePath('/contact');
      revalidatePath('/custom-design');
    } catch {
      // ignore outside Next request context
    }

    return NextResponse.json({
      success: true,
      provider: 'mongodb',
      settings,
      ...(savedAutomation ? { emailAutomation: savedAutomation } : {}),
    });
  } catch (err) {
    console.error('[ADMIN_SETTINGS_PUT]', err.message);
    return NextResponse.json({ success: false, error: 'Failed to save settings.' }, { status: 500 });
  }
}
