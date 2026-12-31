import { NextResponse } from 'next/server';
import {
  requireAdminRole,
  logAdminAuditEvent,
  verifySameOrigin,
} from '@/lib/server/adminAuth';
import { getSupabaseServiceClient } from '@/lib/server/supabase';
import {
  sendRfqNotificationEmail,
  sendBuyerAcknowledgementEmail,
} from '@/lib/server/email';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Authenticated Admin Retry Endpoint for Failed / Blocked Automatic RFQ Emails
 * - Refuses to resend emails already logged with status='sent' (prevents duplicates)
 * - Returns clear 503 if Resend credentials are not configured
 * - Never triggers marketing emails or WhatsApp automation
 */
export async function POST(request, { params }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: 'Invalid origin' }, { status: 403 });
  }

  const { admin, errorResponse } = await requireAdminRole(['super_admin', 'admin', 'operations'], request);
  if (errorResponse) return errorResponse;

  const isConfigured = Boolean(
    process.env.RESEND_API_KEY &&
      process.env.RFQ_FROM_EMAIL &&
      process.env.RFQ_FROM_EMAIL.trim() !== '' &&
      process.env.ENABLE_PRODUCTION_EMAIL === 'true'
  );

  if (!isConfigured) {
    return NextResponse.json(
      {
        success: false,
        code: 'EMAIL_NOT_CONFIGURED',
        error: 'Email not configured. Set RESEND_API_KEY, RFQ_FROM_EMAIL, and ENABLE_PRODUCTION_EMAIL=true on the server.',
      },
      { status: 503 }
    );
  }

  const { id } = await params;
  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const { data: project, error: projErr } = await supabase
    .from('manufacturing_projects')
    .select('*')
    .eq('id', id)
    .single();

  if (projErr || !project) {
    return NextResponse.json({ success: false, error: 'Manufacturing Passport not found.' }, { status: 404 });
  }

  const referenceNumber = project.project_reference.replace('AR-PRJ-', 'RFQ-');
  const adminKey = `auto-admin:${referenceNumber}`;
  const buyerKey = `auto-buyer:${referenceNumber}`;

  const { data: existingLogs } = await supabase
    .from('communication_logs')
    .select('id, idempotency_key, status')
    .eq('project_id', id)
    .in('idempotency_key', [adminKey, buyerKey]);

  const byKey = new Map((existingLogs || []).map((row) => [row.idempotency_key, row]));

  const rfqData = {
    company_name: project.company_name,
    contact_person: project.contact_person,
    business_email: project.business_email,
    phone_number: project.phone_number,
    product_sku: project.product_sku,
    product_name: project.product_name,
    product_category: project.division,
    provisional_quantity: project.estimated_quantity || 'custom',
    custom_quantity: project.estimated_quantity || null,
    customisation_requirements: project.technical_requirements || null,
    privacy_policy_version: 'v1.0',
    privacy_consent_at: project.created_at,
    marketing_consent: false,
  };

  const results = {};

  if (byKey.get(adminKey)?.status !== 'sent') {
    const resAdmin = await sendRfqNotificationEmail(rfqData, referenceNumber, {
      idempotencyKey: `${adminKey}:retry:${Date.now()}`,
      forceRetry: true,
    });
    results.admin = resAdmin.status;
    await supabase.from('communication_logs').upsert(
      {
        project_id: id,
        channel: 'email',
        recipient: process.env.RFQ_RECIPIENT_EMAIL || 'unconfigured-admin-inbox',
        subject: `[New RFQ Draft] ${referenceNumber} — ${rfqData.product_sku}`,
        message_body: resAdmin.reason || 'Admin notification retried successfully.',
        status: resAdmin.status === 'sent' ? 'sent' : resAdmin.status === 'disabled' ? 'blocked' : 'failed',
        provider_message_id: resAdmin.messageId || null,
        sent_by_admin_id: admin.id,
        sent_by_admin_name: admin.full_name || admin.email,
        idempotency_key: adminKey,
      },
      { onConflict: 'idempotency_key' }
    );
  } else {
    results.admin = 'already_sent';
  }

  if (byKey.get(buyerKey)?.status !== 'sent') {
    const resBuyer = await sendBuyerAcknowledgementEmail(rfqData, referenceNumber, project.project_reference, {
      idempotencyKey: `${buyerKey}:retry:${Date.now()}`,
      forceRetry: true,
    });
    results.buyer = resBuyer.status;
    await supabase.from('communication_logs').upsert(
      {
        project_id: id,
        channel: 'email',
        recipient: rfqData.business_email,
        subject: `ARMANO Quotation Brief Received (${project.project_reference})`,
        message_body: resBuyer.reason || 'Buyer confirmation retried successfully.',
        status: resBuyer.status === 'sent' ? 'sent' : resBuyer.status === 'disabled' ? 'blocked' : 'failed',
        provider_message_id: resBuyer.messageId || null,
        sent_by_admin_id: admin.id,
        sent_by_admin_name: admin.full_name || admin.email,
        idempotency_key: buyerKey,
      },
      { onConflict: 'idempotency_key' }
    );
  } else {
    results.buyer = 'already_sent';
  }

  await logAdminAuditEvent({
    adminId: admin.id,
    adminEmail: admin.email,
    action: 'AUTO_EMAIL_RETRY',
    resourceType: 'communication_logs',
    resourceId: project.project_reference,
    details: results,
    request,
  });

  return NextResponse.json({ success: true, results });
}
