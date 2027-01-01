import { NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/server/mongodb';
import { recordAnalyticsEvent } from '@/lib/server/repositories';
import { checkRateLimit } from '@/lib/server/rateLimiter';
import { sanitizeString } from '@/lib/server/validation';
import { verifySameOrigin } from '@/lib/server/adminAuth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const ALLOWED_EVENTS = ['page_view', 'product_view', 'rfq_started', 'rfq_submitted'];
const MAX_BYTES = 4 * 1024;

export async function POST(request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ ok: false, error: 'Forbidden origin' }, { status: 403 });
    }

    const contentLength = request.headers.get('content-length');
    if (contentLength && parseInt(contentLength, 10) > MAX_BYTES) {
      return NextResponse.json({ ok: false, error: 'Payload too large' }, { status: 413 });
    }

    const rl = await checkRateLimit(request, {
      namespace: 'analytics',
      maxRequests: 120,
      windowSeconds: 60,
    });
    if (!rl.allowed) {
      return NextResponse.json({ ok: false, error: 'Rate limit exceeded' }, { status: 429 });
    }

    const raw = await request.text().catch(() => '');
    if (Buffer.byteLength(raw, 'utf8') > MAX_BYTES) {
      return NextResponse.json({ ok: false, error: 'Payload too large' }, { status: 413 });
    }

    let body = null;
    try {
      body = raw ? JSON.parse(raw) : null;
    } catch {
      body = null;
    }

    if (!body || !ALLOWED_EVENTS.includes(body.event_type)) {
      return NextResponse.json({ ok: false, error: 'Invalid event_type' }, { status: 400 });
    }

    const db = await getMongoDb();
    if (!db) {
      return NextResponse.json({ ok: true, recorded: false });
    }

    await recordAnalyticsEvent(db, {
      event_type: body.event_type,
      path: sanitizeString(body.path || '/', 200),
      product_sku: body.product_sku ? sanitizeString(body.product_sku, 50) : null,
      referrer_domain: body.referrer_domain ? sanitizeString(body.referrer_domain, 150) : null,
    });

    return NextResponse.json({ ok: true, recorded: true });
  } catch (err) {
    console.error('[ANALYTICS_ERROR]', err.message);
    return NextResponse.json({ ok: false, error: 'Failed to record analytics' }, { status: 500 });
  }
}
