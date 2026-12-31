import { NextResponse } from 'next/server';
import {
  requireAdminRole,
  logAdminAuditEvent,
  verifySameOrigin,
} from '@/lib/server/adminAuth';
import { getSupabaseServiceClient } from '@/lib/server/supabase';
import {
  getAdminDataProviderName,
  getEnquiryById,
  listCommunicationLogs,
  findCommunicationLogByKey,
  insertCommunicationLog,
} from '@/lib/server/adminRepository';
import { sendCustomAdminEmail } from '@/lib/server/email';
import { sanitizeString } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function isEmailConfigured() {
  return Boolean(
    process.env.RESEND_API_KEY &&
      process.env.RFQ_FROM_EMAIL &&
      process.env.RFQ_FROM_EMAIL.trim() !== '' &&
      process.env.ENABLE_PRODUCTION_EMAIL === 'true'
  );
}

export async function GET(request, { params }) {
  const { errorResponse } = await requireAdminRole(['super_admin', 'admin', 'operations'], request);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  const emailConfigured = isEmailConfigured();
  const { provider, logs } = await listCommunicationLogs(id);

  if (provider === 'none' || logs === null) {
    return NextResponse.json(
      { success: false, error: 'Database not configured', emailConfigured, provider: 'none' },
      { status: 503 }
    );
  }

  return NextResponse.json({ success: true, logs, emailConfigured, provider });
}

export async function POST(request, { params }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: 'Invalid origin' }, { status: 403 });
  }

  const { admin, errorResponse } = await requireAdminRole(['super_admin', 'admin', 'operations'], request);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const channel = body?.channel;
  const subject = sanitizeString(body?.subject || '', 255);
  const messageBody = sanitizeString(body?.message_body || '', 5000);
  const idempotencyKey = sanitizeString(body?.idempotency_key || '', 120);

  if (!['email', 'whatsapp'].includes(channel) || !messageBody || !idempotencyKey) {
    return NextResponse.json(
      { success: false, error: 'Channel, message body, and idempotency key are required.' },
      { status: 400 }
    );
  }

  const provider = getAdminDataProviderName();
  if (provider === 'none') {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  // Duplicate send guard
  const existingLog = await findCommunicationLogByKey(idempotencyKey);
  if (existingLog) {
    return NextResponse.json(
      { success: false, error: 'Duplicate message send prevented.', code: 'DUPLICATE_SEND' },
      { status: 409 }
    );
  }

  const { enquiry: project } = await getEnquiryById(id);
  if (!project) {
    return NextResponse.json({ success: false, error: 'Manufacturing Passport not found.' }, { status: 404 });
  }

  const supabase = provider === 'supabase' ? getSupabaseServiceClient() : null;

  if (channel === 'whatsapp') {
    if (!project.whatsapp_consent) {
      return NextResponse.json(
        {
          success: false,
          error: 'Customer did not opt in to WhatsApp follow-up.',
          code: 'WHATSAPP_CONSENT_REQUIRED',
        },
        { status: 403 }
      );
    }

    const cleanPhone = String(project.phone_number || '').replace(/\D/g, '');
    const waMeUrl = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(messageBody)}`
      : null;

    const logRow = await insertCommunicationLog({
      project_id: id,
      channel: 'whatsapp',
      recipient: project.phone_number,
      subject: null,
      message_body: messageBody,
      status: 'draft',
      sent_by_admin_id: admin.id,
      sent_by_admin_name: admin.full_name || admin.email,
      idempotency_key: idempotencyKey,
    });

    if (supabase) {
      await supabase
        .from('manufacturing_projects')
        .update({ whatsapp_draft: messageBody, updated_at: new Date().toISOString() })
        .eq('id', id);
    }

    await logAdminAuditEvent({
      adminId: admin.id,
      adminEmail: admin.email,
      action: 'SMART_LEAD_WHATSAPP_DRAFT',
      resourceType: 'communication_logs',
      resourceId: project.project_reference,
      request,
    });

    return NextResponse.json({
      success: true,
      mode: 'click_to_chat',
      provider,
      waMeUrl,
      log: logRow,
    });
  }

  // Channel: Email (strictly disabled until configured)
  const finalSubject = subject || `ARMANO Manufacturing Brief ${project.project_reference}`;
  if (!isEmailConfigured()) {
    return NextResponse.json(
      {
        success: false,
        status: 'blocked',
        code: 'EMAIL_NOT_CONFIGURED',
        emailConfigured: false,
        reason: 'Email not configured. Set RESEND_API_KEY, RFQ_FROM_EMAIL, and ENABLE_PRODUCTION_EMAIL=true on the server.',
      },
      { status: 503 }
    );
  }

  const sendResult = await sendCustomAdminEmail({
    to: project.business_email,
    subject: finalSubject,
    bodyText: messageBody,
    referenceNumber: project.project_reference,
  });

  const logStatus = sendResult.status === 'sent' ? 'sent' : sendResult.status === 'blocked' ? 'blocked' : 'failed';

  const logRow = await insertCommunicationLog({
    project_id: id,
    channel: 'email',
    recipient: project.business_email,
    subject: finalSubject,
    message_body: messageBody,
    status: logStatus,
    provider_message_id: sendResult.messageId || null,
    sent_by_admin_id: admin.id,
    sent_by_admin_name: admin.full_name || admin.email,
    idempotency_key: idempotencyKey,
  });

  if (supabase) {
    await supabase
      .from('manufacturing_projects')
      .update({ email_draft: messageBody, updated_at: new Date().toISOString() })
      .eq('id', id);
  }

  await logAdminAuditEvent({
    adminId: admin.id,
    adminEmail: admin.email,
    action: `SMART_LEAD_EMAIL_${logStatus.toUpperCase()}`,
    resourceType: 'communication_logs',
    resourceId: project.project_reference,
    request,
  });

  return NextResponse.json({
    success: logStatus === 'sent',
    status: logStatus,
    provider,
    reason: sendResult.reason || null,
    log: logRow,
  });
}
