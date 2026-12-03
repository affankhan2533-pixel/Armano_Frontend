import { NextResponse } from 'next/server';
import { getAuthenticatedAdmin } from '@/lib/server/adminAuth';
import { getSupabaseServiceClient } from '@/lib/server/supabase';
import { products as fallbackProducts } from '@/data/products';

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

  try {
    const [projectsRes, productsRes, analyticsRes, auditRes] = await Promise.all([
      supabase.from('manufacturing_projects').select('enquiry_status'),
      supabase.from('products').select('id, is_published'),
      supabase.from('analytics_events').select('event_type, path, product_sku, created_at').order('created_at', { ascending: false }).limit(500),
      supabase.from('admin_audit_events').select('id, admin_email, action, resource_type, resource_id, created_at').order('created_at', { ascending: false }).limit(25),
    ]);

    const projects = projectsRes.data || [];
    const statusCounts = {
      total: projects.length,
      new: 0,
      contacted: 0,
      qualified: 0,
      quotation_sent: 0,
      converted: 0,
    };

    for (const p of projects) {
      if (p.enquiry_status === 'new') statusCounts.new += 1;
      if (p.enquiry_status === 'contacted') statusCounts.contacted += 1;
      if (p.enquiry_status === 'qualified') statusCounts.qualified += 1;
      if (p.enquiry_status === 'quotation_sent') statusCounts.quotation_sent += 1;
      if (p.enquiry_status === 'converted') statusCounts.converted += 1;
    }

    const dbProducts = productsRes.data || [];
    const productCount = dbProducts.length > 0 ? dbProducts.length : fallbackProducts.length;

    // Aggregate analytics (strictly non-PII)
    const events = analyticsRes.data || [];
    const pageViews = events.filter((e) => e.event_type === 'page_view').length;
    const productViewsMap = {};
    for (const e of events) {
      if (e.event_type === 'product_view' && e.product_sku) {
        productViewsMap[e.product_sku] = (productViewsMap[e.product_sku] || 0) + 1;
      }
    }
    const topProducts = Object.entries(productViewsMap)
      .map(([sku, views]) => ({ sku, views }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 5);

    const conversionRate =
      pageViews > 0 ? Number(((statusCounts.total / pageViews) * 100).toFixed(2)) : null;

    return NextResponse.json({
      success: true,
      overview: {
        enquiries: statusCounts,
        catalogueProducts: productCount,
        dbProductsSeeded: dbProducts.length > 0,
        analytics: {
          configured: true,
          totalPageViews: pageViews,
          topProducts,
          conversionRate,
        },
        recentAuditEvents: auditRes.data || [],
      },
    });
  } catch (err) {
    console.error('[ADMIN_OVERVIEW_ERROR]', err.message);
    return NextResponse.json({ success: false, error: 'Failed to load dashboard overview.' }, { status: 500 });
  }
}
