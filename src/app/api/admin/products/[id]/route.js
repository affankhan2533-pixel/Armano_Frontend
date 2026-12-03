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

  const updates = { updated_at: new Date().toISOString() };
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
    ['hero_image', 300],
  ];

  for (const [key, maxLen] of textFields) {
    if (typeof body[key] === 'string') {
      updates[key] = sanitizeString(body[key], maxLen);
    }
  }

  if (typeof body.is_published === 'boolean') {
    updates.is_published = body.is_published;
  }

  const { data: updated, error } = await supabase
    .from('products')
    .update(updates)
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  await logAdminAuditEvent({
    adminId: admin.id,
    adminEmail: admin.email,
    action: 'PRODUCT_UPDATED',
    resourceType: 'products',
    resourceId: updated.sku,
    request,
  });

  return NextResponse.json({ success: true, product: updated });
}
