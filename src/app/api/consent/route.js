import { NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/server/mongodb';
import { recordConsent } from '@/lib/server/repositories';
import { checkRateLimit } from '@/lib/server/rateLimiter';
import { CURRENT_PRIVACY_POLICY_VERSION } from '@/lib/server/validation';
import { verifySameOrigin } from '@/lib/server/adminAuth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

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
      namespace: 'consent',
      maxRequests: 30,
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

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ ok: false, error: 'Invalid payload' }, { status: 400 });
    }

    const db = await getMongoDb();
    if (db) {
      await recordConsent(db, {
        consent_type: 'cookie_preferences',
        essential_accepted: true,
        analytics_accepted: Boolean(body.analytics_accepted),
        policy_version: CURRENT_PRIVACY_POLICY_VERSION,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[CONSENT_ERROR]', err.message);
    return NextResponse.json({ ok: false, error: 'Failed to record consent' }, { status: 500 });
  }
}
