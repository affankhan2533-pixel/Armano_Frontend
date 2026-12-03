import { NextResponse } from 'next/server';
import { getAuthenticatedAdmin } from '@/lib/server/adminAuth';
import { getSupabaseServiceClient } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || '';
    const search = (searchParams.get('q') || '').trim().toLowerCase();
    const sort = searchParams.get('sort') || 'newest';

    let query = supabase
      .from('manufacturing_projects')
      .select('*');

    if (status && status !== 'all') {
      query = query.eq('enquiry_status', status);
    }

    if (sort === 'oldest') {
      query = query.order('created_at', { ascending: true });
    } else {
      query = query.order('created_at', { ascending: false });
    }

    const { data, error } = await query.limit(250);
    if (error) throw error;

    let rows = data || [];
    if (search) {
      rows = rows.filter((r) =>
        [
          r.project_reference,
          r.company_name,
          r.contact_person,
          r.business_email,
          r.product_sku,
          r.product_name,
        ]
          .filter(Boolean)
          .some((field) => field.toLowerCase().includes(search))
      );
    }

    return NextResponse.json({ success: true, enquiries: rows });
  } catch (err) {
    console.error('[ADMIN_ENQUIRIES_GET]', err.message);
    return NextResponse.json({ success: false, error: 'Failed to load enquiries.' }, { status: 500 });
  }
}
