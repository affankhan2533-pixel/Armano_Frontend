import { NextResponse } from 'next/server';
import {
  getAuthenticatedAdmin,
  logAdminAuditEvent,
  verifySameOrigin,
} from '@/lib/server/adminAuth';
import { getSupabaseServiceClient } from '@/lib/server/supabase';
import { sanitizeString } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const VALID_ENQUIRY_STATUSES = [
  'new',
  'reviewing',
  'contacted',
  'qualified',
  'quotation_sent',
  'negotiation',
  'converted',
  'closed',
  'spam',
];

const VALID_SAMPLE_STATUSES = ['pending', 'in_sampling', 'sent', 'approved', 'revision_requested'];
const VALID_QUOTATION_STATUSES = ['pending', 'drafting', 'sent', 'negotiation', 'approved', 'declined'];

export async function GET(_request, { params }) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const [{ data: project, error: projErr }, { data: notes }] = await Promise.all([
    supabase.from('manufacturing_projects').select('*').eq('id', id).single(),
    supabase.from('internal_notes').select('*').eq('project_id', id).order('created_at', { ascending: false }),
  ]);

  if (projErr || !project) {
    return NextResponse.json({ success: false, error: 'Project not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, project, notes: notes || [] });
}

export async function PATCH(request, { params }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: 'Invalid origin' }, { status: 403 });
  }

  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ success: false, error: 'Invalid payload' }, { status: 400 });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const { data: existing, error: fetchErr } = await supabase
    .from('manufacturing_projects')
    .select('*')
    .eq('id', id)
    .single();

  if (fetchErr || !existing) {
    return NextResponse.json({ success: false, error: 'Project not found' }, { status: 404 });
  }

  const updates = { updated_at: new Date().toISOString() };
  const changes = [];

  if (body.enquiry_status && VALID_ENQUIRY_STATUSES.includes(body.enquiry_status)) {
    if (body.enquiry_status !== existing.enquiry_status) {
      updates.enquiry_status = body.enquiry_status;
      changes.push(`Enquiry status: ${existing.enquiry_status} → ${body.enquiry_status}`);
    }
  }

  if (body.sample_approval_status && VALID_SAMPLE_STATUSES.includes(body.sample_approval_status)) {
    if (body.sample_approval_status !== existing.sample_approval_status) {
      updates.sample_approval_status = body.sample_approval_status;
      changes.push(`Sample status: ${existing.sample_approval_status} → ${body.sample_approval_status}`);
    }
  }

  if (body.quotation_status && VALID_QUOTATION_STATUSES.includes(body.quotation_status)) {
    if (body.quotation_status !== existing.quotation_status) {
      updates.quotation_status = body.quotation_status;
      changes.push(`Quotation status: ${existing.quotation_status} → ${body.quotation_status}`);
    }
  }

  if (typeof body.assigned_admin_name === 'string') {
    const assignee = sanitizeString(body.assigned_admin_name, 120);
    if (assignee !== (existing.assigned_admin_name || '')) {
      updates.assigned_admin_name = assignee || null;
      changes.push(`Assigned to: ${assignee || 'Unassigned'}`);
    }
  }

  if (changes.length > 0) {
    const history = Array.isArray(existing.revision_history) ? existing.revision_history : [];
    updates.revision_history = [
      {
        timestamp: new Date().toISOString(),
        event: changes.join(' | '),
        actor: admin.full_name || admin.email,
      },
      ...history,
    ].slice(0, 50);
  }

  const { data: updated, error: updateErr } = await supabase
    .from('manufacturing_projects')
    .update(updates)
    .eq('id', id)
    .select('*')
    .single();

  if (updateErr) {
    return NextResponse.json({ success: false, error: 'Failed to update project.' }, { status: 500 });
  }

  await logAdminAuditEvent({
    adminId: admin.id,
    adminEmail: admin.email,
    action: 'ENQUIRY_UPDATED',
    resourceType: 'manufacturing_projects',
    resourceId: existing.project_reference,
    details: { changes },
    request,
  });

  return NextResponse.json({ success: true, project: updated });
}

export async function POST(request, { params }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: 'Invalid origin' }, { status: 403 });
  }

  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const noteText = sanitizeString(body?.note_text || '', 2000);

  if (!noteText) {
    return NextResponse.json({ success: false, error: 'Note text is required.' }, { status: 400 });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const { data: note, error } = await supabase
    .from('internal_notes')
    .insert({
      project_id: id,
      admin_id: admin.id,
      admin_name: admin.full_name || admin.email,
      note_text: noteText,
    })
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ success: false, error: 'Failed to save internal note.' }, { status: 500 });
  }

  await logAdminAuditEvent({
    adminId: admin.id,
    adminEmail: admin.email,
    action: 'NOTE_ADDED',
    resourceType: 'manufacturing_projects',
    resourceId: id,
    request,
  });

  return NextResponse.json({ success: true, note });
}
