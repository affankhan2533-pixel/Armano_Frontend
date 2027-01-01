import crypto from 'crypto';
import { NextResponse } from 'next/server';
import {
  requireAdminRole,
  logAdminAuditEvent,
  verifySameOrigin,
} from '@/lib/server/adminAuth';
import {
  getAdminDataProviderName,
  getEnquiryById,
  listCommunicationLogs,
  findCommunicationLogByKey,
  insertCommunicationLog,
  updateEnquiryDrafts,
} from '@/lib/server/adminRepository';
import { sendCustomAdminEmail } from '@/lib/server/email';
import { isValidIdParam } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function getEmailConfiguredStatus() {
  return Boolean(
    process.env.RESEND_API_KEY &&
      process.env.RESEND_API_KEY.trim() &&
      process.env.RFQ_FROM_EMAIL &&
      process.env.RFQ_FROM_EMAIL.trim() &&
      process.env.ENABLE_PRODUCTION_EMAIL === 'true'
  );
}

export async function GET(request, { params }) {
  const { errorResponse } = await requireAdminRole(['super_admin', 'admin', 'operations'], request);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  if (!isValidIdParam(id)) {
    return NextResponse.json({ success: false, error: 'Invalid project ID format.' }, { status: 400 });
  }

  const { provider, logs } = await listCommunicationLogs(id);
  if (provider === 'none') {
    return NextResponse.json({ success: false, error: 'Database not configured.' }, { status: 503 });
  }

  return NextResponse.json({
    success: true,
    logs: logs || [],
    provider,
    emailConfigured: getEmailConfiguredStatus(),
  });
}

export async function POST(request, { params }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: 'Invalid origin' }, { status: 403 });
  }

  const { admin, errorResponse } = await requireAdminRole(['super_admin', 'admin', 'operations'], request);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  if (!isValidIdParam(id)) {
    return NextResponse.json({ success: false, error: 'Invalid project ID format.' }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ success: false, error: 'Invalid payload.' }, { status: 400 });
  }

  const channel = body.channel === 'whatsapp' ? 'whatsapp' : body.channel === 'email' ? 'email' : null;
  if (!channel) {
    return NextResponse.json({ success: false, error: 'Invalid communication channel.' }, { status: 400 });
  }

  const subject = String(body.subject || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 220);
  const messageBody = String(body.messageBody || '').slice(0, 6000).trim();
  const clientIdemKey = String(body.idempotencyKey || '').slice(0, 100);

  if (!messageBody) {
    return NextResponse.json({ success: false, error: 'Message body cannot be empty.' }, { status: 400 });
  }

  const provider = getAdminDataProviderName();
  if (provider === 'none') {
    return NextResponse.json({ success: false, error: 'Database not configured.' }, { status: 503 });
  }

  const { enquiry: project } = await getEnquiryById(id);
  if (!project) {
    return NextResponse.json({ success: false, error: 'Enquiry project not found.' }, { status: 404 });
  }

  const senderName = admin.full_name || admin.email;
  const idempotencyKey = clientIdemKey || `${channel}:${id}:${crypto.randomUUID()}`;

  if (channel === 'whatsapp') {
    if (!project.whatsapp_consent) {
      return NextResponse.json(
        {
          success: false,
          error: 'WhatsApp outreach is blocked because the buyer did not opt into WhatsApp consent.',
        },
        { status: 403 }
      );
    }

    const digits = String(project.phone_number || '').replace(/\D/g, '');
    if (digits.length < 7) {
      return NextResponse.json({ success: false, error: 'No valid phone number on file.' }, { status: 400 });
    }

    const waUrl = `https://wa.me/${digits}?text=${encodeURIComponent(messageBody)}`;

    const savedLog = await insertCommunicationLog({
      project_id: id,
      channel: 'whatsapp',
      recipient: project.phone_number,
      subject: null,
      message_body: messageBody,
      status: 'sent',
      sent_by_admin_id: admin.isDemo ? null : admin.id,
      sent_by_admin_name: senderName,
      idempotency_key: idempotencyKey,
    });

    await updateEnquiryDrafts(id, { whatsapp_draft: messageBody }).catch(() => {});

    await logAdminAuditEvent({
      adminId: admin.id,
      adminEmail: admin.email,
      action: 'WHATSAPP_DRAFT_OPENED',
      resourceType: 'manufacturing_projects',
      resourceId: project.project_reference,
      request,
    });

    return NextResponse.json({
      success: true,
      channel: 'whatsapp',
      waUrl,
      log: savedLog,
    });
  }

  // Channel: email
  if (!project.business_email) {
    return NextResponse.json({ success: false, error: 'No buyer email address on file.' }, { status: 400 });
  }

  if (clientIdemKey) {
    const existingLog = await findCommunicationLogByKey(clientIdemKey);
    if (existingLog) {
      return NextResponse.json({
        success: true,
        duplicate: true,
        message: 'Email dispatch already recorded for this idempotency key.',
        log: existingLog,
      });
    }
  }

  const emailSubject = subject || `ARMANO Manufacturing Follow-Up — ${project.project_reference}`;
  const result = await sendCustomAdminEmail({
    to: project.business_email,
    subject: emailSubject,
    bodyText: messageBody,
    referenceNumber: project.project_reference,
  });

  const savedLog = await insertCommunicationLog({
    project_id: id,
    channel: 'email',
    recipient: project.business_email,
    subject: emailSubject,
    message_body: messageBody,
    status: result.status,
    provider_message_id: result.messageId || null,
    sent_by_admin_id: admin.isDemo ? null : admin.id,
    sent_by_admin_name: senderName,
    idempotency_key: idempotencyKey,
  });

  await updateEnquiryDrafts(id, { email_draft: messageBody }).catch(() => {});

  await logAdminAuditEvent({
    adminId: admin.id,
    adminEmail: admin.email,
    action: result.status === 'sent' ? 'ADMIN_EMAIL_SENT' : 'ADMIN_EMAIL_BLOCKED_OR_FAILED',
    resourceType: 'manufacturing_projects',
    resourceId: project.project_reference,
    details: { status: result.status, reason: result.reason || null },
    request,
  });

  return NextResponse.json({
    success: true,
    channel: 'email',
    emailStatus: result.status,
    reason: result.reason || null,
    log: savedLog,
  });
}
