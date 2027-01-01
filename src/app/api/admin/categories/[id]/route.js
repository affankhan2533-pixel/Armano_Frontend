import { NextResponse } from 'next/server';
import {
  getAuthenticatedAdmin,
  hasAdminRole,
  verifySameOrigin,
} from '@/lib/server/adminAuth';
import { getMongoDb } from '@/lib/server/mongodb';
import { deleteCategory, updateCategory } from '@/lib/server/repositories';
import { isValidIdParam, sanitizeString } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function PATCH(request, { params }) {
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
    return NextResponse.json({ success: false, error: 'Invalid category ID format' }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ success: false, error: 'Invalid payload' }, { status: 400 });
  }

  const updates = {};
  if (typeof body.name === 'string') updates.name = sanitizeString(body.name, 150);
  if (typeof body.description === 'string') updates.description = sanitizeString(body.description, 1000);
  if (typeof body.display_order === 'number') updates.display_order = body.display_order;
  if (typeof body.is_published === 'boolean') updates.is_published = body.is_published;

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const updated = await updateCategory(db, id, updates);
  if (!updated) {
    return NextResponse.json({ success: false, error: 'Category not found' }, { status: 404 });
  }
  return NextResponse.json({ success: true, category: updated });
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
    return NextResponse.json({ success: false, error: 'Invalid category ID format' }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const deleted = await deleteCategory(db, id);
  if (!deleted) {
    return NextResponse.json({ success: false, error: 'Category not found' }, { status: 404 });
  }
  return NextResponse.json({ success: true, deletedId: id });
}
