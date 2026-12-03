import { NextResponse } from 'next/server';
import {
  getAuthenticatedAdmin,
  logAdminAuditEvent,
  verifySameOrigin,
} from '@/lib/server/adminAuth';
import { getSupabaseServiceClient } from '@/lib/server/supabase';
import { products as masterProducts } from '@/data/products';
import { sanitizeString } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const { data, error } = await supabase
    .from('products')
    .select('*')
    .order('display_order', { ascending: true })
    .order('sku', { ascending: true });

  if (error) {
    return NextResponse.json({ success: false, error: 'Failed to load products.' }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    products: data || [],
    seeded: (data || []).length > 0,
  });
}

export async function POST(request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: 'Invalid origin' }, { status: 403 });
  }

  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ success: false, error: 'Invalid payload' }, { status: 400 });
  }

  // Action 1: Seed AR-001 through AR-013 from authoritative master data
  if (body.action === 'seed') {
    const rows = masterProducts.map((p, index) => ({
      sku: p.sku,
      slug: p.slug,
      title: p.workingName || p.name || p.title,
      category_slug: p.category || 'cosmetic-pouches',
      category_name: p.categoryName || 'Cosmetic & Skincare Pouches',
      silhouette_family: p.silhouetteFamily || p.silhouette || '',
      short_description: p.shortDescription || '',
      description: p.description || '',
      hero_image: p.heroImage,
      gallery: p.gallery || [p.heroImage],
      dimensions: p.dimensions || 'Owner confirmation required',
      material_options: p.observedAppearance || p.observedFinishes || [],
      closure_type: p.observedHardware || p.hardware || 'Owner confirmation required',
      colour_options: p.colourOptions || ['Custom / Pantone Confirmed'],
      branding_methods: p.brandingOptions || [],
      customisation_options: p.clientConfirmedSpecs || [],
      moq: p.moq || 'Owner confirmation required (provisional 10k / 20k / 50k)',
      sampling_availability: p.samplingAvailability || 'Available (subject to confirmation)',
      production_lead_time: p.productionLeadTime || 'Owner confirmation required',
      technical_notes: p.visualObservation || '',
      missing_specs: p.missingSpecs || '',
      is_published: true,
      display_order: index + 1,
    }));

    const { error } = await supabase.from('products').upsert(rows, { onConflict: 'sku' });
    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    await logAdminAuditEvent({
      adminId: admin.id,
      adminEmail: admin.email,
      action: 'PRODUCTS_SEEDED',
      resourceType: 'products',
      details: { count: rows.length },
      request,
    });

    return NextResponse.json({ success: true, count: rows.length });
  }

  // Action 2: Create new product
  const sku = sanitizeString(body.sku || '', 50).toUpperCase();
  const title = sanitizeString(body.title || '', 180);
  const categorySlug = sanitizeString(body.category_slug || 'cosmetic-pouches', 100);
  const categoryName = sanitizeString(body.category_name || 'Cosmetic & Skincare Pouches', 150);
  const heroImage = sanitizeString(body.hero_image || '/images/products/AR-001.png', 300);

  if (!sku || !title) {
    return NextResponse.json({ success: false, error: 'SKU and title are required.' }, { status: 400 });
  }

  const slug = sanitizeString(
    body.slug || `${sku.toLowerCase()}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    150
  );

  const { data: created, error } = await supabase
    .from('products')
    .insert({
      sku,
      slug,
      title,
      category_slug: categorySlug,
      category_name: categoryName,
      silhouette_family: sanitizeString(body.silhouette_family || '', 100),
      short_description: sanitizeString(body.short_description || '', 500),
      description: sanitizeString(body.description || '', 2000),
      hero_image: heroImage,
      gallery: Array.isArray(body.gallery) ? body.gallery : [heroImage],
      dimensions: sanitizeString(body.dimensions || 'Owner confirmation required', 150),
      closure_type: sanitizeString(body.closure_type || 'Owner confirmation required', 150),
      moq: sanitizeString(body.moq || 'Owner confirmation required', 120),
      sampling_availability: sanitizeString(body.sampling_availability || 'Subject to confirmation', 120),
      production_lead_time: sanitizeString(body.production_lead_time || 'Owner confirmation required', 120),
      technical_notes: sanitizeString(body.technical_notes || '', 1000),
      is_published: body.is_published !== false,
    })
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  await logAdminAuditEvent({
    adminId: admin.id,
    adminEmail: admin.email,
    action: 'PRODUCT_CREATED',
    resourceType: 'products',
    resourceId: created.sku,
    request,
  });

  return NextResponse.json({ success: true, product: created });
}
