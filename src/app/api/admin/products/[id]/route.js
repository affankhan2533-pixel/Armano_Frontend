import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import {
  requireAdminRole,
  logAdminAuditEvent,
  verifySameOrigin,
} from '@/lib/server/adminAuth';
import { getMongoDb } from '@/lib/server/mongodb';
import { deleteProduct, getProductById, updateProduct } from '@/lib/server/repositories';
import { isSafeImagePath, isValidIdParam, sanitizeString } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function revalidateCataloguePaths(slug = null) {
  try {
    revalidatePath('/products');
    revalidatePath('/cosmetic-pouches');
    revalidatePath('/contact');
    if (slug) revalidatePath(`/products/${slug}`);
  } catch {
    // ignore outside Next request context
  }
}

export async function GET(request, { params }) {
  const { errorResponse } = await requireAdminRole(['super_admin', 'admin', 'operations'], request);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  if (!isValidIdParam(id)) {
    return NextResponse.json({ success: false, error: 'Invalid product ID format' }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const product = await getProductById(db, id);
  if (!product) {
    return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, product });
}

export async function PATCH(request, { params }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: 'Invalid origin' }, { status: 403 });
  }

  const { admin, errorResponse } = await requireAdminRole(['super_admin', 'admin'], request);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  if (!isValidIdParam(id)) {
    return NextResponse.json({ success: false, error: 'Invalid product ID format' }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ success: false, error: 'Invalid payload' }, { status: 400 });
  }

  const updates = {};
  const textFields = [
    ['title', 180],
    ['category_slug', 100],
    ['category_name', 150],
    ['silhouette_family', 100],
    ['short_description', 500],
    ['description', 2000],
    ['dimensions', 150],
    ['closure_type', 150],
    ['moq', 120],
    ['sampling_availability', 120],
    ['production_lead_time', 120],
    ['technical_notes', 1000],
  ];

  for (const [key, maxLen] of textFields) {
    if (typeof body[key] === 'string') {
      updates[key] = sanitizeString(body[key], maxLen);
    }
  }

  if (typeof body.hero_image === 'string') {
    if (!isSafeImagePath(body.hero_image)) {
      return NextResponse.json({ success: false, error: 'Invalid hero_image URL or path' }, { status: 400 });
    }
    updates.hero_image = sanitizeString(body.hero_image, 300);
  }

  if (typeof body.is_published === 'boolean') {
    updates.is_published = body.is_published;
  }

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  try {
    const updated = await updateProduct(db, id, updates);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    await logAdminAuditEvent({
      adminId: admin.id,
      adminEmail: admin.email,
      action: 'PRODUCT_UPDATED',
      resourceType: 'products',
      resourceId: updated.sku,
      request,
    });

    revalidateCataloguePaths(updated.slug);
    return NextResponse.json({ success: true, product: updated });
  } catch (err) {
    console.error('[ADMIN_PRODUCT_PATCH]', err.message);
    return NextResponse.json({ success: false, error: 'Failed to update product.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: 'Invalid origin' }, { status: 403 });
  }

  const { admin, errorResponse } = await requireAdminRole(['super_admin', 'admin'], request);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  if (!isValidIdParam(id)) {
    return NextResponse.json({ success: false, error: 'Invalid product ID format' }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const deleted = await deleteProduct(db, id);
  if (!deleted) {
    return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
  }

  await logAdminAuditEvent({
    adminId: admin.id,
    adminEmail: admin.email,
    action: 'PRODUCT_DELETED',
    resourceType: 'products',
    resourceId: deleted.sku,
    request,
  });

  revalidateCataloguePaths(deleted.slug);
  return NextResponse.json({ success: true, deletedId: id });
}
