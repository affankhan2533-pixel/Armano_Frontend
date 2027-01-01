import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import {
  requireAdminRole,
  logAdminAuditEvent,
  verifySameOrigin,
} from '@/lib/server/adminAuth';
import { getMongoDb } from '@/lib/server/mongodb';
import { createProduct, listProducts, seedCatalogue } from '@/lib/server/repositories';
import { products as masterProducts } from '@/data/products';
import { categories as masterCategories } from '@/data/categories';
import { isSafeImagePath, isValidSku, sanitizeString } from '@/lib/server/validation';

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

export async function GET(request) {
  const { errorResponse } = await requireAdminRole(['super_admin', 'admin', 'operations'], request);
  if (errorResponse) return errorResponse;

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  try {
    const items = await listProducts(db);
    return NextResponse.json({
      success: true,
      products: items,
      seeded: items.length > 0,
    });
  } catch (err) {
    console.error('[ADMIN_PRODUCTS_GET]', err.message);
    return NextResponse.json({ success: false, error: 'Failed to load products.' }, { status: 500 });
  }
}

export async function POST(request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: 'Invalid origin' }, { status: 403 });
  }

  const { admin, errorResponse } = await requireAdminRole(['super_admin', 'admin'], request);
  if (errorResponse) return errorResponse;

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ success: false, error: 'Invalid payload' }, { status: 400 });
  }

  try {
    if (body.action === 'seed') {
      const normalizedCategories = masterCategories.map((c, idx) => ({
        slug: c.slug,
        name: c.title,
        description: c.description,
        display_order: idx + 1,
        is_published: true,
      }));
      const count = await seedCatalogue(db, masterProducts, normalizedCategories);

      await logAdminAuditEvent({
        adminId: admin.id,
        adminEmail: admin.email,
        action: 'PRODUCTS_SEEDED',
        resourceType: 'products',
        details: { count },
        request,
      });

      revalidateCataloguePaths();
      return NextResponse.json({ success: true, count });
    }

    const sku = sanitizeString(body.sku || '', 50).toUpperCase();
    const title = sanitizeString(body.title || '', 180);
    const heroImage = sanitizeString(body.hero_image || '/images/products/AR-001.png', 300);

    if (!isValidSku(sku) || title.length < 2) {
      return NextResponse.json(
        { success: false, error: 'Valid alphanumeric SKU (e.g. AR-014) and title are required.' },
        { status: 400 }
      );
    }

    if (!isSafeImagePath(heroImage)) {
      return NextResponse.json({ success: false, error: 'Invalid hero_image URL or path.' }, { status: 400 });
    }

    let gallery = [heroImage];
    if (Array.isArray(body.gallery)) {
      const safeGallery = body.gallery.filter((item) => isSafeImagePath(item)).slice(0, 10);
      if (safeGallery.length > 0) gallery = safeGallery;
    }

    const slug = sanitizeString(
      body.slug || `${sku.toLowerCase()}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
      150
    );

    const created = await createProduct(db, {
      sku,
      slug,
      title,
      category_slug: sanitizeString(body.category_slug || 'cosmetic-pouches', 100),
      category_name: sanitizeString(body.category_name || 'Cosmetic & Skincare Pouches', 150),
      silhouette_family: sanitizeString(body.silhouette_family || '', 100),
      short_description: sanitizeString(body.short_description || '', 500),
      description: sanitizeString(body.description || '', 2000),
      hero_image: heroImage,
      gallery,
      dimensions: sanitizeString(body.dimensions || 'Owner confirmation required', 150),
      closure_type: sanitizeString(body.closure_type || 'Owner confirmation required', 150),
      moq: sanitizeString(body.moq || 'Owner confirmation required', 120),
      sampling_availability: sanitizeString(body.sampling_availability || 'Subject to confirmation', 120),
      production_lead_time: sanitizeString(body.production_lead_time || 'Owner confirmation required', 120),
      technical_notes: sanitizeString(body.technical_notes || '', 1000),
      is_published: body.is_published !== false,
    });

    await logAdminAuditEvent({
      adminId: admin.id,
      adminEmail: admin.email,
      action: 'PRODUCT_CREATED',
      resourceType: 'products',
      resourceId: created.sku,
      request,
    });

    revalidateCataloguePaths(created.slug);
    return NextResponse.json({ success: true, product: created });
  } catch (err) {
    if (err?.code === 'CONFLICT' || err?.code === 11000) {
      return NextResponse.json(
        { success: false, error: 'A product with this SKU or slug already exists.' },
        { status: 409 }
      );
    }
    console.error('[ADMIN_PRODUCTS_POST]', err.message);
    return NextResponse.json({ success: false, error: 'Failed to create product.' }, { status: 500 });
  }
}
