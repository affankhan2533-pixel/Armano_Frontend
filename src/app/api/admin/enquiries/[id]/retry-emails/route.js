import { NextResponse } from 'next/server';
import {
  requireAdminRole,
  logAdminAuditEvent,
  verifySameOrigin,
} from '@/lib/server/adminAuth';
import { getMongoDb } from '@/lib/server/mongodb';
import { getEnquiryById } from '@/lib/server/adminRepository';
import { getBusinessSettings, insertCommunicationLogsIfAbsent, updateRfqEmailStatus } from '@/lib/server/repositories';
import { sendRfqNotificationEmail, sendBuyerAcknowledgementEmail } from '@/lib/server/email';
import { loadEmailAutomationSettings, renderEmailTemplate } from '@/lib/server/emailAutomation';
import { isValidIdParam } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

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

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured.' }, { status: 503 });
  }

  const { enquiry: project } = await getEnquiryById(id);
  if (!project) {
    return NextResponse.json({ success: false, error: 'Project not found.' }, { status: 404 });
  }

  const rfqRow = project.enquiry_id
    ? await db.collection('rfq_enquiries').findOne({ id: project.enquiry_id })
    : null;

  const referenceNumber =
    rfqRow?.reference_number || project.project_reference.replace('AR-PRJ-', 'RFQ-');

  const rfqData = {
    company_name: project.company_name,
    contact_person: project.contact_person,
    business_email: project.business_email,
    phone_number: project.phone_number,
    product_sku: project.product_sku,
    product_name: project.product_name,
    product_category: rfqRow?.product_category || project.division,
    provisional_quantity: rfqRow?.provisional_quantity || project.estimated_quantity || 'custom',
    custom_quantity: rfqRow?.custom_quantity || project.estimated_quantity || null,
    customisation_requirements: project.technical_requirements || null,
    privacy_policy_version: rfqRow?.privacy_policy_version || 'v1.0',
    privacy_consent_at: rfqRow?.privacy_consent_at || project.created_at,
    marketing_consent: Boolean(rfqRow?.marketing_consent),
  };

  const [emailAutomation, settings] = await Promise.all([
    loadEmailAutomationSettings(db),
    getBusinessSettings(db).catch(() => null),
  ]);

  const vars = {
    contact_name: rfqData.contact_person,
    company_name: rfqData.company_name,
    reference: referenceNumber,
    sku: rfqData.product_sku,
    product_name: rfqData.product_name,
  };

  const retryTag = Date.now();
  const [adminRes, buyerRes] = await Promise.all([
    emailAutomation.admin_alert.enabled
      ? sendRfqNotificationEmail(rfqData, referenceNumber, {
          settings,
          customSubject: renderEmailTemplate(emailAutomation.admin_alert.subject, vars),
          idempotencyKey: `retry-admin:${referenceNumber}:${retryTag}`,
          forceRetry: true,
        })
      : Promise.resolve({ status: 'disabled', reason: 'Admin notification email disabled in settings.' }),
    emailAutomation.confirmation.enabled
      ? sendBuyerAcknowledgementEmail(rfqData, referenceNumber, project.project_reference, {
          customSubject: renderEmailTemplate(emailAutomation.confirmation.subject, vars),
          customBody: renderEmailTemplate(emailAutomation.confirmation.body, vars),
          idempotencyKey: `retry-buyer:${referenceNumber}:${retryTag}`,
          forceRetry: true,
        })
      : Promise.resolve({ status: 'disabled', reason: 'Buyer confirmation email disabled in settings.' }),
  ]);

  const mapStatus = (st) => (st === 'sent' ? 'sent' : st === 'disabled' ? 'blocked' : 'failed');
  const actorName = `${admin.full_name || admin.email} (Retry)`;

  await insertCommunicationLogsIfAbsent(db, [
    {
      project_id: project.id,
      channel: 'email',
      recipient: settings?.contact_email || process.env.RFQ_RECIPIENT_EMAIL || 'unconfigured-admin-inbox',
      subject: renderEmailTemplate(emailAutomation.admin_alert.subject, vars),
      message_body: adminRes.reason || 'Admin alert retried.',
      status: mapStatus(adminRes.status),
      provider_message_id: adminRes.messageId || null,
      sent_by_admin_id: admin.id,
      sent_by_admin_name: actorName,
      idempotency_key: `retry-admin:${referenceNumber}:${retryTag}`,
    },
    {
      project_id: project.id,
      channel: 'email',
      recipient: rfqData.business_email,
      subject: renderEmailTemplate(emailAutomation.confirmation.subject, vars),
      message_body: buyerRes.reason || 'Buyer confirmation retried.',
      status: mapStatus(buyerRes.status),
      provider_message_id: buyerRes.messageId || null,
      sent_by_admin_id: admin.id,
      sent_by_admin_name: actorName,
      idempotency_key: `retry-buyer:${referenceNumber}:${retryTag}`,
    },
  ]).catch(() => {});

  if (rfqRow?.reference_number) {
    await updateRfqEmailStatus(db, rfqRow.reference_number, adminRes.status).catch(() => {});
  }

  await logAdminAuditEvent({
    adminId: admin.id,
    adminEmail: admin.email,
    action: 'EMAIL_RETRY_TRIGGERED',
    resourceType: 'manufacturing_projects',
    resourceId: project.project_reference,
    details: { admin: adminRes.status, buyer: buyerRes.status },
    request,
  });

  return NextResponse.json({
    success: true,
    results: {
      admin: adminRes.status,
      buyer: buyerRes.status,
    },
  });
}
