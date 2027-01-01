import { NextResponse } from 'next/server';
import {
  getAuthenticatedAdmin,
  hasAdminRole,
  logAdminAuditEvent,
  verifySameOrigin,
} from '@/lib/server/adminAuth';
import { getMongoDb } from '@/lib/server/mongodb';
import {
  addPassportNote,
  deletePassport,
  getPassportWithNotes,
  updatePassport,
} from '@/lib/server/repositories';
import {
  isValidIdParam,
  sanitizeString,
  VALID_ENQUIRY_STATUSES,
  VALID_QUOTATION_STATUSES,
  VALID_SAMPLE_STATUSES,
} from '@/lib/server/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(_request, { params }) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  if (!hasAdminRole(admin, ['super_admin', 'admin', 'operations'])) {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  if (!isValidIdParam(id)) {
    return NextResponse.json({ success: false, error: 'Invalid project ID format' }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const data = await getPassportWithNotes(db, id);
  if (!data) {
    return NextResponse.json({ success: false, error: 'Project not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, ...data });
}

export async function PATCH(request, { params }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: 'Invalid origin' }, { status: 403 });
  }

  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  if (!hasAdminRole(admin, ['super_admin', 'admin', 'operations'])) {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  if (!isValidIdParam(id)) {
    return NextResponse.json({ success: false, error: 'Invalid project ID format' }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ success: false, error: 'Invalid payload' }, { status: 400 });
  }

  const updates = {};
  if (body.enquiry_status !== undefined) {
    if (!VALID_ENQUIRY_STATUSES.includes(body.enquiry_status)) {
      return NextResponse.json({ success: false, error: 'Invalid enquiry_status value' }, { status: 400 });
    }
    updates.enquiry_status = body.enquiry_status;
  }
  if (body.sample_approval_status !== undefined) {
    if (!VALID_SAMPLE_STATUSES.includes(body.sample_approval_status)) {
      return NextResponse.json({ success: false, error: 'Invalid sample_approval_status value' }, { status: 400 });
    }
    updates.sample_approval_status = body.sample_approval_status;
  }
  if (body.quotation_status !== undefined) {
    if (!VALID_QUOTATION_STATUSES.includes(body.quotation_status)) {
      return NextResponse.json({ success: false, error: 'Invalid quotation_status value' }, { status: 400 });
    }
    updates.quotation_status = body.quotation_status;
  }
  if (typeof body.assigned_admin_name === 'string') {
    updates.assigned_admin_name = sanitizeString(body.assigned_admin_name, 120);
  }

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const result = await updatePassport(db, id, updates, admin.full_name || admin.email);
  if (!result) {
    return NextResponse.json({ success: false, error: 'Project not found' }, { status: 404 });
  }

  await logAdminAuditEvent({
    adminId: admin.id,
    adminEmail: admin.email,
    action: 'ENQUIRY_UPDATED',
    resourceType: 'manufacturing_projects',
    resourceId: result.project.project_reference,
    details: { changes: result.changes },
    request,
  });

  return NextResponse.json({ success: true, project: result.project });
}

export async function POST(request, { params }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: 'Invalid origin' }, { status: 403 });
  }

  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  if (!hasAdminRole(admin, ['super_admin', 'admin', 'operations'])) {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  if (!isValidIdParam(id)) {
    return NextResponse.json({ success: false, error: 'Invalid project ID format' }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const noteText = sanitizeString(body?.note_text || '', 2000);
  if (!noteText) {
    return NextResponse.json({ success: false, error: 'Note text is required.' }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const saved = await addPassportNote(db, id, {
    adminId: admin.id,
    adminName: admin.full_name || admin.email,
    noteText,
  });
  if (!saved) {
    return NextResponse.json({ success: false, error: 'Project not found' }, { status: 404 });
  }

  await logAdminAuditEvent({
    adminId: admin.id,
    adminEmail: admin.email,
    action: 'NOTE_ADDED',
    resourceType: 'manufacturing_projects',
    resourceId: saved.project.project_reference,
    request,
  });

  return NextResponse.json({ success: true, note: saved.note });
}

export async function DELETE(request, { params }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: 'Invalid origin' }, { status: 403 });
  }

  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  if (!hasAdminRole(admin, ['super_admin', 'admin'])) {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  if (!isValidIdParam(id)) {
    return NextResponse.json({ success: false, error: 'Invalid project ID format' }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const deleted = await deletePassport(db, id);
  if (!deleted) {
    return NextResponse.json({ success: false, error: 'Project not found' }, { status: 404 });
  }

  await logAdminAuditEvent({
    adminId: admin.id,
    adminEmail: admin.email,
    action: 'ENQUIRY_DELETED',
    resourceType: 'manufacturing_projects',
    resourceId: deleted.project_reference,
    request,
  });

  return NextResponse.json({ success: true, deletedId: id });
}
