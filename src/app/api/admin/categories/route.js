import { NextResponse } from 'next/server';
import {
  getAuthenticatedAdmin,
  hasAdminRole,
  logAdminAuditEvent,
  verifySameOrigin,
} from '@/lib/server/adminAuth';
import { getMongoDb } from '@/lib/server/mongodb';
import { createCategory, listCategories } from '@/lib/server/repositories';
import { sanitizeString } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  if (!hasAdminRole(admin, ['super_admin', 'admin', 'operations'])) {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const categories = await listCategories(db);
  return NextResponse.json({ success: true, categories });
}

export async function POST(request) {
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

  const body = await request.json().catch(() => null);
  const name = sanitizeString(body?.name || '', 150);
  const slug = sanitizeString(
    body?.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    100
  );
  if (!name || !slug) {
    return NextResponse.json({ success: false, error: 'Category name and slug are required.' }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  try {
    const category = await createCategory(db, {
      name,
      slug,
      description: sanitizeString(body?.description || '', 1000),
      display_order: Number(body?.display_order) || 10,
      is_published: body?.is_published !== false,
    });
    await logAdminAuditEvent({
      adminId: admin.id,
      adminEmail: admin.email,
      action: 'CATEGORY_CREATED',
      resourceType: 'categories',
      resourceId: category.slug,
      request,
    });
    return NextResponse.json({ success: true, category });
  } catch (err) {
    if (err?.code === 'CONFLICT' || err?.code === 11000) {
      return NextResponse.json({ success: false, error: 'Category slug already exists.' }, { status: 409 });
    }
    return NextResponse.json({ success: false, error: 'Failed to create category.' }, { status: 500 });
  }
}
