import { NextResponse } from 'next/server';
import {
  requireAdminRole,
  logAdminAuditEvent,
  verifySameOrigin,
} from '@/lib/server/adminAuth';
import { getSupabaseServiceClient } from '@/lib/server/supabase';
import { sendCustomAdminEmail } from '@/lib/server/email';
import { sanitizeString } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request, { params }) {
  const { errorResponse } = await requireAdminRole(['super_admin', 'admin', 'operations'], request);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const { data, error } = await supabase
    .from('communication_logs')
    .select('*')
    .eq('project_id', id)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ success: true, logs: [] });
  }

  return NextResponse.json({ success: true, logs: data || [] });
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

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  // Duplicate send guard
  const { data: existingLog } = await supabase
    .from('communication_logs')
    .select('id, status')
    .eq('idempotency_key', idempotencyKey)
    .maybeSingle();

  if (existingLog) {
    return NextResponse.json(
      { success: false, error: 'Duplicate message send prevented.', code: 'DUPLICATE_SEND' },
      { status: 409 }
    );
  }

  const { data: project, error: projErr } = await supabase
    .from('manufacturing_projects')
    .select('*')
    .eq('id', id)
    .single();

  if (projErr || !project) {
    return NextResponse.json({ success: false, error: 'Manufacturing Passport not found.' }, { status: 404 });
  }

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

    // Record click-to-chat draft/launch in communication_logs (never falsely claim automated API delivery)
    const { data: logRow } = await supabase
      .from('communication_logs')
      .insert({
        project_id: id,
        channel: 'whatsapp',
        recipient: project.phone_number,
        subject: null,
        message_body: messageBody,
        status: 'draft',
        sent_by_admin_id: admin.id,
        sent_by_admin_name: admin.full_name || admin.email,
        idempotency_key: idempotencyKey,
      })
      .select('*')
      .single();

    await supabase
      .from('manufacturing_projects')
      .update({ whatsapp_draft: messageBody, updated_at: new Date().toISOString() })
      .eq('id', id);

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
      waMeUrl,
      log: logRow,
    });
  }

  // Channel: Email
  const finalSubject = subject || `ARMANO Manufacturing Brief ${project.project_reference}`;
  const sendResult = await sendCustomAdminEmail({
    to: project.business_email,
    subject: finalSubject,
    bodyText: messageBody,
    referenceNumber: project.project_reference,
  });

  const logStatus = sendResult.status === 'sent' ? 'sent' : sendResult.status === 'blocked' ? 'blocked' : 'failed';

  const { data: logRow } = await supabase
    .from('communication_logs')
    .insert({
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
    })
    .select('*')
    .single();

  await supabase
    .from('manufacturing_projects')
    .update({ email_draft: messageBody, updated_at: new Date().toISOString() })
    .eq('id', id);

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
    reason: sendResult.reason || null,
    log: logRow,
  });
}
