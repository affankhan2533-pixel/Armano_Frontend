import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/server/supabase';
import { sanitizeString } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const ALLOWED_EVENTS = ['page_view', 'product_view', 'rfq_started', 'rfq_submitted'];

/**
 * Privacy-Separated Aggregate Analytics Endpoint
 * - Stores ONLY aggregate event counts (path, product_sku, referrer_domain).
 * - NEVER stores IP addresses, user agents, cookies, or identifiable visitor data.
 */
export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || !ALLOWED_EVENTS.includes(body.event_type)) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const supabase = getSupabaseServiceClient();
    if (!supabase) {
      return NextResponse.json({ ok: true, recorded: false });
    }

    await supabase.from('analytics_events').insert({
      event_type: body.event_type,
      path: sanitizeString(body.path || '/', 200),
      product_sku: body.product_sku ? sanitizeString(body.product_sku, 50) : null,
      referrer_domain: body.referrer_domain ? sanitizeString(body.referrer_domain, 150) : null,
    });

    return NextResponse.json({ ok: true, recorded: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
